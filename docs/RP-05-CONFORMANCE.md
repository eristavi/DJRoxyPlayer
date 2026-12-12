# RP-05 — Single Player Gutenberg block (0.0.6)

Starting main: 50ee2ac3754a240b04ef8569ebd5819c7dffc51b (RP-04.1 v0.0.5, successful demo run 49030224082). Owner authorized continuing the next batch. Authority: roxy-gutenberg-single-player.html, GUTENBERG-DESIGN.md, WORDPRESS-HANDOVER.md §8.1 and immutable Baseline 01.

## Implementation
- Native block `roxyplayer/single-player`, API v3, Media inserter category, supplied logo, native default/wide/full alignment where the active theme supports it. Native block wrapper in editor and dynamic frontend HTML. Save serializes block attributes only; no new playlist, track table record, source media copy or schema migration.
- Real WordPress audio MediaUpload (audio MIME filter, permission check) and direct HTTP(S) URL dialog. Toolbar replaces audio through the native library. Source replacement resets the previous track-specific metadata and artwork, retaining appearance and alignment.
- Separate nullable title/artist overrides, automatic attachment and bounded browser ID3 metadata, native image selection, circular vinyl artwork and restore automatic artwork. Conditional restore-automatic text links distinguish absent from explicit overrides. Existing audio file and attachment metadata remain unchanged. No demo recording is published: the unconfigured editor uses the shared browser-generated silent example, with source-specific controls enabled after selection; an empty/unavailable frontend source shows a safe status.
- Native InspectorControls panels: Audio source, Track details, Player appearance. All seven global appearance properties, Customize this player, individual Reset/Inherited state and Reset to Global Settings. Block attributes retain only explicitly chosen appearance properties. Settings resolve at render time; cached public HTML follows normal cache refresh.
- The interactive editor canvas uses exactly the existing production engine rather than a second playback implementation. Source changes mount a new player; appearance and metadata/artwork changes update the mounted player in place. Engine metadata callbacks expose detected values to the editor without persisting them. An owned-document observer/style lookup supports the iframed editor. Preview teardown releases the engine and owned audio resources.
- Shared player frontend preserves native audio, progress/waveform, vinyl, eligible audible scratch, seek, volume, repeat and independent popup transfer. Browser autoplay/CORS/codec restrictions and existing analysis limits remain. No server audio proxy or global runtime library.
- Read-only authenticated POST preview route returns only normalized playback data and effective global appearance. The native block-renderer API returns HTML and is not used as a parallel data store: this small data endpoint allows shared engine mount/update without replacing HTML on every control edit. WordPress REST authentication, post/site edit capability and actual attachment/parent read permission are required; response is private/no-store. Public rendering never enables the privileged preview path. No URL fetch or database mutation is performed by the route.
- Native block metadata editorScript/editorStyle and viewStyle/viewScriptModule separate editor/UI assets from actual frontend blocks, including rendered patterns/templates. Engine imports are versioned and shared; no global theme or editor CSS overrides. Editor config is injected only on block-editor screens. Shared silent demo generation is factored from RP-04, not duplicated.

## Native API review
- https://developer.wordpress.org/block-editor/reference-guides/block-api/block-metadata/ — block API v3 (WP 6.3), viewStyle and viewScriptModule (WP 6.5).
- https://developer.wordpress.org/block-editor/getting-started/fundamentals/registration-of-a-block/ — server metadata with client-side edit/save registration by name.
- https://developer.wordpress.org/block-editor/reference-guides/packages/packages-block-editor/ — useBlockProps, native MediaUpload/MediaUploadCheck, InspectorControls and BlockControls.
- https://developer.wordpress.org/reference/functions/get_block_wrapper_attributes/ — native theme/block support.
- https://developer.wordpress.org/reference/functions/register_rest_route/ — REST route and permissions callback.
- https://developer.wordpress.org/reference/functions/wp_register_script_module/ — WP 6.5 API and 6.9 footer args. Core view assets enqueue at render, not via a content scan.
- https://developer.wordpress.org/reference/functions/wp_enqueue_registered_block_scripts_and_styles/ — using viewStyle rather than globally enqueued style handles preserves conditional frontend loading in classic themes.

## Design and verification
All locked source files are preserved. Native WordPress toolbar/sidebar/saving/media modal replace the prototype's simulated editor shell. No design decisions, playback limits or data-deletion policy are changed. The conditional restore-automatic metadata links are an implementation detail preserving the explicit-vs-automatic distinction. The demo example is silent and uses the existing short illustrative WAV generator, not a published recording.

No CI, automated regression, lint, browser suite or live functional acceptance gate is triggered during development, pursuant to CI-WORKFLOW.md. Manual review remains outstanding: block insertion, source and artwork selection, save/reload, alignment, inheritance, actual playback, editor iframe and popup, classic/block themes and Multisite. Source review and installer success are not proof of these outcomes.

The authorized workflow builds the exact v0.0.6 package and installs it using the native installer on btcy.eu; prior version 0.0.5. Deployment requires actual confirmation of the native installed version and activation. No stable release is claimed.

Next: RP-06 — Playlist Player Gutenberg block, Design Decision 04.
