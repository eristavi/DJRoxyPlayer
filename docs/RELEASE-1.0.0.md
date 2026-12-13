# RoxyPlayer Lite v1.0.0 — First public release

**Give your audio its own identity.**

Created by Revaz Eristavi for his personal website, [DJROXY.com](https://djroxy.com/), RoxyPlayer grew out of his passion for music, technology and design. DJing under the name DJ ROXY is one of his many interests. What began as a personal project is now a freely available, standalone audio player for WordPress.

**No advertising. No upgrade nags. No locked included features. No mandatory branding. Just music.**

## What's included

- Three native Gutenberg blocks: Single Player, Playlist Player and Pop-out Player.
- Rotating vinyl, seekable waveforms and audible scratching on supported recordings and browsers.
- Native Media Library and direct audio URL support, artwork and track information, reusable playlists, shuffle and repeat.
- Independent listening window and responsive compact layouts.
- Design Studio with dark, light and automatic themes, accent colors, waveform styles and individual player overrides.
- Browser-based MP3 waveform generation, persistent upload queue, saved waveforms and manual imports. No FFmpeg, external accounts, cloud decoder or additional plugins required.

Every feature included in Lite is free. Browser and resource safeguards are technical limitations, not commercial restrictions.

## Installation

1. Download **roxyplayer-lite-1.0.0.zip** from the release assets (not the automatically generated repository Source code ZIP). The adjacent .sha256 file verifies the package.
2. In WordPress, open **Plugins > Add New Plugin > Upload Plugin** and install and activate the downloaded plugin.
3. Open **RoxyPlayer > Settings** to personalize the player; manage collections under **RoxyPlayer > Playlists**.
4. Insert one of the RoxyPlayer blocks in the native block editor.

Requires WordPress 6.9 or later, PHP 8.3 or later, and InnoDB for plugin-owned playlist tables. Test in staging and back up your site before upgrading.

## Verification and limitations

Publication is gated by the full nine-job CI suite on the exact 1.0.0 source, including WordPress Coding Standards, WordPress 6.9/latest with PHP 8.3–8.5 and MySQL/MariaDB, Chromium/Firefox/WebKit, and exact merged-tree ZIP verification. The v0.0.39 predecessor passed 29 official Plugin Check static checks with zero errors and zero warnings; this is not a fresh 1.0.0 Plugin Check report. The predecessor's Firefox and WebKit playlist tests passed on retry; the intermittent causes were not confirmed. Additional manual compatibility, accessibility, hosting, performance and edge-case verification remain open. No independent license/provenance or security certification is claimed. Optional waveform and audible scratching capabilities depend on the source, browser and resource limits.

See the [user guide](https://github.com/eristavi/RoxyPlayer/blob/v1.0.0/docs/USER-GUIDE.md), [release readiness record](https://github.com/eristavi/RoxyPlayer/blob/v1.0.0/docs/RELEASE-CHECKLIST.md), [changelog](https://github.com/eristavi/RoxyPlayer/blob/v1.0.0/docs/CHANGELOG.md) and [security reporting guidance](https://github.com/eristavi/RoxyPlayer/blob/v1.0.0/SECURITY.md). The plugin is distributed under GPL-2.0-or-later with the original MIT notices retained. This is a GitHub release, not a WordPress.org directory listing.

Enjoy the music.

**Revaz Eristavi — DJ ROXY**
