# RoxyPlayer Lite — WordPress-native engineering standard

**Owner policy — 12 December 2026:** [Direct demo deployment](CI-WORKFLOW.md) supersedes all earlier CI, automated regression, evidence and acceptance prerequisites for development merges and btcy.eu demo updates. Preserve approved design, security, native architecture and data; fix issues through manual demo testing. No automated test suites are to be triggered during development.

**Mandatory for RP-01 through RP-09 and subsequent maintenance.**
**Approved direction:** WordPress first; inherit native WordPress behavior wherever compatible with the approved design.
**Companion requirements:** [DESIGN-LOCK.md](DESIGN-LOCK.md), [WORDPRESS-HANDOVER.md](WORDPRESS-HANDOVER.md), [DEVELOPMENT-PLAN.md](DEVELOPMENT-PLAN.md).

## 1. Core principle

Build RoxyPlayer as a native WordPress plugin, not as a separate application embedded inside WordPress. Before introducing a custom subsystem, consult the official WordPress developer references and determine whether an established, public core API or component supplies the required behavior. Prefer documented stable APIs supported by the approved minimum WordPress version (6.9). Check each function, hook and block feature against that version, not merely the latest online handbook. Avoid private/internal/experimental interfaces, undocumented core implementation dependencies, editing WordPress core or copying core subsystems into the plugin. Do not introduce external runtime libraries or mandatory plugins.

The approved design lock remains in force. Native inheritance is an implementation requirement, not authorization to change approved defaults, workflows, layouts, player behavior, plugin scope or the dedicated data architecture. If core behavior and an approved decision cannot be reconciled, document the precise limitation, official reference, alternatives and impact; obtain owner approval before deviating. No silent redesign, including changes made for convenience, styling, security or compatibility.

## 2. Official reference and API matrix

Use these official developer references as the primary technical authority. Confirm relevant API contracts, version availability and security guidance at the beginning of each batch.

| Area | Native implementation direction | Official reference |
| --- | --- | --- |
| Plugin architecture | Standard plugin headers, hooks, plugin paths and scoped loading; public action/filter APIs | [Plugin Handbook](https://developer.wordpress.org/plugins/), [Common APIs](https://developer.wordpress.org/apis/) |
| Admin screens | Native admin menus, WordPress admin shell, permissions, notices, forms and reusable core controls; preserve approved screen content | [Administration menus](https://developer.wordpress.org/plugins/administration-menus/) |
| Settings | Settings API and Options API; schema validation, WordPress-managed persistence and native authorization | [Settings APIs](https://developer.wordpress.org/plugins/settings/), [Using Settings API](https://developer.wordpress.org/plugins/settings/using-settings-api/) |
| Media | Native media frame and attachment APIs; audio/image selection, upload, MIME and capability checks | [wp_enqueue_media](https://developer.wordpress.org/reference/functions/wp_enqueue_media/), [Function reference](https://developer.wordpress.org/reference/) |
| Database | Approved dedicated tables via wpdb, site prefix, charset/collation, prepared statements, native upgrade utilities | [Creating Tables with Plugins](https://developer.wordpress.org/plugins/creating-tables-with-plugins/) |
| Gutenberg | Core block metadata, server/client registration, supported core editor controls and data APIs | [Block Editor Handbook](https://developer.wordpress.org/block-editor/), [block.json](https://developer.wordpress.org/block-editor/reference-guides/block-api/block-metadata/) |
| Block wrapper and alignment | Declare relevant block supports; useBlockProps in editor and get_block_wrapper_attributes for dynamic output | [Block Supports](https://developer.wordpress.org/block-editor/reference-guides/block-api/block-supports/), [Block wrapper](https://developer.wordpress.org/block-editor/getting-started/fundamentals/block-wrapper/) |
| Dynamic rendering | Resolve current playlist references and settings through native dynamic block rendering | [Dynamic rendering](https://developer.wordpress.org/block-editor/getting-started/fundamentals/static-dynamic-rendering/) |
| Theme integration | Respect supported theme.json settings/styles, native layout, alignment, presets and site context | [Global Settings & Styles](https://developer.wordpress.org/block-editor/how-to-guides/themes/global-settings-and-styles/) |
| Assets | Core script/style registration and enqueue, block metadata asset handles, core dependencies, conditional screen/block loading | [Plugin JavaScript](https://developer.wordpress.org/plugins/javascript/), [block.json](https://developer.wordpress.org/block-editor/reference-guides/block-api/block-metadata/) |
| Security | Native capabilities, nonces, validation, sanitization, escaping, safe database and HTTP APIs | [Plugin Security](https://developer.wordpress.org/plugins/security/), [Capabilities](https://developer.wordpress.org/plugins/security/checking-user-capabilities/) |
| REST and AJAX | Use native REST routes or authenticated WordPress action handlers as appropriate; authorize each operation | [REST API Handbook](https://developer.wordpress.org/rest-api/), [Adding Custom Endpoints](https://developer.wordpress.org/rest-api/extending-the-rest-api/adding-custom-endpoints/) |
| Lifecycle | Activation/deactivation hooks, versioned updates, guarded uninstall and site-context management | [Activation/Deactivation](https://developer.wordpress.org/plugins/plugin-basics/activation-deactivation-hooks/), [Uninstall](https://developer.wordpress.org/plugins/plugin-basics/uninstall-methods/) |
| Internationalization | Native PHP/JS translation APIs with approved roxyplayer-lite text domain | [Internationalization](https://developer.wordpress.org/plugins/internationalization/how-to-internationalize-your-plugin/) |
| Coding and accessibility | WordPress PHP, JS, CSS, HTML and accessibility standards | [WordPress Coding Standards](https://developer.wordpress.org/coding-standards/wordpress-coding-standards/) |
| Distribution | Standard plugin packaging, licensing, safe behavior and directory requirements | [Plugin Handbook](https://developer.wordpress.org/plugins/), [Detailed Plugin Guidelines](https://developer.wordpress.org/plugins/wordpress-org/detailed-plugin-guidelines/) |

Consult the [WordPress Code Reference](https://developer.wordpress.org/reference/) for individual functions and hooks. References are living documents; distinguish minimum-supported behavior from newer core or Gutenberg-plugin-only behavior. Do not require the separate Gutenberg plugin.

## 3. Native inheritance and UI integration

### WordPress administration

Use the real WordPress admin navigation, menu registration, screen context, current admin color scheme, native media modal, common controls and accessibility conventions. Do not reproduce the mockup's simulated WordPress shell or build a parallel admin application. The approved Playlists overview/editor and Settings Design Studio content must remain visually and functionally faithful. Use core components where they provide the required interaction without changing the approved interface. Implement only genuinely custom controls when needed. Scope plugin CSS to plugin-owned elements; do not globally reset or override WordPress admin, editor, themes or other plugins.

### Gutenberg and theme inheritance

Register the three approved block types with block.json and public core registration APIs on the server and client. Use WordPress editor-provided components, InspectorControls, toolbar, media selection and attribute updates where applicable. Support the iframe editor and real native editor context rather than a simulated editor shell. Use core block supports for approved alignment/layout and appropriate wrapper integration; opt in only to capabilities relevant to the approved block. Do not add extra editor controls merely because core supports them.

Honor the active theme's supported layout widths, default/wide/full alignment where available, outer block positioning, relevant inherited typography and native theme styles/presets for supported outer styling. Let WordPress generate block wrapper attributes/classes and respect applicable global settings and site editor behavior. Never edit the user's theme.json or global styles to force RoxyPlayer appearance. Do not implement a competing global theme-style engine. Verify classic and block themes and editor/frontend parity.

### Player settings precedence (unchanged approved decision)

Theme inheritance applies to supported WordPress integration and outer presentation, not an unrestricted replacement of the RoxyPlayer internal design. The player retains its approved default Dark theme, Gold accent, waveform, geometry, controls and artwork behavior. Resolve player-specific properties as follows:

1. Explicit validated block-level property override.
2. Persisted RoxyPlayer global property.
3. Approved RoxyPlayer default when unset.

Auto theme follows system preference as approved. Do not automatically override these values with the active WordPress theme palette, typography or border radius. The theme may style the supported outer wrapper; keep internal player styling scoped and consistent. Use native block supports or preset APIs where compatible with approved controls; do not expose conflicting controls or silently change precedence. Keep launcher corner style independent from pop-out player corner style. Global settings updates affect inherited values only. Reset to Global Settings removes block-level player overrides, not launcher configuration.

## 4. Native services and justified custom code

Use get_option/update_option/register_setting (with appropriate validated defaults and authorization) for global settings. Use the existing attachment APIs for audio and artwork; store attachment IDs and use native metadata when available. Do not bypass WordPress media restrictions or replicate media storage. Direct URL playback stays browser-native, with approved bounded metadata/analysis behavior and no arbitrary server proxy.

Retain the approved dedicated per-site playlist and track tables. The fact that WordPress supports custom post types does not reopen Decision 01. Use wpdb, the actual site prefix and charset/collation; create/upgrade via dbDelta where suitable, validate the resulting schema, use explicit versioned migrations for changes dbDelta cannot safely express, and use the Options API for schema version. Use native cache APIs only when beneficial; ensure correct site scoping and invalidation. Do not create a parallel database connection or ORM. Use standard multisite context and lifecycle APIs, including safe site switching/restoration.

Use native capability and nonce checks, documented WordPress REST route permission callbacks for any routes, and WordPress validation, sanitization, escaping, JSON and error APIs. Do not recreate authentication, authorization, routing, HTTP transport, translation, installation, updating or permission systems. Prefer existing documented safe HTTP APIs for any explicitly required server-side request, with the additional SSRF and size/time restrictions in the handover. Never expose private media or credentials.

The approved player engine is a legitimate custom subsystem: WordPress does not provide our specific vinyl/scratch/waveform, mixed playlist and independent pop-out experience as a ready-made core block. Implement that engine in shared scoped JS/CSS using native HTML audio and supported browser APIs. Preserve the approved limits, artwork, transfer behavior and graceful fallbacks. Likewise the plugin-specific playlist data model, ordering, metadata overrides and per-property settings resolution are justified custom domain logic. Do not replace them with a generic core Audio block if that removes approved behavior.

Use documented core hooks and block assets to load only necessary JS/CSS on applicable screens and pages, including dynamically rendered blocks in templates and synced patterns. Avoid simplistic detection based only on the current post content when it would miss actual rendered blocks. Do not load duplicate copies of React or WordPress packages already supplied by core. Build tools and development-only test dependencies may be used without bundling unnecessary runtime libraries.

## 5. Mandatory compliance gate for all batches

Before implementation, identify the relevant official WordPress references and public APIs for the affected subsystem. Document the reason for custom code where a native solution is unavailable or incompatible with the approved design. A technical preference is not permission to change architecture or UX.

RP-01 must establish WordPress Coding Standards checks (PHP_CodeSniffer/WPCS and appropriate JS/CSS checks for production code as it is introduced), compatibility testing for the approved minimum PHP and WordPress targets, and a native API review checklist. Development tooling does not change the no-mandatory-plugin/no-external-runtime-library decisions. Maintain these checks as batches introduce code. Review linter exceptions individually; do not disable meaningful standards wholesale to pass CI.

Each batch PR must record:
- Official WordPress reference links and minimum-version/API availability.
- Native APIs and components reused, and rationale for unavoidable custom code.
- Applicable WordPress coding standards, capability/security, translation and asset-scope results.
- Relevant editor/frontend, theme inheritance and Multisite compatibility results, with actual test coverage and not-applicable rationale.
- Confirmation that the design lock remains satisfied, and any owner-approved exception with its record.

Missing or failed applicable compliance checks, undocumented private API dependencies, unapproved design changes, or bypasses of native security block merge and deployment. Passing lint alone does not establish WordPress-native integration or official plugin directory approval. Preserve existing reference assets; do not lint/reformat immutable HTML mockups or the original logo.

This document establishes implementation standards. It does not claim that CI tooling, a production plugin, WordPress directory approval or deployment already exists.

## 6. JavaScript and CSS isolation — mandatory non-interference standard

RoxyPlayer must coexist with WordPress core, the active theme, WP Internals and unrelated plugins without altering their behavior or styling. This requirement applies to generated, handwritten, bundled, minified, inline and dynamically produced CSS/JavaScript, in administration, Gutenberg, the public frontend and the standalone player. No absolute compatibility claim may be made for untested third-party code. Any reproducible RoxyPlayer-caused conflict is a release blocker.

### 6.1 CSS containment

- Use an identifiable plugin-owned root for each player, launcher, settings screen and playlist manager. Use unique roxyplayer- prefixed classes, data attributes, custom properties, keyframe names and other named CSS constructs. Scope every production styling rule to its intended owned root, including selectors inside media/supports queries and any reset, pseudo-element or accessibility rule.
- The standalone HTML reference files may contain page-level selectors and generic names. They are immutable prototypes, not production stylesheets. Adapt their CSS into the scoped production implementation without changing approved visuals.
- Never target global html, body, :root, generic button, input, audio, svg, a, .button, .active or universal selectors outside a plugin-owned root. Do not modify global box sizing, resets, fonts, selection, cursor, scrollbars, focus outlines or theme tokens. Apply local normalization only to plugin-owned elements; do not restyle nested unrelated plugin markup.
- Set player custom properties on its own root, not the document root; resolve each instance independently. Respect native WordPress block wrapper/layout inheritance and the approved player-specific appearance precedence. Do not overwrite WordPress presets or global styles.
- Prefix animation names and identifiers, use instance-unique IDs and SVG definition/reference IDs where repeated markup requires them. Do not use global SVG symbol IDs shared with unrelated code.
- Prefer low, intentional specificity, explicit local styles and supported WordPress APIs. Avoid indiscriminate !important, global cascade changes and z-index escalation. Do not modify another plugin's stacking contexts, overflow, modal behavior or document scroll handling. Use native dialogs/components where suitable; if a plugin-owned overlay requires temporary state, restore only state owned by RoxyPlayer on close and cleanup.
- Keep admin, editor controls, editor canvas, frontend and standalone popup styles appropriately separated. A standalone document may style its own document shell only if that shell is exclusively RoxyPlayer-owned. Never reuse standalone shell styling on shared WordPress pages.

### 6.2 JavaScript containment

- Use ES modules or private lexical/module scopes. No unqualified global exports or generic global names; if a documented integration genuinely requires a global, expose only a uniquely prefixed minimal interface with a clear justification. Do not monkey-patch browser prototypes, WordPress/jQuery/React APIs, other plugins, native audio methods, global fetch or event dispatch.
- Mount only on verified RoxyPlayer-owned roots, with root-relative DOM queries and event delegation. Do not scan or mutate generic media elements, all buttons, all links or unrelated blocks. Use unique selectors, namespaced event names and per-instance state. Coordinate play/pause between RoxyPlayer instances only; never pause or manipulate another plugin's audio/video.
- Do not overwrite window.onload, document handlers, existing listeners, shared global stores, or other plugins' data. Restrict preventDefault, stopPropagation, keyboard shortcuts, touch/pointer handling and drag behavior to RoxyPlayer's own applicable interaction. Respect Gutenberg/editor and site shortcuts outside the owned controls.
- Initialize idempotently; avoid duplicate initialization, listeners and timers when blocks are re-rendered or removed. Dispose owned event listeners, observers, timers, audio resources, object URLs and pending async work on unmount or source change. Use scoped observers only when necessary. Do not remove listeners or cancel tasks owned by another component.
- Keep the approved named-window pop-out behavior, using a collision-resistant RoxyPlayer-specific window identity scoped appropriately to site context. Validate sender, origin, source and protocol messages; never attach broad cross-window handlers that intercept unrelated messages. Maintain independent playback after opener closure.
- Namespace WordPress script/style handles, REST namespaces, action/filter names, data keys and any browser storage keys. Do not clear shared storage, modify other registrations or deregister/enqueue replacement copies of core or third-party assets. Reuse WordPress-provided dependencies; no bundled duplicate React, jQuery or other core libraries.
- If an optional integration with another plugin is ever approved, use its documented public API with feature detection and graceful absence handling; do not assume load order or reach into private implementation state.

### 6.3 Native asset loading

Register/enqueue through documented WordPress APIs and block.json with unique handles and accurate dependency/version declarations. Load admin assets only on RoxyPlayer screens, editor-specific assets only in the proper editor context, and frontend player assets only where the actual block/player is present (including rendered templates and patterns). Verify behavior under supported themes and WordPress's asset-loading modes; do not rely solely on a scan of current post content. Share the engine asset among multiple RoxyPlayer blocks without multiple downloads or repeated initialization. Do not inject unmanaged scripts/styles or require a global stylesheet or JS runtime on unrelated pages.

Official references: [WordPress enqueuing scripts](https://developer.wordpress.org/plugins/javascript/enqueuing/), [wp_enqueue_style](https://developer.wordpress.org/reference/functions/wp_enqueue_style/), [block metadata and assets](https://developer.wordpress.org/block-editor/reference-guides/block-api/block-metadata/), [JavaScript best practices](https://developer.wordpress.org/themes/advanced-topics/javascript-best-practices/), and [common plugin issues](https://developer.wordpress.org/plugins/wordpress-org/common-issues/).

### 6.4 Mandatory CI and coexistence checks

RP-01 must define isolation checks and asset-handle/naming conventions. From the first batch containing production CSS/JS, inspect authored and compiled output for unintended global selectors, identifier collisions and global modifications, and add relevant automated browser regression coverage. Do not lint or rewrite immutable source mockups as production code.

- Compare a representative fixture page and admin screen with RoxyPlayer absent versus present: unrelated buttons, forms, links, media, dialogs, blocks, and plugin controls must retain their styling and interactions. Include a page without RoxyPlayer and assert no RoxyPlayer frontend assets load.
- Exercise multiple instances of all supported player types; distinct settings, artwork, geometry and controls must not leak between instances. Check intended RoxyPlayer-only audio coordination, unique IDs, keyboard/pointer interactions and cleanup through editor re-render/removal.
- Use classic and block themes with deliberately overlapping generic classes, CSS custom properties, selectors and representative third-party script/media behavior. Check frontend, editor and admin for unexpected console errors, duplicated core dependencies, asset-handle conflicts, style leakage and altered unrelated event behavior.
- Test the final package with the demo site's existing plugins, including WP Internals when available, without changing, disabling or updating them. Record actual plugins/themes and browser coverage. Never claim universal third-party compatibility.
- Include isolation results and scoped-asset evidence in each relevant batch's PR/design-conformance report; explain genuinely inapplicable checks. A failed applicable check or unresolved conflict prevents merge/deployment. Fix the plugin's own implementation, not the unrelated plugin/theme. Any necessary departure from the approved design requires prior owner approval.

This is an implementation and verification requirement, not evidence that these automated checks are already installed or that a production plugin has been tested.

## 7. Clean code and continuous optimization — mandatory quality standard

Maintain production-quality code from RP-01 onward. Every batch must leave the plugin maintainable, secure, efficient, and at least as reliable as before. Optimization is continuous, not deferred to RP-08 or release preparation. Preserve the design lock, WordPress-native integration, asset isolation, accessibility and existing functionality. Never remove an approved feature, weaken security or reduce test coverage merely to improve a metric.

### 7.1 Maintainability and architecture

- Follow the official WordPress coding standards and the supported minimum PHP/WordPress versions. Use consistent naming, formatting, namespaced classes and handles, descriptive functions and documented public contracts. Keep translation strings and user-facing errors consistent.
- Organize code into cohesive modules with clear responsibilities: bootstrap/lifecycle, database and repositories, settings resolution, media/source resolution, admin, Gutenberg integration, and the shared player engine. Share business logic and validation across callers; do not duplicate implementations in individual blocks or screens. Prefer straightforward code and native APIs over unnecessary abstraction, frameworks or speculative features.
- Keep functions focused, explicit inputs/outputs, predictable state ownership, limited side effects and understandable control flow. Use appropriate type declarations where compatible, precise validation and consistent error handling. Document non-obvious invariants, units, security boundaries and reasons for exceptions rather than narrating obvious code.
- Remove dead code, unused dependencies/imports, stale compatibility branches, debug output, duplicate logic and obsolete production assets as part of the relevant batch. Do not accumulate temporary workarounds without a documented reason and follow-up. Preserve historical immutable reference assets and useful regression fixtures.
- Separate editable production sources from generated/minified assets. Make builds reproducible with pinned development dependencies and checked-in build configuration where applicable; verify generated output matches its sources. Never hand-edit compiled bundles as a substitute for maintaining source. Keep build tools and development-only dependencies out of the installable runtime package.

### 7.2 PHP, database and server efficiency

- Use the existing WordPress request lifecycle, native services, prepared SQL and explicit site context. Avoid redundant option reads, repeated schema checks or migrations on ordinary frontend requests, unnecessary queries and writes, N+1 query patterns and unbounded result sets. Query only needed columns/rows, paginate large administration lists and use batched reads where appropriate.
- Use indexes that match measured playlist lookup and ordering patterns. Inspect query plans on representative small and larger datasets when changing significant queries or indexes; do not add redundant indexes or assume a custom table is automatically faster. Keep CRUD atomic where supported and migrations safe, repeatable and non-destructive.
- Use native WordPress caching when measurement justifies it; scope cache keys per site/context, invalidate on the relevant writes and avoid stale playlist/settings data. Do not make an external cache or persistent object cache a requirement. Avoid large unnecessary autoloaded options.
- Validate and bound input sizes, remote requests, loops, timeouts, memory and work on every path. Do not perform full remote audio downloads or metadata processing on unrelated page requests. No telemetry, speculative prefetch of entire audio files, persistent background polling, unnecessary schedules or server-side proxying.
- Preserve capability checks, nonce/CSRF protection, output escaping and all other security controls. Handle failed requests and data operations explicitly; never suppress errors to make benchmarks or CI appear successful.

### 7.3 JavaScript, CSS and playback efficiency

- Reuse the shared player engine and stylesheet across instances, rather than copying the engine per block. Respect the conditional native enqueue and isolation requirements in section 6. Keep runtime dependencies minimal; avoid duplicate WordPress packages, libraries, network requests and repeated initialization.
- Prefer native browser primitives, root-local DOM updates and event-driven work. Avoid repeated whole-list rendering, layout thrashing, excessive allocations, unbounded observers, unnecessary animation loops and high-frequency global listeners. Batch DOM reads/writes where needed; throttle or coalesce expensive high-frequency work only where interaction and audio fidelity are preserved.
- Keep animation, waveform and scratch work appropriate to active player state; do not continually redraw or decode inactive/unsupported media. Preserve the baseline's actual waveform and audible scratch behavior, playback timing and eligibility limits. Use bounded decode/cache work, cancellation for stale async operations, and prompt release of owned listeners, timers, audio buffers, contexts and object URLs when no longer needed. Never interrupt the independent pop-out's valid playback by cleaning up its opener.
- Maintain instance-scoped, readable CSS, meaningful tokens and shared rules. Remove duplicate/unused production rules without changing computed appearance, responsive behavior or theme inheritance. Prefer simple selectors and efficient compositor-friendly animation when compatible with the approved visual design.
- Build compact production CSS/JS where beneficial while retaining readable source and equivalent behavior. Avoid over-optimization, unnecessary polyfills and code complexity without evidence of benefit.

### 7.4 Continuous measurement and acceptance

RP-01 must establish the quality review checklist, applicable automated lint/static analysis and test commands, and a repeatable performance measurement approach. Establish baselines as the relevant production features become available. From the first batch affecting each subsystem, record the actual applicable measurements rather than waiting for the final hardening batch.

Measure representative workloads under documented, repeatable conditions:
- Plugin ZIP and production JS/CSS sizes (raw and compressed where applicable), asset/request counts, and proof that unrelated pages do not load player assets.
- PHP/request time, database query count/time, relevant query plans, and memory use with representative playlist sizes; distinguish cold and warm cache runs and account for fixture/environment differences.
- Editor/admin responsiveness, frontend initialization, multiple-player behavior, playback/seek responsiveness, long-playlist rendering, analysis limits, and memory/resource cleanup after repeated mounts and source changes.
- Functional, security, accessibility, compatibility and visual regression results against the immutable design references.

Compare with the last accepted batch for equivalent workloads. Record the browser/runtime, fixtures, conditions, measured results, and any material differences. Use repeated measurements where timing variability matters; do not present a single noisy observation as a reliable improvement. There are no invented universal performance budgets or benchmark results. Establish justified thresholds from real baselines, with reproducible regressions and agreed budgets becoming CI gates as measurement support matures.

Each batch PR must document code review, applicable lint/static analysis and regression results, the measured performance impact of relevant changes, optimizations made, and justified non-applicable checks. Block merge and deployment for unresolved correctness, security, maintainability or material performance regressions attributable to the batch. Do not disguise regressions by weakening tests, increasing limits or changing fixtures without justification. Feature-related unavoidable trade-offs must be measured and documented; changes to approved behavior or scope require explicit prior owner approval.

This is a binding engineering requirement, not evidence that production code, automated quality gates or performance baselines already exist. The immutable design files must not be rewritten or minified to satisfy production quality checks.
