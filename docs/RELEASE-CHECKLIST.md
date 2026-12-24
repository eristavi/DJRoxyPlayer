# RoxyPlayer Lite — Release readiness

**Candidate:** v1.0.1 — native playlist title correction, explicitly authorized for public GitHub release on 13 December 2026. Publication requires all nine exact-candidate jobs and merged-tree package verification.

## Evidence and remaining work

RP-01 through RP-09 have source implementations. The owner has authorized the additional RP-10 code-quality phase; complete it before stable acceptance. Native demo installation is separate from functional acceptance. RP-09.4 v0.0.23 was verified installed and active on btcy.eu in [run 49094781473](https://github.com/eristavi/DJRoxyPlayer/actions/runs/49094781473). RP-09.5 prepares documentation and packaging; record the actual resulting installation workflow separately. No stable release tag, distribution upload or production deployment is authorized by this batch.

| Release gate | Evidence | Disposition |
| --- | --- | --- |
| Design lock | [DESIGN-LOCK.md](../DESIGN-LOCK.md); exact nine approved reference blobs | Source integrity check only; actual rendering still pending |
| Source audit | [RP-09.1](RP-09-1-CONFORMANCE.md) | Source corrections implemented; performance not benchmarked |
| Audio/playback/waveform/scratch/pop-out | [RP-09.2](RP-09-2-CONFORMANCE.md) | 17 manual cases pending |
| Responsive/browser/accessibility | [RP-09.3](RP-09-3-CONFORMANCE.md) | 12 manual cases pending |
| WordPress/security/database/hosting | [RP-09.4](RP-09-4-CONFORMANCE.md) | 14 manual cases pending |
| Public documentation and package | [RP-09.5](RP-09-5-CONFORMANCE.md), [user guide](USER-GUIDE.md), [readme.txt](../plugin/roxyplayer-lite/readme.txt) | Drafted in source; inspect actual resulting artifact |
| Licensing | [GPL text](../plugin/roxyplayer-lite/LICENSE.txt), [MIT notice](../plugin/roxyplayer-lite/LICENSE-MIT.txt), [scope](../plugin/roxyplayer-lite/LICENSE-NOTICES.txt) | Declared licenses retained; maintainer provenance confirmation pending |
| Stable publication | Owner authorization, 13 December 2026 | v1.0.1 GitHub release authorized; exact-candidate CI and package promotion required |

The three runtime matrices total **43 open manual scenarios**. Their existing IDs and acceptance descriptions remain authoritative. Do not mark scenarios passed without actual version-specific evidence.

## Candidate checklist

- [x] Implement the planned RP-10.1 through RP-10.7 source changes; see [final source refinement](RP-10-7-CONFORMANCE.md). This is not a functional acceptance or stable release gate passed.
- [ ] Record actual candidate package metrics, deployment result, and configuration/manifest synchronization.
- [ ] Complete the concurrency-specific scenarios in [RP-10.2](RP-10-2-CONFORMANCE.md), including stale editor saves, queue cursor wraparound, guard expiry/contended writes, source replacement, older tickets and actual persistent object caching.
- [ ] Complete the shared-parser and bounded-I/O regression scenarios in [RP-10.3](RP-10-3-CONFORMANCE.md); verify real decoder output and optional failure isolation on ordinary hosting.
- [ ] Complete the player lifecycle, multi-player, editor, independent-window and visual regression scenarios in [RP-10.4](RP-10-4-CONFORMANCE.md). The static dependency inventory is recorded in RP-10.7; measure actual cold/cached browser requests and loading cost during manual acceptance.
- [ ] Verify the actual rendered appearance, scoped inheritance, native admin/editor/portal compatibility and all responsive/accessibility scenarios in [RP-10.5](RP-10-5-CONFORMANCE.md); the compressed CSS comparison is recorded in RP-10.7; actual style/layout cost still needs manual profiling.
- [ ] Verify native gettext extraction and real translated language packs, plural forms, editor/receiver locale, escaped translated strings, stable message states and authorization/ambiguous-write errors in [RP-10.6](RP-10-6-CONFORMANCE.md).
- [ ] Verify the RP-10.7 changes on actual small/large playlists, off-screen/focused artwork, localized timing/counts, optional metadata load failure, exact persisted track comparisons, batched deletions and concurrent editor saves; profile in representative host/browser conditions.
- [ ] Verify and record exact installed candidate version, commit, ZIP filename, size, SHA-256 and deployment result.
- [ ] Complete all manual runtime cases in the three linked matrices on the same candidate or explicitly document intervening changes and regression scope.
- [ ] Record real compatibility with supported WordPress/PHP/database combinations, ordinary shared/managed hosting and relevant browsers. No invented Tested up to field or WCAG claim.
- [ ] Confirm data-preservation and uninstall behavior only on authorized disposable copies; record fresh install/upgrade and failure recovery.
- [ ] Check actual CPU, memory, bandwidth, decoder behavior and optional fallback, including browser-only operation and resumption of pending work.
- [ ] Verify licenses/provenance of code, artwork and any reused material, author attribution, contributor permissions and public support/security reporting arrangements.
- [ ] Verify package contains only production files and both license texts, correct version metadata, readable source and no credentials, test media or tools. Rebuild the same commit using a consistent Python/zlib toolchain and compare SHA-256.
- [ ] Capture actual current-plugin screenshots (desktop, mobile, editor, playlists, Settings, Waveforms) if used publicly. Label historical prototypes accurately; do not imply they are runtime screenshots.
- [ ] Review public documentation, download location and support expectations; confirm the distribution target and verified WordPress.org contributor identity if submitting to that directory. Consult the current [plugin guidelines](https://developer.wordpress.org/plugins/wordpress-org/detailed-plugin-guidelines/) and [readme guide](https://developer.wordpress.org/plugins/wordpress-org/how-your-readme-txt-works/).
- [ ] Resolve all release-blocking defects and approve final candidate. Reserve 1.0.0 for the explicit stable decision.
- [ ] Only after authorization, publish an exact immutable source tag and installable ZIP with checksum and honest release notes. Do not treat GitHub's auto-generated full-repository ZIP as the WordPress plugin.

## Evidence recording

For each manual scenario record date, candidate commit/version, environment, test data (only permitted or generated recordings), observed outcome, sanitized evidence, pass/fail/blocked, and issue/fix reference. Failures and unavailable environments remain open; a passed native installer is not a substitute.

The [restored CI policy](../CI-WORKFLOW.md) requires all nine automated jobs and exact merged-tree promotion. Stable release approval remains separate from demo deployment. Earlier no-CI statements are historical.

## Distribution channels

The repository is the source of truth. Development ZIPs may be available through successful GitHub Actions runs; artifacts are retained for 30 days under the existing workflow and may require a GitHub login. No permanent release asset or WordPress.org listing is created in RP-09.5. If the maintainer later chooses to distribute through WordPress.org, verify the current directory requirements and obtain approval before claiming a listing.

## Plugin Check follow-up (RP-11)

- [x] RP-11.1 source corrections for SQL preparation and escaping; see [conformance report](RP-11-1-CONFORMANCE.md).
- [x] Owner-provided v0.0.33–v0.0.36 scans confirm the SQL, input/nonce, optional-provider and database/cache findings addressed in RP-11.1–RP-11.4 are absent.
- [x] Final v0.0.39 scan supersedes the earlier missing post-separation report; all previous targeted diagnostics are absent.
- [x] RP-11.5 naming/i18n and RP-11.6 readme remediation verified by official Plugin Check 2.2.0: 29/29 offered static checks in Plugin Repo, General and Security, zero errors and zero warnings. No custom exclusions or AI. See [final report](RP-11-6-CONFORMANCE.md). Static results do not certify runtime/security/compatibility acceptance or WordPress.org approval.

The owner-provided v0.0.32 Plugin Check report (13 December 2026, 14:50:08 UTC) contains 9 errors and 79 warnings. Four targeted SQL findings cleared; one dynamic placeholder count warning remained and two direct-query/caching warnings were added by the literal direction branches. RP-11.1.1 adds a runtime count invariant and one specific static-analysis annotation. Verify it in the next owner-run scan; see [follow-up report](RP-11-1-1-CONFORMANCE.md). No runtime cases are marked passed by this scan.

Owner-provided v0.0.33 scans on 13 December 2026 (14:53:54 and 14:54:28) confirm 9 errors and 78 warnings; all five original SQL preparation findings are cleared, with two extra direct-query/cache notices deferred to RP-11.4. RP-11.2 implements source corrections for the 29 request-input and nonce findings. See [RP-11.2 conformance](RP-11-2-CONFORMANCE.md). Fresh manual Plugin Check and functional cases remain pending.

Owner-provided v0.0.34 Plugin Check scans (13 December 2026 15:08:39 and 15:08:43) confirm 9 errors and 49 warnings, all 29 RP-11.2 findings absent. RP-11.3 moves the native FFmpeg process/descriptor operations into a genuinely separate optional WP-CLI companion, with a guarded local provider API in core. See [RP-11.3 conformance](RP-11-3-CONFORMANCE.md). Verify both package inventories, browser-only operation, and separately loaded CLI processing manually; no CLI companion has been installed on the demo. Fresh scan and WordPress.org manual review remain pending.

Owner-provided v0.0.35 Plugin Check report (13 December 2026 15:15:39) confirms 3 errors and 49 warnings, all six RP-11.3 findings absent from the main distribution. RP-11.4 addresses 36 database/cache findings with per-call justification and actual bounded native/request-local cache improvements. See [RP-11.4 conformance](RP-11-4-CONFORMANCE.md). Fresh manual scan, persistent-cache and concurrency verification remain pending.

Owner-provided v0.0.36 Plugin Check scans (13 December 2026 15:29:32 and 15:29:35) confirm 3 errors and 13 warnings, with all 36 database/cache findings absent. RP-11.4.1 removes the earlier optional CLI integration from Lite by owner decision, preserving the implementation on the Pro foundation branch. The current Lite candidate has no local provider package or local provider API. Pro-specific runtime acceptance belongs to future Pro development; no such release or installation is authorized. Fresh Lite Plugin Check and manual browser, queue, upgrade and stored-data regression verification remain pending. See [RP-11.4.1](RP-11-4-1-CONFORMANCE.md).

RP-11.4.1 v0.0.37 was installed and active on btcy.eu in [run 49128584449, attempt 2](https://github.com/eristavi/DJRoxyPlayer/actions/runs/49128584449). No new v0.0.37 Plugin Check export has been supplied. RP-11.5 v0.0.38 addresses the thirteen settings-template naming warnings and two missing translator comments from the confirmed v0.0.36 baseline. Expected remaining finding: missing readme Tested up to metadata; actual compatibility evidence is required before declaring it. Fresh Plugin Check and manual runtime verification remain pending. See [RP-11.5 conformance](RP-11-5-CONFORMANCE.md).

RP-11.5 v0.0.38 native installation and activation were confirmed in [run 49129240330](https://github.com/eristavi/DJRoxyPlayer/actions/runs/49129240330). RP-11.6's one-time native metadata inspection [run 49130307720](https://github.com/eristavi/DJRoxyPlayer/actions/runs/49130307720) confirmed the actual current WordPress version 7.2 and active v0.0.38. The readme now records 7.2, not a guessed latest version; compatibility evidence is limited to the actual development installation and existing owner checks. Broader manual acceptance remains outstanding. The approved creator story and free-without-compromise description replace the draft copy. Prior development changelog is preserved in [CHANGELOG.md](CHANGELOG.md). Verify WordPress.org contributor account ownership before submission. The final installed-version Plugin Check static report and all remaining runtime cases are separate evidence; no stable tag or public submission is authorized. See [RP-11.6 conformance](RP-11-6-CONFORMANCE.md).

Final candidate evidence: v0.0.39 active on btcy.eu, native WordPress 7.2 confirmed. [Final static verification run 49131024862](https://github.com/eristavi/DJRoxyPlayer/actions/runs/49131024862): 29/29 completed, 0 errors, 0 warnings, exact reviewed archive 201355 compressed bytes, 681522 source bytes, 68 files, SHA-256 `d187b210e371db9e486ff2fe8a528afa0257057fe37b9a04538204907d497a3a`. RP-11 source/verified static scope complete. The separate runtime, release and contributor-account gates remain open. No stable publication.

Owner decision 13 December 2026: restore the historical CI suite on the v0.0.39 candidate before stable release. The previous no-CI policy is superseded by CI-WORKFLOW.md. Manual acceptance remains separate; actual CI evidence must be recorded before passing automated gates.

## First public release decision (RP-13.1)

The owner explicitly approved merging PR #46 and creating the first public release. The corrected v0.0.39 candidate completed all nine required jobs in [run 49141527457, attempt 2](https://github.com/eristavi/DJRoxyPlayer/actions/runs/49141527457), including full WPCS with zero findings, four WordPress/PHP/database combinations and all three browser engines. Firefox and WebKit passed on retry after intermittent playlist-manager failures; causes were not established. Merge `bf2ea954c946255d3997d3738ba880304af89b7a` has exact accepted tree `d0a5047157888c19af3a0d8dbb5f436f9eff4b77`; [promotion 49142539539](https://github.com/eristavi/DJRoxyPlayer/actions/runs/49142539539) verified the package byte-for-byte. The earlier official Plugin Check 2.2.0 result (29/29 static checks, zero findings, v0.0.39 before RP-12.2) is historical evidence, not a fresh 1.0.0 scan.

The 1.0.0 candidate synchronizes version metadata/cache stamps, public documentation and narrowly gated publication. All nine jobs and exact-package promotion must pass before publishing ZIP and SHA-256 checksum. No live demo or production installation and no WordPress.org submission are authorized. Do not mark the 43 open manual scenarios, independent license/provenance review, contributor identity, translated packs or unmeasured hosting environments as passed. Release on verified automated scope and explicit owner distribution decision, with these limitations retained. Existing declared GPL and MIT notices are preserved.

## RP-13.2 — Native playlist default title (v1.0.1 candidate)

Owner reported that imported MP3s showed filenames in the playlist editor rather than embedded song titles. WordPress's native media-picker ID3 field list omits the title key; the top-level attachment title is a post field, not necessarily an embedded tag. Supply a namespaced field from already extracted metadata only for readable audio in authorized admin responses, and prefer the current nonblank native tag in the editor and source adapter. Manual overrides remain authoritative; untagged files use the filename. No metadata extraction, database migration, file rewrite, extra audio request, or UI redesign. Verify real native selection, persistence, tagless fallback, legacy automatic snapshot precedence, explicit override and full CI. All nine initial fix-candidate jobs passed on the first attempt in [run 49154817446](https://github.com/eristavi/DJRoxyPlayer/actions/runs/49154817446), including native tagged/tagless MP3 selection, persistence and manual overrides in all three browser engines. The owner subsequently authorized merge and public v1.0.1 publication. Recheck the exact release tree after updating release documentation and the version-specific publication gate. Preserve the existing v1.0.0 tag and assets. No live demo or production install or WordPress.org submission authorized.
