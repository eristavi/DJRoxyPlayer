# RoxyPlayer Lite — Development plan

**Date:** 12 December 2026  
**Status:** RP-01 and RP-02 accepted; RP-02 v0.0.2 deployed to btcy.eu. RP-03 is next.  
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

**Efficient CI:** Follow [CI-WORKFLOW.md](CI-WORKFLOW.md). Use draft PRs for the three-job development gate; mark ready for the complete acceptance matrix. After merge, verify the exact accepted tree and ZIP instead of repeating the full suite. Live deployment requires separate explicit authorization and verified promotion.

**Continuous code quality and optimization:** Section 7 of [WORDPRESS-NATIVE-STANDARD.md](WORDPRESS-NATIVE-STANDARD.md) applies from RP-01 onward. Every batch must deliver clean, maintainable, measured and appropriately optimized production code, preserve the design and native/isolated integration, and resolve applicable quality and material performance regressions before merge or deployment. RP-01 establishes the review, lint/static-analysis and performance-measurement foundation; later batches add relevant measurements as features become available.

**Asset isolation:** Apply the mandatory CSS/JavaScript non-interference rules in section 6 of [WORDPRESS-NATIVE-STANDARD.md](WORDPRESS-NATIVE-STANDARD.md). Generated and production assets must remain scoped, use unique names and native enqueue APIs, and pass applicable cross-plugin/theme coexistence checks before merge and deployment.

**Mandatory WordPress-native standard:** Follow [WORDPRESS-NATIVE-STANDARD.md](WORDPRESS-NATIVE-STANDARD.md) in every batch. Prefer official public core APIs and supported native inheritance, verify minimum-version compatibility, and preserve the design lock. Any conflict with an approved decision requires explicit prior owner approval.

**Mandatory design lock:** Read [DESIGN-LOCK.md](DESIGN-LOCK.md) before every batch. Approved visual, behavioral and architectural decisions are frozen; reference integrity and design conformance are mandatory merge and deployment gates. Any deviation requires explicit prior owner approval.

RP-01 must establish the WordPress-native API review checklist and coding-standard/compatibility CI foundation described in the native standard. RP-01 must implement the automated immutable-reference integrity gate. Every batch must include the applicable design-conformance evidence described in the lock, including visual and interaction regression checks for affected production UI. No merge or deployment with an unresolved design deviation.

1. Read the current specification, exact reference and previous batch results. Create a focused working branch from current main. Preserve source reference hashes.
2. Implement only that batch's scope; avoid unrelated refactors and changes to other projects. Add unit/integration and browser regressions for the changed behavior.
3. Run required CI. Diagnose and fix failures; do not hide failures by removing meaningful coverage or weakening assertions. Check WordPress 6.9 minimum and then-current supported versions, PHP 8.3 minimum and supported newer versions; test MySQL and MariaDB target environments. No PHP 7.4 or 8.2 requirement. Browser automation should cover Chromium, Firefox and WebKit; verify real Safari/iOS, Android and Edge where available, reporting actual coverage.
4. Merge after required checks pass and verify main's exact commit. Build a ZIP with one roxyplayer-lite plugin folder, correct version metadata, production files and notices; exclude design prototypes, tests and development tooling from runtime package unless required.
5. For deployment-capable batches, deploy the built artifact from the tested merged revision to btcy.eu only after authentication, host and authorization preflight. Use repository secrets and a trusted workflow; validate previous package and rollback approach. Do not expose credentials or run untrusted PR code with deployment secrets. If authentication or CI fails, stop and report the blocker; do not claim a successful deployment.
6. Verify installed plugin version, WordPress health and batch-specific functionality. Retain sanitized logs, relevant test evidence, commit/PR links, build artifact and deployment result. Update changelog/handover with actual changes, remaining limitations and next batch.

## Minimum verification matrix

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

## Demo credential and release gates

The authorized demo is https://btcy.eu. RP-01 verified REST authentication using WP_WEBSITE, WP_USERNAME, WP_USER_PASSWORD and WP_USER_EMAIL; RP-02 verified the native ZIP installer using the separate WP_ADMIN_PASSWORD secret. Never expose secret values. Verify both mechanisms before authorized installation. If credentials are unsuitable for the chosen supported mechanism, report the exact sanitized failure instead of retrying insecurely or altering authentication settings. Do not deploy other plugins.

The existing repository MIT license is preserved. The approved future plugin distribution target is GPL-2.0-or-later; verify correct notices and licensing for bundled code/assets before release. Do not replace the original license or remove its copyright notice in the consolidation.

The RP-01 foundation and RP-02 Playlist Manager have been accepted. Version 0.0.2 is active on the demo. **RP-03 is the next implementation batch.**
