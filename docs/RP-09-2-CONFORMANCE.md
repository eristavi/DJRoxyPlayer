# RP-09.2 — Audio transport, waveform, scratch and pop-out verification (0.0.21)

Base: 6054b06b610d7b468cac5904cca1e09e2b66d989. RP-09.1 v0.0.20 was installed successfully on btcy.eu (run 49093188561, attempt 1). Owner authorized the next development batch. The direct-demo-only policy in CI-WORKFLOW.md still applies.

## Scope and evidence

This batch comprises a source-level review of the native audio state machine, scratch lifetimes and cache validity, legacy and incremental waveform providers, saved waveform storage/read, upload job recovery, optional CLI provider, and same-origin independent-window transport. The corrections below are based on identifiable code paths, not reproduced runtime incidents. No interactive audio/browser session or FFmpeg execution was available for acceptance. Do not equate implementation, ZIP build, or demo installation with audible correctness. The manual matrix below remains open; it is an explicit release blocker, not a passed test report.

## Targeted corrections

| Area | Finding and correction |
| --- | --- |
| Rapid Play/Pause | Native play changes the paused state before playing and promise completion. Toggle can cancel an outstanding start; play revisions invalidate late promise failures/results after pause, source switch, error or a newer request. Ignore queued play/pause events that contradict the current native paused state. Require native readiness before sending a playing acknowledgment. |
| Playlist and handover intent | Preserve native play intent while buffering when switching tracks or opening a pop-out. A paused or ended native source remains paused; a launcher-only block still requests playback by design. The original playing event acknowledgment and native browser autoplay fallback remain. |
| Receiver manual positioning | A user could seek during the receiver's metadata load or autoplay-blocked state, then have the previous transfer position reapplied. Preserve intentional receiver positioning; use the last sender position for the first unedited manual Play, including a deferred initial seek when duration is unknown. Do not change protocol messages, named window reuse or independent-window ownership. |
| Legacy waveform/PCM | Material native-duration changes invalidate prior legacy peaks/PCM and optional analysis, allowing reevaluation of the source. Keep a saved waveform when it still passes its existing duration check. Reject a materially mismatched decoded duration before generating legacy peaks, and use the tighter 250 ms alignment bound for cached audible scratch PCM. No change to the original peak sampling geometry or persistent record format. |
| Scratch gesture recovery | If a still-active gesture cannot use legacy scratch because source admission/PCM alignment failed, attempt the existing eligible rolling-buffer path in the same gesture. Keep strict same-origin MP3, strong ETag, range and worker budgets. If invalid or unavailable, continue silent seeking. Release incompatible scratch audio when native duration changes, clamp the gesture position when finite, and ignore movement when the duration is unavailable. Use the actual PCM coverage interval, including its final sample interval, without synthetic padding. |
| User feedback | Clear the transient scratch preparation message when real in-window playback becomes available; keep fallback available. No new controls or visual design changes. |

The browser waveform worker's validated two-pass frame traversal, native upload queue and shared lease, stored waveform records and invalidation, manual import/removal, optional FFmpeg/WP-CLI provider, and eight-hour/1 GiB limits remain intact. No additional automatic download or server processing dependency. No new schema, options, UI, CSS or public feature. The experimental rolling provider still cannot promise immediate audible scratching at arbitrary positions in large files; a remote origin, range refusal, unsupported decoder, duration mismatch or exhausted scan budget may produce silent jog only.

## Manual acceptance matrix (all runtime cases pending)

Use the disposable btcy.eu demo with the exact installed version; use owner-approved or generated non-copyright test recordings only. Do not modify real playlists/media, credentials, other plugins, hosting security or server configuration. Record version, browser/OS, source format/size/duration, observed behavior and any browser-console or network errors, with sensitive data redacted. Repeat important cases on ordinary shared/managed hosting before release. No automated CI, lint or browser suite is authorized in this development batch.

| ID | Scenario | Expected observation | Status |
| --- | --- | --- | --- |
| A01 | Single player: short valid MP3 and PCM WAV, published and editor preview | Native play/pause, elapsed and total time, seek, skip, volume/mute and repeat correct; optional failure never prevents supported playback. | Pending |
| A02 | Slow connection, repeated Play/Pause, rapid track changes and A/B/A selection | Latest user intent wins; no stale error, duplicate playback, wrong-track duration or obsolete acknowledgment. | Pending |
| A03 | Playlist: first/last item, next/previous, missing item, shuffle, repeat and natural end | Preserve existing ordering/navigation and skip unavailable items; no unexpected restart or overlapping audio. | Pending |
| A04 | Artwork and text: ID3 with/without artwork, native artwork, explicit title/artist overrides, broken image | Correct override order and existing fallback; no repeated unnecessary tag reads. | Pending |
| W01 | Upload a small supported local MP3 through native Media Library | Durable pending job, true worker progress, saved compact waveform; native upload stays independent. | Pending |
| W02 | Long CBR and VBR MP3 (including over the old 35 MiB limit) on compatible range host | Incremental generator does not retain full decoded audio; real 180 peaks, duration validation, bounded two-pass transfer. Inspect memory/CPU/network, not assumptions. | Pending |
| W03 | Cancel manual generation; pause auto queue; navigate away and return; two admin tabs | No partial waveform saved; pending job survives or restarts; only one automatic owner per site. Existing explicit import wins. | Pending |
| W04 | Replacement/removal while pending or saving; signed saved read in each of the three players | Old source rejected; fresh waveform reused; invalid/expired record falls back without blocking transport. | Pending |
| W05 | Unsupported browser/codec, offloaded or external source, malformed file, missing 206 or validators | Fail closed with truthful fallback; no full-file fallback in incremental generator, no server audio downloads; manual import available. | Pending |
| W06 | Optional local CLI provider on a separately authorized 64-bit Linux site user with existing trusted FFmpeg | Exactly one queued local MP3, browser/CLI lease coordination, no existing record overwritten, no audio modification, controlled failure/cleanup. Do not install FFmpeg or configure a scheduler on the demo. | Pending; separately authorized environment required |
| S01 | Short admitted MP3/WAV, hold still, clockwise/counterclockwise motion, mute, release | Pause on hold, real forward/reverse audio when ready, no sound while still or muted, seek to final position; resume only if previously requested. | Pending |
| S02 | Long eligible MP3 near beginning, window edge and reverse refill | Decode bounded actual PCM, follow correct source time, stop grains outside coverage; silent jog on failure. Compare timing against native playback. | Pending |
| S03 | Long MP3 late seek or denied range, duration change, source swap, pointercancel, lost capture, pagehide and second player | No incorrect audio, stale PCM, continued worker/grains or unbounded transfer; native seeking/playback remains available. | Pending |
| P01 | Open pop-out while source is playing or buffering; allow autoplay | Preserve source, position and settings; pause embedded playback only after actual receiver playing acknowledgment. | Pending |
| P02 | Open pop-out from paused source, launcher-only block, autoplay rejection and manual Play | Paused embed stays paused; launcher attempts play; manual receiver seek is not overwritten; original playing audio remains until acknowledged. | Pending |
| P03 | Reopen same source, replace with different source, close opener/window, resume local playback | Existing named-window semantics; no opener dependency after completed handover, no duplicate playback; check delayed acknowledgment and cross-version existing popup cases. | Pending |
| R01 | Profile actual playback, legacy/saved waveform reuse, rolling scratch and manual/automatic generation | Record process memory, network transfer, CPU, timing and cleanup. Limits are engineering bounds, not measured device-wide guarantees. | Pending |

## Design lock and release disposition

All nine immutable reference blobs must match the approved versions. No change to markup or CSS, Gutenberg block definitions, WordPress-native data contracts, optional server-provider requirement, or independent pop-out protocol. No automated CI or acceptance gates executed. RP-09.3 is next for responsive design, accessibility and browser compatibility; the runtime evidence above must still be collected and defects fixed before v1.0.0. Stable public release remains separately authorized.
