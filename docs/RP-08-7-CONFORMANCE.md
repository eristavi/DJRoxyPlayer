# RP-08.7 — Adaptive rolling-buffer scratching (0.0.19)

Base: 53c8946baf701be2ac8159f13271d808f99a2dc0. RP-08.6 v0.0.18 was installed successfully on btcy.eu (run 49088700427). Owner authorized the next development batch. The optional FFmpeg/WP-CLI waveform provider remains optional and unchanged; browser waveform generation remains the default. Rolling scratch needs neither FFmpeg nor a new server capability.

## Scope and fallback

This is an experimental browser-only enhancement for eligible same-origin MP3 recordings excluded from legacy full-file scratch by the existing duration, file-size, memory admission or previous legacy-analysis outcome. No new UI, settings, dependencies, storage format, database schema, server endpoint, schedule, or player appearance. A short track admitted by the original legacy provider still uses the original scratch path, full-file safety checks and voice. The existing native HTML audio remains authoritative for position, pause/resume, volume, mute and playback. The vinyl rotation, pointer geometry, gesture duration and position calculation remain unchanged. The rolling provider is loaded only during a genuine vinyl gesture; never during normal playback, embed rendering, metadata probes or playlist loading. The existing context resumes from the trusted pointer event, and all optional operations are cancellable independently of native playback.

A secure browser with module workers and a runtime-supported WebCodecs MP3 AudioDecoder is required. Initial experimental admission is same-origin HTTP(S) MP3 identified by extension or MP3 metadata format, native known finite duration no more than eight hours, and strict 206 byte ranges with strong ETag and stable total size. No redirects, weak ETags, compressed byte responses, full-body fallback, guessed byte offsets, cross-origin probes, local File sources, demo audio or non-MP3 formats. Unsupported files/browsers/hosting, stale or malformed responses, unsupported MP3 layouts, decoder errors, timeout or budget exhaustion leave the existing silent vinyl seek available. Native playback remains independent.

## Frame positioning and rolling windows

- Extract the exact existing MP3 frame/header and ID3/terminal-tag layout validation from the RP-08.5 administrative worker into a shared pure module. No changes to that worker's frame-chain traversal, range reader, waveform algorithm or storage. The new visitor worker has its own smaller budgeted range reader. It only requests the same-origin audio resource selected by the player and accepts a consistent strong ETag across responses, with If-Range after initial validation.
- Never infer VBR position from average bitrate or unvalidated sync bytes. Begin at a validated frame boundary after the bounded ID3 layout; walk actual MPEG Layer III frame lengths and sample counts. Retain at most one sparse checkpoint per 15-second interval and the furthest validated frame boundary, only in the gesture worker. Reuse those checkpoints for subsequent windows in that gesture. No persistent index, speculative scanning of the whole recording, network activity before user interaction or unbounded sync search.
- Center a window of at most 12 seconds around the requested position, adjusted at the beginning/end. Seek to an exact preceding frame with approximately two seconds of decoder preroll to rebuild MP3 history. Continuously feed frames to one native AudioDecoder for the window, bound encoded queue and not-yet-delivered samples, reject inconsistent output timestamps/rate/channels/nonfinite samples, and close every AudioData and decoder. Copy only real PCM that overlaps the requested window. No synthesized missing audio, full-track decode, PCM uploads or persisted PCM. MP3 encoder delay/padding and decoder/reservoir behavior can affect alignment; this is not sample-accurate or certified gapless. If initial preroll cannot be decoded cleanly or native duration differs materially when EOF is reached, fail closed. Stable ETag applies to the optional reads, not proof of byte identity with the earlier native media response. Already loaded range bytes/window are short lived.
- Transfer channel arrays to the existing ScratchVoice via its buffer-reader interface, without a second full AudioBuffer copy. The same voice handles forward/reverse grains and native volume/mute. Play only when the complete movement interval is covered by the current window; never clamp into unrelated PCM or replay a missed gesture. Recenter before the current window edge in the direction of travel (two seconds of headroom), one pending request at a time, at least one second between requested positions, at most 16 windows. Keep the prior valid window during refill; a new validated window replaces it. Outside coverage, stop grains and keep silent jog until data is ready. Track change, player pause/release, disposal, source duration change, worker failure or watchdog terminates the worker and discards the PCM. No new controls or global handlers.

## Conservative resource limits

| Resource | Bound |
| --- | --- |
| Source size admitted | 1 GiB |
| Source duration admitted | 8 hours |
| Retained current PCM window | 12 seconds, at most 4,608,000 bytes for 48 kHz stereo float32 |
| Compressed range | 512 KiB |
| Requested compressed bytes | 16 MiB per gesture (including initial layout and refills) |
| Requests | 96 per gesture |
| Frame-index checkpoints | At most 1,921 buckets plus furthest boundary |
| Decoder windows | 16 per gesture |
| Request watchdog | 20 seconds on main; 18 seconds in worker |
| Range timeout | 5 seconds |
| Gesture worker watchdog | 120 seconds |
| Decoder control queue | 32 encoded frames |
| Decoder output block | 16,384 samples/channel |
| Simultaneous rolling workers | One per browser document |

The old window and new window may temporarily coexist during refill; native decoder/browser buffers, GC and the independently bounded legacy analysis are not covered by the PCM window size. A slow or suspended browser may terminate work later than nominal wall time. These are engineering limits, not measured browser-wide memory or CPU guarantees.

**Important limitation:** The first request at a far position needs an exact frame-chain scan from the start unless a checkpoint is already available in that gesture. A 320 kbps MP3 can consume 16 MiB in roughly seven minutes of source timeline, less after range overhead and window reads. Far positions on long recordings can therefore remain silent even on supported hosts. This deliberately favors correctness and visitor bandwidth over guessing. No claim of audible scratching at arbitrary times or for every long file. A separately designed, persistent sparse seek index could improve that later; it is not introduced here.

## Design and verification

All nine immutable reference blobs match the approved Git hashes. No changes to CSS, player markup, popup protocol, Gutenberg block definitions, admin appearance, playlist management, DB schema, waveform record contract or the optional local processor. Player JS changes are confined to gesture dispatch, rolling-window coverage, cleanup, source-duration invalidation and asset versioning. The existing administrative MP3 parser was extracted without changing frame/layout checks. Source review and exact Git tree comparison only under CI-WORKFLOW.md. No automated CI, lint, live MP3 decoding, browser acceptance, resource benchmark or release certification performed. Demo installation alone does not establish correct audible output.

Manual review remains: valid CBR/VBR MP3 near the beginning and after seeking; late-position budget fallback; forward/backward gestures, hold-still, pause/resume, volume/mute, rolling refill, stale source, unsupported codecs/browsers, corrupt/partial frames, failed ranges, hidden tabs, pointer cancellation and multiple players/pop-out, existing short-track PCM scratch and waveform creation, mobile visual behavior, memory/CPU/network measurement and source timing comparison. Validate both waveform providers after shared parser extraction before release.

Next: RP-09 — Release preparation and validation. Stable public release remains separately authorized.
