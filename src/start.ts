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
type Request = { mode: 'interactive' | 'version' | 'preview', required: readonly string[] }
type Runner = (host: Host, args: string[], file: string, env: NodeJS.ProcessEnv) => number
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
	ensure(!args.length || (args.length === 1 && ['--dry-run', '--check'].includes(args[0])),
		'Usage: swekit start [--dry-run|--check]')
	return { mode: !args.length ? 'interactive' : args[0] === '--check' ? 'version' : 'preview', required }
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
	const rules = managedRules(assistant)
	const summary = {
		profile, assistant, core, capabilities: { ...capabilities },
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
			ensure(run(assistant, ['--version'], file, env) === 0, 'Assistant version check failed.')
			return summary
		}
		if (assistant === 'codex') {
			ensure(run(assistant, [], file, env) === 0, 'Codex exited unsuccessfully.')
			return 'Codex session ended.'
		}
		ensure(instruction, 'Missing Claude instructions')
		return withPrompt(instruction.text, (prompt) => {
			ensure(run(assistant, ['--append-system-prompt-file', prompt], file, env) === 0,
				'Claude exited unsuccessfully.')
			return 'Claude session ended.'
		})
	}
	return execute
}

function withPrompt(text: string, launch: (file: string) => string) {
	const prompt = path.join(home, 'sessions', randomUUID() + '.md')
	safe(prompt)
	fs.mkdirSync(path.dirname(prompt), { recursive: true, mode: 0o700 })
	const fd = fs.openSync(prompt, 'wx', 0o600)
	try {
		try {
			fs.writeFileSync(fd, text)
		} finally {
			fs.closeSync(fd)
		}
		return launch(prompt)
	} finally {
		fs.unlinkSync(prompt)
	}
}

export function start(args: string[], launch: Runner = invoke, required: readonly string[] = []) {
	const request = parseRequest(args, required)
	let execute
	try {
		execute = planLaunch(request)
	} catch (error) {
		if (error instanceof LaunchError) throw error
		throw Error('Launch blocked. Check profile settings, private instructions and linked paths.')
	}
	return execute(launch)
}
