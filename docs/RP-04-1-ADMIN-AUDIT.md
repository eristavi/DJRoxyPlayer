# RP-04.1 — Responsive administration and hardcoding audit (0.0.5)

## Trigger and implementation
Owner-provided mobile screenshots on 12 December 2026 showed a missing right gutter, vertically misaligned Dashicons, uneven native input/button dimensions, wrapped Select cover label, cramped cover/field layout and the desktop-style track header. Main before work: f820cd4436f4ebfafaa9a67b020bbe291f1b3f62. RP-04 v0.0.4 deployment succeeded in run 49029407755.

- New screen-scoped admin.css centralizes the gutter and native button/input geometry. Both existing screens preserve the leading WordPress admin gutter and use a matching trailing gutter at phone widths. Native color scheme, media frame, controls and permissions remain intact.
- Align icons independently of the native button line height; use consistent 34px desktop and 40px mobile minimum control height. Text-entry fields remain 16px at phone widths to avoid iOS focus zoom. No global WordPress styles are changed.
- Mobile playlist details place the cover and its controls in a compact row, followed by full-width fields. Overview cards and empty states are more compact. Track records use a responsive two-row layout with explicit table semantics, accessible column labels, artwork, inline metadata, duration and existing reorder/remove controls. Desktop remains a table. All existing controls and editing functions are retained.
- Settings receives the same admin gutters and save-control geometry and a narrow-screen spacing review. No audio-player redesign, settings changes, database migration, new page or changes to the immutable mockups.
- The mobile gutter and compact control values are implementation decisions inferred from the screenshots; visual fidelity on an actual iPhone remains to be verified.

## Source audit: literal values and configuration
Reviewed the production PHP, JS, CSS and view files at the starting commit, including bootstrap, settings, repository, writer, schema, lifecycle, source adapters, player transport and administration; inspected deployment version/origin guards. This is a source review, not a penetration test or exhaustive secret scan of repository history.

### Corrected
- Playlist Manager had stale hardcoded asset version 0.0.2. It now uses Engine::VERSION, like the Settings screen; all current module cache-busting references and package metadata are synchronized at 0.0.5. WordPress plugin header/readme and static ES import versions still require synchronized release metadata.
- Admin gutter, control dimensions, input font size and icon size are shared CSS custom properties, rather than relying on inconsistent native mobile styles.
- Page size (25) and track batch size (100) now come from Playlist_Repository constants, including the Next-page condition and shared engine reader. Values are unchanged.
- Browser-side track cap (2,000), analysis size (35 MiB), waveform duration (900 s), scratch duration (360 s) and demo bin count (180) now reuse named shared engine constants instead of repeating numeric literals. The PHP writer's 2,000-entry cap remains authoritative on the server. No resource/security threshold was relaxed.

### Intentional fixed values — retain
- Approved Gold #F6CB49, dark/light palettes, default 72px waveform, corners 4/18/28px, fixed brand color, geometry, SVG paths and the 2.8-second rotation are design/behavior contracts, not installation-specific configuration.
- Resource/security bounds, allowed URL schemes, ID3 format constants, validation, timeouts, capability names, table suffixes, option names and route identifiers are deliberate constraints. Do not expose them as casual admin toggles.
- Same-origin named popup, RoxyPlayerWindow, is approved; site-specific isolation on shared-origin Multisite paths deserves review in RP-07/08.
- The exact btcy.eu target and authorized batch/version trigger are intentionally fixed in deployment-only tooling. No production runtime dependence on the demo host was identified. WordPress URLs use admin_url, home_url and plugins_url; SQL tables derive from the current $wpdb->prefix. No literal account credentials, API tokens, production hostname or fixed database prefix was identified in the reviewed runtime sources. The example.com URL is a placeholder, not a request target. GitHub secrets are not accessible to this audit.
- Silent DJ ROXY example titles and durations are hardcoded preview-only data. They are never saved as playlists or bundled as recordings.

### Follow-up, not silently changed
- PHP and standalone JS mirror the approved appearance defaults and validation choices; consolidate schema generation at a future maintenance/release step if useful, preserving independent popup defaults.
- Several frontend engine messages/labels and illustrative preview strings are English literals rather than the WordPress i18n API; admin manager and PHP views already use native translation functions. Complete runtime localization before public release.
- Some artwork and CSS values intentionally repeat between the manager, settings and engine because they own distinct visual contexts; review only genuinely shared tokens rather than making all geometry configurable.
- Existing manager row-rendering, media probing, audio transport, schema and security were not redesigned in this cosmetic batch. Bounded query, permission, and origin guards remain. A full security/accessibility/performance audit is separate from this source review.

## Deployment and verification
No CI, lint or automated functional tests were triggered, under CI-WORKFLOW.md. Real iPhone/desktop visual and functional verification is pending. The deployment workflow builds the exact merged v0.0.5 package and uses the existing native installer with v0.0.4 as the known prior version. Actual installation and activation must be confirmed by its result. Version 0.0.5 is a maintenance build; the next engineering milestone remains RP-05 Single Player Gutenberg block.
