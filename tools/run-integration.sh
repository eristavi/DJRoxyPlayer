#!/usr/bin/env bash
# Exercise the packaged source on an isolated local WordPress installation.
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
wp_root="$(mktemp -d)"
trap 'rm -rf "$wp_root"' EXIT
wp_cmd() { wp --path="$wp_root" "$@"; }
copy_plugin() { cp -R "$root/plugin/roxyplayer-lite" "$wp_root/wp-content/plugins/"; }
test_mode() { wp_cmd eval-file "$root/tests/foundation.php" "$1"; }

wp_cmd core download --version="$WP_VERSION" --quiet
wp_cmd config create --dbname=roxyplayer_test --dbuser=roxyplayer_test \
  --dbpass=ci_fixture_password --dbhost="$WP_DB_HOST" --dbprefix=rpci_ --skip-check
wp_cmd core install --url=http://example.test --title="RoxyPlayer CI" \
  --admin_user=ci_admin --admin_password=ci_fixture_password --admin_email=ci@example.test \
  --skip-email
wp_cmd core version
wp_cmd db query 'SELECT VERSION();'
copy_plugin
wp_cmd plugin activate roxyplayer-lite
test_mode seed
wp_cmd eval-file "$root/tests/playlists.php"
wp_cmd eval-file "$root/tests/engine-sources.php"
wp_cmd plugin deactivate roxyplayer-lite
wp_cmd plugin activate roxyplayer-lite
test_mode verify

# Default uninstall keeps all data and the source attachment.
wp_cmd plugin uninstall roxyplayer-lite --deactivate
test_mode preserved
copy_plugin
wp_cmd plugin activate roxyplayer-lite
test_mode verify

# An installed future companion must conservatively protect shared tables.
mkdir -p "$wp_root/wp-content/plugins/roxyplayer-pro"
printf '<?php\n/* Plugin Name: RP CI companion fixture */\n' > "$wp_root/wp-content/plugins/roxyplayer-pro/roxyplayer-pro.php"
wp_cmd option update roxyplayer_delete_on_uninstall 1
wp_cmd plugin uninstall roxyplayer-lite --deactivate
test_mode preserved
rm -rf "$wp_root/wp-content/plugins/roxyplayer-pro"

copy_plugin
wp_cmd plugin activate roxyplayer-lite
test_mode verify
wp_cmd plugin uninstall roxyplayer-lite --deactivate
test_mode removed

# A separate Multisite scenario using the same isolated installation.
wp_cmd core multisite-convert --title="RoxyPlayer CI network"
wp_cmd site create --slug=second --title=Second --email=ci@example.test
copy_plugin
wp_cmd plugin activate roxyplayer-lite --network
wp_cmd site create --slug=third --title=Third --email=ci@example.test
test_mode network-seed
wp_cmd plugin deactivate roxyplayer-lite --network
wp_cmd plugin uninstall roxyplayer-lite
test_mode network-removed
