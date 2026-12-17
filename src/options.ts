import fs from 'node:fs'
import path from 'node:path'
import { config, ensure, git, home, profile } from './core.ts'
import { sync, notebook } from './sync.ts'

export function settings(override?: string) {
	const env = profile()
	const defaults: Record<string, string | boolean | number> = {
		testing: 'preferred',
		parallel: true,
		maxWorkers: 4,
		maxMinutes: 120,
		maxExperiments: 10,
		review: 'risk-based',
		autoCommit: env === 'personal',
		autoPush: env === 'personal'
	}
	const provenance: Record<string, string> = Object.fromEntries(
		Object.keys(defaults).map((k) => [k, 'default'])
	)
	const layers: [string, string, boolean][] = [
		['environment', path.join(home, 'profiles', env + '.yaml'), true]
	]
	let project: any = null
	let root = process.cwd()
	try {
		root = fs.realpathSync(git('rev-parse', '--show-toplevel'))
	} catch {
		/* standalone workspace */
	}
	const projectFile = path.join(root, '.ai', 'project.yaml')
	if (fs.existsSync(projectFile)) project = config(projectFile, 'project')
	let dir = fs.realpathSync(process.cwd())
	const dirs = [dir]
	while (path.relative(root, dir) !== '') {
		ensure(path.dirname(dir) !== dir, 'Invalid workspace boundary')
		dir = path.dirname(dir)
		dirs.unshift(dir)
	}
	for (const d of dirs)
		layers.push([path.relative(root, d) || 'project', path.join(d, '.ai', 'options.yaml'), false])
	if (override) layers.push(['task', path.resolve(override), false])
	for (const [source, file, trusted] of layers) {
		if (!fs.existsSync(file)) {
			ensure(!override || file !== path.resolve(override), 'Missing override')
			continue
		}
		const opts = config(file, 'options') as Record<string, string | number | boolean>
		for (const [k, val] of Object.entries(opts) as [string, string | number | boolean][]) {
			if (
				!trusted &&
				((typeof val === 'number' && val > Number(defaults[k])) ||
					(val === true && defaults[k] === false) ||
					(val === 'preferred' && defaults[k] === 'strict') ||
					(val === 'risk-based' && defaults[k] === 'always'))
			)
				continue
			defaults[k] = val
			provenance[k] = source
		}
	}
	if (env !== 'personal' || (project && project.ownership !== 'personal')) {
		defaults.autoCommit = false
		defaults.autoPush = false
		provenance.autoCommit = provenance.autoPush = 'ownership restriction'
	}
	return { profile: env, project, options: defaults, provenance }
}

export async function startup(host = 'codex') {
	const resolved = settings()
	if (resolved.profile !== 'personal' || (resolved.project && resolved.project.ownership !== 'personal'))
		return { resolved, update: 'Skipped outside personal workspace' }
	let knowledge = 'Unconfigured'
	if (fs.existsSync(path.join(home, 'notebook.txt'))) {
		try {
			notebook('sync')
			knowledge = 'Current'
		} catch {
			knowledge = 'Sync unavailable. Check local changes and connectivity.'
		}
	}
	try {
		return { resolved, knowledge, update: await sync(host, '--apply') }
	} catch {
		return {
			resolved,
			knowledge,
			update: 'No update applied. Check network, override or local edits using doctor.'
		}
	}
}
