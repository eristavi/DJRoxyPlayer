# DJRoxy Player Lite — User guide

This guide describes DJRoxy Player Lite 1.0.1. See the [release checklist](RELEASE-CHECKLIST.md) for automated evidence and outstanding manual verification.

## 1. Install and configure

Use WordPress 6.9+ and PHP 8.3+ with a normal WordPress database user and InnoDB for the two owned playlist tables. Start on a staging installation with a backup. Obtain the installable plugin ZIP and verify its SHA-256 if available. The full GitHub repository ZIP is not an installable plugin.

In WordPress administration: Plugins → Add New Plugin → Upload Plugin → choose the versioned DJRoxy Player Lite ZIP → Install Now → Activate. Administrators can use DJRoxy Player → Settings, Playlists and Waveforms. The blocks appear in the Media category in Gutenberg.

### Global appearance

Open DJRoxy Player → Settings. Preview the Single, Playlist and Pop-out designs and save your preferred settings. The seven global appearance properties are theme, accent color, waveform style, waveform height, corner radius, show artwork and show branding. Defaults are dark theme, yellow #F6CB49, bars, 72 px waveform, 18 px corners, artwork on, branding off.

The previews use silent browser-generated demonstration recordings. They are not written to the Media Library. Block-level customization overrides individual properties; leaving a property inherited follows the saved global setting.

## 2. Add recordings and playlists

Use Media → Add New to upload audio subject to WordPress's native upload limits and the hosting provider's restrictions. Alternatively, use a direct HTTP(S) recording URL that the visitor's browser can play. A webpage or streaming service's player URL is not necessarily a direct audio URL.

In DJRoxy Player → Playlists, create a playlist, add one or more audio attachments or direct URLs, arrange their order and optionally set title, artist and artwork overrides. Save the playlist. The same saved playlist can be selected in multiple blocks. Its entries remain centrally managed; the block does not copy them. The current implementation supports up to 2,000 entries per playlist. Deleting a playlist removes its references, not the original media.

## 3. Choose a Gutenberg block

| Block | Setup |
| --- | --- |
| DJRoxy Player — Single Player | Select one audio attachment or direct URL. Optionally override title, artist, artwork or appearance. |
| DJRoxy Player — Playlist Player | Select a saved playlist. Choose name/cover visibility, initial shuffle and optional appearance overrides. Manage tracks in Playlists. |
| DJRoxy Player — Pop-out Player | Select a single recording or saved playlist. Choose a button or artwork launcher, its alignment/size/style, and optional player appearance overrides. This launcher does not mount a hidden audio player. |

Publish and check the frontend. Embeds adapt to their actual container width, not just the screen width. In very narrow columns, decorative elements and selected secondary controls are hidden or rearranged; the pop-out provides the full deck. Native media format, autoplay, keyboard, touch and device volume behavior depend on the browser.

## 4. Generate and reuse waveforms

Playback does not wait for waveform generation. Saved peaks are small and reused by all players referencing the same eligible source.

**New local MP3 uploads:** normal WordPress upload/metadata handling finishes first. An eligible MP3 is queued, and a compatible secure administrator browser on a supported admin screen can begin generation and show progress. Only one automatic job owns the site lease at a time. Pause/resume, closing the page or switching browsers may restart work from the beginning. No server job runs when all suitable browsers are closed; pending work waits for a suitable administrator session.

**Existing recordings:** open DJRoxy Player → Waveforms, choose the attachment or direct URL, and use Generate and save waveform or manual JSON import as applicable. Existing local media is not scanned in bulk. Automatic upload generation applies to eligible local MP3s, not arbitrary URLs or codecs.

**Manual import:** the JSON format uses version 1, duration in seconds and exactly 180 numeric peaks between 0 and 1; optional algorithm is normalized-peak-180-v1. Max import size 8 KiB. See [persistent waveform contract](RP-08-4-CONFORMANCE.md). Import only genuine peaks corresponding to the recording. Removing a saved waveform does not delete the recording. Local replacement invalidates source-bound peaks; external URL records expire after seven days and should be removed or reimported when the recording changes.

### Optional capabilities and limits

| Capability | Conditions and fallback |
| --- | --- |
| Native playback | The browser must support the media codec and be able to access the audio. Not dependent on FFmpeg or waveform generation. |
| Legacy waveform analysis | Bounded supported MP3/PCM WAV decoding, compressed size up to 35 MiB, duration up to 15 minutes and decoded memory checks. Otherwise saved peaks or progress-only seeking. |
| Legacy audible scratching | Same optional resource admission, maximum six-minute recording and stricter decoded timing/memory checks. Otherwise silent vinyl seeking or eligible rolling scratch. |
| Incremental MP3 generation | Secure compatible browser with WebCodecs MP3 support and consistent readable byte ranges. Up to 1 GiB, eight hours and 30 minutes per generation; approximately twice the compressed bytes in two passes. External URLs require suitable CORS and strong exposed validators. |
| Rolling-buffer scratch | Experimental, eligible same-origin MP3 only, strong stable ETag and valid 206 responses. Up to 12 seconds of PCM per window, 16 MiB requested per gesture. Distant positions may be silent when exact indexing exceeds the budget. |

These are optional-processing admission limits, not maximum native listening duration or guarantees of browser/host memory or speed. The browser and media host may refuse a range, codec or playback request. Native playback remains independent.

From v0.0.37, Lite no longer supports the previous optional FFmpeg command-line provider. If you configured an earlier companion, stop any external invocations and remove its explicit WP-CLI require configuration before updating. This plugin does not manage or uninstall server executables or external configuration. Saved peaks, playlists and pending jobs are retained. The provider source is preserved for future Pro development, which is not yet a released product.

## 5. Listen in the pop-out

Open the independent player from the embedded deck or a launcher. Allow the popup if the browser blocks it. If autoplay is refused, press Play manually. When transferring an already playing source, the embedded player is intended to stop only after the receiving player confirms playback. Paused embedded sources remain paused. The independent window owns playback after the transfer and need not keep the original page open. Native browser chrome and window placement are browser-controlled.

## 6. Privacy and storage

DJRoxy Player uses the native WordPress Media Library and database. It stores playlist names, descriptions, ordered source references and optional metadata/artwork overrides in two site-prefixed tables; appearance and uninstall preference in native options; compact waveform records and automatic-job state in owned post metadata/options. Audio and decoded PCM are not copied into these waveform records.

The plugin does not require a separate online account, telemetry service, remote decoder, or third-party audio API. The listener's browser requests the selected media and artwork from their configured locations. Optional metadata, waveform and scratch processing may make additional media byte-range requests. External media hosts can receive request information such as IP address and normal HTTP metadata; review their policies and only configure sources you are authorized to use. The plugin also uses same-site WordPress REST/AJAX requests and signed waveform references. No remote audio is downloaded by PHP.

Access to native files remains governed by WordPress and the hosting server. DJRoxy Player's attachment checks are not a substitute for private file storage or access-control configuration. Do not publish confidential recordings using a publicly reachable URL.

## 7. Troubleshooting

| Symptom | Check |
| --- | --- |
| No audio | Confirm source is publicly accessible to the listener, codec is supported, HTTPS page is not blocked by mixed content, and browser playback was initiated. |
| Waveform not generated | Check the Waveforms screen, queue progress, browser support, HTTPS, HTTP 206 ranges and stable source validators. Leave a suitable admin page open or import real precomputed peaks. |
| Silent scratch | Optional PCM admission, source layout, range/decoder support or gesture budget may prevent audible scratch. Silent seeking is intentional fallback. |
| Volume slider does not change device volume | Use the physical/device volume controls if the browser restricts programmatic changes. |
| Popup will not open or play | Allow site popups, press Play if required, and avoid opener-isolating policies that break independent handover. |
| Updated waveform/appearance not visible | Refresh the page, verify saved status and review page/cache/CDN behavior. |
| Install or upgrade error | Confirm ZIP identity, PHP/WP minimums and database permissions. Use a staging backup and contact the host if the native installer refuses the upload. Do not disable security controls just to install the plugin. |

For a reproducible issue, include exact plugin version, WordPress/PHP versions, browser/OS, whether the source is local or external, its format/duration/size, expected and actual behavior, and sanitized console/network output. Never post credentials, private URLs or customer media.

## 8. Update, deactivate or uninstall

Back up files and database before updating; replace only DJRoxy Player Lite through the native WordPress installer. Verify the installed version and active state, and check existing playlists and playback. Do not assume that a successful installation proves full compatibility.

Deactivation preserves plugin-owned data. Default uninstall also retains that data for reinstall. The explicit uninstall deletion preference in Settings is off by default. If enabled and the schema is compatible, removal targets only owned playlist tables, options, waveform records and queue state. Original audio and artwork are not deleted by the plugin cleanup. Multisite respects site-local opt-ins; newer schemas and a detected companion edition are protected. Destructive cleanup should be tested on a disposable copy before use.

See [security guidance](../SECURITY.md), [license notices](../plugin/djroxyplayer-lite/LICENSE-NOTICES.txt) and the [release readiness checklist](RELEASE-CHECKLIST.md).

### Concurrent edits and generation

If another administrator saves a playlist after you opened the editor, your stale save is rejected. Copy any unsaved edits you need, reload and reconcile them with the current saved playlist. If the save response times out or cannot be confirmed, check the saved state before trying again; a timeout does not prove that the server discarded the request.

A generation ticket can become invalid if the source, saved waveform or pending job changes. Reload or check saved status and generate again if needed. Automatic queue scanning rotates through bounded candidate sets rather than repeatedly examining the first pending recordings. A brief competing metadata write may defer a job; the separate three-minute processing lease and ordinary browser-generation workflow remain.

### Language and error messages

DJRoxy Player follows the current WordPress page or administration locale. Translated interface strings require the corresponding installed WordPress language pack; if a translation is missing, the English interface remains available. Recording titles, artist information, playlist names and user-entered launcher captions are not machine-translated. Optional waveform and scratch failures do not disable native playback. If a playlist or waveform save result cannot be confirmed, check the stored state before retrying. Browser autoplay or connection failures now have distinct user-facing guidance. Translation packages and multilingual/RTL visual acceptance remain separate work.

### Default playlist titles

From version 1.0.1, the playlist manager uses the embedded song title already extracted into native WordPress attachment metadata. The filename is shown when that title is missing or blank; the Media Library's editable post title is not treated as an embedded tag. Manual playlist title overrides remain authoritative. Existing automatic entries use the current native title on reopening. No MP3 is rewritten or downloaded by the server to resolve the title. The frontend keeps its existing extension-free filename display and optional bounded metadata reading. 
