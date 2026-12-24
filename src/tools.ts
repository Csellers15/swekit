import { skill, browseSkills, validateSkills } from './skills.ts'
import { task, preflight, budget } from './tasks.ts'
import { asset, ensure, save, profile } from './core.ts'
import fs from 'node:fs'

export const tools: Record<string, (...args: string[]) => unknown> = {
	dispatch,
	native,
	coordinate,
	lookup,
	startup,
	why: settings,
	communication,
	'privacy-check': scan,
	'secret-scan': scan,
	experiment,
	sync,
	notebook,
	bundle,
	handoff,
	skills: browseSkills,
	skill,
	'skill-validator': validateSkills,
	task,
	preflight,
	'review-budget': budget,
	init(type = 'cli', approval = '') {
		ensure(/^[a-z][a-z0-9-]{0,47}$/.test(type), 'Invalid project type')
		const owner = profile()
		const personal = owner === 'personal'
		ensure(personal || approval === '--approved', 'Shared or unknown project. Confirm with --approved')
		const file = '.ai/project.yaml'
		if (!fs.existsSync(file))
			save(
				file,
				'type: ' +
					type +
					'\nmaturity: prototype\nownership: ' +
					(personal || owner === 'work' ? owner : 'shared') +
					'\nvisibility: private\n'
			)
		if (!fs.existsSync('.ai/.gitignore'))
			save('.ai/.gitignore', 'evidence/\nhandoffs/\ntasks.json*\nexperiments/\n')
		if (!fs.existsSync('.ai/backlog.md'))
			save('.ai/backlog.md', '# Backlog\n\nUse task history in tasks.json.\n')
		return file
	},
	template(name: string) {
		ensure(['brief', 'delivery', 'handoff', 'project'].includes(name), 'Unknown template')
		return asset('templates/' + name + '.md')
	}
}
import { sync, notebook, bundle, handoff } from './sync.ts'
import { scan } from './privacy.ts'
import { experiment } from './experiment.ts'
import { startup, settings, communication } from './options.ts'
import { native } from './native.ts'
import { coordinate } from './run.ts'
import { lookup } from './knowledge.ts'
import { dispatch } from './dispatch.ts'
