import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const read = (file) => fs.readFileSync(file, 'utf8').replaceAll('\r\n', '\n').trim()
const sources = new Set(['manual/guide.md'])
const sections = {
	'Getting started': ['init', 'new', 'brainstorm', 'spec', 'plan', 'resume', 'status', 'backlog'],
	Implementation: ['build', 'debug', 'fix', 'refactor', 'architecture', 'database', 'infrastructure'],
	'Verification and delivery': ['test', 'qa', 'review', 'security', 'accessibility', 'audit', 'ship'],
	'Learning and maintenance': ['research', 'optimize', 'learn', 'improve', 'maintain', 'docs', 'handoff']
}
const links = {
	'operations.md': 'operating-model',
	'cli.md': 'cli-field-guide',
	'mac-check.md': 'mac-check',
	'../examples/brief.yaml': 'assignment-example',
	'../examples/checks.yaml': 'verification-plan',
	'../examples/check.mjs': 'verification-script',
	'../examples/profiles.yaml': 'profile-bindings',
	'../schemas/options.json': 'settings-schema',
	'../examples/delivery.json': 'delivery-record-example'
}
function section(file) {
	sources.add(file)
	let text = read(file).replace(/^---\n[\s\S]*?\n---\n/, '')
	text = text.replace(/^(#+) /gm, (_m, h) => '#'.repeat(Math.min(h.length + 2, 6)) + ' ')
	return text.replace(/\]\(([^)]+)\)/g, (original, url) => {
		if (/^https?:/.test(url)) return original
		if (!links[url]) throw Error('Unmapped link ' + url + ' in ' + file)
		return '](#' + links[url] + ')'
	})
}
function fold(title, body) {
	return '<details>\n<summary>' + title + '</summary>\n\n' + body + '\n\n</details>'
}
function library() {
	return Object.entries(sections)
		.map(([group, names]) => {
			const entries = names.map((name) => {
				const text = section('skills/' + name + '/SKILL.md')
				const [heading, ...rest] = text.split('\n')
				return fold(
					'<code>' + name + '</code> · ' + heading.replace(/^#+ /, ''),
					rest.join('\n').trim()
				)
			})
			return ['### ' + group, ...entries].join('\n\n')
		})
		.join('\n\n')
}
function adapters() {
	const preview = section('docs/codex-preview.md')
	for (const name of [
		'adapters/codex',
		'rules/general',
		'rules/routing',
		'rules/operating',
		'rules/development',
		'rules/quality',
		'rules/review',
		'rules/experiments'
	]) {
		if (!preview.includes(section(name + '.md'))) throw Error('Preview missing ' + name)
	}
	return [
		'### Host instructions',
		fold('Full Codex preview · all seven rule modules', preview),
		'The other adapters use the same rules with these opening instructions.',
		...['claude', 'gemini', 'generic'].map((n) => fold(n, section('adapters/' + n + '.md')))
	].join('\n\n')
}
function examples() {
	const names = {
		'Assignment example': 'examples/brief.yaml',
		'Verification plan': 'examples/checks.yaml',
		'Verification script': 'examples/check.mjs',
		'Profile bindings': 'examples/profiles.yaml',
		'Settings schema': 'schemas/options.json',
		'Delivery record example': 'examples/delivery.json'
	}
	return Object.entries(names)
		.map(([heading, file]) => {
			const lang = path.extname(file).slice(1).replace('mjs', 'js')
			return (
				'### ' +
				heading +
				'\n\n' +
				fold(
					'Show ' + heading.toLowerCase(),
					'\x60\x60\x60' + lang + '\n' + read(file) + '\n\x60\x60\x60'
				)
			)
		})
		.join('\n\n')
}
const blocks = {
	version: () => JSON.parse(read('package.json')).version,
	include: section,
	skills: library,
	templates: () =>
		[
			'### Templates',
			...['brief', 'delivery', 'handoff', 'project'].map((n) =>
				fold(n, section('templates/' + n + '.md'))
			)
		].join('\n\n'),
	adapters,
	examples,
	project: () =>
		fold(
			'Framework project record and backlog',
			section('.ai/project.md') + '\n\n' + section('.ai/backlog.md')
		)
}
const guide =
	read('manual/guide.md').replace(/\{\{(\w+)(?: ([^}]+))?\}\}/g, (_m, name, file) => blocks[name](file)) +
	'\n'
const headings = new Set(
	[...guide.matchAll(/^#+ (.+)$/gm)].map((m) => m[1].toLowerCase().replaceAll(' ', '-'))
)
for (const [, id] of guide.matchAll(/\]\(#([^)]+)\)/g))
	if (!headings.has(id)) throw Error('Missing anchor ' + id)
if (process.argv.includes('--sources')) console.log([...sources].sort().join('\n'))
else if (process.argv.includes('--check')) {
	if (read('README.md') !== guide.trim()) throw Error('README out of date. Run npm run guide.')
	console.log('Verified ' + sources.size + ' public Markdown sources')
} else fs.writeFileSync('README.md', guide)
