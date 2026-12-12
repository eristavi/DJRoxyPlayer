# RP-02 — Playlist Manager (0.0.2)

## Design and scope
The two immutable admin HTML references remain authoritative. Native admin shell, controls and media frame replace simulations. The approved brand, tabs, overview table, details card, track table, vinyl label, inline editing, media and URL controls, duplicate/delete actions and mobile layout are implemented separately. Settings, player engine and Gutenberg blocks remain later batches. No source attachment is deleted or copied. URL probes are browser-side only, bounded by timeout and ID3 prefix size, with unknown duration and unverified fallbacks. For this development batch the editor guards against oversized requests with a 2,000-entry and 4 MB JSON bound; no existing data is silently truncated. Full baseline ID3 variant support belongs to RP-03. No server proxy or cloud integration.

## Native APIs
- [wp_enqueue_media](https://developer.wordpress.org/reference/functions/wp_enqueue_media/) and [media JavaScript API](https://developer.wordpress.org/reference/functions/wp_prepare_attachment_for_js/)
- [WordPress AJAX](https://developer.wordpress.org/plugins/javascript/ajax/) and [check_ajax_referer](https://developer.wordpress.org/reference/functions/check_ajax_referer/)
- [wpdb](https://developer.wordpress.org/reference/classes/wpdb/), [wp_get_attachment_metadata](https://developer.wordpress.org/reference/functions/wp_get_attachment_metadata/), [wp_get_attachment_image_url](https://developer.wordpress.org/reference/functions/wp_get_attachment_image_url/)
- [Admin menus](https://developer.wordpress.org/plugins/administration-menus/), [wp_enqueue_script](https://developer.wordpress.org/reference/functions/wp_enqueue_script/)

## Gates
Real WP integration checks mixed media/URL creation, update, independent metadata, ordering/stable IDs, failed validation, cross-playlist ID rejection, attachment type validation, duplication and removal without source deletion. Foundation tests remain in the matrix. CSS selectors must remain scoped; JS syntax and common global mutation checks run in CI. Browser interaction/visual comparison and live coexistence evidence must be verified before claiming full batch acceptance. No production frontend assets are registered. Performance: overview loads one bounded page and a grouped totals query; mutation transactions serialize parent changes and preserve IDs. Existing foundation baseline remains measured separately.

Demo authentication passed on RP-01 main attempt 4. Native arbitrary ZIP install/update channel is not established; no demo installation should be claimed without actual authorized verification. No design exceptions authorized.
