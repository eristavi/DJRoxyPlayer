# RoxyPlayer Lite — WordPress development handover

**Owner policy — 12 December 2026:** [Direct demo deployment](CI-WORKFLOW.md) supersedes all earlier CI, automated regression, evidence and acceptance prerequisites for development merges and btcy.eu demo updates. Preserve approved design, security, native architecture and data; fix issues through manual demo testing. No automated test suites are to be triggered during development.

**Approved design:** 12 December 2026  
**Status:** All six architectural decisions approved; implementation not started  
**Repository:** [eristavi/DJRoxyPlayer](https://github.com/eristavi/DJRoxyPlayer)  
**Demo site:** https://btcy.eu  
**Companion:** [Development plan](DEVELOPMENT-PLAN.md)

**RP-WP-02 update — 20 December 2026:** RoxyPlayer Lite 1.0.6 directory review candidate uses the saved 1.0.5 source (including three-second scratch preload). Automatic waveform generation continues on its existing eligible screens without status UI on Dashboard or post editors; media and RoxyPlayer screens receive inline status and existing controls. Database migration notices are limited to owned screens. Contributor is `risi`; name, slug, permissions, nonces, REST routes and audio/data behavior remain unchanged. No demo deployment or CI is authorized for this batch. The official Plugin Check and live WordPress regression must still be completed before resubmission; local static and isolated queue verification are not substitutes.

**RP-QI-01–03 — 22 December 2026:** Owner authorized v1.0.7 remediation, main merge and btcy.eu deployment in one batch, no CI tests or changes to Site Internals. Build on exact deployed v1.0.6; see [inspection remediation](docs/RP-QI-01-03.md) for scope and residual observations.

**RP-QI-04–05 — 22 December 2026:** Owner authorized v1.0.8 request-boundary and performance corrections, main merge and btcy.eu deployment as one batch without CI tests or any Site Internals changes. See [remediation and unchanged rating assessment](docs/RP-QI-04-05.md).

**RP-QI-06 — 22 December 2026:** Single batch addressing the owner's v1.0.8 export. v1.0.9 keeps the approved storage contract, runtime design and unchanged Site Internals assessment model. See [residual inspection remediation](docs/RP-QI-06.md); no CI tests or public release.

## 1. Authority and scope

**Mandatory WordPress-native standard:** Follow [WORDPRESS-NATIVE-STANDARD.md](WORDPRESS-NATIVE-STANDARD.md) in every batch. Prefer official public core APIs and supported native inheritance, verify minimum-version compatibility, and preserve the design lock. Any conflict with an approved decision requires explicit prior owner approval.

**Mandatory design lock:** Read [DESIGN-LOCK.md](DESIGN-LOCK.md) before every batch. Approved visual, behavioral and architectural decisions are frozen; reference integrity and design conformance are mandatory merge and deployment gates. Any deviation requires explicit prior owner approval.

This is the consolidated WordPress integration specification derived from the approved design discussion, the original player technical handover and the final interactive HTML references. The original [HANDOVER.md](HANDOVER.md) and [roxy-player-base.html](roxy-player-base.html) remain immutable Baseline 01 references. [GUTENBERG-DESIGN.md](GUTENBERG-DESIGN.md) records the approved Gutenberg designs. This handover adds the WordPress integration, not a replacement player design.

Implement the approved functionality, appearance and workflows rather than redesigning them. Retain the exact source mockups as reference files; develop production PHP, JavaScript and CSS separately. Where mockups simulate WordPress or contain silent demo data, replace simulations with real WordPress integration. Do not copy illustrative sample playlists into production installations. No PHP plugin or deployment workflow has been implemented by this consolidation.

Lite scope: a dedicated playlist manager, native Media Library and direct URL audio sources, global Settings based on the approved Design Studio, three native Gutenberg blocks, and independent browser pop-out playback. No separate Audio Manager, dashboard, registration, premium prompts, mandatory dependencies, telemetry, cloud storage integrations, sticky site player, AJAX site navigation, PWA or Document Picture-in-Picture. Lite and Pro must share a compatible core and data architecture; Pro-specific features are outside this handover.

## 2. Canonical reference files

All source assets are kept in the repository root, including the two administration entry points which share a common standalone mockup implementation.

| File | Authority | Bytes | Git blob SHA |
| --- | --- | ---: | --- |
| [roxy-player-base.html](roxy-player-base.html) | Approved Baseline 01 engine and visual language; Settings Design Studio | 95275 | `5ebeb594bf62369c842bbdf1f4dabd2e3141246e` |
| [Vynil Yellow.svg](Vynil%20Yellow.svg) | Original approved brand artwork | 2077 | `9ff971ab22f64e17efe329ff84121f1510473ebf` |
| [roxy-playlists.html](roxy-playlists.html) | Playlists overview and manager | 80136 | `fffc8462a59a8a696764f3b8a17d1fcfb7e1a9ec` |
| [roxy-playlist-editor.html](roxy-playlist-editor.html) | Playlist editor, including From URL | 80140 | `b0439e79613ac6e3ff8978b903d982492c02e94a` |
| [roxy-gutenberg-single-player.html](roxy-gutenberg-single-player.html) | Shared Gutenberg editor design and Single Player block | 121107 | `96b4fb5db33f1b245737f3599c768c79fb90fcdd` |
| [roxy-gutenberg-playlist-player.html](roxy-gutenberg-playlist-player.html) | Playlist Player block | 125935 | `2a6cdd352db15fe79e954d749ba09cc2a2d35ea3` |
| [roxy-gutenberg-popout-player-revised.html](roxy-gutenberg-popout-player-revised.html) | Corrected Pop-out Player block; supersedes unapproved prototype | 148462 | `95f1a5af026a14c56d95eaec59a3cf65985bdc5f` |

SHA-256 manifest (source bytes):

```text
9aacd678d23c3d773d74c6e77e4fd3bbe96facf953b3f2c6c83e17fd792efa06  roxy-player-base.html
4467c7176a007ba8352d89b165e724b53e8bec3797445fbd4cabb981fa39ffa6  Vynil Yellow.svg
9301242f3e56840307af6fc5bd6b4301507bef50ffccbefb288dc60a1d85c5b8  roxy-playlists.html
286639dffef762a8b8ebc5c81f979c50006aae1fd9d65c21f0adf6223f60969c  roxy-playlist-editor.html
ed0e4013f12f7745a546c6e7d1ad6ad871f2c8fdadd550cc7e1b35e286b53639  roxy-gutenberg-single-player.html
f90dba45c6842657e1b9a7e5ee59aaf17c5f285f1fe42086f249274cbc8b3a5d  roxy-gutenberg-playlist-player.html
3ea61d63ec55b2244bdf03e675ad965eeb9a323b488c5d7c2bd318471d2a4e52  roxy-gutenberg-popout-player-revised.html
```

Download the HTML files and open them in a browser, preferably through a local HTTP server. The administration mockups simulate media selection and session-local state; the Gutenberg mockups simulate block persistence. Silent sample playback is not evidence of actual media playback. Use authorized real audio fixtures to verify the production engine. Previously reported Chromium checks do not establish full WordPress or cross-browser compatibility.

## 3. Decision register

| Decision | Approved outcome |
| --- | --- |
| Administration and audio sourcing | Dedicated RoxyPlayer menu; Playlists landing and Settings only; native media selection plus From URL |
| Playlist editing | Separate overview and editor, inline track metadata and circular artwork edits, ordered references |
| 01 — Database architecture | Option B: dedicated playlist and track tables |
| 02 — Settings | Option B: global defaults with independent per-property block overrides |
| 03 — Single Player block | Approved Single Player Gutenberg HTML |
| 04 — Playlist Player block | Approved Playlist Player HTML; centralized track management |
| 05 — Pop-out Player block | Approved revised HTML; independent launcher/player corner settings |
| 06 — Lifecycle and compatibility | Approved modern platform targets, data preservation, shared Lite/Pro architecture, identity, security and performance |

## 4. Plugin identity and branding

| Property | Approved value |
| --- | --- |
| Name | RoxyPlayer Lite |
| Slug / text domain | roxyplayer-lite |
| PHP namespace | RoxyPlayer |
| Gutenberg namespace | roxyplayer |
| Data table suffix prefix | roxy_ |
| Initial development version | 0.0.1 |
| First stable public release | 1.0.0 |
| Future plugin distribution license | GPL-2.0-or-later |

Preserve the existing repository MIT LICENSE and its copyright notice. The approved future plugin license does not retroactively replace the baseline license. Include appropriate licensing and attribution in the actual plugin distribution and verify all bundled assets and dependencies before release.

Use the supplied original yellow SVG for the admin menu, block branding, popup favicon and future plugin-directory identity. Its center is #FFD600. Do not recolor the official brand mark with the player theme; the player fallback vinyl label uses the selected player accent and contrast-adapted text. Preserve the exact logo as a reference; any needed production raster assets or WordPress icon adaptations must derive from it.

## 5. WordPress administration

The top-level RoxyPlayer menu lands on **Playlists**. Only **Playlists** and **Settings** are exposed as its primary screens. No dashboard/welcome/promotional screens or separate Audio Manager. Create/edit playlist is an action inside the Playlist Manager.

### 5.1 Playlists overview

Use the approved roxy-playlists.html layout. A clean native-style table shows optional cover, name, optional description, track count, calculated total duration and actions. Search by playlist name/description. Add Playlist opens the editor. Clicking the name or Edit opens the existing playlist. Duplicate creates a distinct playlist and independent track records, retaining source references rather than copying media. Delete requires confirmation and removes only plugin playlist/track data. It never deletes media files. Provide empty, loading, missing-source and error states. Preserve existing published blocks as references; if a playlist is deleted, gracefully show an unavailable/empty state rather than selecting a different playlist.

### 5.2 Playlist editor

One workspace based on roxy-playlist-editor.html, including:
- Required playlist name; optional description; optional cover from native WordPress Media Library (choose/upload/change/remove).
- Audio selection using native WordPress media modal restricted to audio, supporting upload and multi-select. Store attachment IDs, not copied binaries.
- From URL adds a direct playable HTTP(S) audio resource; mixed media/URL entries use one track list. Display source type; allow editing the URL on existing URL entries.
- Inline title and artist editing by clicking the field; Enter or blur commits the edit to the draft; Escape cancels. Store overrides for that playlist entry only. Do not change attachment metadata or the MP3.
- Click the track vinyl to choose/upload replacement artwork using the image media modal; offer restore original/automatic artwork. Track artwork is always cropped into the circular label inside the record, never replaces the vinyl itself.
- Drag and drop to reorder, with keyboard-accessible up/down controls. Remove entry without deleting its original media or affecting other playlists.
- Display track count and automatic duration; unknown duration is unknown, not zero. Show known subtotal plus unknown count where needed.
- Save validated changes and order together; reopen to verify persistence. Warn on unsaved changes as appropriate. Display actionable errors instead of claiming a failed save succeeded.

Use native WordPress media permissions and UI. Native WordPress APIs are the source of attachment references; do not make a parallel media library. The mockup media modal, sample entries and session state are demonstrative only.

### 5.3 Direct URL sources

Accept direct HTTP(S) audio URLs, not streaming-platform pages or embedded service players. HTTPS is preferred and secure contexts can reject mixed-content HTTP. No cloud accounts, imports, server proxying or download/copy of remote audio as part of normal playback. URL syntax and actual playability are different checks. Offer a bounded availability test, duration and metadata detection on a best-effort basis, plus clear unverified/error state. Manual metadata remains available and is never silently overwritten by auto-detection.

Prefer browser-side native playback and metadata probing with explicit limits. External CORS restrictions may permit normal HTML audio playback but prevent reading bytes, decoding, artwork extraction, waveform or audible scratch analysis. Do not make analysis success a prerequisite for playback. Failed network requests, redirects, expired URLs, unsupported codecs, missing media and unknown durations must degrade gracefully. Do not fetch complete remote files merely to discover duration or metadata. If a server-side probe is ever required, enforce public HTTP(S) targets, reject loopback/private/link-local/reserved addresses and credentials in URLs, validate every redirect, use bounded timeout and response size, and guard against SSRF/DNS rebinding. No arbitrary server-side URL proxy.

### 5.4 Metadata and artwork resolution

Playlist-entry or single-block custom title/artist overrides take precedence over available automatic metadata, with filename/URL-derived display fallback when metadata is missing. Keep automatic metadata distinct from overrides so restoring automatic values works. The vinyl's label follows custom track artwork (if enabled) → usable embedded cover → centered title/artist label → ROXY fallback. Use the approved base engine's fallback behavior for metadata-free files rather than forcing filename text into the record. Use selected accent with contrasting text for fallback label. Main and miniature vinyls follow the same circular crop; the main label rotates with the record. Playlist cover is separate from individual track cover and can be used in the playlist header or launcher. Do not modify the source file to apply metadata edits.

## 6. Dedicated data architecture (Decision 01)

Use two plugin-owned per-site tables named with the actual WordPress prefix:
- `{$wpdb->prefix}roxy_playlists`
- `{$wpdb->prefix}roxy_playlist_tracks`

Use the WordPress Options API for global settings, schema version and uninstall preference; individual block overrides live in block attributes. No playlist custom post type, separate audio registry or storage of audio/image binaries in plugin tables.

The following field contract is a proposed implementation-level mapping of approved behavior, not an already deployed schema. Final SQL types, defaults and indexes must be validated in the foundation batch on MySQL and MariaDB.

| Playlists field | Purpose |
| --- | --- |
| id | Stable unsigned numeric primary key |
| name | Required validated display name |
| description | Optional text |
| cover_attachment_id | Nullable image attachment reference |
| created_at, updated_at | UTC timestamps |

| Playlist tracks field | Purpose |
| --- | --- |
| id | Stable unsigned numeric entry primary key |
| playlist_id | Parent playlist ID |
| sort_order | Deterministic order within playlist |
| source_type | Media attachment or direct URL |
| attachment_id | Nullable audio attachment ID, used for media source |
| external_url | Nullable validated HTTP(S) URL, used for URL source |
| title_override, artist_override | Nullable entry-specific text; null means automatic |
| artwork_attachment_id | Nullable custom image attachment reference; null means automatic |
| duration_seconds | Nullable known duration, optionally fractional |
| auto_title, auto_artist | Optional cached detected metadata, separate from manual overrides |

Keep metadata cached only as needed; embedded covers can be resolved via the media/engine, not stored as arbitrary blobs in these tables. Source records must resolve to exactly one valid source kind. Index playlist_id and sort_order (with stable id tie-breaker), and attachment IDs where lookup is needed. Playlist ID is stable across normal edits. Track count and duration are derived, not independently editable. Use WordPress charset/collation and prepared queries with validated IDs. Design CRUD, copy, reorder and deletion to avoid orphan records or partial updates; use transactions where supported by the selected storage engine, and handle failure safely. Do not rely on WordPress post meta or foreign-key cascades being present.

Use a central repository/service API for admin and block rendering. Keep versioned, idempotent migrations non-destructive; use the WordPress database upgrade utilities where appropriate, with explicit migrations when needed. Use appropriate per-site prefix and site context for Multisite, including network activation and new sites. Shared media references remain scoped to their site. Upgrading from Lite to Pro must retain stable table names, IDs, options and block attributes; avoid resetting or silently downgrading an existing schema. Future additions must be backward-compatible or handled by explicit versioned migrations.

## 7. Global Settings page (Decision 02)

Use the original player HTML Design Studio as the actual Settings page design. Do not invent a separate settings layout or redesign the three previews. Integrate with WordPress admin, use real live preview behavior for single, playlist and popup, add explicit Save Settings, persisted options and success/error feedback. Reset to defaults must be deliberate and persisted only through the defined save flow. The preview may use demonstration data or authorized user-selected audio without seeding production playlists.

| Property | Approved choices / default |
| --- | --- |
| Theme | Dark (default), Light, Auto |
| Accent | Gold #F6CB49 (default), Coral, Blue, Mint, Lavender, custom |
| Waveform style | Bars (default), Rounded, Line |
| Waveform height | 36–100 px, step 4, default 72 px |
| Corner style | Sharp 4 px, Soft 18 px (default), Round 28 px |
| Cover artwork | On by default |
| RoxyPlayer credit | Off by default |

Every block inherits global settings by default. In the approved Gutenberg design, enable Customize this player to reveal the individual controls. An override object contains only properties explicitly overridden; absent means inherited. Resolve each property independently; false/zero-like valid values must not be confused with absence. Changes to globals affect inherited properties automatically, not explicitly overridden properties. Each property can return to inheritance; Reset to Global Settings removes all player appearance overrides. Validate values against the same schema server-side and client-side. Block previews and frontend rendering must use the same resolution logic.

Add the approved Data management option near the bottom of Settings: **Delete RoxyPlayer data when uninstalling the plugin**, off by default. Clarify irreversible plugin-owned data deletion and that source media remains intact.

## 8. Gutenberg blocks

Register three native blocks under the roxyplayer namespace; proposed identifiers for implementation are roxyplayer/single-player, roxyplayer/playlist-player and roxyplayer/popout-player. Final IDs must remain stable once released. Use the approved HTML interfaces, shared control components and native Gutenberg toolbar/alignment integration. Do not duplicate the engine for each block. Recommended server-rendered/dynamic integration resolves current global options and playlist data at render time. Cache invalidation must ensure playlist/global changes are reflected after normal WordPress/cache refresh, without editing every post.

### 8.1 Single Player (Decision 03)

Reference: roxy-gutenberg-single-player.html.
- Source: one native audio attachment or direct URL.
- Auto-detect title/artist/artwork; allow per-block overrides and restore automatic artwork.
- Appearance: inherited global settings or individual overrides.
- Native default/wide/full alignment where supported by theme.
- Interactive editor preview; full approved embedded single player on the frontend, including pop-out.
- Store source reference, metadata overrides and block settings in attributes; do not create a playlist or database entry for single tracks.

### 8.2 Playlist Player (Decision 04)

Reference: roxy-gutenberg-playlist-player.html.
- Search/select an existing saved playlist; show inherited cover, description, count and duration.
- Provide Manage Playlists navigation to the dedicated manager, not track editing.
- Display controls: show playlist name, show playlist cover, shuffle by default.
- Inherit order, track metadata and artwork from manager. Never allow per-track editing, reordering or duplicate playlist contents in Gutenberg.
- Store selected playlist ID and block display/appearance overrides only, plus native alignment.
- Interactive editor preview and approved frontend playlist controls with pop-out.
- Missing/deleted playlist or unavailable track: explain safely, allow reselection in editor, and avoid broken or unrelated playback on frontend.

### 8.3 Pop-out Player (Decision 05)

Reference: roxy-gutenberg-popout-player-revised.html only.
- Source is a single track (same source/metadata contract as Single Player) or saved playlist (same selection contract as Playlist Player).
- Website displays a launcher only, not an embedded audio player.
- Button launcher: customizable text, small/medium/large, independent corner style Sharp 4 px / Soft 18 px default / Round 28 px, color inherited from player accent or custom, automatically contrasting foreground, left/center/right alignment.
- Artwork launcher: RoxyPlayer vinyl, original album/playlist artwork, or custom image, size 100–360 px, alignment. Source artwork falls back gracefully. Button controls hidden when Artwork selected; switching back restores previous button values.
- **Launcher corner style and player corner style are independent.** Resetting player appearance must not reset launcher styling. Global appearance inheritance applies to the actual pop-out player.
- Click opens a standard independent browser window and attempts playback under browser policies. Clicking same source focuses the existing window without restart; a different source can replace the source in the existing window. Blocked popups and blocked autoplay receive usable feedback and manual Play fallback.
- Playback must continue after navigating or closing the original page when successful; the receiving window owns its transport and resources.

Preserve the base pop-out's larger centered vinyl, fixed controls, scrollable playlist, responsive compact mode and named-window reuse. Request minimal native browser chrome and theme-color where supported, but accept browser-owned controls; do not promise hidden or colored desktop chrome. Reuse must respect same-origin security and current source identity; validate sender, origin, message type and transfer ID. Do not transfer authentication secrets or trust arbitrary cross-window messages. WordPress popup endpoint/route design is an implementation detail, to be developed without requiring the opener to remain alive.

## 9. Shared playback engine and frontend integration

**Continuous code quality and optimization:** Section 7 of [WORDPRESS-NATIVE-STANDARD.md](WORDPRESS-NATIVE-STANDARD.md) applies from RP-01 onward. Every batch must deliver clean, maintainable, measured and appropriately optimized production code, preserve the design and native/isolated integration, and resolve applicable quality and material performance regressions before merge or deployment. RP-01 establishes the review, lint/static-analysis and performance-measurement foundation; later batches add relevant measurements as features become available.

**Asset isolation:** Apply the mandatory CSS/JavaScript non-interference rules in section 6 of [WORDPRESS-NATIVE-STANDARD.md](WORDPRESS-NATIVE-STANDARD.md). Generated and production assets must remain scoped, use unique names and native enqueue APIs, and pass applicable cross-plugin/theme coexistence checks before merge and deployment.

The approved [original HANDOVER.md](HANDOVER.md) is authoritative for baseline behavior, source map, transfer protocol, actual waveform and scratch limits, and regression checklist. Adapt the engine to WordPress data sources without discarding existing features:
- Native audio transport, play/pause, seekable waveform, time, +/-10 seconds, volume/mute, repeat, previous/next, shuffle, active track, normal playlist advance.
- Real waveform for eligible audio and a functional plain progress fallback. No fabricated waveform for real unsupported audio.
- Rotating vinyl, pause-in-place, forward/reverse real PCM scratching when eligible, silent jog fallback, keyboard controls, pointer cancellation and safe resume. No generic scratch sample.
- Existing approved limits: waveform up to 35 MiB / 900 seconds; audible scratch up to 35 MiB / 360 seconds and 128 MiB decoded scratch cache; bounded ID3 tag 16 MiB and embedded image 8 MiB. Keep resource limits and do not load full large files for analysis; analysis must not block standard playback.
- Transfer source, collection, index, state, time, volume, mute, repeat/shuffle, artwork, available waveform and appearance. For a playing embedded source, pause it only on confirmed receiving playback. Keep paused sources paused when transferring from embedded players; direct launcher click attempts playback. Manual fallback for autoplay restrictions. Clean up object URLs, audio contexts and listeners; preserve window-owned resources after opener closure.

Use one shared engine, isolated per-instance state and instance-scoped CSS. Embed players without conflicting with themes or each other. Preserve approved interaction coordination between embedded players. Load frontend assets only where needed, including standalone pop-out pages, and load editor/admin assets only in relevant screens. No external JS/CSS libraries or CDN resources; native WordPress APIs and registered core script dependencies are allowed. No scheduled tasks, telemetry or external requests except user-selected audio resources (and native WordPress's ordinary operations). Accessibility: labeled controls, visible keyboard focus, contrast-aware accents, keyboard reorder, responsive layout and reduced-motion handling without losing transport functionality. Do not claim certification or universal device support before testing.

## 10. Lifecycle, platform compatibility and security (Decision 06)

| Area | Approved requirement |
| --- | --- |
| WordPress | 6.9+ |
| PHP | 8.3+; no PHP 7.4 or 8.2 test requirement |
| MySQL | 8.4+ recommended |
| MariaDB | 10.11+ recommended |
| Multisite | Supported, per-site data |
| Themes | Classic and block |
| Browsers / mobile | Chrome, Firefox, Safari, Edge; Android and iOS |
| Additional plugin dependencies | None |

These are approved target requirements, not established support claims. Validate through CI and actual environment checks. On activation create or recognize tables, initialize only missing defaults and record schema version. Register menu/blocks during normal WordPress hooks, not only activation. On update perform versioned non-destructive migrations. On deactivation retain settings and data. Uninstall retains plugin-owned data unless explicit uninstall deletion preference is enabled; never delete original Media Library files. Guard uninstall context and scope cleanup to the plugin's own tables/options. For Multisite, respect site/network activation context and each affected site's deletion preference. Protect shared Lite/Pro data from uninstalling one edition while another depends on it. Reinstall recognizes existing data. Published block content is not deleted by plugin uninstall. No activation wizard or sample data.

Use least-privilege WordPress capabilities for read/edit/manage operations; enforce server-side on every administrative mutation and media access. Nonces prevent CSRF, not substitute for authorization. Validate IDs, source kind, URLs, override values and media types; sanitize strings, escape output contextually, use prepared SQL and safe JSON serialization. Avoid exposing private attachments or draft playlist data in public endpoints: only resolve public playback data according to WordPress content permissions and necessary visibility. Public rendering must not grant administrative abilities. Limit remote probes, payloads, decode work and cross-window messaging. Handle failures explicitly; no destructive migration or automatic cross-plugin changes. Use safe rollback and test fresh install, upgrade, deactivate/reactivate, uninstall/reinstall both modes and Multisite.

## 11. Demo and release workflow

Demo site: https://btcy.eu. The user reports four GitHub Actions secrets configured for this repository:
- WP_WEBSITE
- WP_USERNAME
- WP_USER_PASSWORD
- WP_USER_EMAIL

Repository read/write/admin access was verified in the prior decision step. Secret listing and actual credential validity could not be verified using the available connector. Do not request or print secret values. Credentials remain GitHub Actions secrets, never repository content, workflow artifacts, URL query strings or logs. Determine the supported authenticated deployment mechanism during the foundation batch. Validate whether WP_USER_PASSWORD is an application password or another authorized authentication method; do not assume normal account credentials work for REST authentication or plugin installation. WP_USER_EMAIL is an available account identifier if the chosen method needs it, not evidence that an email is required. Validate expected HTTPS host, authenticated identity, plugin installation/update capability and site environment before any mutation. Use sanitized result messages. If authentication fails, report it and obtain an approved supported authentication mechanism, never bypass site security.

Develop one batch at a time; branch, run CI, repair failures, merge only when required checks pass, build the exact merged commit's installable ZIP, deploy only RoxyPlayer to the designated demo, and verify its version and features. No deployment from untrusted pull request code or arbitrary branches. Use protected/controlled workflow execution; do not expose secrets to PR jobs. Keep previous tested package for rollback. Never deactivate, update, replace or delete WP Internals, another plugin, theme, unrelated media or site content. Do not send live emails, enable unrelated schedules or alter demo-wide settings. No actual deployment or credential test has occurred during consolidation.

## 12. Acceptance and next action

All approved references and requirements must be available to implementers before coding. See [DEVELOPMENT-PLAN.md](DEVELOPMENT-PLAN.md) for proposed batch boundaries, technical verification and release gates. The implementation sequence and detailed field mapping are engineering proposals derived from approved decisions, not additional user-approved features.

Open items for implementation: exact SQL/migration tests and stable block IDs; actual demo authentication and deployment capability; production WordPress editor/runtime integration; cross-browser/mobile/multisite validation; plugin distribution licensing packaging. Preserve all original reference files. No live website modification or executable plugin code is introduced by this consolidation.
