# RP-09.4 — WordPress, security, database and hosting compatibility (0.0.23)

Base: 8060b42316e9f06309436c869a57777992ec48d4. RP-09.3 v0.0.22 installed and activated successfully on btcy.eu (run 49094006661). Owner authorized the next development batch. The design lock and direct-demo-only policy in CI-WORKFLOW.md remain binding.

## Scope and evidence

Reviewed the production plugin bootstrap, schema installation/verification, multisite lifecycle and explicit opted-in uninstall, native settings registration, playlist repository/writer/admin, authenticated editor REST previews, attachment visibility and URL normalization, signed read-only waveform endpoint, bounded imports and source-revision tickets, automatic queue and optional local CLI provider. Existing capability/nonce checks, inert JSON escaping, prepared queries, native attachment permissions and lack of remote server audio fetching remain in place. Source review is not a penetration test, database-engine certification, runtime compatibility test or guarantee that a site is secure.

## Targeted corrections

| Area | Finding and change |
| --- | --- |
| Newer shared schema | Centralize the newer-schema predicate and refuse table drops under a newer version even if called directly. Do not register the native writable settings group for a newer shared schema. Waveform reads/mutations, upload invalidation/queueing, automatic queue admission and optional local generation require the supported schema. Single-track native playback does not require the playlist tables or a saved waveform. No schema version increment, migration, settings replacement or new stored record format. |
| Playlist permissions | Retain admin POST and nonce checks and add manage_options at each playlist write-service entry. Reject invalid or out-of-JavaScript-safe-range newly inserted parent IDs before creating children. Existing parent locks, prepared identifiers, stable track IDs, transaction boundaries and media preservation stay unchanged. |
| Database errors | Check actual DB errors and array results during schema verification and storage-engine admission. On an uncertain transaction result, tell administrators to reload/check saved state instead of claiming no partial change was saved. Rollback remains attempted on failure; no guarantee after connection loss at COMMIT. |
| Multisite lifecycle | Check switch_to_blog before provisioning/cleanup and stop on failure rather than act in a wrong context. Restore original context after successful switches. Report opted-in uninstall errors visibly instead of silently ignoring them. DDL and multiple site operations are not one atomic transaction: earlier completed drops cannot be undone. No uninstall was performed on the demo. |
| Strict source IDs | Use the existing strict ID parser for normalized media/artwork references instead of coercing invalid negative or malformed values with absint. Reject zero as an MP3 attachment ID before get_post can fall back to a global post. Preserve the existing public/editor visibility checks and valid sources. |
| Waveform recovery | After manual import or cleanup of a completed queue candidate, refresh native post-meta cache and avoid deleting a failure marker when another pending marker exists. This narrows the existing concurrency window; it does not introduce a cross-request transaction or prove race freedom. |
| Automatic lease | Treat a database read failure as unavailable/busy rather than claim an apparently empty lease. A renewal expires no more than three minutes from the current time, with no accumulated extension on repeated same-second renewals. Keep exact binary compare-and-swap and token ownership checks. Clear native option-cache entries after writes, including a potentially stale autoload cache. Preserve browser/CLI coordination and durable pending state. |
| Deployment | Consistent 0.0.23 entrypoint/engine/module/cache versions and exact deployment trigger. Last verified installed version 0.0.22 is the only allowed prior version. The native origin/archive/activation guards remain intact. |

## Ordinary hosting baseline

- Existing supported minimums: WordPress 6.9 and PHP 8.3, native WordPress database with InnoDB for plugin-owned transactional playlist tables. No new required extension or server binary. Do not broaden compatibility claims to an untested alternative database implementation, older WordPress/PHP or restricted database permissions.
- No server audio download/decode on web requests, no server cron or background service, no required FFmpeg or WP-CLI. The optional CLI provider retains its prior explicit Linux/FFmpeg prerequisites. Native playback remains dependent on the browser and the media host, not on optional waveform/scratch processing.
- Browser incremental/rolling generation requires the previously documented secure-context, codec, range and validator conditions. Offloaded media and CDNs may need manual waveform import and/or direct URL handling; native playback can still work independently.
- Core upload and authentication workflows remain native. No unrelated plugin, theme, media or security-setting changes. Native WordPress uploads are not a private file vault: attachment visibility checks govern RoxyPlayer output, not web-server access to a known media URL. Host ACLs or private storage must independently enforce file confidentiality.

## Remaining manual acceptance (all pending)

Record actual host stack, PHP/WP/DB versions, storage engine, cache settings, roles and observed behavior on disposable or separately authorized test installations. Do not perform destructive tests on production or real media.

| ID | Scenario | Expected observation | Status |
| --- | --- | --- | --- |
| WP01 | Clean supported install and activation with nondefault table prefix; upgrade from 0.0.22 | Only owned tables/options initialized; no schema migration or existing data change. | Pending |
| WP02 | Missing tables, restricted CREATE/ALTER permissions, non-InnoDB tables and DB errors | Safe failure; do not mark incomplete schema installed or allow unsafe playlist mutation. | Pending |
| WP03 | Simulated newer shared schema or installed companion edition | No downgrade, destructive cleanup or shared setting/waveform mutation. | Pending |
| WP04 | Deactivate/reactivate, uninstall default retention, explicit opt-in on a disposable copy | Existing records retained by default; only owned data deleted when explicitly opted in; native media and unrelated data untouched. | Pending |
| WP05 | Multisite site activation, network activation, newly initialized site and multisite uninstall | Correct site prefixes, settings and opt-in, no cross-site exposure, original blog context restored. | Pending |
| SEC01 | Anonymous, subscriber, editor, administrator, custom limited roles; invalid/missing nonce and wrong HTTP method | Native capability/nonce gates; public reads limited to signed visible sources; no unauthorized mutation. | Pending |
| SEC02 | Draft/private/password-protected parent and attachment; wrong-site/user, modified/replayed signed reference | No private source exposed through public blocks; stale/revoked reference fails closed. Native file ACL separately verified. | Pending |
| SEC03 | Invalid IDs, URL schemes, credential-bearing URLs, malformed/oversized JSON, hostile labels and query strings | Reject or safely escape; no remote server fetch, injection or unbounded application processing. | Pending |
| DB01 | Concurrent playlist save/duplicate/delete, over-limit collection, failed insert and ambiguous commit | Existing transaction and scope guards; confirm actual persisted state, no cross-playlist or media modification. | Pending |
| DB02 | Simultaneous media replacement, manual import/remove and automatic/CLI save with object cache | Check source revision, pending marker and lease ownership; verify no overwrite or stale saved waveform. Existing metadata race windows must be evaluated. | Pending |
| DB03 | Lease same-second renewal, expiration, concurrent claims, lost connection, denied permissions and cache refresh | No cumulative lease extension; conservative failure and recovery; verify per-site automatic exclusivity. | Pending |
| HOST01 | Shared and managed hosting without FFmpeg/WP-CLI, disabled process functions, PHP memory/upload limits | Standard plugin functionality independent of server decoder; bounded optional tasks and graceful failure. | Pending |
| HOST02 | Apache/Nginx, permitted database users, persistent object cache, page cache/CDN, range refusal and offloaded audio | Verify actual native upload, REST, media reads, cache invalidation and compatibility; no weakened host restrictions. | Pending |
| HOST03 | Separate authorized Linux WP-CLI environment with trusted existing FFmpeg | Optional local provider runs only explicitly; native source/lease checks and process cleanup; no dependency for normal hosting. | Pending |

Known limits remain: WordPress native metadata writes are not a multi-operation transaction; request-local caches and local file revision stat checks are not a distributed lock or content hash; multisite DDL is not atomic; first bounded queue candidate set can include inaccessible records; real host permissions, object caching, browser media delivery and large-library behavior require observation. No new migrations or destructive operations are needed for this batch.

All nine immutable reference blobs must match their approved hashes. No appearance CSS, markup, Gutenberg definitions, transport protocol, waveform format, or optional decoder algorithm changes. JavaScript changes are cache-version strings only. No CI, lint, live security probes, automated browser tests, database failure simulation, uninstall or FFmpeg execution was performed. RP-09.2 and RP-09.3 manual evidence remains outstanding. Next: RP-09.5 — Public documentation, licensing, installation package and release preparation. Stable publication requires separate owner authorization and resolution of open verification items.
