# RP-10.1 — Centralized configuration and elimination of unnecessary hardcoding (0.0.25)

Base: 053ecf349548fb769903cbede8b123347cd038f3. RP-09.5 v0.0.24 installed and active on btcy.eu (run 49097165731, attempt 2). The owner approved the RP-10 pre-release refinement phase and its first batch. CI-WORKFLOW.md and DESIGN-LOCK.md remain binding.

## Implementation

- `config/contract.json` is the development-time authority for 31 shared named definitions: release version, seven appearance defaults and allowed themes/styles/radii/height range, playlist/media field limits, waveform version/algorithm/point count/import and generation limits, duration tolerance, REST route, bounded MP3 tag size, histogram bins, and rolling-provider bounds. Independent policies remain separately named (for example rolling and incremental maximum file size and duration); equal numbers do not by themselves imply identical contracts.
- `tools/sync-contract.py` generates committed readable `includes/class-contract.php` and `assets/contract.js`, synchronizes the plugin header, WordPress readme Stable tag, version query strings in existing internal ES-module/worker imports, and initial player CSS accent/radius/wave-height fallback. The build performs an identity check against the same source and includes the new required files. Run the synchronizer explicitly after changing the manifest, then commit the generated files. No runtime config fetch, Python installation, new database option or new third-party runtime dependency. The small generated ES module is shared and uses the existing versioned cache strategy.
- PHP settings and browser appearance validators consume the same permitted values without trusting one another; Gutenberg uses the server-provided choices and ranges; Settings uses shared choices and range attributes with existing translated labels. Preserve sparse inheritance, explicit false, numeric type checks, defaults and original settings swatches. Player corner radii and launcher corners remain separate decisions.
- Source adapter, playlist writer/manager, Gutenberg and pop-out state validation consume shared limits for text/URL lengths and track count. Keep server byte limits and client display character limits distinct. No change to URL parsing/security rules or database column types. The parser/service refactors belong to RP-10.3.
- Waveform import/storage/read/generation, automatic/manual admin generation and optional local provider consume the shared format and applicable limits. Derived Base64 length follows point count. Server-side validation remains authoritative; admin classic scripts receive values through existing localized configuration instead of gaining an independent network request. Legacy/rolling/incremental admission budgets remain separate.
- Shared named SVG waveform view width replaces duplicated rendering/progress geometry literals without changing output geometry. The fixed waveform format, transport protocols, record keys, native block metadata and schema are intentionally unchanged. Protocol keys, translated label maps, launcher-only choices, provider-specific algorithms, source byte/character semantics and purely visual dimensions remain local where appropriate. Later batches will address shared parser/utility implementations, localization and CSS token consolidation.
- The demo deploy origin, target/prior versions, and exact owner-authorized workflow trigger remain explicit and independent security boundaries. These must still be reviewed for each deployment; the synchronizer must not grant deployment authorization.

## Values preserved

| Contract | Existing and new values |
| --- | --- |
| Appearance | dark, #F6CB49, bars, 72px, 18px, artwork true, branding false |
| Appearance choices | dark/light/auto; bars/rounded/line; 36–100px step 4; 4/18/28px corners |
| Playlist/media | 2,000 tracks; 4,096 URL length; 512 display metadata characters; 2,048 server metadata bytes |
| Saved waveform | version 1, normalized-peak-180-v1, 180 points, 8 KiB import |
| Incremental generation | 1 GiB, eight hours, 30 minutes; same duration tolerance and histogram size |
| Rolling scratch | separate 1 GiB/eight-hour admission, 12-second window, 120-second session, 16 windows; unchanged other provider budgets |
| Existing CSS breakpoints, all other playback behavior, native block JSON and stored data | unchanged by intent |

## Scope and evidence

This is a constrained source refactoring, not a feature batch or stable publication. The release script is development tooling only; the manifest is not a runtime option and must never be treated as an administrator-controlled way to relax security limits. Protocol-version or peak-count changes require a separate migration/compatibility design; do not casually edit those constants. All nine locked design references and license texts remain unchanged. No database migration or FFmpeg change, no CI, runtime browser verification, lint or automated acceptance run. The normal package consistency/CRC checks and native demo installer are the authorized packaging/deployment operations.

Manual follow-up: compare appearance inheritance/reset and all controls; validate old v1 waveform reuse, import, native playback, browser automatic/manual generation, optional local invocation and rolling scratch; check source/metadata limits and versioned cache behavior on upgrade; ensure direct ZIP install remains possible without generator tooling. The 43 previously outstanding cases remain open. Known queue and concurrent-write correctness issues are explicitly deferred to RP-10.2. MP3 parser duplication, broad CSS token consolidation, internationalization and performance/package inventory review remain subsequent batches.

Next: RP-10.2 — Database integrity, concurrent editing and waveform queue correctness. No first stable release until separately authorized.
