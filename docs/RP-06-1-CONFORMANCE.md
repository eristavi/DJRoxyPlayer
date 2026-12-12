# RP-06.1 — Track title contrast and pop-out control cleanup (0.0.8)

Starting main: 83c3317362746750dab6dac5613bb275bbad5be8 (RP-06 v0.0.7, successful demo run 49034229565 attempt 2).

Owner instruction, 13 December 2026: fix the invisible dark Single Player song title, and remove the Load audio feature at the top of the independent pop-out player.

## Changes

- The shared track title is an h3. It had no explicit color, unlike the artist and kicker, and website heading styles could override the inherited player color. Bind the owned heading to the existing active player-text palette token with a narrowly scoped important declaration; retain the approved dark/light/auto palette, typography and responsive sizes. Neutralize external heading margins/padding within the owned track title. Playlist row titles also use the existing player-text token explicitly.
- Remove the independent receiver's Load audio button and hidden file input, associated event handlers and unused imports, and obsolete caption button CSS. The header retains branding. Empty receiver copy directs visitors to open a recording or playlist from the website.
- Keep the same-origin authenticated-by-message-protocol window handoff, source transfer, native playback, named-window reuse, and standalone playback after the opener closes. No changes to transport message validation, audio processing, playlist persistence, or Settings Studio local file selection. The receiver no longer accepts new locally selected files via its UI; existing authorized local demo files may still be transferred from Settings.
- Preserve the original immutable HTML mockups, handover/approval references and approved player architecture. The removal is an explicit subsequent owner decision, not a silent redesign. RP-07 must retain the playback-only receiver without reintroducing the removed feature.
- Synchronize versioned module references, plugin metadata, changelog, and the authorized deployment version/trigger. Update the existing receiver shell contract in the installer helper to reflect the removed controls.

## Verification

Source-level review only, under CI-WORKFLOW.md. No CI, automated regression or acceptance tests triggered. The native installer must confirm the new active version; manual visual verification of the user's page in dark/light/auto modes and live popup transfer remains outstanding. Next engineering milestone remains RP-07.
