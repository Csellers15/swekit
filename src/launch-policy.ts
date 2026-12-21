import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { createHash } from 'node:crypto'
import { parse } from 'yaml'
import { config, contains, ensure, hash, home, launchProfile, profileBindings, read, safe } from './core.ts'

type Policy = {
	host?: 'default' | 'inherit'
	executableSha256?: string
	models?: string[]
	directories?: string[]
	tools?: string[]
	required?: string[]
	credentials?: string[]
	settings?: { file: string, sha256: string }
	sessions?: boolean
}

function local(value: string) {
	ensure(path.isAbsolute(value) && !/^[\\/]{2}|[\r\n\0]/.test(value) &&
		!value.split(/[\\/]/).includes('..') &&
		(process.platform !== 'win32' || /^[a-z]:[\\/][^:]*$/i.test(value)), 'Expected local path')
	safe(value)
	const real = fs.realpathSync.native(value)
	ensure(!path.relative(real, value), 'Unexpected alias')
	return real
}

function outside(value: string) {
	const file = local(value)
	for (const base of Object.keys(profileBindings()))
		ensure(!contains(base, file) && (!fs.existsSync(base) || !contains(fs.realpathSync(base), file)), 'Workspace path')
	for (let dir = fs.statSync(file).isDirectory() ? file : path.dirname(file); ; dir = path.dirname(dir)) {
		ensure(!fs.existsSync(path.join(dir, '.git')) && !fs.existsSync(path.join(dir, '.ai/project.yaml')), 'Project path')
		if (dir === path.dirname(dir)) break
	}
	return file
}

function denySettings(policy: Policy, input: string) {
	const approved = policy.settings
	ensure(approved && input === approved.file, 'Unapproved settings')
	const file = outside(input)
	const stat = fs.lstatSync(file)
	ensure(stat.isFile() && stat.nlink === 1 && stat.size <= 4096, 'Invalid settings file')
	const raw = read(file)
	ensure(hash(raw) === approved.sha256, 'Changed settings')
	const data = JSON.parse(raw)
	// JSON.parse alone silently discards duplicate keys.
	parse(raw, { schema: 'json', uniqueKeys: true, maxAliasCount: 0 })
	const deny = data.permissions?.deny
	ensure(Object.keys(data).join() === 'permissions' && Object.keys(data.permissions).join() === 'deny' &&
		Array.isArray(deny) && deny.length && new Set(deny).size === deny.length &&
		deny.every((v) => ['Bash', 'Write', 'Edit', 'WebFetch', 'WebSearch', 'NotebookEdit'].includes(v)),
		'Only explicit denials are supported')
	// Pass only the validated snapshot, never ask the provider to reopen a mutable file.
	return JSON.stringify({ permissions: { deny } })
}

export function launchPolicy(profile: 'personal' | 'work') {
	const file = path.join(home, 'profiles', profile + '.yaml')
	safe(file)
	if (!fs.existsSync(file)) return {}
	const { launch } = config(file, 'trusted-options') as { launch?: Policy }
	if (launch) {
		outside(file)
		ensure(fs.statSync(file).nlink === 1, 'Linked policy')
	}
	return launch ?? {}
}

export function configureChild(policy: Policy, env: NodeJS.ProcessEnv, host: string) {
	const source = process.env
	if (policy.host === 'inherit') {
		ensure(!Object.keys(source).some((key) => /^(ANTHROPIC_|CLAUDE_CODE_(USE_|OAUTH|API)|OPENAI_|CODEX_API_KEY|AZURE_OPENAI_)/i.test(key)
			&& source[key]), 'Ambiguous native authentication')
		const key = host === 'claude' ? 'CLAUDE_CONFIG_DIR' : 'CODEX_HOME'
		const dir = outside(source[key] || path.join(os.homedir(), '.' + host))
		ensure(fs.statSync(dir).isDirectory(), 'Missing native directory')
		env[key] = dir
	}
	for (const key of Object.keys(env)) if (/^ORCH_/i.test(key)) delete env[key]
	for (const key of [...policy.required ?? [], ...policy.credentials ?? []]) {
		ensure(source[key] && source[key]!.length <= 8192, 'Missing required variable')
		env[key] = source[key]
	}
	for (const dir of policy.tools ?? []) {
		const approved = outside(dir)
		ensure(!approved.includes(path.delimiter) && fs.statSync(approved).isDirectory() &&
			!fs.existsSync(path.join(approved, '.git')), 'Invalid tools path')
		env.PATH = [env.PATH, approved].filter(Boolean).join(path.delimiter)
	}
}

function digest(file: string) {
	const fd = fs.openSync(file, 'r')
	try {
		const h = createHash('sha256')
		const buffer = Buffer.alloc(65536)
		let n
		while ((n = fs.readSync(fd, buffer)) > 0) h.update(buffer.subarray(0, n))
		return h.digest('hex')
	} finally { fs.closeSync(fd) }
}

export function providerArgs(policy: Policy, profile: 'personal' | 'work', file: string | undefined, args: string[]) {
	const result: string[] = []
	const roots = [fs.realpathSync(process.cwd())]
	const seen = new Set<string>()
	if (Object.keys(policy).length || args.length) launchProfile(process.cwd(), true)
	if (args.length || policy.executableSha256 || policy.sessions || policy.credentials?.length)
		ensure(file && policy.executableSha256 && digest(file) === policy.executableSha256, 'Unverified provider version')
	ensure(args.length <= 20, 'Too many arguments')
	for (let i = 0; i < args.length; i++) {
		const match = /^(--model|--add-dir|--settings|-m)(?:=(.*))?$/.exec(args[i])
		ensure(match && (match[1] !== '-m' || profile === 'personal'), 'Unsupported flag')
		const key = match[1] === '-m' ? '--model' : match[1]
		const value = match[2] ?? args[++i]
		ensure(value && !value.startsWith('-') && (key === '--add-dir' || !seen.has(key)), 'Invalid argument')
		seen.add(key)
		if (key === '--model') {
			ensure(policy.models?.includes(value), 'Unapproved model')
			result.push(key, value)
		} else if (key === '--settings') {
			ensure(profile === 'work', 'Unsupported provider')
			result.push(key, denySettings(policy, value))
		} else {
			const dir = local(value)
			ensure(policy.directories?.includes(value) && fs.statSync(dir).isDirectory() &&
				roots.every((root) => !contains(root, dir) && !contains(dir, root)) &&
				launchProfile(dir, true) === profile, 'Invalid workspace')
			roots.push(dir)
			result.push(key, dir)
		}
	}
	return { args: result, roots }
}
