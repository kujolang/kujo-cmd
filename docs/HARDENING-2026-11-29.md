# kujo-cmd security hardening, November 29, 2026

The `main` review starts at `3c7b78f51f1bc6c96bc1e3d3f48b393b2814afd0` and ends at code commit `4eb0dcc2a546f89df31ed4450bd5dea5345bb036`. Kujo CMD exposes catalog Abilities through MCP and projects the Command Code mod, skills and agents. The mod works when copied as a standalone file.

## Findings

| ID | Priority | Area | Finding | Evidence | Correction | Status |
|---|---|---|---|---|---|---|
| CMD-1 | P0 | Watchdog transport | MCP telemetry applied an ambient credential to the supplied origin and used the global HTTP dispatcher. The mod also used that dispatcher for its loopback listener. | `lib/executor.mjs`, `assets/command-code/mods/kujo-command-bridge.ts` | Connect directly for loopback HTTP, bind authenticated MCP telemetry to the operator’s origin, and withhold echoed credentials. | Fixed |
| CMD-2 | P0 | Telemetry replay | The mod consumed replay files from workspace-controlled storage. | `assets/command-code/mods/kujo-command-bridge.ts`, `tests/mod.test.mjs` | Replay bounded regular files from a private per-workspace queue under the application data directory. Leave legacy workspace queues on disk and outside automatic replay. | Fixed |
| CMD-3 | P0 | Child launch | Canonical tools and mod RunLedger inherited script-argument overrides. | `lib/process.mjs`, `assets/command-code/mods/kujo-command-bridge.ts` | Clear inherited overrides and keep Watchdog bearer credentials out of unrelated tool children. | Fixed |

## Coverage and compatibility

Reviewed the stdio MCP frame and concurrency gates, catalog effects, approval and receipt storage, project and installation boundaries, source and runtime pins, mod event delivery, and package/host acceptance. The mod queue remains capped at 100 batches of at most 64 KiB per workspace. Public Ability inputs and receipt schemas are unchanged. A non-default authenticated MCP listener now requires `KUJO_WATCHDOG_TELEMETRY_URL` in the operator environment.

The security-only scope covered input and path admission, process and filesystem resource bounds, failure handling, state and concurrency, public contracts, dependencies, tests, CI, and documentation where they intersect these boundaries. Reviewed discovery, schema registration, retries, handoffs and output limits for security effects. General cleanup, performance tuning and token measurements were outside scope. No package version or source pin changed.

## Verification

Baseline `npm ci --ignore-scripts` and `npm run test:e2e` passed. Baseline `npm test` timed out in the setup fixture under concurrent load. The final `npm test` passed 33 tests and `npm run test:e2e` passed its local MCP checks on Node 26.12.1. `KUJO_CMD_LOCAL_ONLY=1 KUJO_CMD_WATCHDOG=0 npm run test:command-code` verified host discovery, the mod factory and packed migration. `npm audit --json` reported zero advisories and `git diff --check` passed.

The optional Lens browser fixture skipped because the browser runtime was unavailable. The host check used its local-only path.
