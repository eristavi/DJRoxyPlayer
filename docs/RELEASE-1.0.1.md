# RoxyPlayer Lite v1.0.1 — MP3 song title correction

A small maintenance release to improve the default track names when adding audio from the WordPress Media Library.

## Fixed

- Display the embedded song title from native WordPress audio metadata by default, rather than the filename.
- Fall back to the filename when the embedded title is missing or blank.
- Preserve manually edited playlist titles. Existing automatic titles use the current embedded title when the playlist is reopened.

The fix uses metadata already extracted by WordPress. No additional audio downloads, media-file rewrites, database migrations, or design changes.

## Verification

The full automated quality, compatibility, browser and package verification gates apply to this release. New real tagged and tagless MP3 regression tests cover native media selection, saving and reopening playlists, filename fallback and manual overrides in Chromium, Firefox and WebKit. All nine jobs passed for the initial fix candidate in [CI run 49154817446](https://github.com/eristavi/RoxyPlayer/actions/runs/49154817446). Publication requires a fresh full acceptance and exact merged-package check for the release tree. This is not a new official Plugin Check scan or exhaustive manual compatibility certification.

## Update

Download **roxyplayer-lite-1.0.1.zip** from the release assets, not the repository Source code ZIP. The adjacent SHA-256 file verifies the package. Back up your WordPress site, then use the native Plugins > Add New Plugin > Upload Plugin replacement workflow. Requires WordPress 6.9+, PHP 8.3+ and InnoDB. Test in staging before upgrading.

All included features remain free, without advertising, upgrade nags or mandatory branding.

Created by Revaz Eristavi — DJ ROXY — for [DJROXY.com](https://djroxy.com/).

[Full changelog](https://github.com/eristavi/RoxyPlayer/blob/v1.0.1/docs/CHANGELOG.md) · [User guide](https://github.com/eristavi/RoxyPlayer/blob/v1.0.1/docs/USER-GUIDE.md)
