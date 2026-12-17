import test from 'node:test'
import assert from 'node:assert/strict'
import { suspicious } from '../src/privacy.ts'
test('redaction candidates', () => {
	assert.ok(suspicious('ghp_' + 'a'.repeat(40)))
	assert.ok(suspicious('password=' + 'b'.repeat(25)))
	assert.ok(!suspicious('Use an environment variable'))
})
