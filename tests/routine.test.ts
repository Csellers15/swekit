import test from 'node:test'
import assert from 'node:assert/strict'
import { verify, checks } from '../src/tasks.ts'

const passed = (detail: string) => ({ status: 'pass', detail })
const small = {
	event: 'DELIVERY', format: 'routine', risk: 'low', revision: 'abc',
	checks: { criteria: passed('Fixed broken README link'), tests: passed('Link checker found no missing pages'),
		risks: passed('Only the guide changed') }
}
test('routine evidence is short but cannot hide failures or bypass review', () => {
	assert.ok(verify(small, 'abc', 'low'))
	assert.throws(() => verify(small, 'abc', 'low', true))
	const routine = { ...small, risk: 'standard', reviewed: 'abc', checks: { ...small.checks,
		review: passed('Inspected parser diff'), independent: passed('Reviewer confirmed duplicate key handling') } }
	assert.ok(verify(routine, 'abc', 'standard'))
	assert.throws(() => verify({ ...routine, reviewed: 'old' }, 'abc', 'standard'))
	assert.throws(() => verify({ ...routine, checks: small.checks }, 'abc', 'standard'))
	for (const risk of ['high', 'critical']) assert.throws(() => verify({ ...routine, risk }, 'abc', risk))
	assert.throws(() => verify({ ...small, checks: { ...small.checks, build: { status: 'fail' } } }, 'abc', 'low'))
})
test('full evidence rejects placeholders and requires current independent review when configured', () => {
	const full = { event: 'DELIVERY', risk: 'low', revision: 'abc',
		checks: Object.fromEntries(checks.map(key => [key, passed('Reviewed the related fixture for ' + key)])) }
	assert.ok(verify(full, 'abc', 'low'))
	assert.throws(() => verify({ ...full, checks: { ...full.checks,
		integration: { status: 'fail', detail: 'Integration fixture failed' } } }, 'abc', 'low'))
	assert.throws(() => verify(full, 'abc', 'low', true))
	for (const detail of ['OK.', '  pass  ', 'TBD', 'n/a', '...', 'tested', 'Done!', '✅']) {
		full.checks.tests = passed(detail)
		assert.throws(() => verify(full, 'abc', 'low'), /tests/)
	}
})
