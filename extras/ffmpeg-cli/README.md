# RoxyPlayer FFmpeg CLI companion

Optional, free, standalone WP-CLI command module for RoxyPlayer Lite local provider API 1 (v0.0.35 or later with the same API). This is **not a WordPress plugin**. Do not upload this archive through WordPress's plugin installer. RoxyPlayer Lite is complete without it; browser waveform generation and playback remain the default.

## Operator installation and migration

1. Obtain the matching companion ZIP from the reviewed repository's build artifact, or run `python3 tools/build-ffmpeg-companion.py` from the exact reviewed source commit. Verify the SHA-256 checksum against the trusted artifact. The archive contains readable PHP source and license notices, not FFmpeg.
2. Extract into a controlled local directory **outside the web document root**, readable by the unprivileged site user and not writable by an untrusted web user. Inspect the source before use. The main WordPress plugin will never fetch, load, install or update it.
3. Ensure the main RoxyPlayer Lite plugin is active and supports local provider API 1. Use 64-bit Linux, PHP 8.3+, PHP CLI POSIX/process/stream support, WP-CLI and an already-installed trusted patched FFmpeg binary. Run as the non-root site user and supply an authorized WordPress administrator explicitly with --user. Use --url to select the intended Multisite site when required.
4. From the WordPress installation directory, run (replace paths and username with the actual values):

```sh
wp --require=/absolute/path/roxyplayer-ffmpeg-cli.php roxyplayer waveform process --user=admin --ffmpeg=/usr/bin/ffmpeg
```

The previous bundled command no longer registers automatically from v0.0.35. Add the explicit --require argument to prior operator invocations, or configure a reviewed local require path yourself in the WP-CLI configuration. Do not use the companion with older bundled-provider versions. The existing command name and remaining arguments stay the same. No change to saved waveforms or pending jobs is necessary.

## Operation and security

One eligible pending Media Library MP3 per invocation. The shared per-site lease, source-bound ticket, upload-root validation, attachment permissions, pending marker and insert-only save prevent unauthorized/stale writes. The core returns path/stat identity only inside an authorized CLI call. The companion opens the file read-only, verifies the descriptor's regular-file mode/device/inode/size/mtime/ctime, and passes the verified descriptor to the explicitly selected FFmpeg executable. No shell, external audio URL processing, binary download, remote service, complete PCM file or automatic scheduling. Existing imports win. A decoder failure leaves pending work for manual/browser recovery; no automatic retry loop.

The original decoder retains bounded 32 KiB streaming reads, 8,192 adaptive bins, 180 normalized peaks, 1 GiB/eight-hour/30-minute admission limits, watchdog, lease renewals, restricted child environment, pipe-only protocols and process cleanup. These are engineering limits, not an OS sandbox or measured performance guarantee. Use host isolation, CPU/memory/time limits, filesystem permissions and a trusted patched decoder. Avoid overlapping host-level invocations. No actual decoder execution or unattended scheduling has been enabled on the demo.

See historical RP-08.6 design notes in the repository and current RP-11.3 conformance report. This pre-1.0 tool requires manual runtime verification before production use.

Source: https://github.com/eristavi/RoxyPlayer
License: GPL-2.0-or-later; the included original MIT notice is retained. FFmpeg and WP-CLI are obtained and licensed separately.
