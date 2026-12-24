# DJRoxy Player Lite 1.1.3

The first public release under the DJRoxy Player name, incorporating the rebrand and subsequent maintenance corrections.

- Vinyl-style single, playlist and pop-out players; native WordPress media integration, playlist management, saved appearance and interactive waveforms.
- Legacy RoxyPlayer Lite migration preserves existing playlist records, settings, waveform metadata and block rendering. Existing hexadecimal and Base64 waveform data remain supported.
- WordPress coding standards formatting maintenance; the native legacy migration acceptance fixture explicitly verifies that conflicting destination metadata is refused without overwriting either record.
- No new storage format, paid features, remote audio processing, or advertising.

## Installation and upgrades

Download **djroxyplayer-lite-1.1.3.zip**, not the GitHub-generated repository source archive. Install via WordPress Plugins → Add New → Upload Plugin. Verify the SHA-256 using the accompanying checksum file.

For existing RoxyPlayer Lite installations, make a restorable files/database backup, deactivate the old plugin, then install and activate DJRoxy Player Lite. Review the [migration instructions](https://github.com/eristavi/DJRoxyPlayer/blob/main/docs/REBRAND-MIGRATION.md). Do not activate both editions together or remove old storage before confirming data preservation. For existing DJRoxy Player Lite installations, use the normal in-place update.

Requires WordPress 6.9+ and PHP 8.3+. GPL-2.0-or-later; bundled MIT notices retained.

## Verification scope

Publication is gated on all nine exact-candidate automated release jobs (strict WPCS, the four WordPress/PHP/database combinations, Chromium/Firefox/WebKit, package build) and verified merged-tree/archive promotion. The package and checksum are downloaded from the draft release and compared byte-for-byte before publication. Manual device/hosting checks, independent provenance review, and WordPress.org directory acceptance remain separate; this is a GitHub release, not a WordPress.org listing.
