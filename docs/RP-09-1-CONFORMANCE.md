# RP-09.1 — Source audit, cleanup and optimization (0.0.20)

Base: cff2c9fd49290a05a4bcddf388e89b5340383919. RP-08.7 v0.0.19 demo deployment completed successfully (run 49090441873, attempt 2). Owner authorized RP-09.1 as the first release-preparation batch. No redesign or new product features. Direct-demo-only policy remains in effect.

## Review and priorities

Reviewed the production file inventory and the relevant code paths for native registration/rendering, settings, block editor, playlists and transactional repository/writer, source resolution, media visibility, lifecycle/schema, independent-window protocol, legacy analysis, saved waveform reads, incremental and rolling workers, upload queue, optional CLI provider, and scoped CSS. Reviewed current versioned deployment wiring and prior conformance limits. This is a targeted source-level audit across subsystems, not an exhaustive security proof or a measured performance/compatibility assessment. Avoided speculative rewrites of approved transport, CSS, data contracts, decoder algorithms, or WordPress integration.

## Corrections

| Area | Finding and change |
| --- | --- |
| Waveform rendering | Appearance changes could recreate hundreds of SVG elements even if only CSS variables changed. Reuse geometry for the same peak-array reference and waveform style; update progress clip/playhead only when the fraction changes. Redraw when the peak data or style changes. |
| Artwork | An async image callback captured the prior metadata key; if metadata changed before loading completed, the same-source early return could leave fallback artwork visible. Rebind handlers for a changed key, retain the same image request, and handle completed success/error. |
| Scratch grain lifetime | Stopped voices previously depended on onended for disconnect, including failure paths. Disconnect and remove each owned source/gain immediately on stop, and clean up failed start. No change to grain synthesis, fade timing, rotation or volume. |
| Gesture and playback cleanup | Clear obsolete preparation text on release, prevent a released voice from attaching late PCM, release optional analysis and gesture on native error, and detach native media before revoking owned object URLs on disposal. |
| Metadata allocation | Bound unusually large text fields to a 16 KiB decoded-input prefix and limit ID3 frame traversal to 16,384. Local File metadata now uses the same bounded optional metadata queue as remote tag reads. Full-file legacy decoding retains its independently serialized admission. No normal metadata priority changes. |
| Metadata range integrity | Reject encoded range responses and compare available initial strong ETag or valid Last-Modified across subsequent reads, along with length. Discard inconsistent partial tags. Hosts without readable validators retain existing metadata fallback; this is not a content hash or DNS-rebinding guarantee. Explicitly abort timed request controllers when complete. |
| MP3 provider admission | One shared native MP3 MIME/attachment predicate for queue, manual generation and optional CLI input. Reject known non-MP3 local attachments before worker admission; manual waveform import and native playback for other supported audio remain unchanged. No FFmpeg dependency for ordinary hosting. |
| Queue DB reads and lease | Batch-prime native post and metadata caches only for each bounded candidate set without caching the mutable candidate query. Retry lease release at most three times only while the same token and user still own it, to handle a concurrent renewal. Do not clear a failure marker on normal save when a new pending marker is present. Existing source revision and concurrency caveats remain. |
| Playlist duplication | Verify the existing 2,000-track limit under the parent lock before copying; reject oversized legacy/corrupt playlists rather than copy an unbounded collection. No source media change. |
| Public waveform references | Avoid repeating the public readability check when the record already passed public visibility. Editor/private scope checks remain intact. |
| Versioning | Bump entrypoint, engine, changelog, module import versions and exact-version demo deployment configuration together. Preserve native module boundaries and existing package layout. |

## Preserved contracts

- Nine immutable design/approval references unchanged. CSS, markup structure, Gutenberg block JSON, design defaults, playlist schema, persistent waveform format, source revision semantics, independent window protocol and automatic/browser/optional CLI provider architecture remain intact. No new controls, asset dependencies, tables, options, cron, server service, media modifications, or release publication.
- The existing optional FFmpeg provider remains opt-in via WP-CLI. No server-side decoder or scheduler installed on btcy.eu. Maintain standard WordPress hosting as the baseline.
- Existing queue cadence and resource limits retained (except the added bounds on malformed ID3 metadata). The original legacy and experimental rolling scratch algorithms are not replaced. Do not claim arbitrary long-track scratching, guaranteed background processing or measured memory reductions.

## Remaining verification and known limitations

RP-09.2 must verify actual native audio, duration/seek, forward/reverse scratch, long-track rolling window timing, metadata/artwork, waveform import/generation/cancellation, native upload queue recovery and browser/CLI coordination, and independent-window transfer/close/autoplay behavior. Test unsupported hosts/codecs and actual CPU/memory/network use; optional browser and CLI decoder behavior remains unmeasured.

RP-09.3 must cover real responsive layouts, keyboard/touch, focus, contrast and browser matrix. RP-09.4 must cover fresh install/upgrade/uninstall, database errors and transactions, concurrency (including source replacement/import races and inaccessible first queue candidates), permissions, native integration, caching/CDNs, shared/managed hosting and multisite. Retain the existing restrictions rather than relax admission for unverified sources. RP-09.5 must verify distribution, licensing, documentation and reproducibility.

No CI, lint or automated acceptance tests were triggered under CI-WORKFLOW.md. Source inspection and Git-tree comparison are not functional validation. Native installer success is only evidence of the demo build/install/activation. Stable release remains separately authorized.
