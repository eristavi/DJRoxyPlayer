# DJRoxy Player Lite

**Give WordPress audio its own visual identity.**

DJRoxy Player Lite is a vinyl-inspired audio player for WordPress, created by Revaz Eristavi for DJs, musicians, podcasters, radio shows and anyone publishing recordings on the web. It combines native audio playback with a rotating record, seekable waveforms, playlists and an independent listening window.

<img src="plugin/djroxyplayer-lite/assets/brand.svg" alt="DJRoxy Player yellow vinyl mark" width="72" height="72">

**Main branch: version 1.1.1 (development)** · GPL-2.0-or-later · [Latest public release](https://github.com/eristavi/DJRoxyPlayer/releases/latest)

[Getting started](#getting-started) · [User guide](docs/USER-GUIDE.md) · [Build from source](#build-from-source) · [Report an issue](https://github.com/eristavi/DJRoxyPlayer/issues) · [Release readiness](docs/RELEASE-CHECKLIST.md)

> First public GitHub release. Full automated CI and exact-package promotion are release gates. Additional manual and real-host edge-case checks remain open; see [release readiness](docs/RELEASE-CHECKLIST.md). This is not a WordPress.org listing.

## Why DJRoxy Player?

An audio player should be part of a website's experience, not simply a file link. DJRoxy Player brings together the tactile feel of a record deck and the convenience of a native WordPress block. Website owners manage recordings in WordPress; listeners control playback without needing an external streaming account.

The design prioritizes a lightweight, self-contained plugin, ordinary WordPress hosting, per-player customization, predictable media ownership and graceful fallback when optional audio-processing capabilities are unavailable.

Created by Revaz Eristavi for his personal website, [DJROXY.com](https://djroxy.com/), DJRoxy Player grew out of his interest in music, technology and design. DJing under the name DJ ROXY is one of his many passions. He wanted a complete audio player without intrusive promotional banners, upgrade nags, mandatory branding, artificial feature restrictions or clutter. Lite is a standalone, fully functional edition, with all included features available to every user. Resource and browser limits are technical safeguards rather than commercial restrictions.

Read the [WordPress directory description](plugin/djroxyplayer-lite/readme.txt) and [full development changelog](docs/CHANGELOG.md).

## Features

| Feature | What it offers |
| --- | --- |
| Single Player | Play one Media Library recording or direct audio URL. |
| Playlist Player | Reuse a saved playlist across pages without duplicating its entries. |
| Pop-out Player | Launch a single recording or playlist from a button or artwork into an independent browser window. |
| Vinyl interaction | Rotate the record to seek, with audible forward/reverse scratching where supported. |
| Waveform engine | Seek by waveform, reuse saved 180-peak records and generate compatible MP3 waveforms in the administrator's browser. |
| Playlist Manager | Select native media, reorder recordings, override titles, artists and artwork, duplicate and delete playlist references. |
| Appearance Studio | Light/dark/automatic theme, accent, waveform styles and height, corners, artwork and optional branding. Individual blocks can inherit or override settings. |
| Responsive controls | Adapt to actual embed width, including narrow columns; use the full independent player for controls omitted in compact views. |

Play, pause, skip, volume, mute, repeat and playlist shuffle use the shared player engine. Native audio codec support, device controls and autoplay policies still apply. Audible scratching and incremental waveform generation are optional capabilities, not promises for every recording or browser.

## Upgrading from RoxyPlayer Lite

Read the [migration guide](docs/REBRAND-MIGRATION.md) before installing the renamed plugin. WordPress treats the new slug as a different plugin; deactivate the old one first.

## Getting started

### Requirements

- WordPress 6.9 or later and PHP 8.3 or later. WordPress 7.2 is the verified demo environment; broader runtime acceptance remains pending.
- Normal WordPress database permissions and InnoDB for plugin-owned playlist tables.
- A modern JavaScript-enabled browser and media URLs the listener can access.
- HTTPS/secure context and compatible browser MP3 decoding and HTTP byte-range support for incremental generation and experimental rolling scratching.

**No FFmpeg, WP-CLI, custom server service, Composer installation, external audio API or subscription is required.** Lite has no server-side decoder.

### Install DJRoxy Player Lite

1. Download the [installable plugin ZIP and SHA-256 checksum](https://github.com/eristavi/DJRoxyPlayer/releases/latest) from GitHub Releases. Alternatively, build from the exact version tag as described below.
2. On a disposable or staging WordPress site, open **Plugins → Add New Plugin → Upload Plugin**. Upload the versioned `djroxyplayer-lite` ZIP, then install and activate it. Do not upload GitHub's full repository source ZIP.
3. Go to **DJRoxy Player → Settings** to choose global appearance. The studio uses silent illustrative demo audio, not uploaded music.
4. Upload recordings through the native Media Library, or use a direct playable HTTP(S) URL. Use **DJRoxy Player → Playlists** to create and organize reusable collections.
5. In the block editor, search for **DJRoxy Player**. Add the Single Player, Playlist Player or Pop-out Player block, select its source, and publish the page.

Use staging and retain a backup before updating an existing installation. For detailed setup, privacy, troubleshooting, limitations and uninstall behavior, see the [user guide](docs/USER-GUIDE.md).

## Waveforms and hosting

The native audio element handles listening independently of optional analysis. Newly uploaded eligible local MP3s enter a persistent queue; a compatible administrator browser on a supported screen can generate and save peaks. Closing the browser may interrupt the job; pending work is checked again on return. No server scheduler is created.

For existing recordings, use **DJRoxy Player → Waveforms** to generate or import peaks. The incremental MP3 provider is limited to 1 GiB, eight hours and 30 minutes per generation, and reads the compressed source in two bounded passes. These are engineering limits, not guaranteed performance or playback limits. Unsupported media, inaccessible ranges or decoders fall back to bounded analysis or progress-only seeking.

Lite's waveform generation is browser-based. As of v0.0.37, the previously optional FFmpeg provider is reserved for future Pro development and is no longer integrated with or built by Lite. Existing saved waveforms and queued jobs remain compatible; no suitable browser open means automatic generation waits. The [edition separation decision](docs/RP-11-4-1-CONFORMANCE.md) records the preserved implementation and future compatibility boundaries. No Pro version is released or available for installation.

## Independent listening

The pop-out is an ordinary browser window, not a PWA, sticky page player or picture-in-picture service. Once the receiving window owns playback, it can remain open while the original page is navigated or closed. Browser popup permissions and autoplay rules may require a manual Play action. Native window chrome is controlled by the browser.

## Build from source

The installable plugin lives in [plugin/djroxyplayer-lite](plugin/djroxyplayer-lite). The build uses Python 3's standard library; the WordPress site itself does not need Python, Node.js or a development dependency installation.

```sh
git clone https://github.com/eristavi/DJRoxyPlayer.git DJRoxyPlayer
cd DJRoxyPlayer
# Check out the exact reviewed commit when reproducing a package.
python3 tools/build-package.py
```

The versioned ZIP and its SHA-256 checksum are written to `dist/`. The version and shared configuration are maintained in [`config/contract.json`](config/contract.json), and scoped design tokens plus the light/dark palette in [`config/design-tokens.json`](config/design-tokens.json). Player messages and their generated English fallback are maintained in [`config/messages.json`](config/messages.json). After changing any of these sources, run `python3 tools/sync-contract.py` to regenerate the committed PHP/JavaScript constants, header, module cache stamps, scoped CSS tokens, palette and initial CSS fallback before building. No generator is needed on the WordPress site. Use the version matching the checked-out source. The build and native demo installer share the exact production inventory in [`config/runtime-files.json`](config/runtime-files.json). When intentionally adding/removing a production file, update that manifest. The build packages only these production files and license notices, not the mockups, tests, development tools or Git history.

The archive uses sorted paths, fixed metadata and maximum ZIP deflate compression. Identical byte-for-byte output is expected with identical sources and a consistent Python/zlib toolchain; reproducibility across environments has not yet been measured.

## Design references and development

The original interactive HTML prototypes are retained as locked design references, not the installable WordPress plugin. To explore the original player, download [roxy-player-base.html](roxy-player-base.html), open it in a modern browser and choose local audio. The standalone mockup's sample tracks are silent demonstrations.

- [Approved behavior and original handover](HANDOVER.md)
- [WordPress architecture](WORDPRESS-HANDOVER.md) and [native standard](WORDPRESS-NATIVE-STANDARD.md)
- [Design lock](DESIGN-LOCK.md) and [Gutenberg approvals](GUTENBERG-DESIGN.md)
- [Playlists overview](roxy-playlists.html) and [playlist editor](roxy-playlist-editor.html)
- [Single Player](roxy-gutenberg-single-player.html), [Playlist Player](roxy-gutenberg-playlist-player.html) and [Pop-out Player](roxy-gutenberg-popout-player-revised.html) references
- [Development plan](DEVELOPMENT-PLAN.md), [batch reports](docs/) and [CI and release policy](CI-WORKFLOW.md)

The design references are immutable without explicit owner approval. Development follows the full CI and exact-package acceptance policy. Automated acceptance is not exhaustive functional, security or accessibility certification.

## Support and licensing

For non-security bugs, open a [GitHub issue](https://github.com/eristavi/DJRoxyPlayer/issues) with the plugin/WordPress/PHP versions, browser, reproduction steps and sanitized logs. For sensitive reports see [SECURITY.md](SECURITY.md).

The original repository [MIT license](LICENSE) is preserved. The WordPress package is declared [GPL-2.0-or-later](plugin/djroxyplayer-lite/LICENSE.txt) and retains the [original MIT notice](plugin/djroxyplayer-lite/LICENSE-MIT.txt). See [package license notices](plugin/djroxyplayer-lite/LICENSE-NOTICES.txt). The existing author and license notices are retained; an independent provenance review has not been recorded.

DJRoxy Player does not distribute a music catalogue. Publish only recordings and artwork you have permission to use.

### Translation development

DJRoxy Player uses the `djroxyplayer-lite` text domain. WordPress supplies locale-specific PHP translations and native script translation JSON for the classic editor and playlist manager. The shared player, including the independent window, receives a scoped inert gettext catalogue from the current WordPress document. No external translation service or separate locale selector is required. See [translation workflow](docs/TRANSLATIONS.md). Translation readiness does not mean that translated language packs are already included.
