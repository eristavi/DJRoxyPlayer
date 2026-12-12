#!/usr/bin/env python3
"""One-batch native ZIP deployment, using the previously verified WP Internals
native installer protocol. Only btcy.eu and roxyplayer-lite may be modified.
No credentials, session cookies, nonce values, raw pages or account data logged.
"""
import argparse
import hashlib
import http.cookiejar
import json
import os
from pathlib import Path
import re
import secrets
import sys
import urllib.error
import urllib.parse
import urllib.request
from html.parser import HTMLParser
import zipfile

ORIGIN = "https://btcy.eu"
PLUGIN = "roxyplayer-lite/roxyplayer-lite.php"
TARGET = "0.0.3"
PREVIOUS = "0.0.2"
PREVIOUS_SHA = "7367b168a0484ca4686fab330df5231be6a480bcbf1784f9053440170832f8bd"
ENGINE_ASSETS = ["engine.css","engine.js","engine-media.js","engine-view.js","engine-popup.js"]
ASSET_PATH = "/wp-content/plugins/roxyplayer-lite/assets/"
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
        self.scripts = []
        self.form = self.row = None
        self.selects, self.select = {}, None
        self.meta = False
        self.feed(data.decode("utf-8", errors="replace"))
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if a.get("id"):
            self.ids[a["id"]] = a
        if tag == "script":
            self.scripts.append(a)
        if tag == "form":
            self.form = {"attrs": a, "fields": {}, "inputs": []}
            self.forms.append(self.form)
        if tag == "input" and self.form is not None and a.get("name"):
            self.form["fields"][a["name"]] = a
            self.form["inputs"].append(a)
        if tag == "select":
            self.select = {"attrs": a, "options": []}
            if a.get("id"):
                self.selects[a["id"]] = self.select
        if tag == "option" and self.select is not None:
            self.select["options"].append(a)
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
        if tag == "select":
            self.select = None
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

def checked_zip(path, version, digest=None):
    raw = path.read_bytes()
    require(0 < len(raw) <= LIMIT, "ZIP size outside accepted bound.")
    actual = hashlib.sha256(raw).hexdigest()
    if digest is not None:
        require(actual == digest, "ZIP SHA-256 mismatch.")
    with zipfile.ZipFile(path) as z:
        entries = z.infolist()
        names = [entry.filename for entry in entries if not entry.is_dir()]
        require(len(names) == len(set(names)) and PLUGIN in names
                and all(n.startswith("roxyplayer-lite/") and not any(p in ("", ".", "..") for p in n.split("/"))
                        and "\\" not in n for n in names)
                and all((entry.external_attr >> 16) & 0o170000 != 0o120000 for entry in entries)
                and sum(entry.file_size for entry in entries) <= LIMIT,
                "Unexpected plugin archive contents.")
        require(re.search(rb"(?m)^\s*\*\s*Version:\s*" + re.escape(version.encode()) + rb"\s*$", z.read(PLUGIN)),
                "Unexpected plugin version in ZIP.")
        require(z.testzip() is None, "ZIP integrity failed.")
        assets = {Path(n).name: hashlib.sha256(z.read(n)).hexdigest()
                  for n in names if n.startswith("roxyplayer-lite/assets/")}
    if version == TARGET:
        require({"playlists.css", "playlists.js", "brand.svg", *ENGINE_ASSETS} <= set(assets),
                "Expected manager or engine assets missing from package.")
    print("Verified ZIP " + version + " SHA256 " + actual, flush=True)
    return raw, assets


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
            raise Stop("%s: HTTP %d." % (stage, error.code)) from None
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

    def inventory(self):
        # Record only native list metadata, never emit third-party plugin names.
        page = self.plugin_page()
        require("the-list" in page.ids, "Authenticated native plugin list unavailable.")
        return sorted(
            (row["attrs"]["data-plugin"], "active" in row["attrs"].get("class", "").split(),
             "".join(row["meta"]).strip())
            for row in page.rows
            if row["attrs"].get("data-plugin")
            and row["attrs"]["data-plugin"] != PLUGIN
            and "plugin-update-tr" not in row["attrs"].get("class", "").split()
        )

    def install(self, version, raw, current):
        installer = "/wp-admin/plugin-install.php?tab=upload"
        form, fields = upload_form(Page(self.request(installer, stage="Load native upload form")))
        body, kind = multipart(fields, "roxyplayer-lite-" + version + ".zip", raw)
        print("Submitting native ZIP upload for " + version + ".", flush=True)
        page = Page(self.request(form, body, kind, referer=installer, stage="Native ZIP upload"))
        direction = "update-plugin" if version == TARGET else "downgrade-plugin"
        link = overwrite_link(page, direction)
        if link:
            require(current is not None and current["version"] != version,
                    "Unexpected existing directory; replacement refused.")
            again = self.plugin_state()
            require(again and again["version"] == current["version"]
                    and again["active"] == current["active"],
                    "Target plugin changed during upload; replacement refused.")
            self.request(link, referer=form, stage="Native replacement confirmation")
        after = self.plugin_state()
        require(after and after["version"] == version, "Plugin ZIP installation not confirmed.")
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

    def verify_engine(self, assets):
        # The production receiver is read-only and contains no saved playlist.
        visitor = Client()
        receiver = visitor.request("/?roxyplayer_window=1", stage="Independent player receiver")
        require(all(marker in receiver for marker in (
            b"data-roxyplayer-window", b"data-roxyplayer-deck",
            b"data-roxyplayer-files", b"data-roxyplayer-load",
        )) and b"data-roxyplayer-config" not in receiver,
                "Independent player shell missing or contains unexpected source data.")
        page = Page(receiver)
        modules = [script for script in page.scripts if script.get("type") == "module"]
        require(len(modules) == 1 and len(page.scripts) == 1,
                "Receiver contains unexpected scripts.")
        module = url(modules[0].get("src", ""))
        style = url(page.ids.get("roxyplayer-engine-css", {}).get("href", ""))
        for file, address in (("engine.js", module), ("engine.css", style)):
            parsed = urllib.parse.urlsplit(address)
            require(parsed.path == ASSET_PATH + file
                    and urllib.parse.parse_qs(parsed.query).get("ver") == [TARGET],
                    "Unexpected independent-player asset reference.")
        for file in ENGINE_ASSETS + ["brand.svg"]:
            address = module if file == "engine.js" else style if file == "engine.css" else ORIGIN + ASSET_PATH + file + "?ver=" + TARGET
            require(hashlib.sha256(visitor.request(address, stage="Shared engine asset verification")).hexdigest() == assets[file],
                    "Deployed engine asset differs from the accepted ZIP.")
        print("PASS: public independent receiver and exact shared engine/brand bytes.", flush=True)

    def verify(self, assets):
        installed = self.plugin_state()
        require(installed and installed["version"] == TARGET and installed["active"],
                "Expected active target plugin not confirmed.")
        overview = self.request("/wp-admin/admin.php?page=roxyplayer", stage="Playlist overview")
        editor = self.request("/wp-admin/admin.php?page=roxyplayer&view=create", stage="Playlist editor")
        require(b'data-roxyplayer-config' in overview and b'roxyplayer-root' in overview
                and b'roxyplayer-search' in overview,
                "Playlist overview controls not confirmed.")
        require(all(marker in editor for marker in (
            b'data-roxyplayer-editor', b'data-roxyplayer-tracks',
            b'data-roxyplayer-url-dialog', b'data-roxyplayer-action="media"',
            b'data-roxyplayer-action="cover"', b'data-roxyplayer-action="url"',
        )), "Playlist editor controls not confirmed.")
        for raw, mode in ((overview, "overview"), (editor, "editor")):
            config = re.search(rb'<script\b[^>]*data-roxyplayer-config[^>]*>(.*?)</script>', raw, re.S)
            require(config is not None, "Manager JSON configuration missing.")
            values = json.loads(config.group(1))
            require(values.get("mode") == mode
                    and re.fullmatch(r"[a-zA-Z0-9]{10}", values.get("nonce", "")) is not None,
                    "Manager configuration/nonce not confirmed.")
        page = Page(editor)
        for file, element_id, attr in (
            ("playlists.css", "roxyplayer-playlists-css", "href"),
            ("playlists.js", "roxyplayer-playlists-js", "src"),
        ):
            link = url(page.ids.get(element_id, {}).get(attr, ""))
            require(urllib.parse.urlsplit(link).path == "/wp-content/plugins/roxyplayer-lite/assets/" + file,
                    "Unexpected manager asset URL.")
            require(hashlib.sha256(self.request(link, stage="Manager asset verification")).hexdigest() == assets[file],
                    "Deployed manager asset differs from tested ZIP.")
        public = Client().request("/", stage="Public site health")
        unrelated = self.request("/wp-admin/plugins.php", stage="Unrelated admin scope")
        require(not re.search(rb'<(?:link|script)\b[^>]+(?:roxyplayer-lite/|roxyplayer-playlists)', public, re.I)
                and b'id="roxyplayer-playlists-css"' not in unrelated
                and b'id="roxyplayer-playlists-js"' not in unrelated
                and b"roxyplayer-engine-css" not in unrelated
                and b"/assets/engine.js" not in unrelated,
                "Manager assets leaked outside their intended screen.")
        print("PASS: live overview, new playlist editor, nonce, exact CSS/JS, public health and asset isolation.", flush=True)
        self.verify_engine(assets)
        print("Read-only verification: no demo playlists, media, settings or unrelated plugins modified.", flush=True)

    def rollback(self, before, previous_raw):
        current = self.plugin_state()
        if before is None:
            if current is None:
                print("Recovery: no target plugin installed.", flush=True)
                return
            require(current["version"] == TARGET, "Unexpected target version; automatic recovery refused.")
            self.set_active(current, False)
            print("Recovery: fresh target left inactive; no data deleted.", flush=True)
        elif before["version"] == PREVIOUS:
            require(current is None or current["version"] in (PREVIOUS, TARGET),
                    "Unexpected target version; automatic recovery refused.")
            if current is None or current["version"] != PREVIOUS:
                current = self.install(PREVIOUS, previous_raw, current)
            self.set_active(current, before["active"])
            print("Recovery: exact prior version and activation state confirmed.", flush=True)
        elif before["version"] == TARGET:
            require(current and current["version"] == TARGET, "Target changed unexpectedly during activation.")
            self.set_active(current, before["active"])
        Client().request("/", stage="Recovery public health")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--target", type=Path, required=True)
    parser.add_argument("--recovery", type=Path, required=True)
    args = parser.parse_args()
    require(os.environ.get("WP_WEBSITE", "").strip().rstrip("/") == ORIGIN,
            "WP_WEBSITE is not the authorized demo origin.")
    new_raw, assets = checked_zip(args.target, TARGET)
    previous_raw, _ = checked_zip(args.recovery, PREVIOUS, PREVIOUS_SHA)
    Client().request("/", stage="Pre-deployment public health")
    client = Client()
    client.login()
    before = client.plugin_state()
    require(before is None or before["version"] in (PREVIOUS, TARGET),
            "Unknown installed version: deployment stopped before upload.")
    inventory = client.inventory()
    upload_form(Page(client.request("/wp-admin/plugin-install.php?tab=upload", stage="ZIP installer preflight")))
    print("PASS: authenticated native installer preflight.", flush=True)
    if before and before["version"] == TARGET and before["active"]:
        client.verify(assets)
        require(client.inventory() == inventory, "Unrelated plugin inventory changed.")
        print("PASS: exact target already active; no upload performed.", flush=True)
        return
    try:
        if before is None or before["version"] != TARGET:
            current = client.install(TARGET, new_raw, before)
        else:
            current = before
        client.set_active(current, True)
        client.verify(assets)
        require(client.inventory() == inventory, "Unrelated plugin inventory changed.")
    except Exception as error:
        # A failed request may have completed server-side. Re-observe before
        # any recovery. Never retry a credential-bearing or upload POST blindly.
        print("Deployment verification failed: " + (str(error) if isinstance(error, Stop) else type(error).__name__), flush=True)
        try:
            client.rollback(before, previous_raw)
        except Exception:
            raise Stop("Automatic recovery not confirmed; inspect target manually. No unrelated action attempted.") from None
        raise Stop("Deployment did not pass; target recovery completed.") from None
    print("DEPLOYMENT VERIFIED: RoxyPlayer Lite 0.0.3 active on https://btcy.eu.", flush=True)


if __name__ == "__main__":
    try:
        main()
    except Stop as error:
        raise SystemExit(str(error)) from None
    except Exception as error:
        # Avoid dumping response bodies, session state, request URLs or secrets.
        raise SystemExit("Deployment stopped: " + type(error).__name__) from None
