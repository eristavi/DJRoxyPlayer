#!/usr/bin/env python3
"""One-batch native ZIP deployment, using the previously verified WP Internals
native installer protocol. Only btcy.eu and roxyplayer-lite may be modified.
No credentials, session cookies, nonce values, raw pages or account data logged.
"""
import argparse
import hashlib
import io
import http.cookiejar
import json
import os
from pathlib import Path
import re
import secrets
import urllib.error
import urllib.parse
import urllib.request
from html.parser import HTMLParser
import zipfile
from runtime_inventory import runtime_files

ORIGIN = "https://btcy.eu"
PLUGIN = "roxyplayer-lite/roxyplayer-lite.php"
TARGET = json.loads((Path(__file__).resolve().parents[1] / "config" / "contract.json").read_text())["RELEASE_VERSION"]
PREVIOUS = "0.0.39"
# Accept the last verified demo builds and the public builds available for manual installation.
ALLOWED_PRIOR = ("0.0.38", PREVIOUS, "1.0.0", "1.0.1")
LIMIT = 8 * 1024 * 1024


class Stop(Exception):
    pass


def require(condition, message):
    if not condition:
        raise Stop(message)

def url(value, base=ORIGIN + "/"):
    require(isinstance(value, str) and not re.search(r"[\x00-\x20\\]", value),
            "Unsafe URL refused.")
    u = urllib.parse.urljoin(base, value)
    p = urllib.parse.urlsplit(u)
    require(p.scheme == "https" and p.netloc == "btcy.eu" and not p.fragment,
            "Redirect or link outside the authorized HTTPS origin refused.")
    return u

def endpoint(value, path, required):
    u = url(value, ORIGIN + ("/wp-admin/" if path.startswith("/wp-admin/") else "/"))
    p = urllib.parse.urlsplit(u)
    q = urllib.parse.parse_qs(p.query, keep_blank_values=True)
    require(p.path == path and all(q.get(k) == [v] for k, v in required.items()),
            "Unexpected WordPress action URL refused.")
    return u, q

class Redirect(urllib.request.HTTPRedirectHandler):
    max_redirections = 5
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        dest = url(newurl, req.full_url)
        require(not (req.get_method() == "POST" and code in (307, 308)),
                "Credential or upload POST replay refused.")
        return super().redirect_request(req, fp, code, msg, headers, dest)

class Page(HTMLParser):
    def __init__(self, data):
        super().__init__(convert_charrefs=True)
        self.forms, self.links, self.rows, self.ids = [], [], [], {}
        self.form = self.row = None
        self.meta = False
        self.feed(data.decode("utf-8", errors="replace"))
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if a.get("id"):
            self.ids[a["id"]] = a
        if tag == "form":
            self.form = {"attrs": a, "fields": {}, "inputs": []}
            self.forms.append(self.form)
        if tag == "input" and self.form is not None and a.get("name"):
            self.form["fields"][a["name"]] = a
            self.form["inputs"].append(a)
        if tag == "tr":
            self.row = {"attrs": a, "links": [], "meta": [], "text": []}
            self.rows.append(self.row)
            self.meta = False
        if tag == "div" and self.row is not None and "plugin-version-author-uri" in a.get("class", "").split():
            self.meta = True
        if tag == "a" and a.get("href"):
            self.links.append(a)
            if self.row is not None:
                self.row["links"].append(a)
    def handle_endtag(self, tag):
        if tag == "form":
            self.form = None
        if tag == "div":
            self.meta = False
        if tag == "tr":
            self.row = None
            self.meta = False
    def handle_data(self, data):
        if self.row is not None:
            self.row["text"].append(data)
            if self.meta:
                self.row["meta"].append(data)

def upload_form(page):
    choices = [f for f in page.forms if f["fields"].get("pluginzip", {}).get("type") == "file"]
    require(len(choices) == 1, "Native plugin upload form unavailable.")
    f = choices[0]
    a = f["attrs"]
    require(a.get("method", "").lower() == "post" and a.get("enctype", "").lower() == "multipart/form-data",
            "Unexpected upload form.")
    action, q = endpoint(a.get("action", ""), "/wp-admin/update.php", {"action": "upload-plugin"})
    require(set(q) == {"action"}, "Unexpected upload action arguments.")
    fields = f["fields"]
    nonce = fields.get("_wpnonce", {}).get("value", "")
    require(re.fullmatch(r"[a-zA-Z0-9]{10}", nonce) is not None, "Plugin upload nonce unavailable.")
    result = {"_wpnonce": nonce, "install-plugin-submit": "Install Now"}
    ref = fields.get("_wp_http_referer", {}).get("value")
    if ref:
        result["_wp_http_referer"] = ref
    return action, result

def state(page):
    require("the-list" in page.ids, "Authenticated native plugin list unavailable.")
    rows = [r for r in page.rows if r["attrs"].get("data-plugin") == PLUGIN
            and "plugin-update-tr" not in r["attrs"].get("class", "").split()]
    require(len(rows) <= 1, "Ambiguous RoxyPlayer plugin row.")
    if not rows:
        require(not any(r["attrs"].get("data-plugin", "").startswith("roxyplayer-lite/") for r in page.rows),
                "Unexpected plugin file in target directory.")
        return None
    r = rows[0]
    classes = r["attrs"].get("class", "").split()
    require(("active" in classes) != ("inactive" in classes), "Unknown plugin activation state.")
    versions = re.findall(r"(?<![\d.])\d+\.\d+\.\d+(?![\d.])", "".join(r["meta"]).split("|")[0])
    require(len(versions) == 1, "Plugin version could not be verified.")
    return {"version": versions[0], "active": "active" in classes, "links": r["links"]}

def action_link(links, action):
    found = []
    for link in links:
        try:
            u, q = endpoint(link["href"], "/wp-admin/plugins.php", {"action": action, "plugin": PLUGIN})
        except Stop:
            continue
        if len(q.get("_wpnonce", [])) == 1 and re.fullmatch(r"[a-zA-Z0-9]{10}", q["_wpnonce"][0]):
            found.append(u)
    require(len(found) == 1, "Expected exact plugin action is unavailable.")
    return found[0]

def overwrite_link(page, direction):
    found = [a for a in page.links if "update-from-upload-overwrite" in a.get("class", "").split()]
    if not found:
        return None
    require(len(found) == 1, "Ambiguous replacement confirmation.")
    u, q = endpoint(found[0]["href"], "/wp-admin/update.php",
                    {"action": "upload-plugin", "overwrite": direction})
    require(set(q) == {"action", "overwrite", "package", "_wpnonce"}
            and len(q["package"]) == 1 and q["package"][0].isdigit()
            and int(q["package"][0]) > 0 and len(q["_wpnonce"]) == 1
            and re.fullmatch(r"[a-zA-Z0-9]{10}", q["_wpnonce"][0]),
            "Invalid replacement confirmation.")
    return u

def checked_zip(path, version):
    require(path.is_file() and 0 < path.stat().st_size <= LIMIT, "ZIP size outside accepted bound.")
    raw = path.read_bytes()
    require(0 < len(raw) <= LIMIT, "ZIP size outside accepted bound.")
    actual = hashlib.sha256(raw).hexdigest()
    checksum = path.with_name(path.name + ".sha256")
    require(checksum.is_file() and checksum.stat().st_size <= 1024,
            "Expected ZIP checksum sidecar unavailable.")
    require(checksum.read_text(encoding="ascii").strip() == actual + "  " + path.name,
            "ZIP SHA-256 mismatch.")
    expected = {"roxyplayer-lite/" + name for name in runtime_files()}
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        entries = z.infolist()
        names = [entry.filename for entry in entries]
        require(len(names) == len(set(names)) and set(names) == expected
                and all(not entry.is_dir() and (entry.external_attr >> 16) & 0o170000 != 0o120000
                        for entry in entries)
                and sum(entry.file_size for entry in entries) <= LIMIT,
                "Unexpected plugin archive contents.")
        header = z.read(PLUGIN)[:8192]
        require(re.search(rb"(?m)^\s*\*\s*Plugin Name:\s*RoxyPlayer Lite\s*$", header)
                and re.search(rb"(?m)^\s*\*\s*Text Domain:\s*roxyplayer-lite\s*$", header),
                "Native plugin identity missing from the first 8 KiB of the entry file.")
        require(re.search(rb"(?m)^\s*\*\s*Version:\s*" + re.escape(version.encode()) + rb"\s*$", header),
                "Unexpected plugin version in ZIP.")
        require(not any(
            re.search(rb"(?mi)^[ \t/*#@]*Plugin Name:\s*\S", z.read(name)[:8192])
            for name in names if name != PLUGIN and name.count("/") == 1 and name.endswith(".php")
        ), "More than one native plugin entry file found.")
        require(z.testzip() is None, "ZIP integrity failed.")
    print("Verified ZIP " + version + " SHA256 " + actual, flush=True)
    return raw


def multipart(fields, filename, data):
    b = "roxyplayer-" + secrets.token_hex(24)
    parts = []
    for name, value in fields.items():
        parts.append(("--" + b + '\r\nContent-Disposition: form-data; name="' + name + '"\r\n\r\n' + value + "\r\n").encode())
    parts.append(("--" + b + '\r\nContent-Disposition: form-data; name="pluginzip"; filename="' + filename + '"\r\nContent-Type: application/zip\r\n\r\n').encode() + data + b"\r\n")
    parts.append(("--" + b + "--\r\n").encode())
    return b"".join(parts), "multipart/form-data; boundary=" + b

class Client:
    def __init__(self):
        self.jar = http.cookiejar.CookieJar()
        self.http = urllib.request.build_opener(
            urllib.request.ProxyHandler({}), Redirect(),
            urllib.request.HTTPCookieProcessor(self.jar))

    def request(self, target, data=None, kind=None, referer=None, stage="Page request"):
        target = url(target)
        headers = {
            "User-Agent": "RoxyPlayer-demo-deployer/1",
            "Cache-Control": "no-cache",
            "Accept-Encoding": "identity",
        }
        if kind:
            headers["Content-Type"] = kind
        if referer is not None:
            headers["Referer"] = url(referer)
        if data is not None:
            headers["Origin"] = ORIGIN
        req = urllib.request.Request(target, data=data, headers=headers)
        try:
            with self.http.open(req, timeout=60) as response:
                url(response.geturl())
                require(response.status == 200, "Unexpected HTTP response status.")
                body = response.read(LIMIT + 1)
                require(len(body) <= LIMIT, "Response exceeded safety limit.")
                return body
        except urllib.error.HTTPError as error:
            # Classify a bounded response locally. Never log the body, headers,
            # cookies, nonce values, server identifiers or account information.
            try:
                raw = error.read(131072).decode("utf-8", errors="replace").lower()
            except (OSError, ValueError):
                raw = ""
            finally:
                error.close()
            detail = ""
            if "wp-die-message" in raw and ("link you followed has expired" in raw or "are you sure you want to do this" in raw):
                detail = " WordPress rejected the request confirmation."
            elif "wp-die-message" in raw and ("not allowed" in raw or "permission" in raw):
                detail = " WordPress denied the action."
            elif "captcha" in raw or "verify you are human" in raw or "interactive security challenge" in raw:
                detail = " Interactive verification required."
            elif "access denied" in raw or "request blocked" in raw or "forbidden" in raw:
                detail = " Access denied; exact server-side rule not established."
            raise Stop("%s: HTTP %d.%s" % (stage, error.code, detail)) from None
        except (urllib.error.URLError, TimeoutError, OSError):
            raise Stop(stage + ": TLS/network request failed or timed out.") from None

    @staticmethod
    def login_result(body):
        # Classify only; never output private HTML, entered account identifiers,
        # WordPress error messages, cookies, hidden fields or challenge values.
        raw = body.decode("utf-8", errors="replace").lower()
        page = Page(body)
        if re.search(r"two.factor|two.step|one.time.password|name=[\"'](?:otp|authcode|2fa|two-factor-code)[\"']", raw):
            return "additional authentication required"
        if re.search(r"captcha|turnstile|human verification|verify you are human", raw):
            return "interactive security challenge"
        if "cookies are blocked" in raw or "cookies are disabled" in raw or "test cookie" in raw and "login_error" in page.ids:
            return "WordPress login cookie check failed"
        if "too many login attempts" in raw or "locked out" in raw or "try again in" in raw:
            return "login rate limited"
        if "login_error" in page.ids:
            if "not registered on this site" in raw or "invalid username" in raw or "unknown username" in raw or "invalid email address" in raw:
                return "unknown account identifier"
            if "password you entered" in raw and "incorrect" in raw or "incorrect password" in raw or "invalid password" in raw:
                return "password rejected"
            return "WordPress returned a login error"
        if "loginform" in page.ids:
            return "login form returned without an authenticated session"
        return "unexpected post-login page without authenticated session"

    def login(self):
        username = os.environ.get("WP_USERNAME", "")
        password = os.environ.get("WP_ADMIN_PASSWORD", "")
        email = os.environ.get("WP_USER_EMAIL", "")
        require(username and password, "GitHub environment credentials are unavailable.")

        def attempt(account):
            page = Page(self.request("/wp-login.php"))
            forms = [f for f in page.forms if f["attrs"].get("id") == "loginform"]
            require(len(forms) == 1 and {"log", "pwd"} <= set(forms[0]["fields"]),
                    "Standard WordPress login unavailable; custom login or additional challenge may be required.")
            form = forms[0]
            target, q = endpoint(form["attrs"].get("action", ""), "/wp-login.php", {})
            require(not q and form["attrs"].get("method", "").lower() == "post", "Unexpected login form.")
            if "testcookie" in form["fields"]:
                require(any(c.name == "wordpress_test_cookie" for c in self.jar), "WordPress did not provide its login test cookie; review caching and cookie configuration.")
            fields = {"log": account, "pwd": password, "wp-submit": "Log In",
                      "redirect_to": ORIGIN + "/wp-admin/plugins.php", "testcookie": "1"}
            for name, field in form["fields"].items():
                if field.get("type") == "hidden" and re.fullmatch(r"[a-zA-Z0-9_-]{1,80}", name) and re.search(r"nonce|token", name, re.I):
                    value = field.get("value", "")
                    if isinstance(value, str) and len(value) <= 2048:
                        fields[name] = value
            data = urllib.parse.urlencode(fields).encode()
            body = self.request(target, data, "application/x-www-form-urlencoded", referer="/wp-login.php", stage="WordPress login")
            if any(c.name.startswith("wordpress_logged_in_") for c in self.jar):
                return None
            return self.login_result(body)

        outcome = attempt(username)
        # A single alternative identifier is appropriate only after an explicit
        # unknown-account response. Never retry a rejected password, rate limit,
        # CAPTCHA or additional-authentication challenge.
        if outcome == "unknown account identifier" and email and email != username:
            print("Username was not recognized; trying the configured account email once.", flush=True)
            outcome = attempt(email)
        require(outcome is None, "Authentication not confirmed: " + (outcome or "unknown") + ".")
        print("PASS: authenticated WordPress session.", flush=True)
    def plugin_page(self):
        return Page(self.request("/wp-admin/plugins.php?plugin_status=all", stage="Native plugin list"))

    def plugin_state(self):
        return state(self.plugin_page())

    def install(self, version, raw, current):
        require(version == TARGET, "Only the authorized target version may be installed.")
        installer = "/wp-admin/plugin-install.php?tab=upload"
        form, fields = upload_form(Page(self.request(installer, stage="Load native upload form")))
        body, kind = multipart(fields, "roxyplayer-lite-" + version + ".zip", raw)
        print("Submitting native ZIP upload for " + version + ".", flush=True)
        upload_result = self.request(form, body, kind, referer=installer, stage="Native ZIP upload")
        page = Page(upload_result)
        link = overwrite_link(page, "update-plugin")
        if link:
            require(current is not None and current["version"] != version,
                    "Unexpected existing directory; replacement refused.")
            print("Native replacement confirmation found; verifying unchanged installed plugin.", flush=True)
            again = self.plugin_state()
            require(again and again["version"] == current["version"]
                    and again["active"] == current["active"],
                    "Target plugin changed during upload; replacement refused.")
            self.request(link, referer=form, stage="Native replacement confirmation")
        after = self.plugin_state()
        if not after or after["version"] != version:
            if not link and b"destination folder already exists" in upload_result.lower():
                raise Stop("Existing plugin directory detected, but WordPress did not offer native replacement. No deletion or forced overwrite attempted.")
            raise Stop("Plugin ZIP installation not confirmed.")
        print("PASS: native plugin list confirms installed version " + version + ".", flush=True)
        return after

    def set_active(self, current, active):
        require(current is not None, "Target plugin missing.")
        if current["active"] != active:
            self.request(action_link(current["links"], "activate" if active else "deactivate"),
                         stage="Target plugin activation state")
        after = self.plugin_state()
        require(after and after["version"] == current["version"] and after["active"] == active,
                "Target plugin activation state not confirmed.")
        print("PASS: target plugin " + ("active" if active else "inactive") + ".", flush=True)
        return after


def main():
    parser = argparse.ArgumentParser(description="Install the verified RoxyPlayer Lite package on the demo.")
    parser.add_argument("--target", type=Path, required=True)
    args = parser.parse_args()
    require(os.environ.get("WP_WEBSITE", "").strip().rstrip("/") == ORIGIN,
            "WP_WEBSITE is not the authorized demo origin.")
    # Archive identity/scope checks are part of safe installation, not tests.
    new_raw = checked_zip(args.target, TARGET)
    client = Client()
    client.login()
    before = client.plugin_state()
    require(before is not None,
            "Previously installed plugin entry missing from native list. Refusing a fresh install over an unknown directory.")
    require(before["version"] in (*ALLOWED_PRIOR, TARGET),
            "Unknown installed version: deployment stopped before upload.")
    print("Native plugin list before update: " + before["version"] + (" active." if before["active"] else " inactive."), flush=True)
    if before["version"] != TARGET:
        current = client.install(TARGET, new_raw, before)
    else:
        current = before
    client.set_active(current, True)
    # Native installer/version/activation response only. No REST preflight,
    # live regression suite, asset probe, or automatic rollback.
    print("DEMO UPDATE COMPLETE: RoxyPlayer Lite " + TARGET + " active on " + ORIGIN + ".", flush=True)


if __name__ == "__main__":
    try:
        main()
    except Stop as error:
        raise SystemExit(str(error)) from None
    except Exception as error:
        raise SystemExit("Deployment stopped: " + type(error).__name__) from None
