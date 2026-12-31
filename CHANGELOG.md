# Changelog

## 0.3.3 - 2026-12-31

- Install the Kujo 1.12.0 runtime with Command Code integration.

## 0.3.2 - 2026-12-23

- Pin Kujo 1.11.0 and exercise it in setup tests.

- Separate the enforced Muzzle run policy from literal workflow arguments.

- Bound JSON reads in the standalone Command Code mod and reject linked configuration and telemetry files.

- Bind MCP Watchdog credentials to the operator’s loopback origin and move Command Code telemetry replay into private application storage.

- Isolate Kujo imports in trusted tool and service invocations.
- Bound MCP framing, active calls, command output and local Watchdog responses.
- Stage installer replacements and reuse clean checkouts already at their pins.
- Validate projection paths before setup and cleanup, and bound local JSON reads.

## 0.3.1 - 2026-10-23

- Skip Watchdog recording, delivery, and replay in unconfigured projects unless
  explicitly enabled with `KUJO_CMD_WATCHDOG=1`; `0` disables configured projects too.
- Create the bounded spool only on retryable delivery failure; setup, update,
  and repair preserve user ignore rules and add `/.kujo/watchdog-spool/`.
- Clarify the seven agents' `dont-ask` mode and independent runtime human approvals.
- Switch the mods directory entry and installation guidance to the npm package.
- Add regression coverage for consent, malformed config, opt-out, replay, queue
  bounds, successful delivery without writes, and idempotent ignore updates.

## 0.3.0 - 2026-10-21

- Fix Lens readiness detection for Playwright headless-shell-only installs by
  verifying a headless launch instead of checking the headed browser path.
- Report browser skips and all four profile inventories in the real-tool suite;
  add an opt-in required-browser gate and real-session mod registration evidence.

- Make the existing package discoverable through `commandcode.mods` and the
  `cmd-mod` keywords; include GitHub directory submission materials.
- Add native `/kujo` help, setup instructions, and active-session MCP status.
- Add explicit `setup --mod-mode package` migration, preserving profiles and
  overrides and avoiding duplicate projected bridges across repair/update.
- Resolve bridge telemetry and RunLedger paths against the host workspace.
- Test packaged entrypoints, onboarding, lifecycle hooks, and migration.

## 0.2.0 - 2026-10-06

- Add Lens flow validation and approval-gated real-browser page checks, plus an
  explicit `kujo-cmd browser install|status` dependency lifecycle and doctor
  check.
- Add a scoped browser-review agent with explicit Lens and evidence allowlists.
- Add offline Tribunal proposal validation and decision review, read-only
  Dossier validation/reporting, and Howl showcase validation/rendering.
- Add a scoped decision-review agent and extend repository and release agents
  with explicit Dossier, Tribunal, and Howl tool allowlists.
- Add Redact scanning and sanitization, VersionSeal validation, PackWrite pack
  workflows, and explicit RunLedger start/finish Abilities.
- Add a scoped Command Code safety/evidence agent and extend workflow and
  release agents with explicit allowlists for the new tools.
- Verify the projected MCP, mod, skills, and scoped agents against Command Code
  1.75.1.
- Repin the supported Kujo source set and add CaseFile, Concord, Muzzle, and
  Kennel to the coordinated local installation.
- Add approval-gated CaseFile capture, Muzzle execution, Kennel install,
  Dispatch execution, RAG ingest, and Watchdog telemetry Abilities, plus
  read-only Concord and Kennel validation.
- Project a Command Code mod for metadata-only Watchdog correlation, optional
  RunLedger recording, subagent correlation, and a one-shot Jidoka stop gate.
- Project four scoped Command Code agents with explicit Kujo MCP allowlists and
  documented identity and approval boundaries.
- Verify setup, MCP discovery, skills discovery, and an optional live Kujo tool
  call against an installed Command Code host.
- Update the bundled Kujo runtime to 1.8.0 and copy the resolved native runtime
  rather than preserving an external executable symlink.

## 0.1.4 - 2026-09-14

- Match the monochrome README badge system used across Kujo repositories.

## 0.1.3 - 2026-09-14

- Derive CLI, installation, and MCP server versions from the package manifest
  so runtime identity cannot drift from the published package version.

## 0.1.2 - 2026-09-14

- Move Kujo CMD into its own GitHub repository with preserved package history.
- Point npm metadata, issues, CI, and releases at `kujolang/kujo-cmd`.
- Make release builds standalone by verifying a committed, digest-pinned
  snapshot of the canonical Ability host runtime.
- Move Command Code research, architecture, security, and release documents
  with the product.

## 0.1.1 - 2026-09-13

- Rewrite the npm README around installation, available tools, profiles,
  approvals, receipts, local models, and real Command Code examples.
- Link the live Command Code launch demo and Ability walkthrough.
- Publish the documentation and demo updates made since 0.1.0.

## 0.1.0 - 2026-09-13

- Add one-command local setup for Command Code.
- Add portable, profile-filtered Ability discovery over STDIO MCP.
- Add pinned local acquisition for the supported Kujo tool and skill catalog.
- Preserve effects, approvals, idempotency, identities, receipts, cancellation,
  and restart-safe local state.
- Add optional loopback-only Watchdog service management.
- Harden project boundaries against intermediate symlink escapes, forged skill
  manifests, project-controlled executable paths, unsafe purge roots, and stale
  Watchdog PID reuse.
- Add cross-process approval/idempotency locking, sharded idempotency records,
  bounded and rotated receipts, bounded MCP/command output, and compact receipt
  summaries.
- Pin release workflow actions and npm tooling to immutable versions.
