import { worker } from './worker.ts'
import { exclusive, sessionPlan, type Session } from './session-binding.ts'
import { configureChild, launchPolicy, providerArgs } from './launch-policy.ts'
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { ensure, home, LaunchError, launchProfile, profileBindings, safe } from './core.ts'
import { managed } from './install.ts'
import { workInstructions } from './instructions.ts'

type Host = 'codex' | 'claude'

type Support = 'supported' | 'limited' | 'version-dependent' | 'unsupported'
type Capability = 'interactive' | 'version' | 'promptFile' | 'environment' | 'resume'
type Request = { session?: Session, args: string[], mode: 'interactive' | 'version' | 'preview', required: readonly string[] }
type Runner = (host: Host, args: string[], file: string, env: NodeJS.ProcessEnv) => number | Promise<number>
type Adapter = {
	assistant: Host
	core: string
	capabilities: Record<Capability, Support>
	instructions: () => ReturnType<typeof workInstructions> | undefined
}

const adapters: Record<'personal' | 'work', Adapter> = {
	personal: {
		assistant: 'codex', core: 'managed AGENTS.md',
		capabilities: { interactive: 'supported', version: 'supported', promptFile: 'unsupported',
			environment: 'limited', resume: 'unsupported' },
		instructions: () => undefined
	},
	work: {
		assistant: 'claude', core: 'session prompt file',
		capabilities: { interactive: 'supported', version: 'supported', promptFile: 'version-dependent',
			environment: 'limited', resume: 'unsupported' },
		instructions: () => workInstructions()
	}
}

function parseRequest(args: string[], required: readonly string[]): Request {
	const split = args.indexOf('--')
	const flags = args.slice(0, split < 0 ? args.length : split)
	let session: Session | undefined
	if (flags.length >= 2 && ['--new-session', '--resume'].includes(flags.at(-2)!)) {
		const label = flags.pop()!
		ensure(/^[a-z][a-z0-9-]{0,31}$/.test(label), 'Invalid session label')
		session = { label, action: flags.pop() === '--resume' ? 'resume' : 'new' }
	}
	ensure((split < 0 || split < args.length - 1) &&
		(!flags.length || (flags.length === 1 && ['--dry-run', '--check'].includes(flags[0]))),
		'Usage: swekit start [--dry-run|--check] [-- PROVIDER_ARGS]')
	return { mode: !flags.length ? 'interactive' : flags[0] === '--check' ? 'version' : 'preview',
		required, session, args: split < 0 ? [] : args.slice(split + 1) }
}

function trustedDirectories(search: string) {
	const bindings = profileBindings()
	const roots = Object.keys(bindings).filter((p) => fs.existsSync(p)).map((p) => fs.realpathSync.native(p))
	function outside(file: string) {
		return roots.every((root) => {
			const rel = path.relative(root, file)
			return path.isAbsolute(rel) || rel === '..' || rel.startsWith('..' + path.sep)
		})
	}
	const dirs = search.split(path.delimiter).filter((dir) => {
		if (!path.isAbsolute(dir)) return false
		try { return outside(path.resolve(dir)) && outside(fs.realpathSync.native(dir)) }
		catch { return false }
	})
	return { dirs, outside }
}

function findExecutable(host: Host, search: string) {
	const name = process.platform === 'win32' ? host + '.exe' : host
	const { dirs, outside } = trustedDirectories(search)
	for (const dir of dirs) {
		const file = path.join(dir, name)
		try {
			fs.accessSync(file, fs.constants.X_OK)
			if (fs.statSync(file).isFile() && outside(fs.realpathSync.native(file))) return file
		} catch { continue }
	}
}

export function executable(host: Host, search: string) {
	const file = findExecutable(host, search)
	ensure(file, 'Cannot find ' + host + ' outside workspace roots on PATH.')
	return file
}

export function childEnvironment(host: Host, source: NodeJS.ProcessEnv) {
	const env: NodeJS.ProcessEnv = {}
	for (const [key, value] of Object.entries(source)) {
		if (host === 'codex' ? !/^(CLAUDE|ANTHROPIC|SWEKIT_WORK)/i.test(key) :
			/^(HOME|USERPROFILE|USER|USERNAME|LOGNAME|SHELL|TERM|COLORTERM|TERM_PROGRAM|LANG|LC_ALL|LC_CTYPE|TMP|TEMP|TMPDIR|SYSTEMROOT|WINDIR|APPDATA|LOCALAPPDATA|COMSPEC|PATHEXT|PROGRAMFILES|PROGRAMDATA)$/i.test(key))
			env[key] = value
	}
	if (host === 'claude') {
		env.CLAUDE_CONFIG_DIR = path.join(home, 'hosts', 'claude-work')
		env.SWEKIT_HOME = home
		safe(env.CLAUDE_CONFIG_DIR)
	}
	env.SWEKIT_SESSION_PROFILE = host === 'claude' ? 'work' : 'personal'
	for (const key of Object.keys(env))
		if (/^(path|swekit_session_profile)$/i.test(key) && key !== 'SWEKIT_SESSION_PROFILE') delete env[key]
	env.PATH = trustedDirectories(source.PATH || '').dirs.join(path.delimiter)
	return env
}

const invoke: Runner = (_host, args, file, env) => {
	const child = spawnSync(file, args, { stdio: 'inherit', shell: false, env })
	if (child.error) throw Error('Could not start the selected assistant.')
	return child.status ?? 1
}

function managedRules(host: Host) {
	if (host !== 'codex') return 'not-applicable'
	try {
		const state = managed('doctor', 'codex')
		if (typeof state !== 'object' || !state.installed) return 'missing'
		if (state.override) return 'overridden'
		return state.current ? 'current' : 'different-release'
	} catch { return 'unverified' }
}

function planLaunch(request: Request) {
	const profile = launchProfile()
	const adapter = adapters[profile]
	const { assistant, core, capabilities } = adapter
	for (const key of request.required) {
		if (!Object.hasOwn(capabilities, key) || capabilities[key as Capability] !== 'supported')
			throw new LaunchError('Required capability is unknown or not fully supported.')
	}
	const instruction = adapter.instructions()
	const env = childEnvironment(assistant, process.env)
	const file = findExecutable(assistant, env.PATH || '')
	const policy = launchPolicy(profile)
	const provider = providerArgs(policy, profile, file, request.args)
	configureChild(policy, env, assistant)
	const rules = managedRules(assistant)
	function bind() {
		if (!request.session) return
		ensure(policy.sessions && assistant === 'claude' && policy.host !== 'inherit' && file &&
			request.mode !== 'version' && env.CLAUDE_CONFIG_DIR, 'Unsupported resume policy')
		return sessionPlan(request.session, [...provider.roots, env.CLAUDE_CONFIG_DIR],
			[assistant, profile, file, policy, provider.args, instruction?.text, policy.required?.map((name) => env[name])])
	}
	const session = bind()
	const summary = {
		providerIdentity: policy.executableSha256 ? 'verified' : 'unverified',
		sources: { instructions: core, roleSettings: provider.args.includes('--settings'), model: provider.args.includes('--model') },
		profile, assistant, core, host: policy.host ?? 'default', directories: provider.roots.length,
		environment: { required: policy.required?.length ?? 0, credentials: !!policy.credentials?.length },
		capabilities: { ...capabilities, resume: policy.sessions && assistant === 'claude' && policy.host !== 'inherit' ? 'limited' : 'unsupported' },
		executable: file ? 'found' : 'missing', managedRules: rules,
		extraRules: !!instruction?.extension,
		notebook: profile === 'work' ? 'disabled' :
			fs.existsSync(path.join(home, 'notebook.txt')) ? 'configured' : 'unconfigured'
	}

	// Execution data stays in the closure. Only the allowlisted summary reaches the CLI.
	function execute(run: Runner) {
		if (request.mode === 'preview') return summary
		ensure(rules === 'not-applicable' || rules === 'current' || rules === 'different-release',
			'Check for missing, edited or overridden instructions with swekit doctor codex before starting Codex.')
		ensure(file, 'Cannot find ' + assistant + ' outside workspace roots on PATH.')
		if (rules === 'different-release') console.error('Using verified managed Codex rules from a different release.')
		if (request.mode === 'version') {
			for (const key of policy.credentials ?? []) delete env[key]
			ensure(run(assistant, ['--version'], file, env) === 0, 'Assistant version check failed.')
			return summary
		}
		function interactive(binding: ReturnType<typeof bind>) {
			const args = [...provider.args, ...binding?.argv ?? []]
			function finish(code: number) {
				if (code === 0) binding?.complete?.()
				return code
			}
			const launch = (prompt?: string) => {
				const argv = prompt ? ['--append-system-prompt-file', prompt, ...args] : args
				const result = run(assistant, argv, file!, env)
				if (result instanceof Promise) return result.then(finish)
				ensure(finish(result) === 0, 'Assistant exited unsuccessfully.')
				return assistant === 'claude' ? 'Claude session ended.' : 'Codex session ended.'
			}
			return instruction ? withPrompt(instruction.text, launch) : launch()
		}
		return session ? exclusive(session.record, () => interactive(bind())) : interactive(undefined)
	}
	return execute
}

function withPrompt(text: string, launch: (file: string) => string | Promise<number>) {
	const prompt = path.join(home, 'sessions', randomUUID() + '.md')
	safe(prompt)
	fs.mkdirSync(path.dirname(prompt), { recursive: true, mode: 0o700 })
	const fd = fs.openSync(prompt, 'wx', 0o600)
	const original = fs.fstatSync(fd, { bigint: true })
	function cleanup() {
		safe(prompt)
		const current = fs.lstatSync(prompt, { bigint: true, throwIfNoEntry: false })
		if (current && current.ino === original.ino && current.dev === original.dev) fs.unlinkSync(prompt)
	}
	let pending = false
	try {
		try { fs.writeFileSync(fd, text) } finally { fs.closeSync(fd) }
		const result = launch(prompt)
		if (result instanceof Promise) {
			pending = true
			return result.finally(cleanup)
		}
		return result
	} finally {
		if (!pending) cleanup()
	}
}

function prepare(args: string[], required: readonly string[]) {
	const request = parseRequest(args, required)
	try {
		return planLaunch(request)
	} catch (error) {
		if (error instanceof LaunchError) throw error
		throw Error('Launch blocked. Check profile settings, private instructions and linked paths.')
	}
}

export function start(args: string[], launch: Runner = invoke, required: readonly string[] = []) {
	const result = prepare(args, required)(launch)
	ensure(!(result instanceof Promise), 'Use the CLI runner for async sessions')
	return result
}

export async function startCli(args: string[]) {
	if (args[0] === '--check' || args[0] === '--dry-run') return start(args)
	const result = await prepare(args, [])((_host, argv, file, env) => worker(file, argv, env))
	if (typeof result === 'number') process.exitCode = result
	else return result
}

export function diagnose(args: string[]) {
	const json = args[0] === '--json'
	try {
		const plan = start(['--dry-run', ...args.slice(json ? 1 : 0)])
		ensure(typeof plan === 'object', 'Missing preview')
		const blocked = plan.executable !== 'found' || ['missing', 'overridden', 'unverified'].includes(plan.managedRules)
		const report = { ...plan, state: blocked ? 'blocked' : 'verified', workspace: 'verified',
			authentication: 'unverified', recovery: blocked ? 'Check PATH and managed instructions.' : 'Verify account and native policy separately.' }
		return { blocked, output: json ? report : Object.entries(report).map(([key, value]) =>
			key + ' ' + (typeof value === 'string' ? value : JSON.stringify(value))).join('\n') }
	} catch {
		const recovery = 'Check bindings, ownership, provider approval and private settings.'
		return { blocked: true, output: json ? { state: 'blocked', recovery } : 'Launch blocked. ' + recovery }
	}
}
