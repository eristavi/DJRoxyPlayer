# RP-10.2 — Database integrity, concurrent editing and waveform queue correctness (0.0.26)

Base: c0c13204ded4241cf4f1eb3ace228cf6a0b5c790. RP-10.1 v0.0.25 was installed and active on btcy.eu (run 49114063451). The owner authorized the next development batch. The direct-demo-only policy in CI-WORKFLOW.md and the design lock still apply.

## Implemented corrections

### Playlist optimistic concurrency

- Read a bounded parent and its ordered persisted tracks in a short InnoDB transaction under the same parent lock as saves, before resolving any media for display. Limit to 2,001 queried rows to detect violation of the 2,000-entry cap.
- Compute an opaque SHA-256 revision over the exact stored parent fields and ordered track rows, not derived artwork/metadata or only a second-resolution timestamp. The editor sends that revision for existing playlist saves. No new column or stored revision is required.
- The writer reads the same snapshot inside its mutation transaction, rejects absent/malformed/mismatched revisions before writes with HTTP 409, and uses those rows to validate stable track IDs. New playlist creation retains its prior path. Duplicate/delete continue to act on the currently locked playlist identified by the explicit overview action; no automatic merge of conflicting edits.
- Bound playlist mutation response handling to 60 seconds. A timeout, malformed response, ambiguous DB result or conflict requires checking/reloading saved state before another mutation from that page. Retain unsaved local edits; never claim an unconfirmed save was discarded, and never retry automatically. This is a browser wait limit, not a server transaction deadline.

### Queue fairness

- Replace fixed first-page candidate lookups with bounded keyset traversal on native posts and postmeta, using prepared identifiers and fixed attachment status/MIME predicates, 20 pending IDs ascending and eight failed IDs descending per poll/invocation. Use EXISTS rather than duplicate-producing metadata joins. Prime only the bounded candidate set; check editability and MP3 eligibility before exposing or claiming any job.
- Store two small cursor fields in the existing non-autoloaded site lease. CAS advances the cursor after examined candidates, wraps at the end, and preserves it when a lease is released or expires. The existing per-site single automatic decoder owner remains. A scanning response advances browser polling; explicit CLI invocation remains one bounded operation, not a loop or scheduled service. No new cron or history scan.
- This is shared rotating traversal, not a guarantee of strict FIFO, per-user fairness, a deadline, or a bound on all database engine work for a large library. Continuous arrivals, competing administrators with different permissions, filters/caches, database failures or invalid legacy markers can still delay jobs. Inaccessible candidates are not deleted. A failure to clean up an already-saved candidate also does not pin the cursor.

### Waveform persistence

- Introduce one short-lived, non-autoloaded site-local write guard option, roxyplayer_waveform_write_lock_v1. Acquire with atomic insert/CAS, recheck exact owner and expiry, release only the exact value in finally. Sixty-second crash-recovery expiry; never hold across decoding, audio fetching or browser processing. Competing plugin write attempts return busy; automatic guard contention leaves pending work for recovery.
- Cooperating plugin attachment import, removal, generated save, completed-job cleanup and failure transition share that guard. Automatic save verifies the live processing lease, user, attachment and pending marker at final write and checks again after persistence. Existing valid saved data is not overwritten by an automatic job. Failed-job recovery is written and verified before consuming its exact pending marker; new failure metadata is bound to the source epoch. Old failure records remain readable.
- Add a small private attachment metadata fence, _roxyplayer_waveform_epoch_v1, for native audio source invalidation and explicit removal, including empty-slot removal. Generation tickets use a new internal signature domain and also bind the current saved-record and pending-job snapshot. Authorize the generated save after acquiring the guard, recheck the expected source state before the write, and check source revision/epoch/ownership after. Older in-flight tickets require regeneration. Persistent waveform record v1 and public signed reference protocol remain unchanged. The source fingerprint additionally includes the epoch when present, so a superseded record cannot become readable merely because native file stat values are unchanged. Existing recordings without an epoch retain their exact prior fingerprint and require no migration.
- Native attachment-file/metadata hooks fence old work and cancel old pending markers immediately. Native upload completion queues the current source epoch at shutdown rather than resurrect a superseded request; compare state again and clear only the exact late marker. No server audio reading or decoding is added.
- External generated results bind the current saved record snapshot and compare it inside the existing external-option CAS loop. Explicit import/removal remains available. An empty-to-empty external record sequence has no durable tombstone; external host content is not verified by PHP.
- The new owned metadata key and guard option participate in existing explicit opted-in uninstall cleanup. Default retention remains unchanged. No schema migration, new tables, new mandatory extension, FFmpeg requirement, worker algorithm or player appearance change.

## Important boundaries

The short guard coordinates cooperating RoxyPlayer writers, not native media/file operations, other plugins or external processes. WordPress postmeta is not uniquely indexed by attachment/key and native hooks do not form one transaction. Immediate epoch invalidation, exact-marker cleanup, source stat rechecks and pre/post write ownership checks narrow the races; they do not prove complete race freedom (including database reconnect, cache inconsistency, expired guard, simultaneous native replacements, or same-value/ABA transitions). An ambiguous operation must be checked in WordPress before retrying. Native upload and playback do not depend on obtaining a long-running waveform lock. No migration of existing records is required; malformed legacy metadata may need manual recovery.

## Additional manual acceptance cases (all pending)

| Case | Expected observation |
| --- | --- |
| C01 | Two administrators open one playlist; save different metadata/tracks/order in one tab, then save the other. The stale edit is rejected before mutation; the first saved state remains. Reload and reconcile. |
| C02 | Same-second track-only changes, identical no-op saves, creation, duplicate/delete, missing/recreated playlist, old browser page without revision, 2,000 tracks and database error. Revisions track actual stored contents and ordering; no cross-playlist or source-media changes. |
| C03 | Slow or lost mutation response and ambiguous commit. Browser exits busy state after bounded wait, preserves unsaved fields, requires checking saved state before another mutation. |
| C04 | More than 20 inaccessible pending attachments followed by an editable one; more than eight inaccessible failures. Repeated polls/CLI invocations advance and wrap without deleting inaccessible markers; no disclosure of their names. |
| C05 | Multiple administrators/browser tabs, concurrent CLI, lease expiry and release/claim races. One automatic owner, cursors recover, pending work remains. |
| C06 | Manual import during automatic decode, simultaneous manual generated save/import, remove empty or populated slot during generation, old-version tickets, native source/metadata replacement before and during save, two concurrent native upload requests. Verify no stale waveform is exposed or legitimate newer record/job is overwritten; record any remaining race. |
| C07 | Guard contention, expired guard, failed metadata insert/update/delete, database reconnect, native hook interleaving and real persistent object cache. Busy jobs recover, failure markers do not consume pending work without confirmation; no claim of transactionality across native metadata. |
| C08 | External generation concurrent with import/removal/expiry and another URL update. Same-record CAS rejects obsolete generated work where detectable and preserves unrelated records. |
| C09 | Upgrade from 0.0.25 with existing playlists, v1 peaks, pending/failed markers and multisite; deactivation/default uninstall/explicit cleanup on disposable copy. No unrelated data or media removed. |

The previous 43 manual scenarios and these nine additional concurrency scenarios remain open. No runtime tests, automated CI/lint, database fault simulation, destructive uninstall or concurrent browser verification were performed. Normal package identity checks and native demo installation are permitted by CI-WORKFLOW.md. Verify the nine locked reference blobs and production CSS/block definitions remain unchanged. Version synchronized using RP-10.1's contract; no stable release.

Next: RP-10.3 — Shared JavaScript utilities, MP3 parser consolidation and resource management.
