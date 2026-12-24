import { recalledReferences } from './records.ts'
import { notebookState, owner } from './sources.ts'
import fs from 'node:fs'
import path from 'node:path'
import { config, ensure, git, home, profile } from './core.ts'
import { sync, notebook } from './sync.ts'

type Communication = {
	verbosity: 'concise' | 'detailed'
	progress: 'milestones' | 'blockers' | 'frequent'
	explanations: 'on-request' | 'proactive'
	challengeDecisions: boolean
}

export function settings(override?: string) {
	const env = profile()
	const communication: Communication = {
		verbosity: 'concise', progress: 'milestones', explanations: 'on-request', challengeDecisions: true
	}
	const defaults = {
		testing: 'preferred',
		parallel: true,
		maxWorkers: 4,
		maxMinutes: 120,
		maxExperiments: 10,
		review: 'risk-based',
		autoCommit: env === 'personal',
		autoPush: false
	}
	const provenance: Record<string, string> = Object.fromEntries(
		Object.keys(defaults).map((k) => [k, 'default'])
	)
	for (const key of Object.keys(communication)) provenance['communication.' + key] = 'default'
	const layers: [string, string, boolean, boolean?][] = [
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
	if (override) layers.push(['task', path.resolve(override), false, true])
	for (const [source, file, trusted, task] of layers) {
		if (!fs.existsSync(file)) {
			ensure(!override || file !== path.resolve(override), 'Missing override')
			continue
		}
		const { communication: preferences, instructions: _private, launch: _launch, ...opts } = config(file, trusted ? 'trusted-options' : 'options') as {
			communication?: Partial<Communication>
			instructions?: unknown
			launch?: unknown
		}
		// Communication is a user preference. A directory named "task" has no override authority.
		if (preferences && (trusted || task)) {
			Object.assign(communication, preferences)
			for (const key of Object.keys(preferences)) provenance['communication.' + key] = source
		}
		for (const [k, val] of Object.entries(opts) as [keyof typeof defaults, string | number | boolean][]) {
			if (
				!trusted &&
				((typeof val === 'number' && val > Number(defaults[k])) ||
					(val === true && defaults[k] === false) ||
					(val === 'preferred' && defaults[k] === 'strict') ||
					(val === 'risk-based' && defaults[k] === 'always'))
			)
				continue
			Object.assign(defaults, { [k]: val })
			provenance[k] = source
		}
	}
	if (env !== 'personal' || (project && project.ownership !== 'personal')) {
		defaults.autoCommit = false
		defaults.autoPush = false
		provenance.autoCommit = provenance.autoPush = 'ownership restriction'
	}
	return { profile: env, project, gitAuthorization: 'required', options: { ...defaults, communication }, provenance }
}

export function communication(...args: string[]) {
	ensure(args.length <= 1, 'Usage: swekit communication [task.yaml]')
	const prefs = settings(args[0]).options.communication
	const progress = {
		milestones: 'Update at meaningful milestones, blockers or decisions needing input.',
		blockers: 'Limit progress updates to blockers and decisions needing input.',
		frequent: 'Give frequent updates as meaningful steps finish. Skip routine command logs.'
	}
	return [
		prefs.verbosity === 'concise' ? 'Keep replies brief. Lead with the outcome and checks. Include a next step only when needed. Keep detailed evidence locally.' : 'Give a detailed account of the outcome and evidence.',
		progress[prefs.progress],
		prefs.explanations === 'proactive' ? 'Explain key choices and tradeoffs up front.' : 'Offer deeper explanations on request.',
		prefs.challengeDecisions ? 'Challenge questionable assumptions with evidence.' : 'Skip optional debate. Flag mistakes and risks.',
		'Honor explicit detail requests for this task only. Always report blockers, failed or skipped checks, material risks and required approvals.'
	].join(' ') + recalledReferences()
}

export async function startup(host = 'codex') {
	const resolved = settings()
	if (resolved.profile !== 'personal' || (resolved.project && resolved.project.ownership !== 'personal'))
		return { resolved, update: 'Skipped outside personal workspace' }
	try { owner() } catch { return { resolved, update: 'Skipped outside personal workspace' } }
	let knowledge = 'Unconfigured'
	if (notebookState('personal') === 'configured') {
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
