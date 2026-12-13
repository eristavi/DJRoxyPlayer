# RP-08.5 — Incremental MP3 waveform generation (0.0.16)

Base: 38c98effe3378cd300329a58e62ce82fa61ea74e. RP-08.4 v0.0.15 deployment succeeded (run 49083682619, attempt 2). Owner authorized RP-08.5. This batch uses the existing version-1 peak storage, signed reads and invalidation contract. No changes to the three player designs or playback transport.

## Operator workflow

RoxyPlayer > Waveforms: select one editable Media Library recording or an exact direct MP3 URL. Click Generate and save waveform. Show preparation, frame scan, decoding, saving and confirmation; progress and Cancel available during analysis. Only one job per admin page, selection/import/remove controls locked during work, worker terminated on cancel/navigation/failure, no partial peak save. Once the final save POST begins, Cancel is disabled because it cannot reliably undo an accepted request. Lost save response is explicitly unconfirmed; use Check saved waveform. Existing manual file/pasted JSON import is retained. No local audio picker is added to Settings or the receiver.

## Incremental provider

- Dedicated module Web Worker, created only by an explicit administrative action; require secure context, AudioDecoder, EncodedAudioChunk and runtime MP3 isConfigSupported. No visitor-side generation, background schedule, server-side decoder, added library or mandatory dependency.
- Use one sequential 4 MiB maximum HTTP Range response at a time; stream into an exact-size bounded Uint8Array, reject ignored Range/HTTP 200, incomplete or oversized responses, redirects, invalid Content-Range, inconsistent totals, or non-identity content encoding. No full response fallback. For Media Library: require verifiable local file under uploads and same-origin playback URL, compare HTTP length to actual local stat, compare Last-Modified to local mtime if provided; use a stable strong ETag or matching mtime. Direct URLs require a readable strong ETag on all responses, cross-origin CORS with exposed Content-Range and ETag, and no cross-origin credentials. Reuse shared optional probe URL restrictions; no server requests to media URLs. Literal address checks are not a DNS-rebinding guarantee. Hosts with misleading validators, remote replacement outside this run or same-size/same-timestamp rewrites are not guaranteed detectable; existing expiry/invalidation remains.
- Two bounded passes rather than assume byte offsets represent time or trust a VBR header. Skip bounded leading ID3v2 (including validated optional v2.4 footer) and terminal ID3v1. Parse complete MPEG-1/2/2.5 Layer III frame lengths, sample counts, consistent sample rate and channel count, allow changing bitrate and stereo channel modes, reject free-format, reserved or mixed format, malformed/truncated frames and unrecognized trailing data. Range boundaries reread at most a single incomplete frame, no unbounded resynchronization or full frame index. Other codecs and unusual MP3 layouts (including unsupported trailing APE tags) require manual import or future alternative processing.
- First pass counts complete frames and samples, then checks known WordPress duration. Second pass feeds each complete encoded frame with a sample-count-derived microsecond timestamp and duration into one continuously configured native decoder. MP3 frame chunks use type key per W3C codec registration; do not reset or flush between frames/ranges (preserve bit-reservoir history). Backpressure on both decodeQueueSize and submitted-but-not-returned samples, output callbacks verify decoded sample rate, channel count, frame count and timestamp continuity; reject incomplete or materially inconsistent output. Final flush only once; always close AudioData and decoder. Modest MP3 priming/padding tolerance is allowed; decoded duration is checked against frame count and native metadata. This is not a sample-accurate gapless playback implementation.
- Accumulate real per-channel absolute maximum amplitudes in an 8,192-bin Float32 histogram, using one reusable 16,384-sample Float32 copy buffer for each plane. Discard PCM immediately, combine overlapping fine bins into the existing 180-point normalized waveform, quantize to 8 bits, and return the decoded duration and validated format. Fine-bin boundary uncertainty is at most one fine bin; encoder delay/padding and decoder variation can shift timing slightly. Silent audio produces zero peaks; no synthetic amplitudes. Reject non-finite samples. Only the final compact result is passed to the admin page and saved via existing parse_import; no audio/PCM persisted or copied to WordPress.
- Technical references: https://www.w3.org/TR/2026/DNOTE-webcodecs-mp3-codec-registration-20260924/ ; https://www.w3.org/TR/webcodecs/ ; https://developer.mozilla.org/en-US/docs/Web/API/AudioData/copyTo ; https://developer.mozilla.org/en-US/docs/Web/API/AudioDecoder/flush . These support the API contract, not actual compatibility certification.

## Initial generation-only limits

| Resource | Bound |
| --- | --- |
| Compressed source | 1 GiB |
| Frame-count and decoded duration | 8 hours |
| Active jobs | One per admin document |
| Overall scan/decode watchdog | 30 minutes |
| Byte range | 4 MiB |
| Range timeout | 30 seconds |
| Total requested source bytes | At most 2 x size + 8 MiB, with bounded number of requests |
| Leading ID3 tag | 16 MiB (skipped, not retained) |
| Decoder control queue | 32 encoded frames |
| Submitted but not returned samples | 110,592 sample frames (approx. 2.5 seconds at 44.1 kHz) |
| Decoder stall/flush timeout | 15 seconds |
| One AudioData output | 16,384 sample frames, mono/stereo |
| Fixed histogram / reusable copy buffer | 32 KiB / 64 KiB |
| Saved peak payload | 180 bytes before base64/metadata |

Bounds apply to this optional generator, not audio playback, saved waveform import or native browser memory as a whole. Multiple tabs are independent; decoder/browser/network internal allocation, GC and actual processing speed remain unmeasured. Two passes can transfer approximately twice the audio size; 2-hour 320 kbps MP3 approximately 288 MB file / 576 MB analysis transfer (decimal). Size/time/network/CPU caps may prevent finishing a file within the nominal duration limit. Choosing a fixed resource ceiling is safer than promising unrestricted analysis on every device.

## Source and write authorization

- New native wp_ajax admin actions only: POST with existing page nonce and manage_options, plus edit_post/readable audio attachment permission where applicable. No unauthenticated handler or public write route. Source is resolved server-side; ticket HMAC binds site, current user, source type/identity, exact URL hash, local revision, known duration and 35-minute expiry. No raw file path or server credential is returned; the worker does not receive ticket or nonce. Recompute the source and verify ticket before saving; the existing attachment save additionally checks the expected revision just before writing. A changed local file causes rejection or subsequent stale-record invalidation. External source tickets bind exact normalized URL, not independent proof of content; stable HTTP validators are checked by the browser only. Trusted administrators already have manual import capability; this is not cryptographic proof that client-produced peaks represent the recording.
- Use the existing compact post meta or bounded external option and existing duration/shape/permission validation. A successful explicit generation replaces the prior source record; cancelled/failed analysis does not save. Concurrent authorized writes for the same source may replace one another; existing external map compare-and-swap prevents loss of unrelated records. Existing read route, invalidation, seven-day external expiry and default retention unchanged. Already-cached pages may need refresh.

## Verification and release

Only source review and native installer under CI-WORKFLOW.md. Existing player runtime changes are cache-busting version strings only; existing CSS, markup, block definitions, schema, playlist manager, native playback, legacy scratch and saved-waveform reader logic remain intact. No CI, lint, automated browser tests, actual audio decode or performance benchmarks, or live functional acceptance. Manual review remains: supported Chrome/Edge and other browsers with runtime MP3 decoder, unsupported browser, local and CORS URL ranges, missing/weak/changing ETag, CBR/VBR and MPEG versions, ID3 and gapless metadata, mono/stereo, corrupted frames, 3-minute and multi-hour recordings, output peak/timing comparison to a reference decoder, actual peak memory/CPU/bandwidth, cancellation and save response loss, revision change, invalid nonce/permissions, saved waveform visible on all three blocks, no playback regression, responsive design and independent window behavior. No release certification. Installation/activation is separate evidence only.

Next: RP-08.6 — Optional offline/local server processing provider. Keep native transport and RP-08.3 legacy protections independent.
