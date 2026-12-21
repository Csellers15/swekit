import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { fileURLToPath } from 'node:url'
import { createHash, randomUUID } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { parse } from 'yaml'
import { Ajv } from 'ajv'

export const root = fileURLToPath(new URL('../', import.meta.url))
export const read = (file: string) => fs.readFileSync(file, 'utf8')
export const asset = (name: string) => read(path.join(root, name))
export const version = JSON.parse(asset('package.json')).version as string
export const hash = (s: string) => createHash('sha256').update(s).digest('hex')
export const home = path.resolve(process.env.SWEKIT_HOME || path.join(os.homedir(), '.swekit'))
export function ensure(ok: unknown, message: string): asserts ok {
	if (!ok) throw Error(message)
}
export function safe(file: string) {
	let p = path.resolve(file)
	for (;;) {
		const stat = fs.lstatSync(p, { throwIfNoEntry: false })
		ensure(!stat?.isSymbolicLink(), 'Refusing linked path: ' + p)
		if (p === path.dirname(p)) break
		p = path.dirname(p)
	}
}
export function save(file: string, data: string, replace = false) {
	safe(file)
	fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 })
	if (!replace) return fs.writeFileSync(file, data, { flag: 'wx', mode: 0o600 })
	const tmp = file + '.' + randomUUID()
	fs.writeFileSync(tmp, data, { flag: 'wx', mode: 0o600 })
	fs.renameSync(tmp, file)
}
export function git(...args: string[]) {
	return execFileSync('git', args, {
		encoding: 'utf8',
		timeout: 30000,
		stdio: ['ignore', 'pipe', 'pipe'],
		env: { ...process.env, GIT_NO_LAZY_FETCH: '1', GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' }
	}).trimEnd()
}
export function locked<T>(file: string, operation: () => T) {
	const lock = file + '.lock'
	save(lock, String(process.pid))
	try {
		return operation()
	} finally {
		fs.unlinkSync(lock)
	}
}
export function unchanged(file: string, expected: string | null) {
	safe(file)
	ensure((fs.existsSync(file) ? read(file) : null) === expected, 'File changed during operation: ' + file)
}
export function taskStore() {
	const common = fs.realpathSync.native(git('rev-parse', '--git-common-dir'))
	const store = path.join(home, 'projects', hash(common), 'tasks.json')
	safe(store)
	return store
}
export function config(file: string, schema: string) {
	safe(file)
	let data
	try {
		data = parse(read(file), { maxAliasCount: 0 })
	} catch {
		throw Error('Invalid YAML in ' + file)
	}
	const ajv = new Ajv()
	const trusted = schema === 'trusted-options'
	const definition = JSON.parse(asset('schemas/' + (trusted ? 'options' : schema) + '.json'))
	if (trusted) for (const name of ['instructions', 'launch'])
		definition.properties[name] = JSON.parse(asset('schemas/' + name + '.json'))
	ensure(ajv.validate(definition, data), ajv.errorsText())
	return data
}

type ProfileBinding = string | { profile: 'personal', overrideWorkRoot: string }

export function profileBindings() {
	const bindings = config(path.join(home, 'profiles.yaml'), 'profiles') as Record<string, ProfileBinding>
	for (const base of Object.keys(bindings)) ensure(path.isAbsolute(base), 'Profile roots must be absolute')
	return bindings
}

export function contains(base: string, folder: string) {
	const rel = path.relative(base, folder)
	return !path.isAbsolute(rel) && rel !== '..' && !rel.startsWith('..' + path.sep)
}

function redirectedGit() {
	return ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_COMMON_DIR', 'GIT_INDEX_FILE', 'GIT_OBJECT_DIRECTORY',
		'GIT_ALTERNATE_OBJECT_DIRECTORIES'].some((key) => process.env[key] !== undefined)
}

// A linked work checkout may point back into the personal exception. Inspect
// Git's pointers without invoking Git or following links across the boundary.
function workMetadata(actual: string, bindings: Record<string, ProfileBinding>) {
	function approved(folder: string) {
		const roots = Object.entries(bindings).filter(([base]) =>
			fs.existsSync(base) && contains(fs.realpathSync(base), folder))
		return roots.length > 0 && roots.every(([, value]) => value === 'work')
	}
	function pointer(file: string, prefix: string) {
		const stat = fs.lstatSync(file)
		ensure(stat.isFile() && stat.size <= 4096, 'Invalid Git pointer')
		const line = read(file).trimEnd()
		ensure(line.startsWith(prefix) && line.length > prefix.length && !/[\r\n\0]/.test(line), 'Invalid Git pointer')
		const target = path.resolve(path.dirname(file), line.slice(prefix.length))
		safe(target)
		ensure(approved(target) && fs.statSync(target).isDirectory(), 'Mixed Git context')
		return target
	}
	try {
		for (let dir = actual; ; dir = path.dirname(dir)) {
			const dot = path.join(dir, '.git')
			const stat = fs.lstatSync(dot, { throwIfNoEntry: false })
			if (stat) {
				if (!approved(dot) || stat.isSymbolicLink()) return false
				const meta = stat.isDirectory() ? dot : pointer(dot, 'gitdir: ')
				const common = path.join(meta, 'commondir')
				if (fs.lstatSync(common, { throwIfNoEntry: false })) pointer(common, '')
				return true
			}
			if (path.dirname(dir) === dir) return true
		}
	} catch { return false }
}

function selectProfile(actual: string) {
	const bindings = profileBindings()
	const matches = []
	for (const [base, value] of Object.entries(bindings)) {
		if (!fs.existsSync(base)) continue
		const real = fs.realpathSync(base)
		if (contains(real, actual)) matches.push({ base, real, value })
	}
	const child = matches.find(({ value }) => typeof value === 'object')
	if (!child) {
		const label = matches[0]?.value
		if (label === 'work' && Object.values(bindings).some((v) => typeof v === 'object') &&
			(redirectedGit() || !workMetadata(actual, bindings))) return 'restricted'
		return typeof label === 'string' && matches.every(({ value }) => value === label)
			? label : 'restricted'
	}

	// Approve one specific pair, never a general "deepest path wins" policy.
	const parent = matches.find(({ value }) => value === 'work')
	if (matches.length !== 2 || !parent || typeof child.value === 'string' ||
		child.value.overrideWorkRoot !== parent.base) return 'restricted'
	if (path.relative(parent.base, parent.real) || path.relative(child.base, child.real) ||
		!contains(parent.real, child.real) || !path.relative(parent.real, child.real)) return 'restricted'

	// A shell can redirect Git independently of the working directory.
	if (redirectedGit()) return 'restricted'

	// A work checkout above the exception could supply Git context to a personal session.
	for (let dir = path.dirname(child.real); ; dir = path.dirname(dir)) {
		if (fs.lstatSync(path.join(dir, '.git'), { throwIfNoEntry: false })) return 'restricted'
		if (path.dirname(dir) === dir) break
	}
	// A linked checkout or submodule may belong to a different profile.
	// Only ordinary, self-contained repositories qualify for the nested exception.
	for (let dir = actual; ; dir = path.dirname(dir)) {
		const dot = path.join(dir, '.git')
		const stat = fs.lstatSync(dot, { throwIfNoEntry: false })
		if (stat && (!stat.isDirectory() || stat.isSymbolicLink() ||
			fs.lstatSync(path.join(dot, 'commondir'), { throwIfNoEntry: false }))) return 'restricted'
		if (!path.relative(child.real, dir)) break
		if (path.dirname(dir) === dir) return 'restricted'
	}
	return child.value.profile
}

export function profile(cwd = process.cwd()) {
	if (!fs.existsSync(path.join(home, 'profiles.yaml'))) return 'restricted'
	const actual = fs.realpathSync(cwd)
	const selected = selectProfile(actual)
	// An inherited launch profile can only narrow access, never grant it.
	const session = process.env.SWEKIT_SESSION_PROFILE
	if (session !== undefined && session !== selected) return 'restricted'
	if (selected === 'personal') {
		let folder = actual
		for (;;) {
			const metadata = path.join(folder, '.ai', 'project.yaml')
			if (fs.existsSync(metadata)) {
				const data = config(metadata, 'project') as { ownership: string }
				if (data.ownership !== 'personal') return 'restricted'
			}
			if (path.dirname(folder) === folder) break
			folder = path.dirname(folder)
		}
	}
	return selected
}

// These errors are safe to display. Never include input values or paths.
export class LaunchError extends Error {}
function requireWorkspace(ok: unknown, message: string): asserts ok {
	if (!ok) throw new LaunchError(message)
}

// Classifying a folder does not grant permission to launch across its descendants.
export function launchProfile(cwd = process.cwd(), strict = false) {
	const selected = profile(cwd)
	requireWorkspace(selected === 'personal' || selected === 'work',
		'Unsupported or restricted workspace. Check the absolute roots in profiles.yaml.')
	if (strict) requireWorkspace(!redirectedGit(), 'Redirected Git environment.')
	let scope = fs.realpathSync(cwd)
	let foundRepo = false
	for (let dir = scope; ; dir = path.dirname(dir)) {
		if (!foundRepo && fs.lstatSync(path.join(dir, '.git'), { throwIfNoEntry: false })) {
			const dot = path.join(dir, '.git')
			if (strict) requireWorkspace(fs.lstatSync(dot).isDirectory() &&
				!fs.existsSync(path.join(dot, 'commondir')) && profile(dir) === selected,
				'Use a standalone checkout within your profile.')
			scope = dir
			foundRepo = true
		}
		const file = path.join(dir, '.ai', 'project.yaml')
		if (fs.existsSync(file)) {
			const project = config(file, 'project') as { ownership: string }
			requireWorkspace(project.ownership === selected, 'Project ownership conflicts with the workspace profile.')
		}
		if (dir === path.dirname(dir)) break
	}
	for (const [base, binding] of Object.entries(profileBindings())) {
		if (binding === selected) continue
		const roots = [base]
		if (fs.existsSync(base)) roots.push(fs.realpathSync(base))
		for (const root of roots) {
			requireWorkspace(!contains(scope, root) || !path.relative(scope, root),
				'Cannot launch from a mixed workspace. Choose a single-profile project.')
		}
	}
	return selected
}
