import fs from 'node:fs'
import path from 'node:path'
import { parse } from 'yaml'
import { asset, ensure, root } from './core.ts'
export const skills = () => fs.readdirSync(path.join(root, 'skills')).sort()
const groups = {
	init: ['init', 'new'], plan: ['plan', 'brainstorm', 'spec'], status: ['status', 'resume', 'backlog', 'handoff'],
	build: ['build', 'refactor', 'maintain'], debug: ['debug', 'fix'], test: ['test', 'qa'],
	review: ['review', 'audit'], learn: ['learn', 'improve'], research: ['research', 'optimize'],
	accessibility: ['accessibility'], architecture: ['architecture'], database: ['database'], docs: ['docs'],
	infrastructure: ['infrastructure'], security: ['security'], ship: ['ship']
}

export function browseSkills(...args: string[]) {
	if (!args.length) return skills()
	ensure(args.length === 1 && args[0] === '--grouped', 'Usage: skills [--grouped]')
	return groups
}

export function skill(name: string) {
	ensure(/^[a-z-]+$/.test(name) && skills().includes(name), 'Unknown skill')
	const text = asset('skills/' + name + '/SKILL.md').replaceAll('\r\n', '\n')
	const meta = parse(text.split('---\n')[1])
	ensure(
		meta.name === name && meta.description && text.includes('## Evidence') && text.includes('## Limits'),
		'Invalid skill ' + name
	)
	return text
}
export function validateSkills() {
	const all = skills()
	all.forEach(skill)
	return all.length
}
