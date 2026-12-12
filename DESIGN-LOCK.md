# RoxyPlayer Lite — Design lock and change control

**Owner policy — 12 December 2026:** [Direct demo deployment](CI-WORKFLOW.md) supersedes all earlier CI, automated regression, evidence and acceptance prerequisites for development merges and btcy.eu demo updates. Preserve approved design, security, native architecture and data; fix issues through manual demo testing. No automated test suites are to be triggered during development.

**Mandatory for every implementation batch RP-01 through RP-09, subsequent maintenance, and any shared-core changes.**
Approved design freeze: 12 December 2026. Owner: Revaz Eristavi.

## Non-negotiable rule

Implement the approved design. Do not redesign, simplify, substitute, remove, expand or reinterpret an approved design decision without Revaz's explicit prior approval. A batch approval, passing CI, code review, refactor or request to fix a bug does not constitute approval to change the design.

The approved architecture and scope are specified in [WORDPRESS-HANDOVER.md](WORDPRESS-HANDOVER.md); the original engine behavior in [HANDOVER.md](HANDOVER.md); the block-specific decisions in [GUTENBERG-DESIGN.md](GUTENBERG-DESIGN.md). The seven exact reference assets below are immutable historical originals. Their content, filenames and hashes must remain unchanged, including if a separately approved successor is introduced.

| Immutable reference | Approved Git blob |
| --- | --- |
| roxy-player-base.html | `5ebeb594bf62369c842bbdf1f4dabd2e3141246e` |
| Vynil Yellow.svg | `9ff971ab22f64e17efe329ff84121f1510473ebf` |
| roxy-playlists.html | `fffc8462a59a8a696764f3b8a17d1fcfb7e1a9ec` |
| roxy-playlist-editor.html | `b0439e79613ac6e3ff8978b903d982492c02e94a` |
| roxy-gutenberg-single-player.html | `96b4fb5db33f1b245737f3599c768c79fb90fcdd` |
| roxy-gutenberg-playlist-player.html | `2a6cdd352db15fe79e954d749ba09cc2a2d35ea3` |
| roxy-gutenberg-popout-player-revised.html | `95f1a5af026a14c56d95eaec59a3cf65985bdc5f` |
| HANDOVER.md (original engine handover) | `150656767ba9043361dd23023241a3a59ce771ad` |
| GUTENBERG-DESIGN.md (original block approvals) | `93dcddd86bab66e8a8bfbbdc048457fb444f7750` |

## What is locked

The companion [WordPress-native engineering standard](WORDPRESS-NATIVE-STANDARD.md) is mandatory throughout development. Native integration and inheritance must not alter approved player-specific defaults, workflow, appearance or architecture; any incompatibility follows the change-control process below.

- Visual identity, official logo, layout, proportions, spacing, typography, colors, theme behavior, controls, icons, vinyl and artwork presentation, responsive layout and states defined by the approved mockups.
- Player interaction, waveform, scratch, audio transport, playlist navigation and independent pop-out behavior defined by the original baseline and approved integration.
- WordPress admin navigation, Playlists overview/editor, native Media Library workflow, direct URL sourcing, inline metadata/artwork editing, centralized playlist management, approved Design Studio as Settings.
- All three approved Gutenberg interfaces, source selection, display controls, global defaults and property-level inheritance, independent launcher and pop-out player corner styles.
- Dedicated database architecture, Lite/Pro shared compatibility, lifecycle and data preservation, agreed platform requirements, security and performance constraints, and Lite feature boundaries.
- No new UI, features, controls, workflows, dependencies or scope merely because they are convenient to implement.

Production code may be modularized, optimized, validated, secured and integrated with WordPress using appropriate engineering techniques, provided approved appearance, workflows, behavior, data contracts and scope remain intact. Replace mockup-only simulated persistence, media pickers and demonstration content with real approved integration. Do not mistake mockup limitations for a decision to remove features. Native browser and WordPress constraints must be handled gracefully; no unsupported promise of pixel-identical rendering across platforms. Accessibility/security work must preserve the design where possible; if a change affects an approved decision, obtain approval first.

## Mandatory gates for every batch

1. Before coding: identify affected approved decisions and canonical references; check immutable blob hashes and review earlier regression requirements.
2. During coding: implement in separate production files; compare against the matching mockup and specification. Do not overwrite reference files or weaken tests to make them pass.
3. Before merge: verify all immutable references using Git tree/blob hashes, test relevant existing behavior, and run visual comparison for affected UI in representative desktop/mobile layouts, dark/light modes, and interaction states where applicable. Use consistent viewport, fixtures and settings, account for platform differences, and inspect any visual differences; do not approve regressions by updating expected snapshots without authorization.
4. Record a design-conformance report in the batch PR: affected references, hash results, functional regression results, screenshot comparisons or a justified not-applicable explanation, deviations, and approval reference if any. Missing or failed applicable checks block merge and deployment.
5. After merge: verify source integrity on main; deploy only the accepted build, check the implemented interface on btcy.eu, and document results and limitations. A batch that exposes an unresolved design divergence is not complete.

RP-01 must introduce an automated CI integrity check against the immutable hashes and establish the conformance reporting process. When production UI becomes available, relevant visual and interaction regression checks must be added to CI. Automated integrity checks alone are not sufficient: unchanged mockup files do not prove faithful implementation. A passing build alone does not override the design acceptance gate.

## Change control

If an approved decision proves technically infeasible, insecure, incompatible, ambiguous, or in need of improvement, do not silently change it. Document the exact issue, affected reference, evidence, proposed minimal change, alternatives and impact on the approved design. Stop the affected work before implementing or merging the deviation, while unrelated conforming work may proceed. Obtain explicit owner approval, record the decision and date, and introduce a separately versioned reference if necessary. Keep all original files intact. Update the integration specification, affected tests and lock policy through a traceable approved change. Do not treat approval of one exception as authorization for other changes.

This policy is a binding project requirement, not a claim that CI or branch protection is already installed. No implementation or deployment is introduced by this document.
