import path from 'node:path'
import os from 'node:os'
import fs from 'node:fs'
import { ensure, safe, save, hash, home, read, locked, unchanged } from './core.ts'
import { skill, skills } from './skills.ts'

const folders: Record<string, string> = {
	codex: '.agents',
	gemini: '.gemini',
	claude: '.claude',
	generic: '.swekit'
}
type Files = Record<string, string>
export function skillBundle() {
	const proposed: Files = {}
	for (const name of skills()) {
		const key = 'swekit-' + name
		proposed[key] = skill(name).replace(/^name: .+$/m, 'name: ' + key)
	}
	return proposed
}
export function refreshNative<T>(host: string, files: Files, finish: () => T) {
	ensure(Object.hasOwn(folders, host), 'Unknown host')
	const base = path.join(os.homedir(), folders[host], 'skills')
	const state = path.join(home, 'native', hash(base) + '.json')
	safe(state)
	if (!fs.existsSync(state)) return finish()
	return locked(state, () => {
		const saved = read(state)
		const installed = JSON.parse(saved).current
		if (!Object.keys(installed).length) return finish()
		ensure(files && Object.keys(files).length > 0, 'Empty skill bundle')
		for (const [key, body] of Object.entries(files)) {
			ensure(
				/^swekit-[a-z-]+$/.test(key) &&
					typeof body === 'string' &&
					body.startsWith('---\nname: ' + key + '\n') &&
					body.includes('## Evidence') &&
					body.includes('## Limits'),
				'Unexpected skill format'
			)
		}
		const applied = applyNative(state, base, 'install', true, files)
		try {
			return finish()
		} catch (err) {
			if (applied.changed.length) {
				applyNative(state, base, 'rollback', true)
				save(state, saved, true)
			}
			throw err
		}
	})
}
export function native(host: string, action = 'preview', ...flags: string[]) {
	ensure(Object.hasOwn(folders, host), 'Unknown adapter')
	ensure(['preview', 'install', 'remove', 'rollback'].includes(action), 'Invalid operation')
	const apply = flags.includes('--apply')
	const args = flags.filter((f) => f !== '--apply')
	ensure(!args.length || (args.length === 2 && args[0] === '--dir' && args[1]), 'Expected --dir DIRECTORY')
	const base = path.resolve(args[1] || path.join(os.homedir(), folders[host], 'skills'))
	safe(base)
	const state = path.join(home, 'native', hash(base) + '.json')
	const run = () => applyNative(state, base, action, apply)
	return apply && action !== 'preview' ? locked(state, run) : run()
}
function applyNative(state: string, base: string, action: string, apply: boolean, proposed = skillBundle()) {
	safe(state)
	const meta: { current: Files; previous?: Files } = fs.existsSync(state)
		? JSON.parse(read(state))
		: { current: {} }
	const next = action === 'remove' ? {} : action === 'rollback' ? meta.previous : proposed
	ensure(next, 'No previous skill snapshot')
	const changes = []
	for (const key of new Set([...Object.keys(next), ...Object.keys(meta.current)])) {
		ensure(/^swekit-[a-z-]+$/.test(key), 'Invalid skill name')
		const file = path.join(base, key, 'SKILL.md')
		safe(file)
		const old = meta.current[key]
		ensure(
			old !== undefined
				? fs.existsSync(file) && read(file) === old
				: !fs.existsSync(path.dirname(file)),
			'Unmanaged, edited or missing skill: ' + key
		)
		if (old !== next[key]) changes.push({ key, file, old, content: next[key] })
	}
	if (apply && action !== 'preview' && changes.length) {
		const done = []
		try {
			for (const c of changes) {
				unchanged(c.file, c.old ?? null)
				if (c.content === undefined) fs.unlinkSync(c.file)
				else save(c.file, c.content, c.old !== undefined)
				done.push(c)
			}
			save(state, JSON.stringify({ current: next, previous: meta.current }), fs.existsSync(state))
		} catch (err) {
			for (const c of done.reverse()) {
				unchanged(c.file, c.content ?? null)
				if (c.old === undefined) fs.unlinkSync(c.file)
				else save(c.file, c.old, true)
			}
			throw err
		}
		for (const c of changes)
			if (c.content === undefined) {
				try {
					fs.rmdirSync(path.dirname(c.file))
				} catch {
					/* preserve additional files */
				}
			}
	}
	return { base, action, applied: apply && action !== 'preview', changed: changes.map((c) => c.key) }
}
