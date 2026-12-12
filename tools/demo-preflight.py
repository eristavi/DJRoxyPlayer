#!/usr/bin/env python3
"""Read-only HTTPS authentication/capability preflight. Never logs secrets."""
import base64
import json
import os
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def main():
    site = os.environ.get("WP_WEBSITE", "").strip()
    username = os.environ.get("WP_USERNAME", "")
    password = os.environ.get("WP_USER_PASSWORD", "")
    if not site or not username or not password:
        raise SystemExit("Preflight blocked: required website, username or password secret is missing.")
    parsed = urlsplit(site)
    if (parsed.scheme != "https" or parsed.netloc.lower() != "btcy.eu"
            or parsed.path not in ("", "/") or parsed.query or parsed.fragment):
        raise SystemExit("Preflight blocked: WP_WEBSITE must identify https://btcy.eu only.")
    print("Approved HTTPS destination verified.")
    auth = base64.b64encode(f"{username}:{password}".encode()).decode()
    opener = build_opener(NoRedirect())

    def read_json(path):
        req = Request(
            "https://btcy.eu" + path,
            headers={"Authorization": "Basic " + auth, "Accept": "application/json"},
            method="GET",
        )
        try:
            with opener.open(req, timeout=15) as response:
                payload = response.read(1024 * 1024 + 1)
                if len(payload) > 1024 * 1024:
                    raise SystemExit("Preflight blocked: unexpected response size.")
                return json.loads(payload)
        except HTTPError as exc:
            raise SystemExit(f"Preflight blocked: WordPress REST HTTP {exc.code}; no redirects followed.")
        except (URLError, TimeoutError, ValueError):
            raise SystemExit("Preflight blocked: HTTPS/REST response unavailable or invalid.")

    user = read_json("/wp-json/wp/v2/users/me?context=edit&_fields=id,capabilities")
    if not isinstance(user, dict) or not user.get("id"):
        raise SystemExit("Preflight blocked: authenticated identity not confirmed.")
    print("Authenticated WordPress identity confirmed; personal data omitted.")
    caps = user.get("capabilities")
    required = ("install_plugins", "update_plugins", "activate_plugins")
    if not isinstance(caps, dict) or any(caps.get(cap) is not True for cap in required):
        raise SystemExit("Preflight blocked: required installation/update/activation capabilities not confirmed.")
    plugins = read_json("/wp-json/wp/v2/plugins?context=edit&_fields=plugin")
    if not isinstance(plugins, list):
        raise SystemExit("Preflight blocked: plugin management REST access not confirmed.")
    print("Plugin management capability and read access confirmed.")
    print("Read-only preflight complete. No website mutation performed.")
    print("Core REST plugin creation accepts WordPress.org slugs, not arbitrary local ZIPs.")
    print("An authorized ZIP deployment channel remains to be verified before installation.")


if __name__ == "__main__":
    main()
