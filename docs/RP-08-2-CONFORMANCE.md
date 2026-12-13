# RP-08.2 — Intrinsic responsive embeds (0.0.13)

Base: 9e1162442d71b446bfa72586e6645ed774012b66. RP-08.1 v0.0.12 was confirmed active by run 49038041010 attempt 2. Owner approved the responsive proposal after reproducing the issue by deliberately embedding a player at 45vw on mobile, and explicitly requested preservation of functionality.

## Layout contract

The existing named `roxyplayer-deck` CSS container drives the following new layout rules, regardless of viewport width. Thresholds refer to the deck's content-box width.

- Above 360px: the existing CSS remains unchanged. No new layout rule applies.
- 240–360px: hide the embedded main vinyl, mini records/collection cover, kicker, optional metadata format/status/branding, divider, and volume slider; keep track title (up to two lines), artist, original primary play/pause button, waveform seek, elapsed/duration, mute, jump/playlist previous and next, repeat, shuffle when applicable, and pop-out. Wrap control groups instead of clipping. Reduced waveform height is a cap on the selected global/block height, not a settings mutation.
- Below 240px: metadata occupies the whole header width; the existing primary button is centered on the next row before the waveform to preserve DOM and keyboard order. The waveform height is capped at 36px. In the single recording deck, omit the two ten-second jump controls and repeat from the micro presentation; native seek, play/pause, timing, mute, and pop-out remain. Playlist decks retain previous/next, shuffle and repeat and all selectable track rows; groups wrap as needed. Hide row numbers for more title space, and hide row durations only below 160px. The main timing display remains.
- An active scratch gesture or focused jog wheel remains visible on resizing into compact/micro (unless the existing artwork visibility setting already hides it). A focused volume/jump/repeat control is not hidden by the new presentation rule until focus leaves it. Normal controls return automatically when sufficient width is available. Full controls remain available through the independent window, subject to existing settings/browser restrictions.
- Apply only to direct embedded deck children of a RoxyPlayer engine root, including the Gutenberg and Settings embedded previews. The independent receiver, window preview and launcher-only block are excluded from the new rules. Live status/error messages remain accessible and wrap. No horizontal overflow should be needed at the demonstrated narrow widths; arbitrary near-zero widths are not a supported usable player size.

## Change boundary

Append scoped container queries to engine.css; leave all existing declarations and approved assets intact. Runtime JS changes are exclusively synchronized module import query-string versions. PHP changes are exclusively the engine/plugin version. No markup changes, new controls, additional player, layout scripts, settings, database tables, playlist data, event handlers, audio/seek/scratch code, message protocol, lifecycle or permission changes.

Implementation detail: micro primary play remains immediately after metadata, rather than visually moving it to the footer in the earlier illustrative proposal, to preserve the existing focus order and avoid changing the DOM. Playlist repeat/shuffle remain accessible in micro instead of removing useful playlist actions. A hidden vinyl cannot be used to scratch until the container widens or playback is moved to the independent window. The existing artwork preference remains authoritative.

## Verification and release

Source-level review and exact diff check only under CI-WORKFLOW.md. No CI, automated browser suite or live functional acceptance. Check widths around 360, 240 and 160px, including 45vw mobile and narrow desktop columns, both themes, both embedded blocks and their editor previews, playback during resize, keyboard focus, seek/mute/pop-out, playlist previous/next and row selection, scratch during resize, and unchanged receiver/launcher manually. No claim of actual browser or WCAG verification. Native installation of the intended version is separately verified by the authorized deployment-only workflow. No public release authorized. Next: RP-09 after owner review.
