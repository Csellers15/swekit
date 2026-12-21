import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { stringify } from 'yaml'

test('CLI preserves worker output, exit status and cleanup', (t) => {
	const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'worker-')))
	t.after(() => fs.rmSync(root, { recursive: true, force: true }))
	const p = (s: string) => path.join(root, s)
	for (const folder of ['work', 'bin', 'state']) fs.mkdirSync(p(folder))
	fs.writeFileSync(p('state/profiles.yaml'), stringify({ [p('work')]: 'work' }))
	const cli = fileURLToPath(new URL('../src/cli.ts', import.meta.url))
	function run(...args: string[]) {
		return spawnSync(process.execPath, [cli, ...args], {
			encoding: 'utf8', cwd: p('work'), timeout: 15000,
			env: { ...process.env, PATH: p('bin'), SWEKIT_HOME: p('state') }
		})
	}
	const report = run('diagnose', '--json')
	assert.equal(report.status, 1)
	assert.equal(JSON.parse(report.stdout).state, 'blocked')
	assert.doesNotMatch(report.stdout, /worker-/)
	assert.match(run('diagnose').stdout, /blocked/)
	assert.ok(!fs.existsSync(p('state/sessions')))
	// A real executable, with no assistant or network. Node rejects the Claude flag.
	const file = p(process.platform === 'win32' ? 'bin/claude.exe' : 'bin/claude')
	fs.copyFileSync(process.execPath, file)
	fs.chmodSync(file, 0o700)
	const expected = spawnSync(file, ['--append-system-prompt-file', 'unused'])
	assert.ok(expected.status && expected.status > 1)
	const result = run('start')
	assert.equal(result.status, expected.status)
	assert.equal(result.stdout, '')
	assert.deepEqual(fs.readdirSync(p('state/sessions')), [])
	if (process.platform !== 'win32') {
		fs.writeFileSync(file, '#!/bin/sh\necho worker\nexit 0\n')
		assert.equal(run('start').stdout, 'worker\n')
		fs.writeFileSync(file, '#!/bin/sh\nkill -TERM $$\n')
		assert.equal(run('start').status, 143)
		assert.deepEqual(fs.readdirSync(p('state/sessions')), [])
	}
})
