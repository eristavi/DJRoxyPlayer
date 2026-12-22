# RP-QI-06 — 22 December 2026

Owner asked to correct all actionable findings together after inspecting the deployed v1.0.8. Start from the exact merged v1.0.8 package, without changing Site Internals or the approved native SQL/shared Lite-Pro schema.

## Completed source improvements

- Read original PHP admin GET routing values once via a scalar validation schema, with strict route enum and integer syntax, sanitized bounded search, unchanged page and ID limits, and scalar-only search callback. This is capability-gated read-only routing; it does not depend on nonce expiry to open bookmarked admin pages. Mutation endpoints continue to enforce capabilities and their AJAX nonces. This resolves the 15 read-only superglobal nonce recommendations without falsely claiming a CSRF vulnerability was present.
- Combine the manager page and its track totals in one SQL statement: select the bounded page of parent IDs first, left-join the indexed track rows, group narrowly by playlist ID, then fetch the parent details. Preserve empty-playlist totals, missing duration count, search and order. The block picker still lists bounded playlists and now uses a single prepared search shape.
- Centralize transaction begin/commit/rollback and mutation-cache invalidation in one lifecycle service. Save, duplicate, delete and editor snapshots retain their existing parent locking, permissions, schema guards, return/error conditions and exact revision checks; the reduction in repeated static query sites is not a reduction in necessary runtime transaction statements.
- Detect identical validated saves against the locked parent and track snapshot. Skip the redundant parent write and leave the persisted revision/updated_at unchanged where no data changed.
- Version 1 waveform records encode exactly 180 bytes as 240 unpadded Base64 characters. Check the exact required length and canonical alphabet instead of decoding and re-encoding each record; preserve persisted data, browser encoding/decoding and original state digests.

## Unchanged local inspector, PHP 8.4 / model 3.1

| Metric | 1.0.8 (owner export) | 1.0.9 (local) |
| --- | ---: | ---: |
| Score / grade | 82 / B | 93 / A |
| Unique observations | 128 | 90 |
| Requires review | 124 | 86 |
| Confirmed | 0 | 0 |
| High / critical | 0 / 0 | 0 / 0 |
| Security | 70 | 96 |
| WordPress compliance | 97 | 98 |
| Performance | 70 | 70 |
| Maintainability / conventions | 100 / 100 | 100 / 100 |
| PHP files | 22 | 23 |
| File / check family coverage | 100% / 57% | 100% / 57% |

Remaining 86 review observations: 81 necessary direct SQL/schema/caching observations; two static fixed-argument-array replacement-count recommendations (102 and 153 scalar arguments are checked before the literal prepared statements); three WordPress compliance observations (bounded native temporary file read, legitimate waveform Base64 encoding, race-safe local file stat). Four justified exceptions remain. Do not replace these with insecure interpolation, stale cached lock reads, unnecessary nonce-gated GET navigation or a different persisted storage format just to increase a static score. No change to scanner policy or suppression of findings. Performance gains are query-path/code-path improvements, not measured timing benchmarks. Runtime, cross-version compatibility, and full Plugin Check remain unverified.

Owner-authorized merge and btcy.eu deployment only through the existing GitHub Actions credentials. No CI test suites or public release.
