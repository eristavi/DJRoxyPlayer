# RP-10.5 — CSS tokens and design consistency (0.0.29)

Base: 25adfea817bd004039c2d78e11bd81cadb6f037d. RP-10.4 v0.0.28 was merged and packaged; its four automatic deployments failed at login form discovery or HTTP 403 upload. On 13 December 2026 the owner reported successful manual upload and update of the exact development ZIP. This is owner-reported manual installation, not an automated activation or functional check. The next batch is authorized. The native installer still requires the exact installed prior version before replacement. CI-WORKFLOW.md and the design lock remain binding.

## Token architecture

`config/design-tokens.json` is the development-time authority for 81 selected CSS token definitions and the 16 existing light/dark palette entries. The token source is deliberately separate from `config/contract.json` (which remains authoritative for user-configurable appearance defaults and validation, version, runtime data contracts and limits).

- Semantic colors include WordPress administration surface/text/line roles, editor-specific values, Settings Studio selections and focus, playlist statuses, and the player's fixed vinyl rim/core. Equal-looking values with different roles are not indiscriminately combined; preserve intentional neutral shades, dark/light palette distinctions and independent launcher/artwork geometry. Art gradients and unique optical values remain local. Preserve the native WP theme-color fallback, forced-colors system values, and theme inheritance.
- Use named absolute spacing, text size, radius and font-stack tokens for reused existing values; do not normalize spacing to a new scale or force every fixed pixel dimension into a token. Shared component dimensions cover primary/secondary play controls, compact play button, playlist cover and corresponding grid, source artwork, swatches and launcher overlay. Use existing selected shadows without changing blur, spread or color. Leave cqi formulas and query conditions where authored.
- Generate marked, scoped definitions into `admin.css`, `block-editor.css`, `block.css`, `engine.css`, `playlists.css`, `settings.css` and `waveform-queue.css`. Define tokens on the owning root (including independent Gutenberg modal roots and the public launcher), never :root, html, body or unrelated WordPress controls. Scope each emitted set to its actual token references. Retain existing stylesheet registration, loading and ordering; no @import, new CSS request, new runtime configuration fetch or external framework.
- Generate the existing `engine-appearance.js` palettes from the same source, and the pre-mount CSS defaults from the dark palette plus the current appearance contract. Keep the existing per-instance custom property names and JS override/contrast behavior. Derive the RGB contrast comparison background from the unchanged light/dark palette rather than a repeated RGB triplet. Keep the original initial accent ink and waveform fill before mount. No public setting or data change.
- `tools/sync-contract.py` now updates those marked sections and the existing generated contract/version files in one development step. The existing package identity check refuses drift or missing/unused token definitions; this is a build consistency check, not an automated browser acceptance gate. To modify tokens intentionally, edit the source manifest, keep scope lists in sync with actual references, regenerate, inspect and commit. Python remains development-only.

## Conservative cascade cleanup

- Remove an earlier redundant player focus-within isolation rule and an earlier duplicate pointer-events rule on vinyl descendants. Keep the later identical declarations.
- Collapse a duplicate selector in the independent-window rule and combine adjacent identical-selector background/color-scheme declarations without changing their order relative to other rules.
- In the Settings Studio, remove three declarations from the 500px query that are repeated with the same values/specificity in the later 520px query. Retain both breakpoints and all remaining declarations.
- Keep existing selector specificity and rule order outside those narrowly scoped edits. All existing media/container/supports thresholds remain unchanged. Preserve all ten individual !important occurrences: native hidden behavior, track title protection, scratching animation pause and reduced-motion requirements. No unmeasured specificity redesign.

## Source evidence and limitations

611 token references across seven sheets after the additional three same-component size substitutions. The source relocation and token replacement were compared against the previous CSS by expanding the new references back into their exact literals, with the original initial fallback declaration moved into the generated root block and the seven redundant edits described above. All 16 palette entries and the 13 original pre-mount custom property values are retained. The number of literal hexadecimal color occurrences in ordinary rules (outside generated definitions) decreases from 186 to 77; this is a consolidation metric, not a byte-size or rendering-speed improvement. More descriptive variable names increase uncompressed stylesheet size; compressed size and actual style/rendering cost require measurement. The manifest is trusted developer configuration, not an end-user theme customization facility.

Existing markup and SVG reference assets, block attributes, audio engine behavior, PHP runtime (except version metadata), database schema, storage, licenses, and historical tests remain untouched. No CI, lint, automated browser tests, screenshot diff, or accessibility certification. CSS variable substitution is source-equivalent under the intended owned roots, but real computed style/cascade, forced colors and third-party theme interactions still require verification. No claim of pixel-perfect runtime parity solely from this review.

## Manual visual acceptance (pending)

| Area | Verify on the authorized demo |
| --- | --- |
| Player | Single/playlist, light/dark/auto, accent, waveform styles and height, shape, artwork/branding, keyboard focus, active playback/disabled states. |
| Responsive | Approved compact/micro/tiny boundaries, viewport vs container overlap, wide/multiple embeds, short pop-out windows, zoom, touch and long metadata. |
| Gutenberg | Inspector, toolbar modal, URL modal, picker/placeholder, editor canvas, launcher, native media modal, third-party theme and color settings. |
| Administration | Playlist manager, editing/reordering, dialog/backdrop, native theme colors, desktop/mobile input sizes, Settings Studio and independently mounted waveform panel. |
| Accessibility | Reduced motion, forced colors, high-contrast focus, hidden controls, active scratch/focus exceptions; do not relax existing overrides. |
| Integration | No new external style requests or global selectors, ordinary direct ZIP install, cache-versioned assets, receiver without native WP stylesheet dependencies. Measure actual package and load/render behavior in RP-10.7. |

All prior manual acceptance remains outstanding. The development installer is unchanged except target/prior version and authorization metadata; failed installation diagnostics remain a separate unresolved deployment issue. Next: RP-10.6 — internationalization, internal state identifiers and standardized error handling. Stable publication remains separate.
