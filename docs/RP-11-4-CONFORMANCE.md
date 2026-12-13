# RP-11.4 — Database access and intelligent caching (v0.0.36)

Base: e3313acf277bd7e86166f3ffad4a1c88a95724a0. The owner-provided v0.0.35 Plugin Check export (13 December 2026 15:15:39) records 3 errors and 49 warnings. All six FFmpeg/filesystem diagnostics are absent. The 36 database warnings describe 20 direct queries and 16 no-cache notices.

## Query-by-query disposition

| Location in v0.0.35 | Findings | Rationale |
| --- | ---: | --- |
| Waveforms 100, 115, 122, 129 | 8 | Current guard read, atomic first-owner insert / exact-byte CAS, ownership recheck and exact-owner release. Do not cache; preserve existing native option invalidation. |
| Waveforms 286 | 2 | Bounded site-local memoized map read. No persistent cache for revocable external records. |
| Waveforms 451, 464, 496 | 4 | Atomic initialization, fresh CAS snapshot, exact-value update; native option invalidation retained. |
| Queue 135, 143 | 4 | Current bounded keyset candidates. Already prime native post and metadata caches; never cache the changing job list. |
| Queue 184, 196, 201 | 4 | Fresh lease read and atomic insert/update; existing native option invalidation retained. |
| Repository 61, 65, 81, 90, 94 | 10 | SELECT FOR UPDATE, START TRANSACTION, COMMIT, ROLLBACK; cache cannot supply a DB lock or transaction. |
| Repository 171 | 2 | Bounded playback read from owned table; Engine_Source already reuses resolved collections during the request. |
| Schema 123 | 2 | Verify actual InnoDB before a transaction; cache cannot establish the storage engine now. |

Each flagged call has a specific line-local PHPCS annotation, not blanket exclusions. Some legitimate calls are retained deliberately rather than rewriting the query to satisfy a scanner. WordPress Plugin Check documents line-specific annotations for false positives: https://wordpress.org/plugins/plugin-check/. WordPress's native post and metadata cache APIs are documented at https://developer.wordpress.org/reference/functions/update_post_cache/ and https://developer.wordpress.org/reference/functions/update_meta_cache/. Existing owned option reads and writes in the affected waveform/lease paths use prepared identifiers consistently; exact CAS predicates, limit/order, transaction/error paths and data contract remain unchanged.

## Actual cache improvements

- Reuse the existing bounded request-local resolved playlist cache (four collections, total up to 2,000 tracks) rather than add a second raw-playlist cache or persist sensitive references. Clear it and invalidate adapter-local attachment results after cooperating playlist transaction completion (including uncertain outcomes), native post cache cleaning, current-user changes and relevant media/waveform meta changes. Check schema before returning a cached playlist. If invalidation occurs while constructing a collection, do not memoize that collection. Existing site/public/preview-user key scopes remain.
- Shared bounded native attachment cache warming for playback and admin editor/overview. Consult wp_cache_get_multiple for the posts group, query only uncached IDs in batches of at most 100, and prime metadata for known fetched/cached attachments using update_meta_cache. Skip queries for warm post groups. Existing permission/visibility checks run afterward; warming is not authorization. Do not cache a custom resolved object across requests. No new required object-cache drop-in, cache group, persistent keys or global flushes.
- External waveform map remains a fresh DB read on first use per site/request; cap memoized sites at four with FIFO eviction (each still capped at 128 records and 256 KiB serialized input). Do not memoize DB failures; evict map and collection memoization before/after a permitted external write, even on an ambiguous result. CAS still reads stored bytes directly; existing native option invalidation remains on confirmed writes.
- All existing queue lease, pending/source fence, native post-meta cache deletion, waveform reference expiry, schema and transactional protections remain intact. No additional cache lifetime across requests, no change to stored data, player/CSS, FFmpeg or resource limits.

## Acceptance

Target 3 errors and 13 warnings in the next owner-run Plugin Check. Manual verification still required: cold/warm default and real persistent object cache; repeated embeds; admin overview/editor; 2,000-track limit; save/duplicate/delete and stale editor/rollback; native media replacement and visibility, external import/removal and CAS contention, multisite switch and user context, queue leases and schema failure. Record actual SQL counts, wall time and memory before claiming measured improvement. No functional tests or benchmarks run, no schema migration, no stable release.

## Deployment follow-up

Initial v0.0.36 attempts built the same verified 68-file core archive (SHA-256 76657c23abdec5ee289d35c67bf212039755406ed548c617aa070b8c47983dd2). Both authenticated and reached the native upload POST, which returned HTTP 403 before replacement confirmation. The owner separately reported a native destination-folder-exists message. This does not establish a package defect or the exact cause of the 403. The core entry filename, name, version and declared requirements are unchanged except for the expected version advance. The deployment-only follow-up adds strict native identity and existing-plugin guards, bounded redacted HTTP error classification, and explicit handling of absent native overwrite confirmation. The main plugin source and version remain unchanged. No delete, deactivation, bypass, security setting changes or new functional tests. Re-run only the authorized native update and verify version and activation.

## Owner-provided follow-up scan

After successful native replacement and activation in [run 49127864413](https://github.com/eristavi/RoxyPlayer/actions/runs/49127864413), the owner supplied matching v0.0.36 Markdown and JSON Plugin Check reports (13 December 2026 15:29:32 and 15:29:35). Both confirm 3 errors and 13 warnings; all 36 database/cache diagnostics are absent. The remaining findings are two translator comments, thirteen settings variable prefixes and one missing Tested up to header. Functional, concurrency and measured performance acceptance remain outstanding.
