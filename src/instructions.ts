import fs from 'node:fs'
import path from 'node:path'
import { TextDecoder } from 'node:util'
import { config, contains, home, launchProfile, profileBindings, safe } from './core.ts'
import { render } from './install.ts'

class InstructionError extends Error {}
function requireRule(ok: unknown, message: string): asserts ok {
	if (!ok) throw new InstructionError(message)
}

function localPath(value: string) {
	requireRule(path.isAbsolute(value) && !/^[\\/]{2}|[\0\r\n]/.test(value) &&
		!value.split(/[\\/]/).includes('..') &&
		(process.platform !== 'win32' || /^[a-z]:[\\/][^:]*$/i.test(value)),
		'Use an absolute local path without traversal.')
	return path.resolve(value)
}

function outsideProjects(file: string) {
	safe(file)
	for (const base of Object.keys(profileBindings())) {
		requireRule(!contains(base, file) && (!fs.existsSync(base) ||
			!contains(fs.realpathSync(base), file)), 'Keep instruction storage outside mapped workspaces.')
	}
	for (let dir = path.dirname(file); ; dir = path.dirname(dir)) {
		for (const name of ['.git', '.ai/project.yaml'])
			requireRule(!fs.lstatSync(path.join(dir, name), { throwIfNoEntry: false }),
				'Use private storage outside project directories.')
		if (path.dirname(dir) === dir) break
	}
}

function readSource(file: string) {
	safe(file)
	const stat = fs.lstatSync(file)
	requireRule(stat.isFile() && stat.nlink === 1 && stat.size <= 32768,
		'Each instruction source must be an unlinked regular file up to 32 KiB.')
	const text = new TextDecoder('utf-8', { fatal: true }).decode(fs.readFileSync(file))
	requireRule(text.trim() && !text.includes('\0') && Buffer.byteLength(text) <= 32768,
		'Expected nonempty UTF-8 instructions up to 32 KiB.')
	return text
}

function roleSource(value: string) {
	const file = localPath(value)
	const settings = config(path.join(home, 'profiles', 'work.yaml'), 'trusted-options') as {
		instructions?: { roleRoots: string[] }
	}
	const roots = settings.instructions?.roleRoots ?? []
	requireRule(roots.some((root) => {
		const base = localPath(root)
		return !!path.relative(base, file) && contains(base, file)
	}) &&
		!contains(home, file) && path.extname(file) === '.md',
		'Approve the external Markdown role directory in profiles/work.yaml under instructions.roleRoots.')
	outsideProjects(file)
	return readSource(file)
}

function validatePortable(text: string) {
	requireRule(!/^\s*#\s+SWEKit\b/im.test(text), 'Remove duplicate SWEKit instructions.')
	requireRule(!/(?:^|\s)@(?:\.{0,2}[\\/]|[~\w-])|\]\(\s*(?!https?:|#)|(?:^|\s)\.{1,2}[\\/]/im.test(text),
		'Use self-contained instructions without file imports or relative links.')
}

// Keep the standalone launcher's existing profile semantics. Native composition
// additionally checks portability because the caller may relocate the artifact.
export function workInstructions(role?: string, portable = false) {
	const file = path.join(home, 'profiles', 'work.md')
	safe(file)
	const extra = fs.existsSync(file) ? readSource(file) : ''
	let text = render('claude') +
		'\n# Work profile\n\nKeep work data within approved work systems. Do not use personal notebooks.\n\n' +
		(portable ? extra : extra.trim()) + '\n'
	if (portable) validatePortable(extra)
	if (role !== undefined) {
		const body = roleSource(role)
		validatePortable(body)
		requireRule(body.trim() !== extra.trim(), 'Role duplicates the profile extension.')
		text += '\n# External role\n\n' + body
	}
	requireRule(Buffer.byteLength(text) <= 65536, 'Combined instructions exceed the SWEKit 64 KiB budget.')
	return { text, extension: !!extra }
}

function destination(value: string) {
	const file = localPath(value)
	const dir = path.join(home, 'sessions', 'work')
	requireRule(path.dirname(file) === dir && /^[a-z0-9][a-z0-9 _.-]*\.md$/i.test(path.basename(file)),
		'Choose a new Markdown filename directly under SWEKIT_HOME/sessions/work.')
	outsideProjects(file)
	requireRule(!fs.lstatSync(file, { throwIfNoEntry: false }), 'Output exists. Choose a new filename.')
	return file
}

function writeNew(file: string, text: string) {
	fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 })
	destination(file)
	const fd = fs.openSync(file, 'wx', 0o600)
	try {
		try {
			fs.writeFileSync(fd, text)
		} finally {
			fs.closeSync(fd)
		}
	} catch (error) {
		fs.unlinkSync(file)
		throw error
	}
}

export function instructions([action, host, ...args]: string[]) {
	if (action === 'render' && host && !args.length) return render(host)
	const usage = 'Usage: instructions render HOST | instructions compose claude [--role FILE] [--output FILE] [--dry-run]'
	requireRule(action === 'compose' && host === 'claude', usage)
	let role: string | undefined
	let output: string | undefined
	let dry = false
	while (args.length) {
		const flag = args.shift()
		if (flag === '--dry-run' && !dry) { dry = true; continue }
		const value = args.shift()
		requireRule(value && !value.startsWith('--'), usage)
		if (flag === '--role' && role === undefined) role = value
		else if (flag === '--output' && output === undefined) output = value
		else throw new InstructionError(usage)
	}
	requireRule(dry || output, 'Supply --output or use --dry-run.')
	try {
		requireRule(launchProfile() === 'work', 'Compose from a single approved work project.')
		outsideProjects(path.join(home, 'profiles', 'work.yaml'))
		const file = output ? destination(output) : undefined
		const { text, extension } = workInstructions(role, true)
		if (!dry && file) writeNew(file, text)
		return { assistant: host, profile: 'work', core: true, extension, role: !!role,
			bytes: Buffer.byteLength(text), written: !dry }
	} catch (error) {
		// Node filesystem errors and schema errors can include private paths and input.
		if (error instanceof InstructionError) throw error
		throw new Error('Composition blocked. Check workspace ownership, trusted profile settings, links and file access.')
	}
}
