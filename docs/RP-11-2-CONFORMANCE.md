# RP-11.2 — Input validation and nonce verification (v0.0.34)

Base: a8c3271827cb0d5a1f4650144e64e73ec2bfca13. The owner's v0.0.33 Plugin Check reports identify 29 request findings: 15 Waveform_Admin, six Waveform_Queue and eight Playlist_Admin warnings. Baseline 9 errors and 78 warnings; all previous five SQL preparation diagnostics are absent.

## Source corrections
- Waveform_Admin: retain both registered AJAX callbacks and shared capability, POST and nonce gate, but route through one private generation request handler. Extract only the required fields after the gate. Keep the prepare and save result/error/status behavior. Use a single exact request-method reader for admin and AJAX paths; read-only attachment routing remains capability checked.
- The ordinary waveform form verifies check_admin_referer before reading POST or FILES. Pass JSON and upload metadata to the private import helper; retain the exact 8 KiB bound, upload error/type/size/temporary-file verification, exclusive file/paste choice and bounded file reads. No media upload, file move or server network request added.
- Waveform_Queue: remove the generic POST helper and read each exact field within the existing nonce-verified AJAX handler at its original use point. Preserve all operation/failure allowlists, permission checks, lease ownership, signed ticket validation, pending markers and save/release ordering.
- Playlist_Admin: type-check and unslash request method and navigation IDs; retain strict decimal ID validation (never absint or permissive coercion), bounded pagination and exact saved notice. The existing JSON mutation nonce/capability gate and writer validation are unchanged.
- WordPress recommends specific validation over generic sanitization: https://developer.wordpress.org/apis/security/sanitizing/ and https://developer.wordpress.org/apis/security/data-validation/. Explicit line-specific InputNotSanitized explanations accompany values that must remain exact for allowlist, strict ID, URL, signed-token or bounded JSON validation. Temporary upload path is verified by PHP rather than rewritten. One scoped read-only nonce recommendation explanation; no new missing-nonce suppression, no blanket exclusions or new ruleset changes. Neither HTML markup nor translated copy was changed (translator comments are deferred to RP-11.5).

## Manual acceptance
Repeat the same Plugin Check scan; target 9 errors and 49 warnings if no new findings. Exercise correct/incorrect nonce, capability and method; array/malformed/overflow IDs, pagination/saved notice, valid signed/percent-encoded URLs; media and URL generation prepare/save, expired or changed tickets, pasted and uploaded JSON (valid, malformed, oversized, mixed or invalid upload), queue claim/renew/release/failure/save including contention and an existing import, playlist editing and deletion. Check native response codes and data preservation. The source change is not a functional pass; no automated tests or stable publication. No CSS, schema, player behavior, optional provider or database query changes.

## Owner-provided follow-up scan

The owner supplied matching v0.0.34 Plugin Check reports dated 13 December 2026 15:08:39 and 15:08:43. They contain 9 errors and 49 warnings, with all 29 targeted input/nonce findings absent and no new diagnostics. Functional acceptance remains outstanding.
