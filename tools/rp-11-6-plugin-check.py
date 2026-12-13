#!/usr/bin/env python3
"""One-time owner-requested final static Plugin Check report; no runtime setup.

Uses the installed official Plugin Check admin UI's own authenticated nonce
and AJAX actions. Never logs private HTML, raw response, credentials, nonce,
paths or site content. Not a general deployment requirement or CI test gate.
"""
from collections import Counter
import importlib.util
import json
import os
from pathlib import Path
import re
import urllib.parse

spec = importlib.util.spec_from_file_location("demo_deploy", Path(__file__).with_name("demo-deploy.py"))
deploy = importlib.util.module_from_spec(spec)
spec.loader.exec_module(deploy)

PLUGIN = "roxyplayer-lite/roxyplayer-lite.php"
TARGET = "0.0.39"
SCREEN = "/wp-admin/tools.php?page=plugin-check"
CATEGORIES = ("plugin_repo", "general", "security")
# Review of the official WordPress/plugin-check static classes, including
# Enqueued_Resources_Check in the installed 2.2.0 source tag.
# Do not run newly introduced or runtime checks automatically.
STATIC = frozenset("""
i18n_usage php_error_reporting code_obfuscation plugin_content file_type
plugin_header_fields late_escaping safe_redirect plugin_updater plugin_uninstall
plugin_review_phpcs direct_db_queries enqueued_resources plugin_readme localhost no_unfiltered_uploads
trademarks offloading_files write_file setting_sanitization prefixing direct_db
minified_files direct_file_access external_admin_menu_links menu_image_icon
wp_functions_compatibility ai_provider react_usage
""".split())


def result_counts(tree):
    deploy.require(isinstance(tree, (dict, list)), "Unrecognized Plugin Check result shape.")
    counts = Counter()

    def visit(node):
        if isinstance(node, dict):
            if "message" in node and "code" in node:
                code = node["code"]
                if not isinstance(code, str) or not re.fullmatch(r"[a-zA-Z0-9_.-]{1,160}", code):
                    code = "unclassified"
                counts[code] += 1
            else:
                for value in node.values():
                    visit(value)
        elif isinstance(node, list):
            for value in node:
                visit(value)
        else:
            raise deploy.Stop("Unrecognized Plugin Check result leaf.")
    visit(tree)
    return counts


def main():
    deploy.require(os.environ.get("WP_WEBSITE", "").strip().rstrip("/") == deploy.ORIGIN,
                   "Not the authorized demo origin.")
    client = deploy.Client()
    client.login()
    plugins = client.plugin_page()
    state = deploy.state(plugins)
    deploy.require(state and state["version"] == TARGET and state["active"],
                   "Expected active final candidate not confirmed; scan stopped.")
    rows = [r for r in plugins.rows if r["attrs"].get("data-plugin", "").startswith("plugin-check/")
            and "active" in r["attrs"].get("class", "").split()
            and "plugin-update-tr" not in r["attrs"].get("class", "").split()]
    deploy.require(len(rows) == 1, "Active official Plugin Check entry not confirmed.")
    versions = re.findall(r"(?<![\d.])\d+\.\d+\.\d+(?![\d.])", "".join(rows[0]["meta"]).split("|")[0])
    deploy.require(versions == ["2.2.0"], "Installed checker version differs from the reviewed static check source.")
    print("PCP_NATIVE_VERSION=" + versions[0], flush=True)
    page = client.request(SCREEN, stage="Native Plugin Check screen")
    parsed = deploy.Page(page)
    deploy.require("plugin-check__plugins-dropdown" in parsed.ids and
                   b'roxyplayer-lite/roxyplayer-lite.php' in page,
                   "Native Plugin Check target selection unavailable.")
    # Only use the nonce and known actions provided by the official UI.
    body = page.decode("utf-8", errors="replace")
    matches = list(re.finditer(r"\b(?:const|var|let)\s+PLUGIN_CHECK\s*=\s*", body))
    deploy.require(len(matches) == 1, "Native Plugin Check configuration unavailable.")
    config, _ = json.JSONDecoder().raw_decode(body[matches[0].end():])
    nonce = config.get("nonce")
    deploy.require(isinstance(nonce, str) and re.fullmatch(r"[a-zA-Z0-9]{10}", nonce),
                   "Native Plugin Check request confirmation unavailable.")
    get_action = config.get("actionGetChecksToRun")
    run_action = config.get("actionRunChecks")
    deploy.require(get_action == "plugin_check_get_checks_to_run" and
                   run_action == "plugin_check_run_checks",
                   "Unrecognized Plugin Check native actions.")

    def ajax(action, extra):
        fields = [("action", action), ("nonce", nonce), ("plugin", PLUGIN),
                  ("include-experimental", "0"), ("use-ai", "0"), ("use-pcpignore", "0")]
        fields.extend(extra)
        raw = client.request("/wp-admin/admin-ajax.php", urllib.parse.urlencode(fields).encode(),
                             "application/x-www-form-urlencoded", referer=SCREEN,
                             stage="Native Plugin Check static request")
        result = json.loads(raw)
        deploy.require(isinstance(result, dict) and result.get("success") is True
                       and isinstance(result.get("data"), dict),
                       "Native Plugin Check did not confirm the requested check.")
        return result["data"]

    offered = ajax(get_action, [("categories[]", category) for category in CATEGORIES]).get("checks")
    deploy.require(isinstance(offered, list) and 1 <= len(offered) <= 96
                   and all(isinstance(check, str) and re.fullmatch(r"[a-z0-9_-]{1,80}", check) for check in offered)
                   and len(offered) == len(set(offered)),
                   "Unexpected native check identifier response shape.")
    print("PCP_SCOPE=" + ",".join(CATEGORIES) + "; static; AI off; custom exclusions off", flush=True)
    print("PCP_OFFERED=" + ",".join(offered), flush=True)
    selected = [check for check in offered if check in STATIC]
    skipped = [check for check in offered if check not in STATIC]
    print("PCP_SKIPPED=" + (",".join(skipped) if skipped else "none"), flush=True)
    deploy.require({"plugin_review_phpcs", "plugin_readme"} <= set(selected),
                   "Required directory checks not offered.")
    errors, warnings = Counter(), Counter()
    completed = 0
    for check in selected:
        result = ajax(run_action, [("checks[]", check), ("types[]", "error"), ("types[]", "warning")])
        deploy.require("errors" in result and "warnings" in result,
                       "Plugin Check results incomplete.")
        e = result_counts(result["errors"])
        w = result_counts(result["warnings"])
        errors.update(e)
        warnings.update(w)
        completed += 1
        print("PCP_CHECK " + check + ": errors=" + str(sum(e.values())) +
              " warnings=" + str(sum(w.values())), flush=True)
        for label, counter in (("ERROR", e), ("WARNING", w)):
            for code, count in sorted(counter.items()):
                print("PCP_" + label + " " + code + " count=" + str(count), flush=True)
    after = client.plugin_state()
    deploy.require(after and after["version"] == TARGET and after["active"],
                   "Installed version changed during scan; result not final.")
    print(("PCP_PARTIAL" if skipped else "PCP_FINAL") + " version=" + TARGET + " checks=" + str(completed) +
          " offered=" + str(len(offered)) + " errors=" + str(sum(errors.values())) +
          " warnings=" + str(sum(warnings.values())), flush=True)
    if skipped:
        raise deploy.Stop("Unreviewed checks omitted; not a full category result.")


if __name__ == "__main__":
    try:
        main()
    except deploy.Stop as error:
        raise SystemExit("PCP_INCOMPLETE: " + str(error)) from None
    except Exception as error:
        raise SystemExit("PCP_INCOMPLETE: " + type(error).__name__) from None
