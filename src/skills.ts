import fs from 'node:fs'
import path from 'node:path'
import { parse } from 'yaml'
import { asset, ensure, root } from './core.ts'
export const skills = () => fs.readdirSync(path.join(root, 'skills')).sort()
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
