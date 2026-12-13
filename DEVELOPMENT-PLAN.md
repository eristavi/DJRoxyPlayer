# RoxyPlayer Lite — Development plan

**Date:** 12 December 2026  
**Status:** RP-01 through RP-03 completed; RP-03 v0.0.3 deployed to btcy.eu (run 49028413519). RP-04 v0.0.4 deployed successfully (run 49029407755). RP-04.1 v0.0.5 deployed successfully (run 49030224082). RP-05 v0.0.6 deployed successfully (run 49033224473, attempt 3). RP-06 v0.0.7 deployed successfully (run 49034229565, attempt 2). RP-06.1 v0.0.8 deployed successfully (run 49035077962). RP-06.2 v0.0.9 deployed successfully (run 49035554853, attempt 3). RP-07 v0.0.10 deployed successfully (run 49036437691, attempt 2). RP-08 v0.0.11 was merged and built; all three demo upload attempts returned HTTP 403 (run 49037162109). The last confirmed active version is 0.0.10. RP-08.1 v0.0.12 corrected the owner-reported media selection, Settings and playlist input issues and deployed successfully (run 49038041010, attempt 2). RP-08.2 v0.0.13 added intrinsic compact/micro embedded layouts and deployed successfully (run 49080981603, attempt 4). RP-08.3 v0.0.14 implemented the owner-approved optional analysis isolation and resource protection batch and deployed successfully (run 49082923322, attempt 1). RP-08.4 v0.0.15 implements persistent waveform import, storage, selected-track reuse and invalidation after source-level audit of RP-08.3. Manual integration, accessibility and compatibility review remains outstanding.  
**Primary specification:** [WORDPRESS-HANDOVER.md](WORDPRESS-HANDOVER.md)  
**Original engine:** [HANDOVER.md](HANDOVER.md)

The batch identifiers and boundaries below are a proposed engineering sequence, not new product scope. Implement in dependency order, review each batch against its approved reference, and keep the original HTML files and logo unchanged. Start development at 0.0.1; record actual version changes in commits and changelog, reserving 1.0.0 for the first stable public release.

| Batch | Deliverable | Completion gate |
| --- | --- | --- |
| RP-01 — Foundation | Plugin skeleton, identity, native admin menu, shared core, database repositories, schema/version and lifecycle scaffolding, CI and demo deployment preflight | Fresh activation and reactivation work; two tables plus options; no loss of existing data; CI passes; demo authentication capability verified before deploy |
| RP-02 — Playlist Manager | Actual Playlists overview and editor, native media picker, CRUD/duplicate/delete, inline metadata and artwork, ordering, URL sources and duration handling | Approved two mockups matched; data persists; multiple sources and safe deletion verified |
| RP-03 — Shared engine | Reusable production player JS/CSS, audio-source adapter, metadata/fallback artwork, waveform/scratch, shared rendering and secure independent pop-out transport | Baseline regression checklist passes with actual audio and graceful unsupported analysis |
| RP-04 — Settings | Approved Design Studio integrated as Settings; global options, Save/Reset, per-property inheritance service, data management control | All approved defaults and appearance choices persist and resolve consistently; uninstall preference defaults off |
| RP-05 — Single Player block | Native Gutenberg insertion, source and metadata controls, approved preview, frontend single player | Single Player mockup fidelity, editor save/reload, source playback, inheritance, reset and pop-out transfer pass |
| RP-06 — Playlist Player block | Search/select saved playlist, inherited data, display controls, approved preview and frontend playlist | Playlist mockup fidelity; updates propagate; track editing remains manager-only; missing playlist is safe |
| RP-07 — Pop-out Player block | Single/playlist source, button/artwork launcher, corrected independent settings, named window reuse and standalone playback | Revised mockup fidelity; independent radius/settings tests, focus/replacement, autoplay fallback and opener-close tests pass |
| RP-08 — Integration and hardening | Security, performance, Multisite/lifecycle completion, theme compatibility, cross-browser/mobile testing and accessibility fixes | Full integration/regression suite passes; known limitations documented; no unrelated demo changes |
| RP-09 — Release preparation | Installable ZIP, release README/changelog, license/attribution, compatibility metadata and clean install/upgrade verification | Reproducible tested package, release candidate approved, no unsupported marketing claims; 1.0.0 only after stable acceptance |

## Batch execution contract

**Owner policy — 12 December 2026:** [Direct demo deployment](CI-WORKFLOW.md) supersedes all earlier CI, automated regression, evidence and acceptance prerequisites for development merges and btcy.eu demo updates. Preserve approved design, security, native architecture and data; fix issues through manual demo testing. No automated test suites are to be triggered during development.

1. Read the current specification and exact immutable design references. Implement only the approved batch using clean, scoped WordPress-native code.
2. Commit and merge without running CI or waiting for test/acceptance gates.
3. Build the installable versioned ZIP containing production plugin files only.
4. Install/update only RoxyPlayer Lite directly on btcy.eu using the existing authenticated native installer; report its version and activation result. No test suite, REST preflight or automated rollback.
5. Inspect the demo manually when requested and repair defects iteratively. Report limitations and do not claim unperformed tests passed.

The following historical verification matrix is reference material for manual review and any separately authorized release validation, not a prerequisite for a development merge or demo update.

## Reference verification matrix

| Category | Required checks |
| --- | --- |
| Database/lifecycle | Fresh install; correct custom prefix; idempotent activation; CRUD, order and duplication; failed save; migration retains IDs/data; deactivate/reactivate; default uninstall retains data; opt-in removal deletes only plugin-owned data; reinstall; per-site Multisite isolation and shared-data upgrade safety |
| Administration | Overview search/empty state; native audio/image modal; add/remove/reorder by mouse and keyboard; inline title/artist edits including cancel; custom artwork restore; multiple sources; URL edit and test; unknown duration; deletion confirmation; reopen saved playlists |
| Settings | All approved default values, live three previews, save/reload, reset; per-property overrides inherit independently; explicit false values preserved; global changes do not replace overrides; reset clears player overrides only |
| Audio | Authorized fixtures with embedded front cover, title/artist but no cover, no tags, long and short tracks, unsupported media; real waveform and scratch when eligible, silent jog/progress fallback, correct seek/volume/repeat/shuffle/advance |
| Remote media | Direct URL success, CORS-restricted audio still plays if supported, metadata unavailable, invalid/private URL probes rejected, bounded timeout, redirects, mixed content, unsupported codec, deleted attachment, manual overrides never lost |
| Gutenberg | Insert three block types; source selection; edit attributes; save/reload; native alignment; shared styles; multiple blocks on one page; playlist update visible without post edit; manager-only edits; missing playlist/attachment states |
| Pop-out | Button and artwork launcher modes; separate button/player corners; button settings hide and restore; player reset leaves launcher; same-source focus, new-source replace; paused/playing embedded transfer; source pauses only on confirmed receiving playback; manual fallback; popup blocked; opener closes; playlist scroll and responsive window |
| Security | Permission and nonce checks, CSRF, stored/reflected XSS, SQL injection, unsafe URL/SSRF protections, private media access, popup message origin and sender validation, no secrets exposed, no unexpected public mutations |
| Performance | No player assets on unrelated pages; scoped admin/editor assets; bounded decoding and memory; no unnecessary remote requests/schedules; no redundant playlist query loops; multiple player lifecycle and cleanup |
| Compatibility | Classic/block themes; supported WordPress/PHP/database matrix; keyboard, mouse, touch; Chromium/Firefox/WebKit and real devices where available; no claims beyond measured coverage |
| Release/demo | Exact merged commit/package, sanitized deployment result, installed version, existing playlists retained, unrelated plugins/site untouched, rollback path documented |

Use locally generated or authorized test audio; no copyrighted media is bundled with the plugin without permission. The mockups' silent examples do not qualify as real playback test evidence.

## Demo credentials and separate release requirements

The authorized demo is https://btcy.eu. RP-01 verified REST authentication using WP_WEBSITE, WP_USERNAME, WP_USER_PASSWORD and WP_USER_EMAIL; RP-02 verified the native ZIP installer using the separate WP_ADMIN_PASSWORD secret. Never expose secret values. Use the native ZIP installer directly for the demo. No separate REST preflight or CI gate. If credentials are unsuitable for the chosen supported mechanism, report the exact sanitized failure instead of retrying insecurely or altering authentication settings. Do not deploy other plugins.

The existing repository MIT license is preserved. The approved future plugin distribution target is GPL-2.0-or-later; verify correct notices and licensing for bundled code/assets before release. Do not replace the original license or remove its copyright notice in the consolidation.

RP-08 hardens the native three-block integration, media and database validation, Multisite scoping, shared metadata analysis, window transfer, and owned styles. See docs/RP-08-CONFORMANCE.md. RP-08.1 is an owner-directed corrective batch before RP-09, using native additive audio selection for playlist management, enforcing single source selection, demo-only Settings previews and consistent playlist text fields. See docs/RP-08-1-CONFORMANCE.md. RP-08.2 is an owner-approved CSS-only corrective layout batch, using the existing deck container with compact at 360px and micro below 240px. See docs/RP-08-2-CONFORMANCE.md. RP-08.3 introduces a bounded legacy analysis provider with pre-decode admission checks, native transport independence and a single leased scratch cache. See docs/RP-08-3-CONFORMANCE.md. RP-08.4 adds native waveform administration, compact attachment and bounded external records, signed permission-checked reads and source/duration invalidation while preserving the original native transport. See docs/RP-08-4-CONFORMANCE.md. The remaining approved audio improvement sequence is RP-08.5 — Incremental MP3 waveform generation; RP-08.6 — Optional offline/local server processing; RP-08.7 — Adaptive rolling-buffer scratching (optional/experimental for first release); then RP-09 — Release preparation and validation. Stable acceptance remains separately authorized. The receiver is playback-only: do not reintroduce a local file picker in the independent window (owner decision, 13 December 2026).
