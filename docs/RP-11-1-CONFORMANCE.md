# RP-11.1 — SQL preparation and escaping (v0.0.32)

Base: 8524926707583128f936b20858fe8accd80a09e0. Owner-authorized limited remediation of the 13 December 2026 Plugin Check export for v0.0.31. Five targeted findings: waveform queue UnescapedDBParameter, ReplacementsWrongNumber, two InterpolatedNotPrepared notices; playlist writer ReplacementsWrongNumber.

## Source changes
- In Waveform_Queue::ids(), use literal prepared query branches for the existing failed descending and pending ascending keyset traversals. Both branches retain the attachment/status/MIME filters, cursor-zero bypass, EXISTS predicate, ordering and limit. Each statement contains nine placeholders and nine explicit arguments; MIME values remain the existing shared constant. No SQL direction interpolation.
- Playlist writer retains exact parent-scoped batches of removed IDs, generated integer placeholders, existing prepared identifier and transaction/rollback behavior. Pass one complete argument array rather than mixing fixed arguments and a variadic expansion. The existing scoped comment for generated placeholder text is retained; no new blanket exclusions or suppressed placeholder count checks.
- No changes to permissions, queue leases, waveform generation, cache strategy, schema, player behavior, CSS, templates, immutable references or production inventory. Version and versioned module import stamps advance together, with the authorized demo installer limited to the exact candidate and prior installed version.

## Manual follow-up
Run Plugin Check on the installed 0.0.32 candidate, comparing the original five findings and any new findings. Exercise pending and failed lists (cursor 0, subsequent pages, wraparound), exact limits and source filtering; playlist saves with no removals, one removal, multiple batches, mixed insert/update/delete, cross-playlist isolation and stale-edit rollback. Keep the existing 43 manual scenarios and RP-10 checks open. No automated test suites or stable publication; installation and source inspection do not certify runtime behavior.

## Owner-provided follow-up scan

The v0.0.32 Plugin Check report dated 13 December 2026 14:50:08 contains 9 errors and 79 warnings (88 findings, down from 90). All four targeted queue SQL diagnostics cleared; one writer placeholder count warning remained and two new direct-query/no-caching notices arose from the separate branches. See RP-11-1-1-CONFORMANCE.md for the narrowly scoped follow-up. This is static scan evidence only.
