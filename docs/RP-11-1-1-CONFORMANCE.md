# RP-11.1.1 — Final SQL placeholder follow-up (v0.0.33)

Base: ab2f88ac48466165bc63fc00c3da5c8c60fd26bb. The owner-provided Plugin Check export generated 13 December 2026 14:50:08 reports one remaining SQL count diagnostic, WordPress.DB.PreparedSQLPlaceholders.ReplacementsWrongNumber at class-playlist-writer.php line 338. It counts the argument array as one replacement and sees only the two literal placeholders, not the generated list. The four targeted queue diagnostics are gone. The scan records 9 errors and 79 warnings in total; two added direct-query/cache notices are deferred to RP-11.4.

## Correctness and scope

WordPress explicitly supports passing a single replacement array and documents the same array_fill/implode/array_merge pattern for variable-length IN lists: https://developer.wordpress.org/reference/classes/wpdb/prepare/. Plugin Check's FAQ allows specific line annotations for false positives: https://wordpress.org/plugins/plugin-check/.

Retain the existing prepared SQL, generated %d slots, table identifier %i, parent playlist %d, and exact removed IDs from the locked snapshot. Before calling prepare, fail via the existing failure/rollback path if the actual number of arguments differs from the two fixed placeholders plus the generated %d count. The one additional PHPCS exception is limited to ReplacementsWrongNumber at this precise call, with the reason documented. No other sniff disabled, no blanket exclusion, no unprepared IDs, no change to chunk size, ownership checks, concurrency or database schema.

Only this writer operation and release synchronization/documentation/deployment metadata change. Existing CSS, design references, audio functionality, queue, database/caching architecture and optional FFmpeg provider are not modified. No automated test suites, stable release or production deployment authorized.

## Acceptance

Fresh owner-run Plugin Check must confirm the residual warning disposition; anticipated result 9 errors and 78 warnings if no other diagnostics change. Manual save/removal, no-removal, mixed changes, more than one batch and stale editor/rollback cases remain open. Source review and installer success are not proof of runtime acceptance or directory approval.

## Owner-provided follow-up scan

The owner supplied v0.0.33 Plugin Check reports dated 13 December 2026 14:53:54 and 14:54:28. Both report 9 errors and 78 warnings, with no remaining SQL preparation/escaping diagnostic. No new findings relative to v0.0.32. Runtime acceptance remains open.
