import fs from 'node:fs'
import path from 'node:path'
import { ensure, git, home, hash, read, safe, save, config, taskStore } from './core.ts'
import { settings } from './options.ts'
import { suspicious } from './privacy.ts'

type Brief = {
	id: string
	owner: string
	objective: string
	criteria: string[]
	target: string
	paths: string[]
	dependencies: string[]
	risk: string
	role: string
}
type Assignment = {
	owner: string
	workspace: string
	branch: string
	head: string
	base: string
	paths: string[]
	brief: string
}
const overlaps = (a: string, b: string) => a === b || a.startsWith(b + '/') || b.startsWith(a + '/')
export function dispatch(action = 'list', input = '', who = '') {
	ensure(git('rev-parse', '--show-prefix') === '', 'Run at workspace root')
	const common = fs.realpathSync.native(git('rev-parse', '--git-common-dir'))
	const workspace = fs.realpathSync.native('.')
	const file = path.join(home, 'assignments', hash(common) + '.json')
	safe(file)
	const load = (): Record<string, Assignment> => (fs.existsSync(file) ? JSON.parse(read(file)) : {})
	if (action === 'list') return load()
	ensure(['claim', 'release'].includes(action), 'Choose claim, release or list')
	save(file + '.lock', String(process.pid))
	try {
		const tasks = load()
		if (action === 'release') {
			ensure(
				Object.hasOwn(tasks, input) &&
					tasks[input].owner === who &&
					tasks[input].workspace === workspace,
				'Wrong owner or workspace'
			)
			delete tasks[input]
			save(file, JSON.stringify(tasks), true)
			return 'Released ownership only. Work and task state preserved.'
		}
		const brief = config(input, 'brief') as Brief
		ensure(!suspicious(read(input)), 'Remove private values from the brief')
		ensure(!Object.hasOwn(tasks, brief.id), 'Task already owned')
		const opts = settings().options
		ensure(
			Object.keys(tasks).length < (opts.parallel ? Number(opts.maxWorkers) : 1),
			'Worker limit reached'
		)
		const branch = git('branch', '--show-current')
		ensure(branch && !git('status', '--porcelain'), 'Use a clean attached workspace')
		const paths = brief.paths.map((p) => {
			ensure(
				!path.isAbsolute(p) &&
					!p.includes('\\') &&
					!p.includes(':') &&
					!p.split('/').some((part) => ['', '.', '..', '.git'].includes(part.toLowerCase())),
				'Use normalized project-relative paths'
			)
			safe(path.resolve(p))
			return p.toLowerCase()
		})
		for (const item of Object.values(tasks)) {
			ensure(
				item.workspace !== workspace && item.branch !== branch,
				'Checkout or branch already assigned'
			)
			ensure(!paths.some((p) => item.paths.some((q) => overlaps(p, q))), 'Overlapping write scope')
		}
		if (brief.dependencies.length) {
			const ledger = taskStore()
			const db = fs.existsSync(ledger) ? JSON.parse(read(ledger)) : {}
			ensure(
				brief.dependencies.every((id) => {
					const item = db[id]
					if (item?.state !== 'COMPLETE' || !/^[0-9a-f]{40,64}$/.test(item.delivery?.revision))
						return false
					try {
						git('merge-base', '--is-ancestor', item.delivery.revision, 'HEAD')
						return true
					} catch {
						return false
					}
				}),
				'Dependencies not delivered or missing from checkout'
			)
		}
		const assignment = {
			owner: brief.owner,
			workspace,
			branch,
			head: git('rev-parse', 'HEAD'),
			base: git('rev-parse', '--verify', brief.target + '^{commit}'),
			paths,
			brief: hash(read(input))
		}
		tasks[brief.id] = assignment
		save(file, JSON.stringify(tasks), true)
		return { event: 'BRIEF', ...brief, assignment }
	} finally {
		fs.unlinkSync(file + '.lock')
	}
}
