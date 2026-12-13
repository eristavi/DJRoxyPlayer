# RP-10.3 — Shared JavaScript utilities, MP3 parsing and resource management (0.0.27)

Base: 3c3f4c1bf9b63f568180ad64e70d5b8a014beab3. RP-10.2 v0.0.26 was confirmed active on btcy.eu (run 49114859809, attempt 3). The owner authorized RP-10.3. Direct demo deployment only under CI-WORKFLOW.md; no design changes or stable release.

## Shared parsing

- mp3-layout.js is the authoritative MPEG-1, MPEG-2 and MPEG-2.5 Layer III frame-header and file-layout implementation. Remove the duplicate MPEG bitrate/rate tables and frame-length calculations from engine-analysis.js. Use shared sample rates, maximum strict frame length, matching-format checks, syncsafe integer reading and ID3 prefix/ID3v1 tail handling. The strict range-backed layout remains shared by the two workers. Full-file legacy scanning now calls the same underlying parser with its explicitly named compatibility policy.
- Retain the previous legacy full-file conditions: size-admitted buffer, minimum two complete frames, unchanged rate/channel consistency and duration/PCM bounds. The legacy native decoder previously did not pre-reject reserved emphasis, validate the ID3v2.4 footer bytes, require the same MPEG version, or apply the streaming tag/side-information limits; preserve the historical legacy policy and keep strict streaming checks intact. The pure parser has no audio, network, DOM or WordPress dependency. Metadata tag extraction, PCM WAV structural inspection and actual decoding remain separate responsibilities.
- The worker loops retain their distinct incremental frame-chain and on-demand seek/window algorithms, sample/time alignment and PCM limits. No change to peak quantization, scratch grains, rolling index strategy, stored peaks or format versions.

## Shared media utilities

- media-utils.js contains lightweight URL/probe restrictions, waveform duration tolerance, clamp, bounded ASCII signatures, syncsafe ID3 decoding, strong ETag validation and delay. Existing engine-media exports remain compatible. The incremental worker imports the lightweight utilities and configuration directly rather than loading the full metadata/scratch module.
- media-io.js contains bounded optional-work queue, parent-abort/timeout request lifetime, promise timeout, byte-range validation, response cancellation, bounded streamed byte/Blob readers. Each provider supplies its own size, time, credentials, validator and transfer policy. Stream readers cancel and release their owned lock even on failure. Request scopes abort and remove the parent listener in finally. Promise timeout does not pretend to cancel native decoder or AudioContext operations; callers still own cleanup. Legacy full-file native decoding retains its serial queue slot until it actually settles.
- The incremental worker retains 206 identity-coded ranges, 4 MiB range cap, strong ETag or matching local mtime/size, strong external validators, credentials only same-origin, no redirect, two-pass transfer and decoder budgets. The rolling worker retains same-origin-only ranges, 512 KiB range cap, strong ETag, If-Range, exact source length and the existing per-gesture transfer/request/time limits. Neither falls back to full-file retrieval. The metadata probe remains best-effort, allowing missing validators, but rejects inconsistent declared content length on exact ranges. Existing bounded metadata Blob handling and optional full-file legacy Blob handling remain. The saved-waveform reader uses a 4 KiB bound and five-second timeout with unchanged same-origin signed references and nonce rules.
- Live context resume calls remain within the original gesture; the two existing resume promise-timeout paths use the shared helper without changing the scratch gesture or native playback state machine. Worker flush deadlines now share the same promise timeout cleanup. Native audio and the existing silent/progress-only fallbacks remain separate from optional analysis. No shared global queue that would serialize unrelated providers.
- Classic WordPress admin scripts continue to use their existing explicit lifetimes and localized settings. Broad admin request/state consolidation, translations and player controller extraction are outside this batch.

## Preserved constraints

All nine approved reference blobs, CSS, block definitions, existing storage/schema, PHP runtime implementation (except version metadata), licenses, optional FFmpeg path and historical tests remain unchanged by intent. No new settings, external library, runtime config request, mandatory FFmpeg, server cron, or database migration. The two new modules and their parser/worker dependencies are required in the package manifest. Version/cache stamps follow the existing contract. No automatic CI, lint or browser/audio acceptance run.

The refactor removes duplicated MPEG header calculations and network body readers. It does not certify performance gains, actual MP3 decoder support, encoder timing or native browser memory limits. Resource caps remain application admission bounds. Aborting fetch or racing a native promise does not bound browser-internal allocations. Strict ranges still depend on host/CDN behavior and usable validators; no fallback relaxes those checks.

## Manual regression acceptance (pending)

| Area | Scenarios to verify on an authorized disposable installation |
| --- | --- |
| Parser | Short and long MPEG-1/2/2.5, CBR/VBR, mono/stereo, ID3v1/v2.2/v2.3/v2.4/footer, malformed/truncated frames, unsupported free-format/mixed rates; preserve legacy vs strict admission distinctions. |
| Metadata | Local file and remote tag read; large tag, malformed syncsafe size, artwork, missing/changed validator, denied/encoded/short/overlong range, inconsistent declared length. |
| Legacy analysis | Native MP3/WAV, duration mismatch, serialized decode while switching tracks, cancellation, scratch PCM borrow/release, no playback regression on optional failure. |
| Incremental provider | Real WebCodecs decode, equal duration and peak output on the same fixtures, 206 range boundaries, matching local mtime, strong ETag and CORS, changed source, timeout and queue cancellation. |
| Rolling scratch | Eligible real forward/reverse gestures, refill and cancel, same-origin strong validator, If-Range refusal, exhausted budgets, late window position, silent fallback and cleanup. |
| Saved waveforms | Existing v1 records, malformed/oversize responses, timeout/abort and editor/public permissions; no full audio download when a saved record exists. |
| Resources | Track changes, unmount/pagehide, overlapping work, failed network requests and delayed native promises; inspect released readers, workers and audio contexts; measure rather than infer actual CPU/memory. |
| Deployment | Native activation and cache-version imports including worker paths, ordinary shared hosting without FFmpeg, existing RP-10.2 queue/concurrency regressions. |

The previous 43 manual scenarios and nine concurrency cases remain open. No manual browser/audio evidence is claimed here; these are additional regression checks to incorporate into final acceptance. Next: RP-10.4 — player modularization and code readability.
