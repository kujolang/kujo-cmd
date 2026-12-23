import type {ModApi} from '@commandcode/harness';
import {createHash, randomUUID} from 'node:crypto';
import {execFile} from 'node:child_process';
import {constants} from 'node:fs';
import {request} from 'node:http';
import {homedir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {lstat, mkdir, open, readFile, readdir, rename, unlink, writeFile} from 'node:fs/promises';
import {promisify} from 'node:util';

const execute = promisify(execFile);
const runLedgerEnabled = process.env.KUJO_CMD_RUNLEDGER === '1';
const jidokaEnabled = process.env.KUJO_CMD_JIDOKA !== '0';
// Kept in sync with package.json by the release test; this file also runs as a standalone projection.
const packageVersion = '0.3.2';
const spoolName = /^\d{13}-[a-f0-9-]{36}\.json$/;
const maxSpoolBytes = 64 * 1024;

function dataRoot(): string {
	return resolve(process.env.KUJO_CMD_HOME || join(process.env.XDG_DATA_HOME || join(homedir(), '.local', 'share'), 'kujo', 'cmd'));
}

async function spoolDirectory(project: string, create: boolean): Promise<string | null> {
	const home = dataRoot();
	if (create) await mkdir(home, {recursive: true, mode: 0o700});
	let directory = home;
	for (const name of ['watchdog-spool', hash(project, 64)]) {
		directory = join(directory, name);
		if (create) await mkdir(directory, {mode: 0o700}).catch(error => { if (error.code !== 'EEXIST') throw error; });
		const stat = await lstat(directory).catch(error => { if (error.code === 'ENOENT') return null; throw error; });
		if (!stat) return null;
		if (!stat.isDirectory() || (typeof process.getuid === 'function' && (stat.uid !== process.getuid() || (stat.mode & 0o077) !== 0))) {
			throw new Error('Watchdog spool requires a private directory');
		}
	}
	return directory;
}

async function readBridgeJson(path: string, maxBytes: number) {
	const before = await lstat(path);
	if (!before.isFile() || before.nlink !== 1 || before.size > maxBytes) throw new Error('Expected a bounded regular JSON file');
	const file = await open(path, constants.O_RDONLY | (constants.O_NOFOLLOW || 0) | (constants.O_NONBLOCK || 0));
	try {
		const stat = await file.stat();
		if (!stat.isFile() || stat.nlink !== 1 || stat.size > maxBytes || stat.dev !== before.dev || stat.ino !== before.ino) {
			throw new Error('JSON file changed before it was opened');
		}
		const buffer = Buffer.alloc(stat.size + 1);
		let size = 0;
		while (size < buffer.length) {
			const {bytesRead} = await file.read(buffer, size, buffer.length - size, size);
			if (!bytesRead) break;
			size += bytesRead;
		}
		if (size !== stat.size) throw new Error('JSON file changed during read');
		return JSON.parse(buffer.subarray(0, size).toString('utf8'));
	} finally {
		await file.close();
	}
}

function hash(value: string, length: number): string {
	return createHash('sha256').update(value).digest('hex').slice(0, length);
}

function endpoint(): URL {
	const url = new URL('/telemetry/v2/batches', process.env.KUJO_CMD_WATCHDOG_URL || 'http://127.0.0.1:7700');
	const loopback = ['127.0.0.1', 'localhost', '::1', '[::1]'].includes(url.hostname);
	if (url.protocol !== 'https:' && !(url.protocol === 'http:' && loopback)) throw new Error('Kujo bridge Watchdog endpoint must use HTTPS or loopback HTTP');
	if (url.username || url.password || url.search || url.hash) throw new Error('Kujo bridge Watchdog endpoint cannot contain credentials, query, or fragment');
	return url;
}

async function spool(project: string, batch: object): Promise<void> {
	const encoded = JSON.stringify(batch);
	if (Buffer.byteLength(encoded) > maxSpoolBytes) throw new Error('Watchdog batch exceeds spool limit');
	const spoolRoot = await spoolDirectory(project, true);
	if (!spoolRoot) throw new Error('Watchdog spool is unavailable');
	const finalPath = join(spoolRoot, `${Date.now()}-${randomUUID()}.json`);
	const temporary = `${finalPath}.tmp`;
	await writeFile(temporary, encoded, {mode: 0o600, flag: 'wx'});
	await rename(temporary, finalPath);
	const files = (await readdir(spoolRoot)).filter(name => spoolName.test(name)).sort();
	for (const name of files.slice(0, Math.max(0, files.length - 100))) await unlink(join(spoolRoot, name));
}

async function deliver(url: URL, batch: object): Promise<{ok: boolean; retryable: boolean}> {
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), 2000);
	try {
		const token = process.env.WDG_API_AUTH_TOKEN;
		const headers = {'Content-Type': 'application/json', ...(token ? {Authorization: `Bearer ${token}`} : {})};
		const body = JSON.stringify(batch);
		let status: number;
		if (url.protocol === 'http:') {
			// endpoint() has already restricted plaintext HTTP to loopback.
			status = await new Promise<number>((resolve, reject) => {
				const outgoing = request(url, {agent: false, method: 'POST', signal: controller.signal,
					headers: {...headers, 'Content-Length': Buffer.byteLength(body)}}, response => {
					response.destroy();
					resolve(response.statusCode ?? 0);
				});
				outgoing.once('error', reject);
				outgoing.end(body);
			});
		} else {
			const response = await fetch(url, {method: 'POST', redirect: 'error', signal: controller.signal, headers, body});
			await response.body?.cancel();
			status = response.status;
		}
		return {ok: status >= 200 && status < 300, retryable: [0, 401, 403, 408, 429].includes(status) || (status >= 300 && status < 400) || status >= 500};
	} catch {
		return {ok: false, retryable: true};
	} finally {
		clearTimeout(timer);
	}
}

async function readProjectConfig(project: string) {
	const directory = join(project, '.kujo');
	if (!(await lstat(directory)).isDirectory()) throw new Error('Kujo project configuration directory must be a real directory');
	return readBridgeJson(join(directory, 'cmd.json'), 1024 * 1024);
}

async function recordingEnabled(project: string): Promise<boolean> {
	if (process.env.KUJO_CMD_WATCHDOG === '0') return false;
	if (process.env.KUJO_CMD_WATCHDOG === '1') return true;
	try {
		const config = await readProjectConfig(project);
		return config?.schema === 'kujo.cmd.config/v1' && typeof config.profile === 'string' && config.profile.length > 0;
	} catch { return false; }
}

async function submit(project: string, batch: object): Promise<void> {
	let url: URL;
	try { url = endpoint(); } catch { return; }
	const spoolRoot = await spoolDirectory(project, false).catch(() => null);
	if (spoolRoot) {
		const files = (await readdir(spoolRoot)).filter(value => spoolName.test(value)).sort().slice(0, 100);
		for (const name of files) {
			const path = join(spoolRoot, name);
			let pending: object;
			try { pending = await readBridgeJson(path, maxSpoolBytes); }
			catch { await unlink(path).catch(error => { if (error.code !== 'ENOENT') throw error; }); continue; }
			const replay = await deliver(url, pending);
			if (replay.ok || !replay.retryable) await unlink(path).catch(error => { if (error.code !== 'ENOENT') throw error; });
			else break;
		}
	}
	const result = await deliver(url, batch);
	if (!result.ok && result.retryable) await spool(project, batch).catch(() => undefined);
}

type RunState = {
	sessionId: string;
	traceId: string;
	startedAt: string;
	kujoFailures: number;
	jidokaNudged: boolean;
	model: string;
	runLedgerId: string;
};

function installationPath(): string {
	return join(dataRoot(), 'installation.json');
}

async function runLedgerCommand(project: string, args: string[]): Promise<string> {
	const installation = await readBridgeJson(installationPath(), 1024 * 1024);
	const binary = installation.kujo_bin;
	const source = installation.sources?.runledger?.path;
	if (typeof binary !== 'string' || typeof source !== 'string') throw new Error('trusted Kujo CMD RunLedger installation is unavailable');
	const env: NodeJS.ProcessEnv = {...process.env, KUJO_ISOLATED_IMPORTS: '1'};
	for (const key of Object.keys(env)) {
		if (/^(KUJO_(MODULE_PATH|SCRIPT_ARGS(_JSON)?)|WDG_API_AUTH_TOKEN)$/i.test(key)) delete env[key];
	}
	const result = await execute(binary, ['run', join(source, 'runledger.kujo'), '--interpreter', '--', ...args], {cwd: project, env, timeout: 30000, maxBuffer: 1024 * 1024});
	return result.stdout;
}

export default function (cmd: ModApi): void {
	const project = resolve(cmd.cwd);
	const setupGuide = async () => {
		// A package entry runs in assets/command-code/mods; the legacy copied file
		// has no package there. Never execute a path obtained from project config.
		const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
		let packaged = false;
		try { packaged = JSON.parse(await readFile(join(root, 'package.json'), 'utf8')).name === '@kujolang/kujo-cmd'; } catch {}
		const cli = join(root, 'bin', 'kujo-cmd.mjs');
		const quotedCli = process.platform === 'win32' ? `"${cli}"` : `'${cli.replace(/'/g, "'\\''")}'`;
		return [
			'Run in your project terminal:',
			packaged ? `node ${quotedCli} setup --mod-mode package` : `npx @kujolang/kujo-cmd@${packageVersion} setup`,
			'Setup downloads pinned Kujo sources and writes project MCP, skills, and agent configuration. Restart Command Code afterward.',
			packaged ? 'The installed mod package supplies this CLI; no separate npm release is required.' : 'To migrate to a directory install, first run cmd mods add @kujolang/kujo-cmd, then use that package’s CLI with setup --mod-mode package.',
		].join('\n');
	};
	cmd.addCommand({
		name: 'kujo',
		description: 'Kujo setup instructions and current-session MCP status',
		argumentHint: '[help|setup|status]',
		handler: async ({args}) => {
			const action = args.trim() || 'help';
			if (action === 'setup') return {message: await setupGuide()};
			if (action !== 'status') return {message: `${action === 'help' ? '' : 'Unknown Kujo command.\n'}/kujo setup — installation instructions\n/kujo status — project configuration and tools visible in this session\nNo setup or model call runs automatically.`};
			try {
				const config = await readProjectConfig(project);
				if (config.schema !== 'kujo.cmd.config/v1' || typeof config.profile !== 'string') throw new Error('Invalid Kujo project configuration; run kujo-cmd doctor.');
				const tools = cmd.getActiveTools().filter(name => name.startsWith('mcp__kujo__'));
				return {message: [
					`Kujo CMD · ${project}`,
					`Configured version: ${config.version}; profile: ${config.profile}; mod mode: ${config.mod_mode || 'projected'}`,
					`Active Kujo MCP tools in this session: ${tools.length}`,
					tools.length ? tools.join(', ') : 'Tools are not active. Restart after setup or profile changes; check MCP permissions and plan mode.',
					'This is a session status check, not a runtime health check. Run kujo-cmd doctor for diagnostics.',
				].join('\n')};
			} catch (error) {
				if ((error as NodeJS.ErrnoException).code === 'ENOENT') return {message: `Kujo tools are not configured for ${project}. The mod is loaded.\n${await setupGuide()}`};
				return {message: `Cannot read Kujo project configuration: ${(error as Error).message}`};
			}
		},
	});
	let current: RunState | null = null;
	let queue = Promise.resolve();

	const enqueue = (work: () => Promise<void>) => { queue = queue.then(work, work); };
	const record = (name: string, status: 'ok' | 'error' | 'cancelled' = 'ok', references: Array<{type: 'session' | 'run' | 'agent' | 'tool_call'; id: string}> = [], attributes: Record<string, string | number | boolean> = {}) => {
		if (!current) return;
		const state = {...current};
		enqueue(async () => {
			if (!await recordingEnabled(project)) return;
			const now = new Date().toISOString();
			const recordId = randomUUID();
			const outcome = status === 'ok' ? 'success' : status;
			const refs = [{type: 'session' as const, id: state.sessionId}, ...(state.runLedgerId ? [{type: 'run' as const, id: state.runLedgerId, namespace: 'runledger'}] : []), ...references];
			const batch = {
				schema_version: 'watchdog.telemetry.v2', batch_id: `command-code:${recordId}`, sent_at: now,
				producer: {name: 'kujo-cmd-command-code', version: '1.0.0', adapter_id: 'kujo.cmd.command-code.mod', adapter_version: '1.0.0', original_schema: 'command-code.agent-event'},
				records: [{record_id: recordId, record_type: 'event', trace_id: state.traceId, observed_at: now, kind: name.includes('tool') ? 'tool' : name.includes('agent') ? 'agent' : 'workflow', name, status, source: {'watchdog.semantic_profile': 'watchdog.observability.v1', 'application.name': 'kujo-cmd', 'harness.name': 'command-code', 'instrumentation.name': 'kujo.cmd.command-code.mod', 'instrumentation.version': '1.0.0'}, references: refs, attributes: {...attributes, 'watchdog.outcome.code': outcome, 'watchdog.outcome.terminal': true}, content: [], privacy: {content_mode: 'off', policy_version: 'watchdog.privacy.v1', transformations: ['metadata_only']}}],
			};
			await submit(project, batch);
		});
	};

	const startLedger = async () => {
		if (!current || current.runLedgerId || !runLedgerEnabled) return;
		const output = await runLedgerCommand(project, ['start', '--provider', 'command-code', '--model', current.model || 'unknown', '--task', `Command Code session ${current.sessionId}`, '--repo', project]);
		const match = output.match(/Started run:\s*([^\s]+)/);
		if (match) current.runLedgerId = match[1];
	};

	cmd.on('run_start', event => {
		if (event.type !== 'run_start') return;
		const sessionId = String(event.sessionId || randomUUID());
		current = {sessionId, traceId: hash(sessionId, 32), startedAt: new Date().toISOString(), kujoFailures: 0, jidokaNudged: false, model: 'unknown', runLedgerId: ''};
		record('command_code.run.start');
	});

	cmd.on('model_request_start', event => {
		if (!current || event.type !== 'model_request_start') return;
		current.model = String(event.model || 'unknown').slice(0, 200);
		enqueue(async () => { try { await startLedger(); } catch {} });
	});

	cmd.on('subagent_start', event => {
		if (event.type === 'subagent_start') record('command_code.subagent.start', 'ok', [{type: 'agent', id: String(event.toolCallId)}], {subagent_type: String(event.subagentType).slice(0, 128)});
	});
	cmd.on('subagent_stop', event => {
		if (event.type === 'subagent_stop') record('command_code.subagent.stop', 'ok', [{type: 'agent', id: String(event.toolCallId)}], {subagent_type: String(event.subagentType).slice(0, 128), tokens_used: Number(event.tokensUsed) || 0});
	});

	cmd.hooks({
		afterToolCall: async ({toolCallId, toolName, isError}) => {
			const kujo = toolName.startsWith('mcp__kujo__');
			if (kujo && isError && current) current.kujoFailures += 1;
			if (kujo) record('command_code.kujo_tool.complete', isError ? 'error' : 'ok', [{type: 'tool_call', id: toolCallId}], {tool_name: toolName.slice(0, 200)});
			return undefined;
		},
		onStop: async () => {
			if (!jidokaEnabled || !current || current.kujoFailures === 0 || current.jidokaNudged) return undefined;
			current.jidokaNudged = true;
			record('command_code.jidoka.stop_gate', 'error', [], {kujo_failures: current.kujoFailures});
			return {continue: true, reason: 'A Kujo MCP call failed. Inspect the Kujo Ability receipt, correct or safely retry the failed operation, and only then finish the task.'};
		},
		onRunEnd: async () => {
			if (!current) return;
			record('command_code.run.end', current.kujoFailures ? 'error' : 'ok', [], {kujo_failures: current.kujoFailures});
			await queue;
			if (current.runLedgerId && runLedgerEnabled) {
				const status = current.kujoFailures ? 'partial' : 'pass';
				const verdict = current.kujoFailures ? 'Command Code run ended with failed Kujo MCP calls.' : 'Command Code run completed without failed Kujo MCP calls.';
				try { await runLedgerCommand(project, ['finish', current.runLedgerId, '--status', status, '--verdict', verdict, '--repo', project]); } catch {}
			}
		},
	});
}
