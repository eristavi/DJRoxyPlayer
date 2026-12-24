# RoxyPlayer Lite — Restored CI and exact-package acceptance

**Owner decision, 13 December 2026:** restore the previous CI and make the current candidate pass the suite. This supersedes the December 12 development-only no-CI instruction. Stable publication, production changes and demo installation remain separate authorizations.

The previous full suite is retained: design/code quality, four isolated native WordPress/PHP/database combinations (WordPress 6.9 and latest; PHP 8.3, 8.4 and 8.5; MySQL 8.4 and MariaDB 10.11), actual Chromium, Firefox and WebKit browser regression, and deterministic package acceptance. Draft PRs may run the historical reduced development matrix. A ready PR must pass all nine required jobs before merge. No tests may be disabled or declared successful without evidence. A failed or outdated test must be repaired against the currently approved behavior, retaining its original coverage.

Use merge commits (not squash/rebase) for fully accepted PRs. Main promotion verifies the exact accepted tree and ZIP using the recorded PR/head/run/attempt manifest and full successful jobs. Only an explicit authorized batch/version-specific main merge message may enable native demo installation, after promotion. Ordinary CI and merges must not read website credentials, authenticate with btcy.eu, run live tests, or change the demo. No automatic rollback or production release. The native installer preserves its origin, identity, version, checksum and activation guards.

All database/browser fixtures run on fresh runner-local installations using synthetic recordings. No site data, secrets, or FFmpeg dependency in Lite. The prior Pro foundation remains unchanged. Keep all locked references and GPL/MIT notices intact. Do not equate static Plugin Check, automated compatibility, or install results with exhaustive manual acceptance or directory approval.

## First public GitHub release (RP-13.1)

The owner separately authorized v1.0.0 publication on 13 December 2026. A trusted main push whose merge title authorizes this exact version may run the public-release job only after successful exact-tree/ZIP promotion. The job verifies the public repository, fixed version, checksum, tag target and draft asset bytes before making the release public. No existing tag or uploaded release asset is overwritten. No site credentials or demo/production installation. Ordinary PRs and main pushes cannot publish releases. Unperformed manual checks and independent provenance review remain open and are disclosed; public GitHub distribution is not WordPress.org approval.

## v1.0.1 maintenance release (RP-13.2)

Owner authorized merge and public publication on 13 December 2026. The same full exact-tree acceptance, verified ZIP/checksum, immutable tag and downloaded draft-asset verification gates apply. The authorized publication title is `RP-13.2: publish approved RoxyPlayer Lite v1.0.1`. Only the version-specific release job changes; previous releases remain immutable and no live site installation is authorized.

## v1.0.2 maintenance release and demo update (RP-13.3)

The owner authorized merging PR #49, publishing v1.0.2 and then installing that version on btcy.eu. The merge title is `RP-13.3: publish v1.0.2 and deploy to btcy.eu`. The demo job runs after public release succeeds and installs the same ZIP verified against PR acceptance. It checks the archive identity, installed version and activation through WordPress.

## v1.0.3 demo update (RP-13.4)

The owner authorized merging PR #50 and installing v1.0.3 on btcy.eu for iPhone testing before publication. The merge title is `RP-13.4: deploy v1.0.3 to btcy.eu for iPhone testing`. The demo job downloads the exact package verified by promotion and checks the installed version and activation through WordPress. Publication requires a separate authorization after the device tests.

## v1.0.4 demo update (RP-13.5)

The owner authorized merging PR #51 and installing v1.0.4 on btcy.eu to test the Gutenberg Pop-out Player checkbox before publication. The merge title is `RP-13.5: deploy v1.0.4 to btcy.eu for Gutenberg testing`. Deployment uses the ZIP verified by promotion and checks the installed version and activation through WordPress.

## RP-QI-01–03 development update (v1.0.7)

Owner explicitly authorized main merge and btcy.eu demo deployment without CI. Software and documentation merge commit carries [skip ci]; deployment-only workflow uses a separate narrowly scoped branch and exact pinned reviewed main commit/ZIP. Existing foundation CI definitions remain unchanged; no public GitHub release or other site authorized.

## DJRoxy Player Lite v1.1.3 public release

The owner authorized correcting release blockers and public GitHub distribution after successful full release acceptance on 24 December 2026. Preserve all nine required jobs and exact merged-tree/ZIP promotion. The version-specific authorization title is `Publish approved DJRoxy Player Lite v1.1.3`. Publication verifies the pinned merged tree, existing tag identity and draft asset downloads before going public. Prior published tags and assets are immutable; no live deployment, website credential use, or public WordPress.org listing is authorized by this release.
