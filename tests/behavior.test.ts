import test from 'node:test'
import assert from 'node:assert/strict'
import { asset } from '../src/core.ts'
import { adapters, render } from '../src/install.ts'
import { skills, skill } from '../src/skills.ts'
test('preview stays current and all four adapters retain approval and completion gates', () => {
	assert.equal(
		asset('docs/codex-preview.md').replaceAll('\r\n', '\n').trim(),
		render('codex').replaceAll('\r\n', '\n').trim()
	)
	for (const host of Object.keys(adapters)) {
		const text = render(host)
		for (const rule of [
			'production mutations',
			'independent review',
			'Reopen failed work',
			'Never transfer information',
			'irreversible changes',
			'Verify delivery'
		])
			assert.ok(text.includes(rule), rule)
		assert.equal(text.split('## Verification policy').length, 2)
	}
	for (const name of skills()) assert.match(skill(name), /## Evidence/)
	assert.throws(() => skill('../outside'))
})
