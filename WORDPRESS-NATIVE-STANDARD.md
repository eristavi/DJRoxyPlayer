# RoxyPlayer Lite — WordPress-native engineering standard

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
