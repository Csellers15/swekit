import test from 'node:test'
import assert from 'node:assert/strict'
import { evaluate, median } from '../src/experiment.ts'
test('guardrails outrank speed and medians resist a single outlier', () => {
	const trial = (n: number, pass = true) => ({ values: [n, 10000, n], pass })
	assert.deepEqual(
		evaluate([trial(100), trial(97), trial(85), trial(20, false), trial(89)], 10).map((x) => x.decision),
		['baseline', 'discard', 'keep', 'discard', 'discard']
	)
	assert.throws(() => median([0, 1, 2]))
	assert.throws(() => evaluate([trial(10, false)], 1))
})
