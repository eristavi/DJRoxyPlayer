# DJRoxy Player Lite — Changelog

## 1.1.3 — Release readiness maintenance

* Correct strict WordPress coding standards formatting in production PHP without changing application behavior.
* Isolate synthetic current-namespace metadata in the native legacy-migration fixture; explicitly prove conflicting legacy/current metadata is refused without replacing either record.
* Preserve legacy migration, playlist data, both waveform formats, existing blocks and uninstall safeguards.

## 1.1.2 — Legacy waveform validation

* Make strict Base64 decoding directly feed unsigned-byte unpacking and retain exact peak-count validation. Invalid input cannot produce a waveform. Existing hexadecimal and Base64 data remain readable; no schema or data changes.

## 1.1.1 — WordPress standards maintenance

* Correct the two reported non-Yoda comparisons in persisted waveform validation; preserve strict comparison semantics and both supported encodings.
* Retain the 72 individually documented database and legacy Base64 inspection exceptions. No database architecture, storage, migration, playback or styling changes. Fresh official Plugin Check and manual functional verification remain separate.

## 1.1.0 — Complete DJRoxy rebrand

* Rename the runtime plugin, namespace, text domain, public assets, blocks, REST routes and active tooling.
* Add a site-local, resumable legacy storage migration and hidden block aliases; support both waveform encodings.
* Preserve original design references, licenses, and historical release notes. See [migration instructions](REBRAND-MIGRATION.md).


## 1.0.11 — Manual inspection follow-up

* Add native WordPress object caching for playlist reads with generation-based invalidation on writes and schema removal.
* Replace batched track inserts with native per-row inserts while preserving SQL NULL handling.
* Generate playlist and waveform state hashes using JSON instead of PHP serialization.
* Encode stored waveform peaks as lowercase hexadecimal and use file-handle stat checks for local recordings.
* Compatibility note: existing Base64 waveform records are not accepted by the new hexadecimal reader; saved waveforms may need regeneration. Existing open editor revisions may require reloading after an update.
* Imported manual changes from the owner's ZIP; no CI tests or public release performed.

## 1.0.10 — Inspection follow-up

* Bind exact playlist deletion batches and verify affected-row counts before commit.
* Batch new tracks by row count and payload size, including partial batches.
* Verify the byte count of native temporary waveform uploads and reject non-regular recording paths.

## 1.0.9 — RP-QI-06 residual inspection remediation

* Read original scalar navigation inputs via an explicit validation schema while retaining capability enforcement and nonce-protected mutations.
* Consolidate the playlist manager's bounded page and indexed summaries into one query; share transaction lifecycle and avoid identical parent writes.
* Validate the fixed v1 compact waveform encoding without round-trip decoding or re-encoding.
* Keep the installed schema, stored waveform representation, original digest semantics and all three players unchanged. See [residual inspection remediation](RP-QI-06.md).

## 1.0.8 — RP-QI-04–05 inspection remediation

* Validate playlist and waveform JSON at their request boundaries, verify native temporary uploads, batch new track writes, and avoid redundant waveform option initialization. See [inspection remediation](RP-QI-04-05.md).

## 1.0.7 — RP-QI-01–03 inspection remediation

* Validate request method, identifiers, enums, URLs and opaque tokens at their point of acquisition without normalizing malformed values; retain exact structured JSON and upload validation.
* Use native script-tag printing and a narrow SVG allowlist; replace interpolated placeholder lists with fixed prepared SQL and checked argument counts.
* Combine live InnoDB engine verification and avoid duplicate complete-schema checks on installation; preserve transaction, lease, cache-invalidation and persistent data semantics.
* Preserve v1.0.6 directory compliance, all three players and original design. No CI tests, no public release. See [inspection remediation](RP-QI-01-03.md).

## 1.0.6 — RP-WP-02 directory review candidate

* Synchronize the submitted 1.0.5 source and retain its scratch preload implementation.
* Keep the automatic waveform runner silent on Dashboard and post editor screens. Show inline status and controls on media and RoxyPlayer screens only.
* Limit migration errors to RoxyPlayer screens and persist dismissed waveform failures across navigation in the same admin tab.
* Correct the WordPress.org contributor to `risi`. Preserve the name, slug, existing AJAX/REST security and player features.
* Local generated-contract, scoped-assets, JS syntax/import, isolated queue regression and package checks passed. Live WordPress, PHP lint and official Plugin Check remain pending; no deployment or GitHub Actions run requested.

## 1.0.5

* Preload a short vinyl scratch buffer for the selected track in one visible player when the browser supports MP3 decoding and the host serves verified byte ranges.

## 1.0.4

* Add a per-block checkbox to show or hide the status messages beneath the Pop-out Player launcher.

## 1.0.3

* Restore volume sliders in compact embedded players. Keep mute available in the iPhone and iPad pop-out and give the playlist more room by keeping the controls together.

## 1.0.2

* Improve pop-out volume on small screens with a larger slider on supported browsers, device-volume guidance where the browser blocks audio level changes, and a separate mute control.

## 1.0.1

* RP-13.2: resolve a native media track's default title from its embedded song title, not the attachment post title. Expose the stored title to the authorized native media picker; use the filename when no nonblank tag exists and preserve explicit overrides.
* Add real tagged and tagless MP3 regression fixtures, native picker/save/reopen coverage and current metadata precedence checks. No schema, media-file or approved design changes.

## 1.0.0

* First public GitHub release, authorized by the maintainer after full v0.0.39 CI and exact-package merge verification.
* Restored compatibility and three-browser CI, complete WordPress Coding Standards remediation, and versioned installable package with SHA-256 checksum.
* No change to approved visual design, database schema, audio algorithms, or free-without-compromise philosophy.
* Publication requires full CI and byte-identical merged package verification of the exact 1.0.0 source. See [release notes](RELEASE-1.0.0.md).

The following entries retain earlier development history; they are not public release announcements.

## 0.0.39
* RP-11.6: prepare the WordPress directory description, creator attribution, accurate requirements and tested WordPress version.
* Keep Lite complete and ad-free; clarify actual browser/resource limits, privacy, installation and data ownership. Preserve the full development history in the project changelog.
* Documentation and metadata only, with synchronized release and cache versions. No new runtime features, dependencies or schema changes.

## 0.0.38
* RP-11.5: prefix settings-template variables consistently and document both waveform status translation placeholders with native translator comments. Preserve markup, persisted option names, labels, escape functions, translations, layout and behavior.
* Targets thirteen variable-prefix warnings and two missing translator-comment errors. Fresh Plugin Check verification remains pending; no new dependencies or schema changes.

## 0.0.37
* RP-11.4.1: remove the server-side waveform worker integration from Lite and reserve the existing optional FFmpeg implementation for separate Pro development. No command-line provider is included or supported in this Lite version.
* Keep the browser generator, post-upload queue, manual imports, exact stored waveform/source revision format, playlist data, playback and design unchanged. No database migration or source media deletion.

## 0.0.36
* RP-11.4: retain live transaction, compare-and-swap, lease, queue and schema reads with individually documented cache exceptions. Reuse bounded native attachment cache warming in playlist views, invalidate request-local collection and external waveform caches on changes and bound external map reuse across sites.
* No persistent playlist cache, stale lock caching, schema migration or cache dependency. Targets 36 database/cache warnings; fresh scan and runtime verification pending.

## 0.0.35
* RP-11.3: move optional FFmpeg execution and native file/process streams to a separate, manually loaded WP-CLI companion outside the WordPress plugin distribution. Retain the same queue, signed ticket, verified file identity and bounded decoder pipeline.
* The WordPress plugin remains complete without the companion. Existing CLI operators must explicitly load the companion using WP-CLI --require. No automatic download, installation or activation. Browser generation, playback, stored data and design are unchanged.

## 0.0.34
* RP-11.2: move waveform POST and upload reads into the nonce-verified request handlers, use type-checked unslashed method and navigation values, and retain exact domain validation for IDs, URLs, signed tickets, leases and bounded JSON. Keep permission checks, upload validation, response codes, queue state and design unchanged.
* Targets the 29 input/nonce findings in the owner-provided v0.0.33 Plugin Check report. New scan and manual acceptance pending.

## 0.0.33
* RP-11.1.1: verify the dynamic batch-deletion placeholder count before preparing SQL and document the single-line static-analysis exception. Keep the exact parent-scoped deletion batches and atomic rollback behavior.
* The v0.0.32 Plugin Check export confirmed four SQL diagnostics cleared; the remaining dynamic count false positive is addressed, pending a fresh scan.

## 0.0.32
* RP-11.1: replace interpolated queue direction operators with literal prepared SQL and explicit arguments; supply generated batch-deletion placeholders with a single matching argument array. Preserve queue traversal, permission checks, transactions, data and design.
* Addresses the five SQL preparation/escaping findings in the owner-provided Plugin Check report; a fresh scan and runtime acceptance are pending.

## 0.0.31
* RP-10.7: defer the original bounded ID3 parser and off-screen miniature artwork, cache row references and displayed clock phrases, avoid redundant icon and text updates. Keep the full accessible playlist, smooth native playback and existing audio resource limits.
* Read bounded playback entries and their summary from one ordered SQL statement, skip exactly unchanged child rows under the existing transaction/revision lock, and batch removed-reference deletes. Optimize localized plural-count delivery for known public collections.
* Use one exact production-file manifest and verify the ZIP checksum at installation; remove obsolete inactive deployment verification/rollback code. Keep all existing design references, stylesheets, block metadata, schema and external dependency requirements unchanged.
* Final engineering source batch; actual browser/host performance and manual functional acceptance remain pending. No stable publication.

## 0.0.30
* RP-10.6: native gettext catalogue for player controls, accessible labels, statuses, scratch and pop-out feedback; shared message source generates the PHP catalogue and English fallback. WordPress locale and plural rules are authoritative.
* Replace classic admin/editor translation aliases with extractable literal gettext calls. Translate optional CLI output, preserve user metadata, use full localized formatting phrases, and separate internal state identifiers from displayed text.
* Categorize playback, authorization, request and unconfirmed save errors; avoid displaying arbitrary exception messages, retain existing recovery and native playback paths. Include required catalogue files in the package.
* No new language pack, setting, external translation service, CSS change, database migration or mandatory server dependency. Actual locale and error-path acceptance remains pending.

## 0.0.29
* RP-10.5: centralize shared semantic colors, spacing, typography, fixed radii, component dimensions and shadows in a development-time design-token source. Generate scoped tokens into the seven existing stylesheets and synchronize the existing light/dark palettes and pre-mount appearance.
* Remove only redundant overlapping CSS declarations and duplicate selectors. Preserve all original token values, per-instance appearance settings, native theme fallbacks, container/media query thresholds and accessibility overrides.
* No new stylesheet request, runtime build tool, external CSS framework, markup, settings, database migration or feature. Source-level equivalence reviewed; manual visual acceptance and actual CSS performance measurement remain pending.

## 0.0.28
* RP-10.4: separate player event bindings, rendering, transport, analysis, vinyl gestures, track normalization, launcher lifecycle, artwork and appearance into focused internal modules.
* Keep one mounted Player state owner and the existing mounting, editor and pop-out interfaces. Preserve shared playback coordination, lazy optional providers and disposal order.
* Reformat large HTML/SVG templates and presentation helpers without changing approved geometry or adding markup whitespace. Require new module dependencies in the installable package.
* No new features, settings, database migrations, third-party dependencies or required server services. Source refactoring only; manual functional and visual acceptance remains pending.

## 0.0.27
* RP-10.3: consolidate MPEG Layer III frame calculations, ID3 prefix layout and sample-rate definitions into one shared parser, retaining the separate legacy and strict streaming admission policies.
* Extract worker-safe URL, duration, signature and validator utilities. Share bounded response readers, exact byte-range validation, optional-work queues and request/promise timeout cleanup across optional audio analysis, saved waveform reads and workers.
* Keep native audio transport independent; preserve provider-specific validator rules, resource budgets, PCM/waveform algorithms, layouts and persistent formats. Reject inconsistent range response lengths uniformly and cancel rejected response bodies.
* No new settings, database migrations, third-party dependencies or required server services. Source refactoring only; manual audio and browser regression acceptance remains pending.

## 0.0.26
* RP-10.2: reject stale playlist editor saves with exact bounded snapshot revisions under the existing transaction lock. Add a request timeout and truthful uncertain-result recovery; no automatic retry.
* Rotate bounded pending and failed waveform candidate cursors in the existing site lease; preserve permissions and one automatic decoder owner per site.
* Coordinate short attachment waveform mutations through a site-local compare-and-swap write guard, recheck lease ownership and source state, and fence older generation tickets on removal and native media replacement. External generated saves also check the expected saved-record state in their existing CAS write.
* No database table migration, appearance changes or new server dependencies. Native media lifecycle is not a multi-operation transaction; concurrent runtime acceptance remains pending.

## 0.0.25
* RP-10.1: centralize shared appearance defaults and validation choices, playlist/media boundaries, waveform record/generation parameters, rolling-provider limits and release version in a generated configuration contract.
* Native PHP and browser validation remain independent. Existing settings, Gutenberg attributes, saved waveform records, visual design, cache invalidation, resource limits and optional-provider behavior are unchanged by intent.
* Generate PHP/JavaScript contract constants, plugin header, stable tag, module cache stamps and initial CSS fallback from one development-time source. Package building checks these generated source files match; no additional runtime dependency.
* Source refactoring only; manual acceptance remains pending.

## 0.0.24
* RP-09.5: public-facing product documentation, installation and troubleshooting guide, privacy and optional-provider explanations, licensing notices and release readiness checklist.
* Restrict the production ZIP to the explicit runtime layout, preserve readable source and original license notices, produce an SHA-256 checksum and avoid publishing incomplete archives. No runtime feature, design or database changes.
* Development build only. Manual verification and separate stable-release authorization remain outstanding.

## 0.0.23
* RP-09.4: source review and targeted native WordPress security, database and hosting hardening. Prevent incompatible schema writes to waveform storage and the automatic queue; preserve newer shared settings and opt-in uninstall protection.
* Enforce native capability checks inside playlist mutation services; reject invalid inserted IDs, guard schema inspection failures and avoid claiming confirmed rollback after an ambiguous database error.
* Validate multisite context switches, surface opted-in uninstall failures, and bound automatic lease renewal without accumulating expiry time. Reduce the risk of clearing newer pending-job recovery state during manual import or queue cleanup.
* No new schema, mandatory PHP extensions, server services, dependencies, UI or audio features. Existing shared-hosting baseline and optional local provider are preserved. Runtime verification remains pending.

## 0.0.22
* RP-09.3: scoped responsive, accessibility and browser compatibility corrections. Retain the approved compact/micro layout and provide conservative wrapping when CSS container queries are unavailable; keep playlist controls and rows reachable in exceptionally short pop-out windows.
* Improve keyboard focus and forced-colors waveform feedback, touch volume hit area, meaningful slider and playlist row labels, and reduced risk of repeated-key playback toggles. Respect the native audio volume state on devices that restrict programmatic volume changes.
* Recover pointer release outside the vinyl when pointer capture fails; release gesture-owned listeners and audio resources on interruption. Preserve the existing native player and optional decoder architecture.
* Document pending manual responsive, accessibility and browser checks; no runtime compliance certification.

## 0.0.21
* RP-09.2: audio-transport source review and targeted corrections for rapid play/pause requests, obsolete native events and playback promise failures; preserve play intent while buffering during playlist navigation and pop-out handover.
* Preserve intentional receiver seeks during handover and autoplay fallback, defer initial positioning when native duration is unavailable, and require a current native playing state before acknowledgment.
* Invalidate mismatched legacy waveform/PCM caches when native duration materially changes; validate decoded duration, release invalid scratch PCM and use the existing bounded rolling provider during the same eligible gesture if legacy scratch is rejected. No change to native playback, UI, codec requirements or persisted waveform format.
* Document the remaining manual playback, waveform, scratch and pop-out acceptance matrix. No runtime or performance certification.

## 0.0.20
* RP-09.1: source audit and targeted cleanup. Reuse unchanged waveform SVG geometry and skip unchanged progress writes; correct cover loading callbacks when metadata changes while artwork loads.
* Deterministically disconnect scratch grains on stop/failure, clear transient scratch preparation text on release, cancel optional work on native audio error, and detach audio before revoking owned media URLs.
* Share bounded local/remote metadata scheduling, bound unusual ID3 text/frame processing, and reject inconsistent optional range metadata when a source validator is available.
* Centralize MP3 generation admission for automatic/manual/CLI paths, batch-prime bounded queue candidates, retry same-owner lease release on heartbeat races, and enforce the existing track cap during playlist duplication. No new dependencies, schema, designs or public features.

## 0.0.19
* RP-08.7: experimental, gesture-triggered rolling scratch PCM windows for eligible same-origin MP3 recordings outside the legacy full-file scratch limits. No playback prefetch or required server capability.
* Strict byte ranges and strong stable ETags, bounded exact frame-chain indexing, continuous WebCodecs decoding with preroll, up to 12 seconds of PCM, and refill near the active window edge. Silent vinyl seeking remains available on unsupported sources, late positions outside the scan budget, decoder failures or cancellation.
* One active rolling worker per browser document; maximum 16 MiB requested per gesture, 16 windows, 20 seconds per request and 120 seconds per gesture. Legacy short-track scratching, native playback, existing waveform providers, storage, CSS and approved interfaces remain intact.

## 0.0.18
* RP-08.6: optional local waveform provider via explicitly invoked WP-CLI on 64-bit Linux. Requires a trusted locally installed FFmpeg executable and an authorized WordPress administrator; the browser generator remains the default.
* Shares the existing upload queue, per-site automatic lease, source-revision validation, 180-peak format and insert-only save. Processes at most one pending local MP3 per invocation; no web/cron execution, remote decoding, external request, temporary audio or mandatory dependency.
* Bounded streaming PCM, decoder time and duration limits, limited threads and error output, with local provider failure leaving pending work available for browser/manual recovery. No approved design, playback, schema or media change.

## 0.0.17
* RP-08.5.1: automatically queue new native Media Library MP3 uploads and recognized replacements after normal WordPress media processing. Upload and native playback remain independent of analysis.
* A small admin-only progress panel starts one automatic incremental browser job per site, with pause/resume, completion and manual recovery. Pending markers survive page closure and unfinished processing restarts when a compatible administrator returns to a supported admin screen.
* Reuse the RP-08.5 bounded MP3 worker and source-bound storage. No server audio decoding, scheduled task, retroactive bulk scan or automatic direct URL processing. Explicit manual imports and removal remain available; browser/host support and existing generation limits still apply.

## 0.0.16
* RP-08.5: administrator-requested incremental MP3 waveform generation and saving, with progress and cancellation on the existing Waveforms screen.
* A dedicated Web Worker validates complete MPEG Layer III frames in a bounded first pass, then uses a continuous WebCodecs decoder in the second pass. Accumulate real peaks, close each AudioData output and retain no full audio buffer.
* Initial generation-only limits: 1 GiB, eight hours, 30 minutes, one job per admin page, 4 MiB maximum range, and bounded decoder backlog. Two passes may transfer approximately twice the compressed audio size. Native playback and legacy scratch limits are unchanged.
* Source-revision tickets, native admin capability/nonce checks, stable byte-range validators and duration validation before saving. External URLs require CORS and strong ETag; local attachments need verifiable same-origin media. Manual import remains available for unsupported browsers or files.

## 0.0.15
* RP-08.4: native Waveforms administration screen with bounded JSON import, source selection, saved status and explicit removal; no audio upload or generation.
* Persist one versioned, quantized 180-peak record per local audio attachment. Bound external URL records to 128 per site with seven-day expiry and concurrency-safe updates.
* Reuse saved waveforms through a signed, permission-checked same-origin selected-track read; validate source revisions, record format and native playback duration. Private previews require the current editor and a REST nonce. No audio or decoded PCM is persisted.
* Saved peaks avoid automatic legacy full-file decoding; eligible audible scratching is prepared on explicit interaction. Unavailable saved data falls back to bounded legacy analysis or plain progress/silent jog. All three blocks and the independent window share this provider.
* Local attachment changes invalidate waveform records; external mutable URLs require explicit reimport/removal or expiry. Already-open or cached pages may require refresh; no guaranteed remote-content verification.

## 0.0.14
* RP-08.3: isolate optional legacy waveform and scratch analysis behind a lazy-loaded, bounded, cancellable provider. Native audio starts independently, without a live Web Audio context.
* Pre-admission PCM estimates, strict MP3/PCM WAV structure checks, fixed-rate offline decode, bounded waiting queues, and a single leased scratch cache. Unsupported or over-budget analysis retains native playback and plain seek/silent jog.
* No persistent waveform storage or incremental decoding yet. Actual browser memory usage is not guaranteed by the admission estimates.

## 0.0.13
* RP-08.2: intrinsic compact and micro layouts for narrow Single and Playlist embeds, including narrow desktop columns. The full independent window retains its approved layout.
* Automatically hide decorative artwork/labels and secondary controls, retain the original Play, waveform seek, timing, mute, pop-out and playlist navigation. No runtime layout logic or changes to playback state.

## 0.0.12
* RP-08.1: enable native additive multi-selection for playlist audio; keep Single Player, single-source Pop-out Player and artwork selection single-select.
* Remove both local audio loading controls, hidden file inputs and local-source event handlers from Settings. Retain the three interactive demo previews and independent-window preview.
* Make playlist name and description field borders, typography, spacing and focus styling consistent; use explicit text input types.

## 0.0.11
* RP-08: stricter playlist mutation IDs, POST/nonce/capability handling, schema and transactional table checks, consistent attachment permissions, and bounded request-local collection reuse.
* Hardened independent-window source identity, one-use transfer challenges and acknowledgment, site-specific named windows, and disposal of obsolete transport references.
* Shared bounded browser metadata parser across manager/player, artwork memory limits, lazy cover and off-screen audio loading, focus/contrast and keyboard improvements.
* Multisite uninstall respects each site's existing explicit deletion preference across the installation. No schema migration or change to default data retention.

## 0.0.10
* RP-07: native launcher-only Pop-out Player block, reusing the Single and Playlist source editors.
* Button text, size, independent radius, accent/custom color, artwork mode/size and alignment; separately inherited player appearance.
* Direct user-initiated independent-window opening, same-source focus, new-source handoff and autoplay fallback. Existing source-aware header and playback-only window retained.

## 0.0.9
* RP-06.2: identify the current playlist or single recording in the independent window header and its Settings preview, retaining the brand icon and existing playback behavior.

## 0.0.8
* RP-06.1: fix shared track-title contrast and isolate heading typography from website themes.
* Remove the independent pop-out window's local audio loader; retain website-to-window playback handoff and Settings preview audio selection.

## 0.0.7
* RP-06: native Playlist Player block, authenticated searchable playlist selector and live inherited collection summary.
* Independent playlist name, cover and default-shuffle controls; shared appearance inheritance and interactive editor/frontend engine.
* Safe unavailable-track handling, central playlist resolution, and playlist header display in the independent pop-out.

## 0.0.6
* RP-05: native Single Player Gutenberg block, shared live editor preview and dynamic frontend rendering.
* Media Library or direct URL sources, metadata and artwork overrides, native alignment, global appearance inheritance and independent pop-out playback.

## 0.0.5
* RP-04.1: responsive administration gutters, aligned native controls, full-width mobile playlist fields and compact track rows.
* Shared administration style tokens, asset version and repeated runtime limits.

## 0.0.4
* Native Settings Design Studio and three live shared-engine previews.
* Validated global appearance and per-property inheritance.
* Explicit opt-in uninstall data removal; default remains preservation.

## 0.0.3
* Shared audio engine and native media source integration.

## 0.0.2
* Native Playlist Manager and transactional playlist persistence.

## 0.0.1
* Initial foundation development build.
