=== RoxyPlayer Lite ===
Contributors: eristavi
Requires at least: 6.9
Requires PHP: 8.3
Stable tag: 0.0.23
License: GPL-2.0-or-later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Development build with native playlist management, a shared audio engine, global Settings Design Studio and the Single, Playlist and Pop-out Player Gutenberg blocks.

== Description ==

RP-01 provides site-scoped database tables, approved settings defaults, lifecycle handling and native menu registration. RP-02 adds playlist management, source selection, inline metadata, artwork, ordering, duplication and safe deletion. RP-03 adds the shared native audio engine, source adapter, waveform, scratch, artwork and independent pop-out transport. RP-04 adds global appearance settings, native Save/Reset flow, live Single, Playlist and Pop-out previews, sparse per-property inheritance, and the explicit uninstall data-deletion preference. RP-05 registers the native dynamic Single Player Gutenberg block with Media Library and direct URL sources, independent metadata and artwork overrides, native alignment, live preview and per-property settings inheritance. RP-06 adds the native dynamic Playlist Player Gutenberg block: searchable saved playlists, inherited cover and metadata, individual display controls and shared appearance overrides. Playlist contents remain exclusively managed in the Playlist Manager. RP-07 adds the native Pop-out Player Gutenberg block: a button or artwork launcher for a single recording or saved playlist, independent launcher styling, inherited player appearance, and named independent window playback. The launcher creates no embedded audio player.

Deactivation and default uninstall retain existing data. Media files are not deleted.

== Changelog ==

= 0.0.23 =
* RP-09.4: source review and targeted native WordPress security, database and hosting hardening. Prevent incompatible schema writes to waveform storage and the automatic queue; preserve newer shared settings and opt-in uninstall protection.
* Enforce native capability checks inside playlist mutation services; reject invalid inserted IDs, guard schema inspection failures and avoid claiming confirmed rollback after an ambiguous database error.
* Validate multisite context switches, surface opted-in uninstall failures, and bound automatic lease renewal without accumulating expiry time. Reduce the risk of clearing newer pending-job recovery state during manual import or queue cleanup.
* No new schema, mandatory PHP extensions, server services, dependencies, UI or audio features. Existing shared-hosting baseline and optional local provider are preserved. Runtime verification remains pending.

= 0.0.22 =
* RP-09.3: scoped responsive, accessibility and browser compatibility corrections. Retain the approved compact/micro layout and provide conservative wrapping when CSS container queries are unavailable; keep playlist controls and rows reachable in exceptionally short pop-out windows.
* Improve keyboard focus and forced-colors waveform feedback, touch volume hit area, meaningful slider and playlist row labels, and reduced risk of repeated-key playback toggles. Respect the native audio volume state on devices that restrict programmatic volume changes.
* Recover pointer release outside the vinyl when pointer capture fails; release gesture-owned listeners and audio resources on interruption. Preserve the existing native player and optional decoder architecture.
* Document pending manual responsive, accessibility and browser checks; no runtime compliance certification.

= 0.0.21 =
* RP-09.2: audio-transport source review and targeted corrections for rapid play/pause requests, obsolete native events and playback promise failures; preserve play intent while buffering during playlist navigation and pop-out handover.
* Preserve intentional receiver seeks during handover and autoplay fallback, defer initial positioning when native duration is unavailable, and require a current native playing state before acknowledgment.
* Invalidate mismatched legacy waveform/PCM caches when native duration materially changes; validate decoded duration, release invalid scratch PCM and use the existing bounded rolling provider during the same eligible gesture if legacy scratch is rejected. No change to native playback, UI, codec requirements or persisted waveform format.
* Document the remaining manual playback, waveform, scratch and pop-out acceptance matrix. No runtime or performance certification.

= 0.0.20 =
* RP-09.1: source audit and targeted cleanup. Reuse unchanged waveform SVG geometry and skip unchanged progress writes; correct cover loading callbacks when metadata changes while artwork loads.
* Deterministically disconnect scratch grains on stop/failure, clear transient scratch preparation text on release, cancel optional work on native audio error, and detach audio before revoking owned media URLs.
* Share bounded local/remote metadata scheduling, bound unusual ID3 text/frame processing, and reject inconsistent optional range metadata when a source validator is available.
* Centralize MP3 generation admission for automatic/manual/CLI paths, batch-prime bounded queue candidates, retry same-owner lease release on heartbeat races, and enforce the existing track cap during playlist duplication. No new dependencies, schema, designs or public features.

= 0.0.19 =
* RP-08.7: experimental, gesture-triggered rolling scratch PCM windows for eligible same-origin MP3 recordings outside the legacy full-file scratch limits. No playback prefetch or required server capability.
* Strict byte ranges and strong stable ETags, bounded exact frame-chain indexing, continuous WebCodecs decoding with preroll, up to 12 seconds of PCM, and refill near the active window edge. Silent vinyl seeking remains available on unsupported sources, late positions outside the scan budget, decoder failures or cancellation.
* One active rolling worker per browser document; maximum 16 MiB requested per gesture, 16 windows, 20 seconds per request and 120 seconds per gesture. Legacy short-track scratching, native playback, existing waveform providers, storage, CSS and approved interfaces remain intact.

= 0.0.18 =
* RP-08.6: optional local waveform provider via explicitly invoked WP-CLI on 64-bit Linux. Requires a trusted locally installed FFmpeg executable and an authorized WordPress administrator; the browser generator remains the default.
* Shares the existing upload queue, per-site automatic lease, source-revision validation, 180-peak format and insert-only save. Processes at most one pending local MP3 per invocation; no web/cron execution, remote decoding, external request, temporary audio or mandatory dependency.
* Bounded streaming PCM, decoder time and duration limits, limited threads and error output, with local provider failure leaving pending work available for browser/manual recovery. No approved design, playback, schema or media change.

= 0.0.17 =
* RP-08.5.1: automatically queue new native Media Library MP3 uploads and recognized replacements after normal WordPress media processing. Upload and native playback remain independent of analysis.
* A small admin-only progress panel starts one automatic incremental browser job per site, with pause/resume, completion and manual recovery. Pending markers survive page closure and unfinished processing restarts when a compatible administrator returns to a supported admin screen.
* Reuse the RP-08.5 bounded MP3 worker and source-bound storage. No server audio decoding, scheduled task, retroactive bulk scan or automatic direct URL processing. Explicit manual imports and removal remain available; browser/host support and existing generation limits still apply.

= 0.0.16 =
* RP-08.5: administrator-requested incremental MP3 waveform generation and saving, with progress and cancellation on the existing Waveforms screen.
* A dedicated Web Worker validates complete MPEG Layer III frames in a bounded first pass, then uses a continuous WebCodecs decoder in the second pass. Accumulate real peaks, close each AudioData output and retain no full audio buffer.
* Initial generation-only limits: 1 GiB, eight hours, 30 minutes, one job per admin page, 4 MiB maximum range, and bounded decoder backlog. Two passes may transfer approximately twice the compressed audio size. Native playback and legacy scratch limits are unchanged.
* Source-revision tickets, native admin capability/nonce checks, stable byte-range validators and duration validation before saving. External URLs require CORS and strong ETag; local attachments need verifiable same-origin media. Manual import remains available for unsupported browsers or files.

= 0.0.15 =
* RP-08.4: native Waveforms administration screen with bounded JSON import, source selection, saved status and explicit removal; no audio upload or generation.
* Persist one versioned, quantized 180-peak record per local audio attachment. Bound external URL records to 128 per site with seven-day expiry and concurrency-safe updates.
* Reuse saved waveforms through a signed, permission-checked same-origin selected-track read; validate source revisions, record format and native playback duration. Private previews require the current editor and a REST nonce. No audio or decoded PCM is persisted.
* Saved peaks avoid automatic legacy full-file decoding; eligible audible scratching is prepared on explicit interaction. Unavailable saved data falls back to bounded legacy analysis or plain progress/silent jog. All three blocks and the independent window share this provider.
* Local attachment changes invalidate waveform records; external mutable URLs require explicit reimport/removal or expiry. Already-open or cached pages may require refresh; no guaranteed remote-content verification.

= 0.0.14 =
* RP-08.3: isolate optional legacy waveform and scratch analysis behind a lazy-loaded, bounded, cancellable provider. Native audio starts independently, without a live Web Audio context.
* Pre-admission PCM estimates, strict MP3/PCM WAV structure checks, fixed-rate offline decode, bounded waiting queues, and a single leased scratch cache. Unsupported or over-budget analysis retains native playback and plain seek/silent jog.
* No persistent waveform storage or incremental decoding yet. Actual browser memory usage is not guaranteed by the admission estimates.

= 0.0.13 =
* RP-08.2: intrinsic compact and micro layouts for narrow Single and Playlist embeds, including narrow desktop columns. The full independent window retains its approved layout.
* Automatically hide decorative artwork/labels and secondary controls, retain the original Play, waveform seek, timing, mute, pop-out and playlist navigation. No runtime layout logic or changes to playback state.

= 0.0.12 =
* RP-08.1: enable native additive multi-selection for playlist audio; keep Single Player, single-source Pop-out Player and artwork selection single-select.
* Remove both local audio loading controls, hidden file inputs and local-source event handlers from Settings. Retain the three interactive demo previews and independent-window preview.
* Make playlist name and description field borders, typography, spacing and focus styling consistent; use explicit text input types.

= 0.0.11 =
* RP-08: stricter playlist mutation IDs, POST/nonce/capability handling, schema and transactional table checks, consistent attachment permissions, and bounded request-local collection reuse.
* Hardened independent-window source identity, one-use transfer challenges and acknowledgment, site-specific named windows, and disposal of obsolete transport references.
* Shared bounded browser metadata parser across manager/player, artwork memory limits, lazy cover and off-screen audio loading, focus/contrast and keyboard improvements.
* Multisite uninstall respects each site's existing explicit deletion preference across the installation. No schema migration or change to default data retention.

= 0.0.10 =
* RP-07: native launcher-only Pop-out Player block, reusing the Single and Playlist source editors.
* Button text, size, independent radius, accent/custom color, artwork mode/size and alignment; separately inherited player appearance.
* Direct user-initiated independent-window opening, same-source focus, new-source handoff and autoplay fallback. Existing source-aware header and playback-only window retained.

= 0.0.9 =
* RP-06.2: identify the current playlist or single recording in the independent window header and its Settings preview, retaining the brand icon and existing playback behavior.

= 0.0.8 =
* RP-06.1: fix shared track-title contrast and isolate heading typography from website themes.
* Remove the independent pop-out window's local audio loader; retain website-to-window playback handoff and Settings preview audio selection.

= 0.0.7 =
* RP-06: native Playlist Player block, authenticated searchable playlist selector and live inherited collection summary.
* Independent playlist name, cover and default-shuffle controls; shared appearance inheritance and interactive editor/frontend engine.
* Safe unavailable-track handling, central playlist resolution, and playlist header display in the independent pop-out.

= 0.0.6 =
* RP-05: native Single Player Gutenberg block, shared live editor preview and dynamic frontend rendering.
* Media Library or direct URL sources, metadata and artwork overrides, native alignment, global appearance inheritance and independent pop-out playback.

= 0.0.5 =
* RP-04.1: responsive administration gutters, aligned native controls, full-width mobile playlist fields and compact track rows.
* Shared administration style tokens, asset version and repeated runtime limits.

= 0.0.4 =
* Native Settings Design Studio and three live shared-engine previews.
* Validated global appearance and per-property inheritance.
* Explicit opt-in uninstall data removal; default remains preservation.

= 0.0.3 =
* Shared audio engine and native media source integration.

= 0.0.2 =
* Native Playlist Manager and transactional playlist persistence.

= 0.0.1 =
* Initial foundation development build.
