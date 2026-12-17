import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { config, ensure, home, profile, read, safe } from './core.ts'
import { managed, render } from './install.ts'

type Host = 'codex' | 'claude'

function route() {
	const selected = profile()
	ensure(selected === 'personal' || selected === 'work',
		'Unsupported or restricted workspace. Check the absolute roots in profiles.yaml.')
	for (let dir = fs.realpathSync(process.cwd()); ; dir = path.dirname(dir)) {
		const file = path.join(dir, '.ai', 'project.yaml')
		if (fs.existsSync(file)) {
			const project = config(file, 'project') as { ownership: string }
			ensure(project.ownership === selected, 'Project ownership conflicts with the workspace profile.')
		}
		if (dir === path.dirname(dir)) break
	}
	const assistant: Host = selected === 'personal' ? 'codex' : 'claude'
	const rules = path.join(home, 'profiles', 'work.md')
	let extra = ''
	if (assistant === 'claude') {
		safe(rules)
		if (fs.existsSync(rules)) {
			const stat = fs.statSync(rules)
			ensure(stat.isFile() && stat.size <= 32768, 'Expected work.md to be a regular file up to 32 KiB.')
			extra = read(rules).trim()
			ensure(extra && !extra.includes('\0'), 'Check the content of work.md.')
		}
	}
	const plan = {
		profile: selected, assistant,
		core: assistant === 'codex' ? 'managed AGENTS.md' : 'session prompt file',
		extraRules: !!extra,
		notebook: selected === 'work' ? 'disabled' :
			fs.existsSync(path.join(home, 'notebook.txt')) ? 'configured' : 'unconfigured'
	}
	return { plan, extra }
}

function trustedDirectories(search: string) {
	const bindings = config(path.join(home, 'profiles.yaml'), 'profiles') as Record<string, string>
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

export function executable(host: Host, search: string) {
	const name = process.platform === 'win32' ? host + '.exe' : host
	const { dirs, outside } = trustedDirectories(search)
	for (const dir of dirs) {
		const file = path.join(dir, name)
		try {
			fs.accessSync(file, fs.constants.X_OK)
			if (fs.statSync(file).isFile() && outside(fs.realpathSync.native(file))) return file
		} catch { continue }
	}
	throw Error('Cannot find ' + name + ' outside workspace roots on PATH.')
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
	delete env.Path
	env.PATH = trustedDirectories(source.PATH || '').dirs.join(path.delimiter)
	return env
}

function invoke(host: Host, args: string[]) {
	const env = childEnvironment(host, process.env)
	const file = executable(host, env.PATH || '')
	const child = spawnSync(file, args, { stdio: 'inherit', shell: false, env })
	if (child.error) throw child.error
	return child.status ?? 1
}

export function start(args: string[], launch = invoke) {
	ensure(!args.length || (args.length === 1 && ['--dry-run', '--check'].includes(args[0])),
		'Usage: swekit start [--dry-run|--check]')
	const { plan, extra } = route()
	if (args[0] === '--dry-run') return plan
	if (plan.assistant === 'codex') {
		const state = managed('doctor', 'codex')
		ensure(typeof state === 'object' && state.installed && !state.override,
			'Check the managed Codex installation with swekit doctor codex before starting.')
		if (!state.current) console.error('Using verified managed Codex rules from a different release.')
	}
	if (args[0] === '--check') {
		ensure(launch(plan.assistant, ['--version']) === 0, 'Assistant version check failed.')
		return plan
	}
	if (plan.assistant === 'codex') {
		ensure(launch('codex', []) === 0, 'Codex exited unsuccessfully.')
		return 'Codex session ended.'
	}
	const prompt = path.join(home, 'sessions', randomUUID() + '.md')
	const core = render('claude')
	safe(prompt)
	fs.mkdirSync(path.dirname(prompt), { recursive: true, mode: 0o700 })
	const fd = fs.openSync(prompt, 'wx', 0o600)
	try {
		try {
			fs.writeFileSync(fd, core + '\n# Work profile\n\nKeep work data within approved work systems. Do not use personal notebooks.\n\n' + extra + '\n')
		} finally {
			fs.closeSync(fd)
		}
		ensure(launch('claude', ['--append-system-prompt-file', prompt]) === 0, 'Claude exited unsuccessfully.')
		return 'Claude session ended.'
	} finally {
		fs.unlinkSync(prompt)
	}
}
