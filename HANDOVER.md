# Roxy Player Lite — Technical handover

**Baseline:** 01  
**Approved:** 12 December 2026  
**Status:** Approved interactive HTML mockup  
**Repository:** [eristavi/RoxyPlayer](https://github.com/eristavi/RoxyPlayer)

## 1. Authoritative baseline

The canonical design and behavior reference is [roxy-player-base.html](roxy-player-base.html). This is an exact copy of the approved mockup, not a rewrite or a packaged product. Keep the approved baseline intact; make subsequent changes against a separately tracked revision and review behavior against this file.

| Property | Value |
| --- | --- |
| Source file | `roxy-player-base.html` |
| Size | 95,275 bytes |
| Lines | 662 |
| Encoding | UTF-8, LF line endings |
| SHA-256 | `9aacd678d23c3d773d74c6e77e4fd3bbe96facf953b3f2c6c83e17fd792efa06` |
| Git blob SHA | `5ebeb594bf62369c842bbdf1f4dabd2e3141246e` |

The repository contains this baseline, the README, this handover and the pre-existing license. No changes were made to the approved player source during repository import.

## 2. Running the mockup

Open the downloaded HTML in a current browser. No compilation, package installation, external libraries, fonts, assets, server-side code or network media service are required. For more predictable origin handling, serve the repository directory locally:

```sh
python3 -m http.server 8000
```

Open `http://localhost:8000/roxy-player-base.html`. Allow pop-ups for the test page if needed.

The Design Studio includes three visual examples: single track, playlist and independent pop-out preview, plus a shared appearance customizer. The initial demonstration tracks are intentionally silent and use simulated waveform/progress data. To exercise real playback, choose local audio using **Load audio** or **Load playlist**. The file input accepts common audio extensions; actual decoding and playback depend on the browser.

## 3. Approved interface and behaviors

### Single track and playlist

- Single-track player: vinyl artwork, track information, primary play/pause button, seekable waveform, elapsed and total time, ten-second jumps, volume and mute, repeat, pop-out action, and optional discreet credit.
- Playlist: same visual language, a collection header/count, selectable track rows with mini vinyl artwork, duration, current-track indicator, previous/next and shuffle. Loading a new selection replaces the corresponding player collection. Normal playlist completion advances to the next track where available; repeat loops the active track, and shuffle selects another track.
- Playback in one embedded player pauses the other embedded examples. The native audio element is the normal playback transport.
- Track rows maintain selection and play-state updates without rebuilding the list on each time update. The track waveform and controls follow the current track.

### Independent pop-out

- A standard named browser window (`RoxyPlayerWindow`), not a persistent bar within the website. The preview can switch between single and playlist layouts; the actual pop-out receives the selected source's layout.
- The pop-out has a larger, centered vinyl with track details and the play/pause control below it. The player, waveform and control bar remain visible; only the playlist scrolls. Its height-sensitive layout shrinks the artwork and uses a compact horizontal header at very short heights (390 px or below).
- The window requests minimal browser chrome, a 460 px initial width and a height bounded by available screen space. The browser may retain the address bar and other native controls. Theme-color metadata is set where supported.
- Transfer the active track/collection, current index, time, playing/paused state, volume, mute, loop, shuffle, waveform data, metadata artwork and appearance. File and cover Blob objects are transferred, not source-window object URL strings. The receiving window creates its own object URLs.
- If the original is playing, the receiver attempts playback automatically. The source continues until the receiving window signals actual playback. If autoplay is blocked, the original keeps playing and the pop-out offers a manual Play fallback at the latest synchronized position. A paused track is transferred paused.
- The receiver owns its audio and object URLs, so after a successful transfer the opener can be navigated or closed without intentionally stopping that audio. A single named pop-out is reused. Files can also be loaded directly in that window.

### Vinyl and scratch behavior

The vinyl is an inline SVG-based record with a circular center label. It rotates at one revolution per 2.8 seconds while playing. Pausing freezes the animation at its current phase rather than resetting it.

Press and hold the record with a pointer to pause playback. Turn clockwise for forward movement and counterclockwise for reverse movement. On eligible decoded files the scratch sound is synthesized from the recording's actual PCM samples, including reverse travel and short faded grains; there is no generic prerecorded scratch sound. Holding still is silent. Release seeks the audio to the new position and resumes only if the track was playing before the gesture. Pointer capture, cancellation and lost capture are handled. Keyboard Space toggles playback; arrow keys seek by 0.25 seconds (Shift: 5 seconds), and Home/End seek to the boundaries.

The record supports silent jog seeking even when audible scratch samples are not available. Mini vinyls are visual indicators; the main vinyl is the interactive jog wheel.

### Artwork and MP3 metadata

For a loaded local track, the order of preference is:

1. Embedded MP3 image, rendered as the circular center cover.
2. With no usable image, the supplied SVG vinyl with the embedded song title and, when present, artist centered together on the label.
3. With no metadata title, the default supplied ROXY SVG label.

The fallback is based on the provided vinyl artwork and uses the selected accent color with contrasting text. Metadata lines are wrapped, fitted to the circular label and truncated when necessary. The main and playlist miniature artwork follow the same precedence; a failed image load reverts to the fallback. The record and label rotate together. The local-file indicator is not printed on the spinning record.

The parser reads ID3v2.2, v2.3 and v2.4 title, artist and embedded picture frames (TT2/TIT2, TP1/TPE1, PIC/APIC); front cover is preferred. ID3v1's 128-byte footer can fill missing title/artist fields for MP3 files. Metadata is read from bounded slices, not through full audio decoding. Metadata titles and artists are used on the vinyl label; the main track heading and playlist rows retain their current local filename and local-audio labels. Demo records use their own illustrative artwork.

### Appearance customizer

| Setting | Approved choices/default |
| --- | --- |
| Theme | Dark (default), Light, Auto (system preference) |
| Accent | Gold `#F6CB49` (default), Coral, Blue, Mint, Lavender, custom color |
| Waveform style | Bars (default), Rounded, Line |
| Waveform height | 36–100 px, step 4, default 72 px |
| Corner style | Sharp 4 px, Soft 18 px (default), Round 28 px |
| Cover artwork | On by default; can be hidden |
| Roxy Player credit | Off by default; can be enabled |

Settings apply immediately to the previews and connected pop-out. Reset restores the defaults. CSS custom properties centralize player colors and geometry; the accent foreground and waveform accent are adapted for contrast. The page uses responsive layout rules, native controls, focus styling and ARIA attributes. The mockup does not persist settings across reloads or claim formal accessibility certification.

## 4. Source map and implementation

Everything is contained in the HTML document: head metadata, CSS, SVG symbols, Design Studio markup, pop-out markup and JavaScript. No build pipeline is needed.

| Area / symbols | Responsibility |
| --- | --- |
| CSS variables, layout and media queries | Player palette, sizes, responsive pop-out and scroll containment |
| `markup()`, `icon()`, `sample`, `demoPeaks()` | Shared controls and icons, initial silent demonstration data |
| `Player` | Native audio, current track, collection, render and event handling, seeking, controls, playback coordination |
| `decodeFile()`, `analyze()`, `prepareScratch()` | Serial Web Audio decode queue, peak generation and bounded scratch cache |
| `ScratchVoice`, `bindVinyl()`, `beginScratch()`, `moveScratch()`, `finishScratch()` | Pointer capture, angular motion, PCM resampling and gesture state |
| `readMP3Metadata()`, `parsePicture()`, `decodeTagText()` | Bounded local ID3 parsing and cover selection |
| `defaultVinylSVG`, `vinylTitleLines()`, `showFallback()`, `paintCover()` | Artwork precedence, SVG fallback, centered type and color |
| `fromFile()`, `releaseTrack()`, `dispose()` | Local File/Blob ownership, URL creation and cleanup |
| `appearance()`, `paintAppearance()`, `acceptAppearance()` | Theme state, CSS tokens and appearance synchronization |
| `snapshot()`, `restorePlayer()` | Serialize player state, rebuild recipient and restore position/settings |
| `openPopup()`, `transfer()`, `receiveTransfer()`, message handler | Window creation/reuse, transfer acknowledgment, playback handover and fallback |
| `tick()` / audio events | Time/progress display and simulated demo playback |

A local track record contains its File, local object URL, display title and artist, duration, format, artwork fields, optional metadata title/artist and peak data, and analysis flags. The scratch buffer is not serialized: the receiving player prepares eligible samples separately. A `Player` maintains the collection, index and playing state, transport, repeat/shuffle, scratch gesture and transfer state.

### Waveform and decode limits

Real waveforms are computed from decoded audio in 180 peak bins, sampling up to two channels and normalizing the peaks. The same decode queue avoids redundant in-flight decoding. Normal audio playback uses an HTML audio element and is independent of decoded waveform/scratch buffers. The current waveform analysis skips files over 35 MiB, non-finite durations or durations over 900 seconds (15 minutes). Unavailable waveforms use a plain seek/progress display rather than fabricated peaks.

Audible scratch eligibility requires a local file of at most 35 MiB and a finite positive duration of at most 360 seconds (6 minutes). Decoded PCM must fit a 128 MiB scratch memory limit. The current implementation keeps a single eligible decoded scratch buffer and prepares samples on metadata load/play. Decoding can take time, so first contact with the vinyl may initially provide silent seeking. This decoded-buffer limit is checked after decoding; it is not a guaranteed process-wide memory bound. Longer or unsupported recordings remain playable and seekable through the normal transport.

ID3 reading is bounded to a 16 MiB tag and 8 MiB embedded image. Unsupported, malformed, oversized or missing metadata falls back gracefully. Not all tag encodings, image formats or non-MP3 metadata schemes are covered.

### Pop-out transfer protocol

- `openPopup()` opens the named window synchronously from the click and attempts to bootstrap the self-contained document. A direct callable receiver is used when available; the dedicated `#roxy-popout` document and message handshake provide a fallback.
- `snapshot()` excludes window-owned URL strings. `restorePlayer()` creates receiving-window URLs and restores the collection, index, transport settings and position once metadata is ready.
- The receiver confirms receipt with `received`. The source supplies the current position through `activate` and `handover-position`. Playback attempts occur immediately when possible, on metadata readiness, and at bounded retry intervals.
- Transfer IDs distinguish handovers; the source pauses when the receiving player reports `playing`. `activation-blocked` leaves source audio active and enables the fallback. An ordinary unconfirmed handover has a 15-second timeout; a blocked autoplay handover has a five-minute timeout. Pending positions are synchronized every 250 ms; this is not a sample-accurate or guaranteed gapless audio transition.
- Hosted HTTP(S) pages use an exact target origin. Local-file pages may have opaque/browser-dependent origins, so the prototype uses a wildcard target there and validates the expected Window reference. File and cover data are processed locally; no upload endpoint is used.
- Pop-up blockers, transfer errors, source track changes, codec errors and blocked autoplay are handled through status messages. The user can load files directly in the pop-out when transfer is unavailable.

## 5. Verification and known limitations

The baseline was iteratively exercised in Chromium during mockup development, including local file/playlist loading, cover/title fallback, rotation and scratching, scrolling with long playlists, handover and opener closure. The user's direct testing confirmed the scratch feature, with an initial preparation delay, and identified the earlier playlist autoplay issue that motivated the final handover changes. Historical Chromium checks for the final handover were reported as passing; these are not a guarantee of identical behavior across all machines.

During repository import the original SHA-256 and Git blob were checked, the two inline scripts passed `node --check`, and the approved source was preserved. No new interactive cross-browser test suite was run as part of this import.

Current constraints:

- Autoplay, pop-up access and local `file://` origin behavior are browser-dependent. Automatic handover is best effort; manual Play fallback is deliberate. Direct downloaded-file browser testing was restricted in the earlier test environment.
- Playback can continue independently after successful transfer, but seamless, gapless handover is not guaranteed.
- Audible scratching depends on decoding, duration, size, memory, AudioContext state and pointer events; long tracks may have silent jog seeking or a simple progress display.
- Browser-supported audio formats vary; actual phone/tablet hardware behavior and broader Firefox/Safari coverage are not established.
- Demo audio is silent; appearance and loaded files exist only for the current browser session. This repository is a mockup, not a production-ready distribution.

## 6. Regression checklist

Use locally generated or authorized test audio, including a short MP3 with a front cover, one with title and artist but no image, an untagged MP3, and a longer audio file. Test from an HTTP origin and from a downloaded HTML file when available.

- [ ] Load a single track; play/pause, seek the waveform, jump ten seconds, adjust volume, mute and repeat.
- [ ] Load several tracks; select rows, previous/next, shuffle, repeat and automatic advance.
- [ ] Confirm real waveform on eligible audio and a functional seek display when analysis is unavailable.
- [ ] Verify image cover, centered metadata title/artist, ROXY fallback, miniature labels, long/Unicode titles and live accent updates.
- [ ] Hold the vinyl while playing; check pause-in-place, forward/reverse audible scratching, silence while held still and correct resume position. Repeat when already paused; release must leave it paused. Check long-file silent seeking.
- [ ] Transfer an actively playing single track and an actively playing playlist. Verify the selected track, position, state, volume, artwork and settings; the source must stop only after the pop-out begins.
- [ ] Transfer a paused player; confirm it stays paused. Exercise popup reuse, blocked autoplay fallback, latest-position synchronization, pop-up blocking, and direct loading in the pop-out.
- [ ] Close or navigate the original document after successful transfer; the receiving window should remain playable.
- [ ] Load a long playlist in the pop-out; scroll only its track list while the controls remain fixed. Resize the window and check the compact layout.
- [ ] Check dark/light/auto, accent swatches/custom color, waveform styles/heights, corners, artwork visibility, credit and reset; verify propagation to the pop-out.
- [ ] Repeat key checks with mouse, keyboard and touch, and note the browser/version and any restrictions.

This checklist describes the existing approved mockup's behavior and verification criteria. The baseline file is the reference for appearance and functionality.
