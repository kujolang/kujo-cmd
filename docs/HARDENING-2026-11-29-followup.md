# kujo-cmd security hardening follow-up, November 29, 2026

Audited `main` from `fa437f10bee4b861c584ec059a541413a8da561e` through code commit `f589eb66b5af63101e900cda994b158f98b2d31b`. The review covered Command Code standalone hooks and project configuration, MCP and receipt processing, canonical source and package projections.

| Priority | Area | Finding | Evidence | Correction and status |
|---|---|---|---|---|
| P0 | Standalone metadata admission | Consent and status read project JSON without a regular-file or byte limit. The packaged CLI had a bounded reader but the standalone mod used a separate path. | `assets/command-code/mods/kujo-command-bridge.ts` and `tests/mod.test.mjs` | Fixed. Apply bounded regular JSON reads to standalone project configuration, installation metadata, and private spools. Reject linked configuration and verify the opened file identity. Keep the existing consent and package formats. |

## Coverage

Reviewed relevant trust boundaries, input and path handling, failure and resource bounds, concurrency and retry behavior, public contracts, dependencies, fixture checks, package verification and documentation. Prior reports retain the broader inventory. Cleanup, benchmarking and model-context measurements fell outside this security pass. No other repositories require coordinated changes.

## Verification

Baseline and candidate `npm test` passed. Candidate `npm run test:e2e` passed the local MCP fixture. The local-only `npm run test:command-code` passed host discovery and packaged migration. The optional Lens browser fixture skipped because the runtime was unavailable. `npm audit --json` reported zero advisories. `git diff --check` passed.
