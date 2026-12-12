# Roxy Player

**Roxy Player Lite — Baseline 01 (12 December 2026)**

A self-contained, interactive HTML audio-player mockup with a single-track player, playlist player, and independent browser pop-out. Its visual identity is built around a rotating SVG vinyl record with interactive scratching.

## Try the mockup

1. Download [roxy-player-base.html](roxy-player-base.html) (use GitHub's raw/download control).
2. Open it in a modern desktop browser, or serve the repository over HTTP.
3. Choose **Load audio** or **Load playlist** and select local audio files.
4. Use the vinyl, waveform, playback controls and appearance customizer. Click the pop-out icon to transfer the active player to its own window.

The example tracks are silent visual demonstrations. Select actual audio files to hear music. Files remain on your device.

For a local HTTP test, run `python3 -m http.server 8000` from the repository root and open `http://localhost:8000/roxy-player-base.html`. No dependencies, build step or installation are required.

## Included in this baseline

- Single-track and playlist playback with native browser audio.
- Seekable waveform, progress, volume, mute, repeat, track navigation and playlist shuffle.
- Rotating vinyl, hold-to-pause, forward/reverse scratching and metadata-based cover art.
- Independent pop-out with large centered vinyl, fixed player controls and an independently scrolling playlist.
- Dark/light/automatic themes, custom accent colors, waveform styles and sizes, corner styles, optional artwork and player credit.

This is the approved interactive mockup, not a production release. Browser codec support, autoplay rules and audio-decoding limits apply.

Read [HANDOVER.md](HANDOVER.md) for the approved behavior, source structure, current limitations and regression checklist.

The existing repository [LICENSE](LICENSE) is retained.
