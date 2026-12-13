# RP-10.4 — Player modularization and source readability (0.0.28)

Base: 56f20943c4c74fbd5fb2741dc0afeda3916a92a3. RP-10.3 v0.0.27 was confirmed installed and active on btcy.eu (run 49115921668). The owner authorized RP-10.4; CI-WORKFLOW.md and the design lock remain binding.

## Responsibilities and ownership

The previous 1,190-line engine.js combined composition, mounting, transport, event bindings, presentation, optional analysis, vinyl gestures and launcher behavior. The composition file is now 303 lines, with the original mounted Player object as the sole owner of its state. No mixin copying, global mutable API, second player state machine, new runtime dependency or new WordPress setting.

| Module | Responsibility |
| --- | --- |
| engine.js | Mounting, Player construction and façade, one registry, native lifetime/disposal, Sender/Receiver ownership, Settings preview updates and page lifecycle. |
| engine-player-events.js | Lifetime-scoped native audio, controls, keyboard and gesture event bindings; native duration revalidation. |
| engine-player-transport.js | Native play/pause/seek, playback revision, playlist navigation/shuffle/repeat, animation-frame lifecycle. |
| engine-player-render.js | Deck, list, status, time, volume, waveform display and preview overrides. |
| engine-player-analysis.js | Metadata and retained artwork budget, saved-waveform and legacy preparation, cancellation and result identity checks. |
| engine-player-scratch.js | Trusted pointer gesture, legacy PCM lease, rolling window, native seek and playback handoff, pointer/resource cleanup. |
| engine-tracks.js | Track normalization, metadata precedence, structured transfer snapshots, owned object URL release. |
| engine-launcher-controller.js | Launcher-only transport source, visibility-triggered metadata, snapshot and disposal. |
| engine-artwork.js | Existing artwork preference/fallback and vinyl label geometry. |
| engine-appearance.js | Existing typed appearance validation, palettes, contrast and CSS variable application. |
| engine-view.js | Existing public presentation exports, scoped selectors, icons, markup and waveform SVG. |

Controllers accept the existing Player object explicitly and do not import the composition root. The root supplies peer-pause coordination and the same theme query. Existing Player methods forward to the extracted functions; play forwards the original asynchronous transport result without adding an unnecessary promise wrapper. The Launcher receives the existing Sender factory and unregister callback rather than importing a registry or mounting audio.

No new transport messages, source contracts, event handlers, analysis policies, decoder algorithms, gesture timing, playlist rules, or lifecycle features. Optional waveform, legacy and rolling provider imports remain lazy, with the same retryable module-promise caching. No change to public engine.js exports, mount/unmount interface, preview methods, snapshot shape, initial state, native audio detach-before-object-URL-revocation order, independent popup ownership, or back-forward-cache policy.

## Readability and source evidence

The 38 relocated Player method bodies were compared to the prior source with only the receiver/peer-pause and indentation substitutions; all matched. Existing constructor and disposal behavior remains in the root. The original deck HTML template, row template and fallback vinyl SVG were separated into readable joined fragments, preserving their exact source content and interpolation expressions with no new DOM whitespace. All original palette values/order matched. The deck's longest single source line was reduced from more than 3,500 characters to less than 400 for its fragments. Waveform geometry, color adaptation and fallback typography are reformatted without intentional value or behavior changes. CSS tokens and internal status identifiers/translation remain RP-10.5/RP-10.6 work.

The main entry file has roughly 75% fewer lines, not a 75% reduction in total shipped JavaScript. Nine focused static internal modules are added and the package requires them; additional module requests and any parsing/caching cost must be measured, not assumed improved. Existing optional providers remain dynamically loaded. This is a source review and Git comparison, not browser execution, automated testing or performance benchmarking.

## Pending manual verification

- Mount, unmount and remount a single player, playlist, multiple players and Settings/Gutenberg previews; verify same API, state, native transport and independent resource ownership.
- Verify controls, keyboard, native audio events, duration changes, buffering, track changes, repeat/shuffle, disabled sources and animation frame cleanup.
- Verify metadata precedence, local/remote embedded artwork, missing/broken cover fallback, cache eviction and correct waveform rendering across all styles and responsive widths.
- Verify saved waveform reuse, pending/cancelled optional analysis, legacy admission, trusted vinyl pointer gestures, release outside the deck, rolling refill, silent fallback and cleanup when switching tracks/disposal.
- Verify independent launcher without hidden audio, preview behavior, shared Sender, Receiver acknowledgments, opener navigation, popup reuse and theme updates. Verify pagehide/pageshow including bfcache.
- Verify native install/upgrade and cache-version imports for the new modules. Compare actual appearance to approved references and record cold/cached requests and timing before claiming performance improvement.

All prior manual acceptance and these additional regression checks remain open. No automated CI, lint, browser suite, decoder verification, or stable release is authorized. All nine locked reference blobs, CSS, Gutenberg block definitions, schema, existing non-version PHP, licenses and historical tests must remain unchanged. Next: RP-10.5 — CSS tokens, redundant styles and design consistency.
