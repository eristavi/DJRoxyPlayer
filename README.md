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

## WordPress plugin — approved design

All six WordPress architectural decisions have been approved. The repository contains the locked design references and the installable WordPress plugin in plugin/roxyplayer-lite.

- [WordPress development handover](WORDPRESS-HANDOVER.md) — consolidated approved architecture, data contract, administration, blocks, lifecycle and demo deployment requirements.
- [Development plan](DEVELOPMENT-PLAN.md) — proposed implementation batches and verification gates.
- [Gutenberg design approvals](GUTENBERG-DESIGN.md) — exact approved block designs.
- [Playlists overview](roxy-playlists.html) and [playlist editor](roxy-playlist-editor.html) — approved interactive administration references.
- [Single Player block](roxy-gutenberg-single-player.html), [Playlist Player block](roxy-gutenberg-playlist-player.html), [revised Pop-out Player block](roxy-gutenberg-popout-player-revised.html) — approved Gutenberg references.
- [Original yellow vinyl logo](Vynil%20Yellow.svg) — official branding.

The original Baseline 01 also defines the approved global Settings Design Studio. All seven source assets and the original technical handover are preserved unchanged. The designated demo website is btcy.eu. RP-03 v0.0.3 was installed successfully; RP-04 v0.0.4 added the native Settings Design Studio and was installed successfully. RP-04.1 v0.0.5 addressed responsive administration and was deployed successfully. RP-05 v0.0.6 implemented the native Single Player Gutenberg block and was deployed successfully. RP-06 v0.0.7 implemented the native Playlist Player block and was deployed successfully. RP-06.1 v0.0.8 fixed track-title contrast and removed the receiver's Load audio control, and was deployed successfully. RP-06.2 v0.0.9 made the independent window header display the selected playlist name (or single track title) and was deployed successfully. RP-07 v0.0.10 completed the three-block implementation and was deployed successfully. RP-08 v0.0.11 hardens the integration, permission checks, media processing and pop-out transport; manual compatibility and functional review remains pending. The 0.0.11 demo installation was blocked by HTTP 403. RP-08.1 v0.0.12 corrected playlist multi-selection, single-source selection, removed local-file loaders from Settings and normalized playlist input fields; deployed successfully. RP-08.2 v0.0.13 added intrinsic compact/micro layouts and deployed successfully. RP-08.3 v0.0.14 isolated legacy optional analysis and deployed successfully. RP-08.4 v0.0.15 added Waveforms administration, compact peak imports and lazy signed reads and deployed successfully. RP-08.5 v0.0.16 added the bounded incremental MP3 generator and deployed successfully. RP-08.5.1 v0.0.17 adds automatic generation after native MP3 upload, durable pending state, a single renewable automatic lease per site, and a compact administrator progress panel with pause/resume and recovery. No server-side audio decoding or scheduled processing is introduced. See docs/RP-08-5-1-CONFORMANCE.md. RP-08.6 v0.0.18 adds an opt-in local WP-CLI waveform provider; browser generation remains the default. See [local processing and operator guidance](docs/RP-08-6-CONFORMANCE.md). No server job is scheduled or run by the plugin. RP-08.7 v0.0.19 adds experimental bounded rolling MP3 scratch windows on explicit vinyl gestures, preserving legacy scratching and silent jog fallback. See [rolling scratch conformance and limitations](docs/RP-08-7-CONFORMANCE.md). RP-09.1 v0.0.20 performs a targeted source audit, resource cleanup and optimization without new features or design changes. See [audit report](docs/RP-09-1-CONFORMANCE.md). RP-09.2 v0.0.21 reviews audio transport, waveform and scratch recovery, and independent-window handover, with targeted corrections and an explicit pending manual verification matrix. See [audio conformance and manual acceptance](docs/RP-09-2-CONFORMANCE.md). RP-09.3 v0.0.22 adds scoped responsive, keyboard/touch, focus, high-contrast and native-browser fallback corrections while retaining the approved layout. See [responsive and accessibility conformance](docs/RP-09-3-CONFORMANCE.md). RP-09.4 v0.0.23 adds targeted native WordPress permissions, schema protection, database failure handling, multisite and automatic queue safeguards. See [WordPress, security and hosting conformance](docs/RP-09-4-CONFORMANCE.md). The original repository license is unchanged.

**Design frozen:** [DESIGN-LOCK.md](DESIGN-LOCK.md) is mandatory for all development batches. No approved design decision may be changed without explicit owner approval.

**WordPress-native development:** [WORDPRESS-NATIVE-STANDARD.md](WORDPRESS-NATIVE-STANDARD.md) defines mandatory official WordPress API, inheritance, coding-standard and compatibility gates for every batch, without changing the approved design.

**Asset isolation:** Production CSS and JavaScript must be scoped to RoxyPlayer, coexist with other plugins/themes, and pass the non-interference checks in section 6 of the native standard.

**Continuous code quality and optimization:** Clean, maintainable production code, native APIs, measurable performance and regression-free implementation are mandatory throughout every batch. See section 7 of the native standard for quality and performance acceptance gates.

**Direct demo deployment:** Follow [CI-WORKFLOW.md](CI-WORKFLOW.md). No CI tests or automated acceptance gates during development. Merge, build and install on btcy.eu; manual demo review and repair as needed.
