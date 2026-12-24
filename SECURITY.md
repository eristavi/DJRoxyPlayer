# Security and responsible reporting

DJRoxy Player Lite 1.0.0 is the first public GitHub release. No fixed support window, response-time commitment or independent security certification is promised.

## Report privately

Do not post exploitable vulnerabilities, private source URLs, credentials, cookies, nonces, or customer data in a public GitHub issue. If the repository offers GitHub's private vulnerability reporting, use that feature. Otherwise contact the maintainer through an established private channel before sharing sensitive details. A dedicated security mailbox and response-time commitment have not been established here.

Include the exact affected commit/plugin version, WordPress/PHP version, environment, minimal reproduction, impact, and sanitized evidence. Use an authorized disposable test site and do not probe unrelated websites or users.

For ordinary non-security bugs, use the [issue tracker](https://github.com/eristavi/DJRoxyPlayer/issues).

## Deployment and configuration

- Follow native WordPress authentication, update and backup practices.
- Keep WordPress, PHP, browser and hosting components patched.
- Only use media and artwork you are permitted to publish. Native WordPress media URLs are not automatically private.
- Lite performs no server-side audio decoding or process execution. The former optional FFmpeg provider is preserved only as a future Pro development baseline; it is not supported against Lite v0.0.37 or later. Operators of previous development versions must stop external invocations and review their own require/scheduler configuration before updating. No OS executable or external configuration is managed by this plugin.
- Source-review hardening and successful demo installation do not establish security certification. See the [release checklist](docs/RELEASE-CHECKLIST.md).

Use the existing private reporting guidance above. No additional security mailbox or service-level commitment has been established.
