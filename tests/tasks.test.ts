import test from 'node:test'
import assert from 'node:assert/strict'
import { checks, verify } from '../src/tasks.ts'
test('completion requires exact independent coverage and critical approval', () => {
	const pass = { status: 'pass', detail: 'Restored a verified snapshot in the isolated fixture' }
	const d: any = {
		event: 'DELIVERY',
		risk: 'critical',
		revision: 'abc',
		reviewed: 'abc',
		checks: Object.fromEntries(
			[...checks, 'independent', 'specialist', 'integration', 'recovery'].map((k) => [k, pass])
		)
	}
	assert.throws(() => verify(d, 'abc', 'critical'), /approval/)
	d.checks.approval = pass
	assert.ok(verify(d, 'abc', 'critical'))
	assert.throws(() => verify(d, 'xyz', 'critical'))
	d.reviewed = 'old'
	assert.throws(() => verify(d, 'abc', 'critical'), /stale/)
})
