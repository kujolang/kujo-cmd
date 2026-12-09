# Kujo CMD hardening continuation

Reviewed the setup and install test boundaries from `f2c35c2` on `main`. The setup fixture copied the full Node executable as a stand-in for Kujo on every staged update. This exercised the symlink and copy behavior but did not establish that the installed binary was Kujo. It also caused the gate to fail when the local temporary filesystem had insufficient space.

Commit `7b3af66dca58fe10c622edc668234681cb6d84cf` uses the supported Kujo runtime from the pinned npm dependency and confirms that the installed regular file answers its version command. The fixture still checks updates, profile overrides, setup, repair, MCP ping, and uninstall. The production copy and target ownership checks are unaffected.

Before the change, 33 of 34 cases passed and the setup fixture failed during a copy with an exhausted local filesystem. After the change, `npm test` passed 34 cases on Node 26.12.1. `npm run test:e2e` passed setup, discovery, schemas, invocation, approvals, receipts, concurrency and restart. The optional browser check reported that its runtime was unavailable. `npm audit --json` reported zero advisories and `git diff --check` passed. The earlier audits cover catalog authorization, native effects, process and storage bounds, host projection and telemetry. This continuation specifically reviewed installation and verification.
