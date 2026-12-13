# Security and responsible reporting

RoxyPlayer Lite is a pre-1.0 development project. No stable support window or security certification is promised.

## Report privately

Do not post exploitable vulnerabilities, private source URLs, credentials, cookies, nonces, or customer data in a public GitHub issue. If the repository offers GitHub's private vulnerability reporting, use that feature. Otherwise contact the maintainer through an established private channel before sharing sensitive details. A dedicated security mailbox and response-time commitment have not been established here.

Include the exact affected commit/plugin version, WordPress/PHP version, environment, minimal reproduction, impact, and sanitized evidence. Use an authorized disposable test site and do not probe unrelated websites or users.

For ordinary non-security bugs, use the [issue tracker](https://github.com/eristavi/RoxyPlayer/issues).

## Deployment and configuration

- Follow native WordPress authentication, update and backup practices.
- Keep WordPress, PHP, browser and hosting components patched.
- Only use media and artwork you are permitted to publish. Native WordPress media URLs are not automatically private.
- The separate optional [FFmpeg CLI companion](extras/ffmpeg-cli/README.md) must be obtained from reviewed source and explicitly loaded by an unprivileged authorized site operator, with a trusted patched decoder and appropriate host isolation. Keep its file outside the web document root and protect it from untrusted writes. The core neither includes nor automatically loads it; normal playback and browser waveforms do not require it.
- Source-review hardening and successful demo installation do not establish security certification. See the [release checklist](docs/RELEASE-CHECKLIST.md).

Stable support and disclosure arrangements must be confirmed by the maintainer before the first public release.
