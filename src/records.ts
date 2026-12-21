import { parse } from 'yaml'
import fs from 'node:fs'
import path from 'node:path'
import { contains, ensure, git, hash, home, locked, read, safe, save } from './core.ts'
import { suspicious } from './privacy.ts'
import { owner, primary } from './sources.ts'
import { notebookGit, withNotebook } from './sync.ts'

const handoffFields = ['objective', 'decisions', 'gaps', 'next'] as const
const lessonFields = ['topic', 'guidance', 'evidence', 'limits', 'verify'] as const
type Text<K extends readonly string[]> = Record<K[number], string>
type Lesson = Text<typeof lessonFields> & {
	id: string, digest: string, state: 'pending' | 'approved' | 'rejected' | 'reversed'
}

function fields<K extends readonly string[]>(data: unknown, keys: K) {
	ensure(data && typeof data === 'object' && !Array.isArray(data), 'Expected an object')
	const result: Record<string, string> = {}
	for (const key of keys) {
		const value = (data as Record<string, unknown>)[key]
		ensure(typeof value === 'string' && value.trim() && value.length <= 400 &&
			!suspicious(value) && !/[\\/\x00-\x1f\x7f\u2028\u2029]|[a-z0-9_-]{36,}|@|\b(password|bearer|secret|token|transcript|api[ _-]?key)\b/i.test(value),
			'Use short, non-sensitive single-line summaries')
		result[key] = value.trim()
	}
	return result as Text<K>
}

function reviewedJson(text: string) {
	const data = JSON.parse(text)
	parse(text, { schema: 'json', uniqueKeys: true, maxAliasCount: 0 })
	return data
}

function input<K extends readonly string[]>(keys: K) {
	ensure(!process.stdin.isTTY, 'Supply reviewed JSON on stdin')
	const buffer = Buffer.alloc(8193)
	let length = 0
	while (length < buffer.length) {
		const size = fs.readSync(0, buffer, length, buffer.length - length, null)
		if (!size) break
		length += size
	}
	ensure(length <= 8192, 'Input too large')
	const data = reviewedJson(buffer.toString('utf8', 0, length))
	const result = fields(data, keys)
	ensure(Object.keys(data).length === keys.length, 'Unknown fields')
	return result
}

function localFile(file: string) {
	safe(file)
	const stat = fs.lstatSync(file)
	ensure(stat.isFile() && stat.nlink === 1 && stat.size <= 1048576, 'Invalid record')
	return reviewedJson(read(file))
}

function context() {
	const scope = owner()
	const root = fs.realpathSync(git('rev-parse', '--show-toplevel'))
	const origin = git('remote', 'get-url', '--all', 'origin')
	ensure(/^https:\/\/github\.com\/[\w-]+\/[\w.-]+(?:\.git)?$/.test(origin), 'Expected project identity')
	const project = hash(origin.toLowerCase().replace(/\.git$/, ''))
	const source = primary(scope)
	ensure(source && !contains(root, home) && !contains(root, source.folder) && !contains(source.folder, root),
		'Require separate storage')
	for (let dir = home; ; dir = path.dirname(dir)) {
		ensure(!fs.existsSync(path.join(dir, '.git')), 'Keep private state out of version control')
		if (path.dirname(dir) === dir) break
	}
	const notebook = hash(source.origin.toLowerCase())
	const base = path.join(home, 'reviews', scope, hash(project + notebook))
	return { scope, project, base, notebook }
}

function handoff(folder: string, commit: string, action: string, id: string, approval?: string) {
	const { scope, project, base } = context()
	const branch = git('branch', '--show-current')
	const revision = git('rev-parse', 'HEAD')
	ensure(/^[a-z0-9][a-z0-9._/-]{0,99}$/i.test(branch) && !suspicious(branch), 'Check project branch')
	const draft = path.join(base, id + '.json')
	const relative = 'handoffs/' + project + '/' + id + '.json'
	if (action === 'draft') {
		ensure(!approval, 'Unexpected approval')
		const record = { id, scope, project, branch, revision, ...input(handoffFields) }
		const body = JSON.stringify(record)
		save(draft, body)
		return { record, digest: hash(body) }
	}
	ensure(approval && /^[a-f0-9]{64}$/.test(approval), 'Supply the reviewed digest')
	let data
	if (action === 'share') data = localFile(draft)
	else {
		ensure(action === 'restore', 'Unsupported operation')
		const g = (...args: string[]) => notebookGit(folder, ...args)
		const entry = /^100644 blob ([a-f0-9]{40,64})\s+(\d+)\t/.exec(g('ls-tree', '-l', commit, '--', relative))
		ensure(entry && Number(entry[2]) <= 8192, 'Missing handoff')
		data = reviewedJson(g('cat-file', 'blob', entry[1]))
	}
	ensure(data.id === id && data.scope === scope && data.project === project &&
		typeof data.branch === 'string' && /^[a-z0-9][a-z0-9._/-]{0,99}$/i.test(data.branch) &&
		!suspicious(data.branch) && typeof data.revision === 'string' && /^[a-f0-9]{40,64}$/.test(data.revision),
		'Handoff identity mismatch')
	const record = { id, scope, project, branch: data.branch, revision: data.revision, ...fields(data, handoffFields) }
	const body = JSON.stringify(record)
	ensure(hash(body) === approval && Object.keys(data).length === Object.keys(record).length, 'Handoff not approved')
	if (action === 'share') {
		save(path.join(folder, relative), body + '\n')
		return { written: true, published: false }
	}
	const drift = []
	if (record.branch !== branch) drift.push('branch')
	if (record.revision !== revision) drift.push('revision')
	return { record, drift, warning: 'Reviewed reference only. Check drift before resuming.' }
}

function normalized(value: string) {
	return value.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase()
}

function lesson(action: string, id?: string, approval?: string) {
	const { base, scope, project, notebook } = context()
	const file = path.join(base, 'lessons', 'registry.json')
	safe(file)
	function load(): Lesson[] {
		const list = fs.existsSync(file) ? localFile(file) : []
		ensure(Array.isArray(list) && list.length <= 100, 'Invalid registry')
		return list.map((entry) => {
			const content = fields(entry, lessonFields)
			const { id, digest, state } = entry
			ensure(typeof id === 'string' && validId(id) && digest === hash(JSON.stringify({ scope, project, notebook, id, ...content })) &&
				['pending', 'approved', 'rejected', 'reversed'].includes(state), 'Invalid lesson')
			return { id, digest, state, ...content }
		})
	}
	if ((action === 'list' || action === 'pending') && !id)
		return load().filter((item) => item.state === (action === 'list' ? 'approved' : 'pending'))
	ensure(id && validId(id), 'Invalid ID')
	const content = action === 'propose' ? input(lessonFields) : undefined
	return locked(file, () => {
		const list = load()
		const existing = list.find((item) => item.id === id)
		if (content) {
			ensure(!approval && !existing && list.length < 100, 'Choose a fresh ID')
			const similar = list.filter((item) => ['approved', 'pending'].includes(item.state) &&
				normalized(item.topic) === normalized(content.topic))
			ensure(similar.every((item) => normalized(item.guidance) !== normalized(content.guidance)), 'Duplicate lesson')
			const digest = hash(JSON.stringify({ scope, project, notebook, id, ...content }))
			const item: Lesson = { id, ...content, digest, state: 'pending' }
			list.push(item)
			save(file, JSON.stringify(list), true)
			return { ...item, conflicts: similar.map((v) => v.id) }
		}
		ensure(existing && existing.digest === approval, 'Review required')
		if (action === 'reverse' && existing.state === 'approved') existing.state = 'reversed'
		else {
			ensure(existing.state === 'pending' && ['approve', 'reject'].includes(action), 'Invalid transition')
			if (action === 'approve') ensure(!list.some((item) => item.state === 'approved' &&
				normalized(item.topic) === normalized(existing.topic)), 'Resolve conflicting guidance first')
			existing.state = action === 'approve' ? 'approved' : 'rejected'
		}
		save(file, JSON.stringify(list), true)
		return { id, state: existing.state }
	})
}

function validId(id: string) {
	return /^[a-z][a-z0-9-]{0,39}$/.test(id) && !/^(con|prn|aux|nul|com\d|lpt\d)$/i.test(id)
}

export function records([kind, action, id, approval, ...extra]: string[]) {
	try {
		ensure(!extra.length, 'Too many arguments')
		return withNotebook('status', (folder, revision) => {
			if (kind === 'lesson') return lesson(action, id, approval)
			ensure(kind === 'handoff' && id && validId(id), 'Invalid handoff')
			return handoff(folder, revision, action, id, approval)
		})
	} catch {
		throw Error('Record blocked. Check project identity, notebook status, fields, conflicts and reviewed digest.')
	}
}
