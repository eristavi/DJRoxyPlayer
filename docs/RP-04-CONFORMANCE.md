# RP-04 — Settings and inheritance (work in progress)

Started from deployed RP-03 v0.0.3 (main 2d4b7c72be7c2451c72a6d3e46da177d520acff1).

## Scope

Decision 04 is the Playlist Player design approval, not engineering batch RP-04. The approved development sequence remains RP-04 Settings, RP-05 Single Player and RP-06 Playlist Player. This first RP-04 commit implements the prerequisite shared appearance contract; it does not register or deploy the Playlist Player block or claim that the Settings screen is complete.

- Seven approved properties, with typed sparse overrides and explicit false retained.
- Precedence is per property: validated block override, persisted global value, approved default.
- Invalid values inherit rather than resetting other valid properties. Unknown extension keys remain in the stored option read contract but are not emitted in public player appearance.
- PHP renderer and JavaScript preview helpers share the approved validation choices. Accent case is normalized for PHP and CSS respectively; colors are unchanged.
- No database migrations, global option writes, public endpoints, media changes or new UI in this commit.
- No approved HTML, logo, handover or engine design changes. The seven immutable design asset blobs and two original handover/approval blobs matched DESIGN-LOCK.md on the starting main tree.

## Native APIs

Existing WordPress Options API (https://developer.wordpress.org/reference/functions/get_option/) and existing Engine renderer are reused. Sparse validation is plugin-specific domain logic. The actual Settings form will use the native Settings API (https://developer.wordpress.org/plugins/settings/).

## Remaining work

Implement the exact approved Settings Design Studio with real shared live previews, native Save/Reset flow and the opt-in uninstall data control; wire typed form persistence; complete RP-04 before RP-05 and RP-06. Do not copy playlist data into block attributes. Later blocks use the shared appearance resolution and the native dynamic rendering contracts in WORDPRESS-HANDOVER.md.

## Verification and release

Under CI-WORKFLOW.md, no CI or automated test suite was triggered. This is a draft implementation commit only: no version bump, merge, package, demo update, or claim of UI/functional verification. Continue in the same branch, then follow the owner's direct demo deployment policy for the complete batch.
