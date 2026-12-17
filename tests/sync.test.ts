import test from 'node:test'
import assert from 'node:assert/strict'
import { hash } from '../src/core.ts'
import { newer, parseBundle } from '../src/sync.ts'
test('stable updates reject downgrade, prerelease and tampering', () => {
	assert.ok(newer('1.0.0', '1.0.0-rc.1'))
	assert.ok(!newer('1.0.0', '1.1.0'))
	assert.throws(() => newer('1.1.0-beta', '1.0.0'))
	const body = JSON.stringify({ version: '1.0.0', files: { generic: '# SWEKit 1.0.0\nhello' } })
	const digest = 'sha256:' + hash(body)
	assert.match(parseBundle(body, digest, 'v1.0.0', 'generic'), /hello/)
	assert.throws(() => parseBundle(body + ' ', digest, 'v1.0.0', 'generic'))
})
