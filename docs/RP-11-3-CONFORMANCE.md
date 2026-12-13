# RP-11.3 — FFmpeg and filesystem compliance (v0.0.35)

> Historical batch. The separately distributed provider and its Lite integration were retired from Lite in v0.0.37 and preserved on the Pro foundation branch. See [RP-11.4.1](RP-11-4-1-CONFORMANCE.md). The following describes the previous architecture, not current Lite functionality.

Base: 42a1b162e7780c26e6729e9aa5e7f1860e408fa5. The owner supplied v0.0.34 Plugin Check scans with 9 errors and 49 warnings; all 29 RP-11.2 input/nonce warnings were cleared. Six errors are confined to the optional local processor's native process/file stream functions: proc_open, fopen, fread and three fclose calls.

## Distribution boundary

Plugin Check explicitly flags proc_open as forbidden, and the WP_Filesystem abstraction is not a substitute for nonblocking child-process pipes or an already verified open audio descriptor. See https://wordpress.org/plugins/plugin-check/ and https://developer.wordpress.org/plugins/wordpress-org/detailed-plugin-guidelines/. Rather than suppress the errors, wrap forbidden functions under alternate names, use a shell, or weaken descriptor verification, the actual processor is moved to a separate standalone WP-CLI command module, a distribution model described at https://make.wordpress.org/cli/handbook/guides/commands-cookbook/. The entire core installable source tree and exact inventory exclude the moved file; core does not load or download the companion. No automatic install, activation, update, upsell, subscription or service. The standalone ZIP is a separate build artifact, with source and license notices, not a plugin to upload into WordPress. WordPress.org manual review still determines acceptance.

## Source and compatibility

- Replace core open_local_input with CLI-only local_input_details (local provider API 1), retaining admin capability, source ticket, upload-root/MP3 admission and revision verification. Return only path/stat to a CLI caller after these checks; no AJAX/REST path or new endpoint. The companion performs the identical open/fstat regular-file device/inode/size/mtime/ctime checks before passing the open descriptor to FFmpeg.
- Move the existing provider class into extras/ffmpeg-cli under a distinct namespace; its direct argv decoder, restricted environment, bounded PCM histogram, error handling, lease renewal, and process cleanup are unchanged. Require API 1, the active compatible plugin, explicit authorized non-root 64-bit Linux CLI operator, existing trusted executable and process support. Browser/default generation, import, native playback, existing jobs and saved peaks do not depend on the companion.
- Existing CLI operators must manually obtain the separate module and add WP-CLI --require (or a trusted local configuration require path). Command name and remaining parameters are unchanged; no automatic installation or migration. No other user-facing functionality, styles, schema or limits altered. See [historical operator guide](https://github.com/eristavi/RoxyPlayer/blob/3e9bffaab28a07a27622d15f490dc73d0ddb3546/extras/ffmpeg-cli/README.md).

## Verification

Target 3 errors and 49 warnings in the next owner-run Plugin Check of the core package; no new suppressions. The exact core inventory is reduced by one file; the optional companion archive contains only its module, instructions and licenses. Deployment installs only RoxyPlayer Lite; does not execute FFmpeg or install the companion. Manual verification of no-companion operation, explicit --require with matching and incompatible core, permissions, path replacement/lease and source-ticket rejection, timeout/cleanup, short and long MP3 decoding and peak validity remains outstanding. No CI or automated acceptance, production deployment or stable publication.

## Owner-provided follow-up scan

The owner supplied the v0.0.35 Plugin Check report dated 13 December 2026 15:15:39. It contains 3 errors and 49 warnings, with all six FFmpeg/filesystem findings cleared and no new diagnostics. Separate CLI runtime acceptance and WordPress.org manual review remain outstanding.
