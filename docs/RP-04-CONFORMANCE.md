# RP-04 — Settings and inheritance (0.0.4)

Started from deployed RP-03 v0.0.3 (main 2d4b7c72be7c2451c72a6d3e46da177d520acff1; deployment run 49028413519).

## Scope

- Implement the approved Baseline 01 Design Studio as the actual WordPress Settings screen, within the native admin shell and the existing RoxyPlayer brand and navigation.
- Three interactive Single, Playlist and independent window previews share the existing RP-03 engine and scoped player CSS. The real receiver is reused; the in-page window preview does not alter admin document theme metadata.
- All seven approved appearance properties, live preview controls, explicit native Save Settings, draft-only Reset and persisted values. Reset affects appearance only; the separate data deletion opt-in is not reset or enabled implicitly.
- Native local file input loads authorized recordings for the previews without uploading or creating any attachment or saved playlist. Silent demo WAVs are generated in browser memory with short durations and explicitly illustrative waveforms. The demo transport uses native audio; real user-selected audio uses existing metadata, waveform and scratch processing. Demo-only samples skip analysis and use silent jog seeking. The shorter sample durations and metadata-label fallback reflect the shared production engine; no demo music is shipped.
- Sparse typed per-property overrides, with explicit false retained. Precedence is validated block override, persisted global value, approved default; invalid values inherit rather than resetting other properties. Unknown stored extension keys survive settings saves and are excluded from public player configuration. PHP and JS validate the same appearance choices.
- The explicit uninstall option is stored in the existing dedicated option; off by default. Existing lifecycle and schema code remain unchanged.
- No new public endpoint, global script or CSS, table/schema change, source media changes, additional menu destination or Gutenberg block. RP-05/06 use the shared settings resolver when their native block integration is introduced.

## Native APIs

- https://developer.wordpress.org/reference/functions/register_setting/ (native sanitization and Settings API, since 2.7).
- https://developer.wordpress.org/reference/functions/settings_fields/ (native nonce and option group).
- https://developer.wordpress.org/reference/functions/settings_errors/ and https://developer.wordpress.org/reference/functions/add_settings_error/ (native notices).
- https://developer.wordpress.org/reference/functions/get_option/ (existing persistent option read).
- https://developer.wordpress.org/reference/hooks/admin_enqueue_scripts/ (screen-specific enqueue).
- https://developer.wordpress.org/reference/functions/wp_enqueue_script_module/ (6.5 API; admin support and 6.9 args; direct module imports of shared engine).
- Existing shared native audio and pop-out APIs. No additional libraries or custom authentication.

## Design and verification

All seven immutable design asset blobs and two original approval/handover blobs matched DESIGN-LOCK.md at the start of the batch. Production code is separate. The original source mockups, branding, database architecture and engine controls are unchanged. The native admin shell and generated silent demo recordings replace prototype-only shell/sample simulation.

Under CI-WORKFLOW.md, no CI, lint, browser suite, preflight or automated acceptance gate was triggered. Functional and visual conformance, Settings persistence/reload, local file playback and real browser popup behavior still require manual demo review. No cross-browser, accessibility certification or stable-release readiness is claimed. The owner-authorized direct deployment operation uses the existing native WordPress installer with target 0.0.4 and prior version 0.0.3, retaining the package artifact. Only its actual native installation and activation response can establish deployment.

Next engineering batch: RP-05 — Single Player Gutenberg block. Decision 04 Playlist Player is RP-06 and remains pending.
