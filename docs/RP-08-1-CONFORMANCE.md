# RP-08.1 — Media selection, Settings and playlist fields (0.0.12)

Base: b59b4065f85bf691ccde5f02da8936b891fae0bc. Owner instructions, 13 December 2026: fix four reported defects before release preparation. The screenshot shows the playlist-name input with a heavy native border unlike the description textarea.

## Corrections

1. Playlist Manager: native wp.media Library frame uses `multiple: 'add'` for audio only. WordPress 6.9 core Attachment.toggleSelection treats the default boolean true as a reset on a plain selection click; the additive mode keeps selected attachments. Core reference: https://github.com/WordPress/wordpress-develop/blob/6.9/src/js/media/views/attachment.js and views/frame/select.js. The existing Add to Playlist action consumes the complete selection, preserving the existing duplicate avoidance and track count limit. Cover and track artwork remain single-select. No custom media modal, core patch or global media settings changes.
2. Single Player and single-source Pop-out Player: native Gutenberg MediaUpload remains explicitly `multiple: false`; its shared media callback rejects unexpected arrays or invalid IDs. Single track attributes remain scalar. The native Media Library may manage uploads independently of the block; only one attachment can be selected as its source. URL entry continues to accept one source.
3. Settings: remove Load audio, Load playlist, both hidden file inputs, the local source click/change handlers and obsolete imports/icon. Retain the three built-in silent demo previews, appearance changes, Save/Reset, and Open window. Update help text to accurately describe demo-only previews. No local audio picker is restored in the independent playback window.
4. Playlist fields: explicit type=text for playlist name and optional track title/artist, uniform scoped border/background, radius, spacing, placeholder and theme-aware focus for text, URL and description fields. Retain existing responsive admin typography and sizing. No change to unrelated WordPress controls or approved layout.

All locked designs and handovers remain unchanged; owner corrections supersede the corresponding historical mockup controls. No schema change, migration, new feature or data deletion. Version 0.0.12 is a corrective development build, not a public release. The installer may upgrade from 0.0.10 (last confirmed active) or 0.0.11 (previous merged build); all existing origin, authentication, archive, plugin identity and version guards remain. No automatic rollback or CI.

## Verification

Source-level review and versioned package installation only under CI-WORKFLOW.md. No automated test suites, lint, browser verification or live acceptance were executed. Manual checks remain: click several audio items without modifier keys, deselect one, add the selection in one action, save/reopen the playlist, ensure Single and single-source Pop-out select only one attachment, verify Settings has no local-file inputs and the preview modes still work, inspect playlist name/description idle and focused at desktop/mobile sizes. Confirm the installed version through the native installer. Do not equate installation with functional acceptance.

Next: RP-09, only after corrective demo review.
