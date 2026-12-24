import path from 'node:path'
import fs from 'node:fs'
import { ensure, git, read, save, safe, home, hash, taskStore } from './core.ts'
import { settings } from './options.ts'

const transitions: Record<string, string[]> = {
	BACKLOG: ['READY'],
	READY: ['ACTIVE', 'BLOCKED'],
	ACTIVE: ['WAITING', 'BLOCKED', 'VERIFYING'],
	WAITING: ['ACTIVE', 'BLOCKED'],
	BLOCKED: ['READY'],
	VERIFYING: ['COMPLETE', 'REWORK', 'BLOCKED'],
	REWORK: ['ACTIVE', 'BLOCKED'],
	COMPLETE: ['REWORK'],
	CANCELLED: []
}
export const checks = [
	'criteria',
	'implementation',
	'tests',
	'build',
	'lintTypes',
	'review',
	'defects',
	'behavior',
	'docs',
	'scope',
	'deviations',
	'backlog',
	'risks'
]
const risks = ['low', 'standard', 'high', 'critical']
export function verify(data: any, revision: string, risk: string, alwaysReview = false) {
	ensure(risks.includes(risk), 'Unknown risk')
	ensure(
		data?.event === 'DELIVERY' && data.revision === revision && data.risk === risk,
		'Missing delivery or stale revision/risk'
	)
	const routine = data.format === 'routine'
	ensure(!routine || risk === 'low' || risk === 'standard', 'Full delivery required')
	const required = routine ? ['criteria', 'tests', 'risks'] : [...checks]
	const independent = alwaysReview || risk !== 'low'
	if (routine && independent) required.push('review')
	if (independent) required.push('independent')
	if (routine) ensure(Object.keys(data.checks ?? {}).every((key) => required.includes(key)),
		'Use full evidence for additional checks')
	if (['high', 'critical'].includes(risk)) required.push('specialist', 'integration', 'recovery')
	if (risk === 'critical') required.push('approval')
	for (const k of new Set([...required, ...Object.keys(data.checks ?? {})])) {
		const entry = data.checks?.[k]
		const allowSkip =
			['build', 'lintTypes', 'docs', 'behavior'].includes(k) || (!independent && k === 'review')
		ensure(
			(entry?.status === 'pass' || (allowSkip && entry?.status === 'na')) &&
				typeof entry.detail === 'string' &&
				/[\p{L}\p{N}]/u.test(entry.detail) &&
				!/^(?:ok(?:ay)?|pass(?:ed)?|done|tbd|todo|na|none|tested|observed|pending|verified|yes)$/i.test(
					entry.detail.normalize('NFKC').replace(/[^\p{L}\p{N}]/gu, '')
				),
			'Missing evidence for ' + k
		)
	}
	if (independent) ensure(data.reviewed === revision, 'Review is stale')
	return true
}
function repo() {
	const root = git('rev-parse', '--show-toplevel')
	ensure(
		git('rev-parse', '--show-prefix') === '' && git('rev-parse', '--is-inside-work-tree') === 'true',
		'Run at repository root'
	)
	return root
}
function lock<T>(file: string, fn: () => T) {
	save(file + '.lock', String(process.pid))
	try {
		return fn()
	} finally {
		fs.unlinkSync(file + '.lock')
	}
}
export function task(id: string, state: string, note: string, risk = 'standard', ...deps: string[]) {
	repo()
	ensure(
		/^[A-Z][A-Z0-9-]{0,39}$/.test(id) && note?.trim() && Object.hasOwn(transitions, state),
		'Use ID STATE NOTE [RISK] [DEPENDENCIES...]'
	)
	const file = taskStore()
	const mirror = '.ai/tasks.json'
	safe(mirror)
	safe(file)
	return lock(file, () => {
		const db = fs.existsSync(file)
			? JSON.parse(read(file))
			: fs.existsSync(mirror)
				? JSON.parse(read(mirror))
				: {}
		if (fs.existsSync(mirror)) {
			const previous = JSON.parse(read(mirror))
			for (const [key, local] of Object.entries<any>(previous)) {
				ensure(
					db[key] &&
						JSON.stringify(local.history) ===
							JSON.stringify(db[key].history.slice(0, local.history.length)),
					'Conflicting task history. Reconcile the local backlog first.'
				)
			}
		}
		const old = db[id]
		ensure(
			old
				? transitions[old.state].includes(state) ||
						(state === 'CANCELLED' && !['COMPLETE', 'CANCELLED'].includes(old.state))
				: state === 'BACKLOG',
			'Invalid transition'
		)
		const item = old || { risk, deps, history: [] }
		ensure(risks.includes(item.risk), 'Invalid risk')
		ensure(
			item.deps.every((d: string) => db[d]),
			'Unknown dependency'
		)
		if (['READY', 'ACTIVE', 'COMPLETE'].includes(state))
			ensure(
				item.deps.every((d: string) => db[d].state === 'COMPLETE'),
				'Dependency incomplete'
			)
		if (state === 'COMPLETE') {
			ensure(!git('status', '--porcelain'), 'Commit changes before recording completion')
			const evidence = '.ai/evidence/' + id + '.json'
			safe(evidence)
			const raw = read(evidence)
			const data = JSON.parse(raw)
			ensure(data.id === id, 'Wrong delivery ID')
			const revision = git('rev-parse', 'HEAD')
			verify(data, revision, item.risk, settings().options.review === 'always')
			item.delivery = { revision, digest: hash(raw) }
		}
		item.state = state
		item.history.push({
			state,
			note,
			at: new Date().toISOString(),
			delivery: state === 'COMPLETE' ? item.delivery : undefined
		})
		if (state === 'REWORK') delete item.delivery
		db[id] = item
		save(file, JSON.stringify(db, null, 2) + '\n', true)
		// Keep only this checkout's updated entry in its existing local project record.
		const local = fs.existsSync(mirror) ? JSON.parse(read(mirror)) : {}
		local[id] = item
		save(mirror, JSON.stringify(local, null, 2) + '\n', true)
		return item
	})
}
export function preflight(target = 'HEAD') {
	repo()
	ensure(/^[a-zA-Z0-9][a-zA-Z0-9._/-]*$/.test(target), 'Invalid target')
	const branch = git('branch', '--show-current')
	ensure(branch, 'Detached HEAD')
	const head = git('rev-parse', 'HEAD')
	const base = git('rev-parse', '--verify', target + '^{commit}')
	const dirty = !!git('status', '--porcelain')
	const worktrees = git('worktree', 'list', '--porcelain')
		.split('\n')
		.filter((x) => x.startsWith('branch '))
	const [ahead, behind] = git('rev-list', '--left-right', '--count', 'HEAD...' + target)
		.split(/\s+/)
		.map(Number)
	return {
		branch,
		head,
		target,
		base,
		ahead,
		behind,
		dirty,
		worktrees,
		runtime: process.version,
		checks: [
			'Confirm workspace ownership and external changes',
			'Check remote freshness, runtime, hooks, environment and lockfiles',
			'Run project baseline in isolation before editing'
		]
	}
}
export function budget(kind: string, scope: string, risk: string, reason = '') {
	repo()
	ensure(
		['local', 'cross', 'specialist'].includes(kind) && scope && risks.includes(risk),
		'Provide review kind, branch or change ID, risk and optional follow-up reason'
	)
	const key = hash(JSON.stringify([fs.realpathSync(git('rev-parse', '--git-common-dir')), kind, scope]))
	const file = path.join(home, 'reviews', key + '.json')
	safe(file)
	return lock(file, () => {
		const entries = fs.existsSync(file) ? JSON.parse(read(file)) : []
		const max = ['high', 'critical'].includes(risk) ? 3 : 2
		ensure(
			entries.length < max && (!entries.length || reason.trim()),
			'Review cap reached or justification missing'
		)
		entries.push({ reason, risk, revision: git('rev-parse', 'HEAD'), at: new Date().toISOString() })
		save(file, JSON.stringify(entries), true)
		return { used: entries.length, max }
	})
}
