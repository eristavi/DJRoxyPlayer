# RP-01 — Foundation (0.0.1) conformance record

Status: implementation submitted for CI; no deployment or acceptance claimed until the required gates are verified.

## Scope and design lock

- Native plugin bootstrap; approved identity and original SVG used as the menu icon.
- Only native Playlists and Settings menu destinations. The two screens show a development-only status notice; no alternative design has been invented.
- Two dedicated per-site tables, versioned schema installation and a bounded read repository; write operations and actual Playlist Manager UI are RP-02.
- Approved default settings initialized via Options API; editable settings and per-block overrides are RP-04.
- Deactivation preserves data. Default uninstall preserves data. Opt-in removes only owned tables/options; newer schema and known installed companion edition guard retain data. The final Lite/Pro shared ownership protocol remains a later edition integration task.
- Multisite activation and new-site provisioning; per-site uninstall preferences.
- No production CSS/JS, editor controls, playback engine or blocks introduced. Those features and visual comparison are not applicable until their designated batches. No asset enqueueing is introduced by this batch.
- No sample playlists or other demo content in production code. Test fixtures are excluded from the package.

## Native APIs reviewed

- [Plugin activation/deactivation](https://developer.wordpress.org/plugins/plugin-basics/activation-deactivation-hooks/)
- [Creating tables with plugins](https://developer.wordpress.org/plugins/creating-tables-with-plugins/)
- [dbDelta](https://developer.wordpress.org/reference/functions/dbdelta/)
- [wpdb::prepare](https://developer.wordpress.org/reference/classes/wpdb/prepare/) including identifier placeholders supported since WP 6.2.
- [add_option](https://developer.wordpress.org/reference/functions/add_option/) including boolean autoload supported before the 6.9 minimum.
- [add_menu_page](https://developer.wordpress.org/reference/functions/add_menu_page/)
- [wp_initialize_site](https://developer.wordpress.org/reference/functions/wp_initialize_site/)
- [REST authentication](https://developer.wordpress.org/rest-api/using-the-rest-api/authentication/)
- [REST plugin resource](https://developer.wordpress.org/rest-api/reference/plugins/)

The dedicated data model is approved custom domain logic. All database access uses native wpdb and dbDelta, with narrow documented PHPCS exceptions for necessary direct custom-table queries. No custom database driver or settings framework. No public mutations or REST endpoints are exposed.

## Checks and commands

- `python3 tools/check-design.py` — original Git blob byte hashes, including production logo copy.
- `composer install && composer lint` — WordPress Coding Standards 3.4.1. Direct dev dependency versions are constrained; resolved dependency lock is not yet committed.
- PHP syntax, Python syntax, shell syntax and native WordPress lifecycle integration on the declared CI matrix (WordPress 6.9 and latest; PHP 8.3–8.5; MySQL 8.4 and MariaDB 10.11).
- Real isolated test fixtures for schema, default settings, read repository, ordered tracks, unknown duration, migration/reattivation, uninstall/reinstall, known companion protection and Multisite. No real website mutations.
- `python3 tools/build-package.py` — deterministic package, compressed/uncompressed sizes and SHA-256.
- Foundation performance fixture: 25 cycles of playlist lookup, ordered track read and aggregate; log queries, elapsed time and peak PHP memory. Query count gate 75; timing is an initial fixture observation, not a universal threshold.
- Later batches must add production JS/CSS isolation, browser visual/interaction, representative large dataset and measured regression checks as features become available.

## Demo preflight and deployment

The trusted main-push job can check the designated HTTPS origin and native WordPress REST authentication using repository secrets. It is GET-only and redacts responses. No arbitrary ZIP installation is available through the core REST plugin creation endpoint. A supported authenticated ZIP installation/update channel must be verified before deployment. No credentials in source and no live site changes until the gates pass.

## Acceptance

Actual workflow results, package and sanitized preflight findings must be attached to the PR before marking the relevant gates complete. Do not treat this document or a successful commit as a passing test result.
