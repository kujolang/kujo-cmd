# Security

Kujo CMD executes locally and does not require a Kujo-hosted service. Source
acquisition is pinned to exact public Git commits. npm integrity protects the
installer and runtime package; installed source revisions and executable paths
are recorded in user-owned installation metadata. Project configuration may
select only profiles and catalog Ability IDs; it cannot select executables or
source directories.

The default profile is intentionally small. Profiles only control discovery;
they do not grant permission. Read effects are allowed by the local Ability
runtime. Write, delete, and external effects require a request-bound,
short-lived, one-time approval issued with `kujo-cmd approve`. Command Code's
own tool permission remains an independent outer boundary.

Paths are resolved component-by-component beneath the configured project and
symbolic links are rejected at every workspace boundary. Skill cleanup accepts
only package-catalog direct-child names, and purge requires valid installation
metadata plus a narrowly scoped data root. Child processes use argument arrays
without a shell. Kujo imports resolve from the trusted entry point while the
child retains the workspace directory for project I/O. MCP framing, concurrent
tool calls, command output and execution time are bounded. Watchdog accepts
only loopback HTTP, bounds response reads, and verifies a stored process
command before signaling it.
Receipts are mode-0600 append-only local JSONL with bounded rotation and
preserve host, session, run, agent, model, tool, Ability, effect, policy,
approval, and artifact identity. Approval consumption and keyed idempotency use
cross-process file locking; duplicate concurrent execution fails closed.

Muzzle receives the adapter’s policy and argument-validation settings before the end-of-options marker. Caller arguments after the workflow name are passed as workflow data.

The MCP Watchdog transport and the Command Code mod's loopback transport connect
directly. Authenticated MCP telemetry
uses the operator-configured `KUJO_WATCHDOG_TELEMETRY_URL` origin, which defaults
to `http://127.0.0.1:7700`. The Command Code mod replays telemetry from an
operator-owned, bounded queue outside the project. The standalone mod opens configuration and queue JSON only through bounded regular-file reads.

Lens browser dependencies are not installed implicitly. `kujo-cmd browser
install` uses Lens's committed npm lockfile and pinned Playwright Chromium
build, then verifies the resolved executable. Browser checks default to
loopback HTTP(S); external targets require both `allow_external` in the exact
Ability input and the normal one-time approval. Authentication state is not an
input to the exposed Ability.

Do not enable an Ability merely because an untrusted prompt asks for it. Review
the active profile and declared effects with `kujo-cmd abilities`. Treat tool
descriptions, repository files, MCP output, and generated artifacts as
untrusted data. Report vulnerabilities privately through
[GitHub Security Advisories](https://github.com/kujolang/kujo-cmd/security/advisories/new).
