import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'

test('one complete public guide includes all Markdown and keeps links on page', () => {
	const run = (...args: string[]) =>
		execFileSync(process.execPath, ['scripts/guide.mjs', ...args], { encoding: 'utf8' })
	run('--check')
	const sources = run('--sources').trim().split(/\r?\n/)
	const outputs = run('--outputs').trim().split(/\r?\n/)
	const readme = readFileSync('README.md', 'utf8')
	assert.ok(readme.split('\n').length <= 200)
	assert.match(readme, /knowledge init/)
	assert.match(readme, /mermaid/)
	for (const page of outputs) assert.ok(readme.includes('](' + page + ')'), page)
	for (const [, link] of readme.matchAll(/\]\(([^)]+)\)/g))
		if (!link.startsWith('https://')) assert.ok(existsSync(link), link)
	let tracked: string[]
	try {
		tracked = execFileSync('git', ['ls-files', '*.md'], {
			encoding: 'utf8',
			stdio: ['ignore', 'pipe', 'ignore']
		})
			.trim()
			.split(/\r?\n/)
	} catch {
		tracked = []
	}
	if (tracked.includes('manual/guide.md'))
		assert.deepEqual(sources, tracked.filter((n) => n !== 'README.md' && !outputs.includes(n)).sort())
	const text = readFileSync('docs/full-guide.md', 'utf8')
	assert.equal(text.match(/^\x60\x60\x60mermaid$/gm)?.length, 9)
	assert.equal(text.match(/<summary><code>/g)?.length, 29)
	assert.doesNotMatch(text, /\]\((?!https?:|#)/)
	assert.equal(text.match(/<details>/g)?.length, text.match(/<\/details>/g)?.length)
})
