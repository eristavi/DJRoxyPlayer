# RoxyPlayer Lite — Direct demo deployment

**Owner decision, 12 December 2026: no CI during development.** This supersedes the earlier CI policy and all mandatory pre-merge testing/acceptance gates in the development plan, native standard, design-lock procedure and handover. The approved product design, scope, native integration, security, and data-preservation requirements remain unchanged.

btcy.eu is a disposable development/testing environment, not production. Implement the authorized batch, commit and merge, build the plugin ZIP, then install it directly on btcy.eu. Inspect the demo manually when requested and repair problems in subsequent changes. A successful CI run, automated acceptance report, compatibility matrix, browser suite, lint, REST preflight, asset verification or full regression suite is not required for demo deployment. Do not trigger or rerun those jobs. Retain historical tests and results as reference only; do not present this policy as evidence that untested features passed.

The only GitHub Actions workflow is a deployment operation: checkout the exact merged commit, build and retain the installable ZIP, authenticate with the native WordPress installer using repository secrets, upload/replace RoxyPlayer Lite only, and confirm the installed version and activation response. No functional tests or automated rollback. Authentication, archive identity, target version and origin guards remain necessary to install the intended plugin on the authorized site safely. Never expose credentials, bypass WordPress authentication, modify unrelated plugins/themes/media, or delete user data.

Deployment is explicitly gated by the owner-authorized batch/version-specific main merge message. Ordinary branch and PR updates do not start a workflow. For each authorized subsequent demo update, update the installer target/prior version and deployment workflow filename/version/message together; no test prerequisites. Previous ZIP artifacts remain available for manual recovery if needed.

Stable public release and production deployment are separate decisions; the demo policy does not certify compatibility, security, visual fidelity or release readiness.
