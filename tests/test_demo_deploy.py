"""Offline contracts for the one-batch native demo installer."""
import hashlib
import importlib.util
import tempfile
import sys
import unittest
from pathlib import Path
from zipfile import ZipFile
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
spec = importlib.util.spec_from_file_location(
    "demo_deploy", Path(__file__).resolve().parents[1] / "tools" / "demo-deploy.py")
deploy = importlib.util.module_from_spec(spec)
spec.loader.exec_module(deploy)


class InstallerContract(unittest.TestCase):
    def test_exact_origin(self):
        self.assertEqual(deploy.url("/wp-admin/plugins.php"), "https://btcy.eu/wp-admin/plugins.php")
        for bad in ("http://btcy.eu", "https://other.example/", "//other.example/", "https://btcy.eu@other.example", "https://btcy.eu:443/", "https://btcy.eu/#fragment"):
            with self.subTest(bad=bad), self.assertRaises(deploy.Stop):
                deploy.url(bad)

    def test_upload_and_overwrite_action(self):
        html = b'<form method="post" enctype="multipart/form-data" action="update.php?action=upload-plugin"><input type="file" name="pluginzip"><input type="hidden" name="_wpnonce" value="abcdef1234"></form>'
        target, fields = deploy.upload_form(deploy.Page(html))
        self.assertEqual(target, "https://btcy.eu/wp-admin/update.php?action=upload-plugin")
        self.assertEqual(fields["_wpnonce"], "abcdef1234")
        with self.assertRaises(deploy.Stop):
            deploy.upload_form(deploy.Page(html.replace(b"update.php", b"https://other.example/update.php")))
        link = b'<a class="update-from-upload-overwrite" href="update.php?action=upload-plugin&amp;overwrite=update-plugin&amp;package=12&amp;_wpnonce=abcdef1234">Replace</a>'
        self.assertIn("overwrite=update-plugin", deploy.overwrite_link(deploy.Page(link), "update-plugin"))
        with self.assertRaises(deploy.Stop):
            deploy.overwrite_link(deploy.Page(link), "downgrade-plugin")

    def test_target_plugin_only(self):
        row = b'<table id="the-list"><tr class="active" data-plugin="djroxyplayer-lite/djroxyplayer-lite.php"><td><div class="plugin-version-author-uri">Version 0.0.1 | By DJRoxy Player</div><a href="plugins.php?action=deactivate&amp;plugin=djroxyplayer-lite%2Fdjroxyplayer-lite.php&amp;_wpnonce=abcdef1234">Deactivate</a></td></tr></table>'
        current = deploy.state(deploy.Page(row))
        self.assertTrue(current["active"])
        self.assertEqual(current["version"], "0.0.1")
        self.assertIn("action=deactivate", deploy.action_link(current["links"], "deactivate"))
        with self.assertRaises(deploy.Stop):
            deploy.action_link(deploy.Page(row.replace(b"djroxyplayer-lite%2Fdjroxyplayer-lite.php", b"unrelated%2Fplugin.php")).links, "deactivate")

    def test_archive_identity_and_checksum(self):
        with tempfile.TemporaryDirectory() as folder:
            p = Path(folder) / f"djroxyplayer-lite-{deploy.TARGET}.zip"
            header = ("<?php\n * Plugin Name: DJRoxy Player Lite\n"
                      f" * Version: {deploy.TARGET}\n * Text Domain: djroxyplayer-lite\n")
            entries = {"djroxyplayer-lite/" + name: b"fixture" for name in deploy.runtime_files()}
            entries[deploy.PLUGIN] = header.encode()
            def write_zip(files):
                with ZipFile(p, "w") as archive:
                    for name, data in files.items():
                        archive.writestr(name, data)
                p.with_name(p.name + ".sha256").write_text(
                    hashlib.sha256(p.read_bytes()).hexdigest() + "  " + p.name + "\n",
                    encoding="ascii")
            write_zip(entries)
            self.assertEqual(deploy.checked_zip(p, deploy.TARGET), p.read_bytes())
            with self.assertRaises(deploy.Stop):
                deploy.checked_zip(p, "0.0.1")
            p.with_name(p.name + ".sha256").write_text("0" * 64, encoding="ascii")
            with self.assertRaises(deploy.Stop):
                deploy.checked_zip(p, deploy.TARGET)
            write_zip({**entries, "other/plugin.php": b"<?php"})
            with self.assertRaises(deploy.Stop):
                deploy.checked_zip(p, deploy.TARGET)
            write_zip({**entries, deploy.PLUGIN: header.replace("DJRoxy Player Lite", "Other plugin").encode()})
            with self.assertRaises(deploy.Stop):
                deploy.checked_zip(p, deploy.TARGET)
            missing = dict(entries)
            missing.pop(next(name for name in missing if name.endswith("engine.js")))
            write_zip(missing)
            with self.assertRaises(deploy.Stop):
                deploy.checked_zip(p, deploy.TARGET)

    def test_missing_native_overwrite_is_not_a_forced_install(self):
        # The old live receiver verifier was retired; its runtime asset/isolation
        # assertions are exercised in engine-browser.py against local WordPress.
        client = deploy.Client()
        previous = {"version": deploy.PREVIOUS, "active": True, "links": []}
        form = b'<form method="post" enctype="multipart/form-data" action="update.php?action=upload-plugin"><input type="file" name="pluginzip"><input type="hidden" name="_wpnonce" value="abcdef1234"></form>'
        with patch.object(client, "request", side_effect=[form, b"Destination folder already exists."]) as request, \
             patch.object(client, "plugin_state", return_value=previous):
            with self.assertRaisesRegex(deploy.Stop, "replacement"):
                client.install(deploy.TARGET, b"fixture ZIP", previous)
            self.assertEqual(request.call_count, 2)


if __name__ == "__main__":
    unittest.main()
