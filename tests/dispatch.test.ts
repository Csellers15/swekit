import test from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import fs from 'node:fs'
import os from 'node:os'
import { execFileSync } from 'node:child_process'

test('workspace reservations reject collisions and cannot be released by another owner', async (t) => {
	const before = process.cwd()
	const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'assign-')))
	t.after(() => {
		process.chdir(before)
		fs.rmSync(tmp, { recursive: true, force: true })
	})
	process.env.SWEKIT_HOME = path.join(tmp, 'local')
	const { dispatch } = await import('../src/dispatch.ts')
	const brief = fs.readFileSync('examples/brief.yaml', 'utf8')
	fs.writeFileSync(path.join(tmp, 'brief.yaml'), brief)
	const git = (...args: string[]) => execFileSync('git', args)
	git('init', '-q', '-b', 'main', path.join(tmp, 'repo'))
	process.chdir(path.join(tmp, 'repo'))
	git(
		'-c',
		'user.name=test',
		'-c',
		'user.email=test@example.invalid',
		'commit',
		'--allow-empty',
		'-qm',
		'initial'
	)
	dispatch('claim', '../brief.yaml')
	assert.throws(() => dispatch('claim', '../brief.yaml'), /already owned/)
	assert.throws(() => dispatch('release', 'UI-1', 'elsewhere'), /Wrong owner/)
	fs.writeFileSync('../second.yaml', brief.replace('UI-1', 'UI-2'))
	assert.throws(() => dispatch('claim', '../second.yaml'), /assigned/)
	dispatch('release', 'UI-1', 'ui-worker')
	assert.deepEqual(dispatch(), {})
})
