import fs from 'node:fs'
import path from 'node:path'
import { parse } from 'yaml'
import { contains, ensure, git, home, launchProfile, profile, read, safe } from './core.ts'

export type Owner = 'personal' | 'work'
type Source = { name: string, folder: string, origin: string, mode?: 'read-only' }

export function owner(): Owner {
	const value = profile()
	ensure(value === 'personal' || value === 'work', 'Private knowledge requires an unambiguous personal or work profile')
	try { launchProfile(process.cwd(), 'knowledge') }
	catch { throw Error('Private knowledge requires a single personal or work project. Check ownership and Git context.') }
	return value
}

export function notebookPath(value: Owner) {
	return path.join(home, value === 'personal' ? 'notebook.txt' : 'notebook-work.txt')
}

export function notebookState(value: Owner) {
	const file = notebookPath(value)
	safe(file)
	return fs.existsSync(file) ? 'configured' : value === 'work' ? 'disabled' : 'unconfigured'
}

function metadata(file: string) {
	safe(file)
	if (!fs.existsSync(file)) return
	const stat = fs.lstatSync(file)
	ensure(stat.isFile() && stat.nlink === 1 && stat.size <= 32768, 'Invalid private connection metadata')
	return read(file)
}

function check(entry: Source) {
	ensure(entry && typeof entry === 'object' && Object.keys(entry).every((k) =>
		['name', 'folder', 'origin', 'mode'].includes(k)) &&
		typeof entry.name === 'string' && /^[a-z][a-z0-9-]{0,31}$/.test(entry.name) &&
		(entry.mode === undefined || entry.mode === 'read-only') &&
		typeof entry.folder === 'string' && path.isAbsolute(entry.folder) &&
		!/^[\\/]{2}|[\r\n\0]/.test(entry.folder) && !entry.folder.split(/[\\/]/).includes('..') &&
		typeof entry.origin === 'string' && /^https:\/\/github\.com\/[\w-]+\/[\w.-]+\.git$/.test(entry.origin),
		'Invalid source definition')
}

export function primary(value: Owner): Source | undefined {
	const text = metadata(notebookPath(value))
	if (text === undefined) return
	const parts = text.trimEnd().split(/\r?\n/)
	ensure(parts.length === 2, 'Invalid notebook connection')
	const entry = { name: 'primary', folder: parts[0], origin: parts[1] }
	check(entry)
	return entry
}

function extras(value: Owner): Source[] {
	const raw = metadata(path.join(home, 'sources-' + value + '.yaml'))
	if (raw === undefined) return []
	let list
	try { list = parse(raw, { maxAliasCount: 0 }) } catch { throw Error('Invalid private source list') }
	ensure(Array.isArray(list) && list.length <= 5, 'Expected up to five read-only sources')
	for (const entry of list) {
		check(entry)
		ensure(entry.name !== 'primary', 'Reserved source name')
	}
	return list
}

function projectStorage() {
	for (let dir = fs.realpathSync(process.cwd()); ; dir = path.dirname(dir)) {
		if (fs.lstatSync(path.join(dir, '.git'), { throwIfNoEntry: false })) {
			return fs.realpathSync(git('rev-parse', '--path-format=absolute', '--git-common-dir'))
		}
		if (dir === path.dirname(dir)) return
	}
}

// Compare only connection metadata. Never open a different profile's clone.
export function sources(value: Owner, main: Source) {
	check(main)
	const other = value === 'work' ? 'personal' : 'work'
	const entries = [main, ...extras(value)]
	const names = new Set<string>()
	const urls = new Set<string>()
	const folders: string[] = []
	const storage = projectStorage()
	for (const entry of entries) {
		ensure(!names.has(entry.name), 'Duplicate source')
		names.add(entry.name)
	}
	for (const entry of [...entries, primary(other), ...extras(other)]) {
		if (!entry) continue
		const folder = path.resolve(entry.folder)
		ensure(!storage || !contains(folder, storage), 'Notebook or reference source cannot act as a project')
		ensure(folders.every((prior) => !contains(prior, folder) && !contains(folder, prior)), 'Overlapping notebook sources')
		folders.push(folder)
		const key = entry.origin.toLowerCase()
		ensure(!urls.has(key), 'Source origin already assigned')
		urls.add(key)
	}
	return entries
}
