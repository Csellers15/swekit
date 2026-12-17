import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

test('one complete public guide includes all Markdown and keeps links on page', () => {
	const run = (...args: string[]) =>
		execFileSync(process.execPath, ['scripts/guide.mjs', ...args], { encoding: 'utf8' })
	run('--check')
	const sources = run('--sources').trim().split(/\r?\n/)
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
		assert.deepEqual(sources, tracked.filter((n) => n !== 'README.md').sort())
	const text = readFileSync('README.md', 'utf8')
	assert.equal(text.match(/^\x60\x60\x60mermaid$/gm)?.length, 9)
	assert.equal(text.match(/<summary><code>/g)?.length, 29)
	assert.doesNotMatch(text, /\]\((?!https?:|#)/)
	assert.equal(text.match(/<details>/g)?.length, text.match(/<\/details>/g)?.length)
})
