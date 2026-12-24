import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { createHash } from 'node:crypto'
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
		// The coordinator runs each role in a fresh process. A separate tool
		// receives the completion event without printing the transport credential.
		for (const folder of ['state/profiles', 'transport', 'roles', 'work/other Ω', 'work/app'])
			fs.mkdirSync(p(folder))
		const settings = JSON.stringify({ permissions: { deny: ['Write', 'Edit', 'Bash'] } })
		fs.writeFileSync(p('roles/review.json'), settings)
		fs.writeFileSync(p('transport/report'), [
			'#!/bin/sh',
			'test "$ORCH_TOKEN" = fixture || exit 90',
			'echo "$ORCH_ID $ORCH_ROLE $1"'
		].join('\n'), { mode: 0o700 })
		const script = [
			'#!/bin/sh',
			'set -eu',
			'test "$1" = --append-system-prompt-file && test -s "$2" || exit 91',
			'test "$3" = --model && test "$4" = fixture || exit 92',
			'test "$5" = --add-dir && test "$6" = "$(cd ../ && pwd)/other Ω" || exit 93',
			'case "$ORCH_ROLE" in',
			'worker) report done ;;',
			'reviewer) test "$7" = --settings && test "$8" = ' + "'" + settings + "'" + ' || exit 94; report reviewed ;;',
			'qa) report failed; exit 17 ;;',
			'*) exit 95 ;;',
			'esac'
		].join('\n')
		fs.writeFileSync(file, script)
		const digest = (value: string) => createHash('sha256').update(value).digest('hex')
		fs.writeFileSync(p('state/profiles/work.yaml'), stringify({ launch: {
			executableSha256: digest(script), models: ['fixture'], directories: [p('work/other Ω')],
			required: ['ORCH_ID', 'ORCH_ROLE'], credentials: ['ORCH_TOKEN'], tools: [p('transport')],
			settings: { file: p('roles/review.json'), sha256: digest(settings) }
		} }))
		for (const [role, status, code] of [['worker', 'done', 0], ['reviewer', 'reviewed', 0], ['qa', 'failed', 17]] as const) {
			const args = ['--model=fixture', '--add-dir', p('work/other Ω')]
			if (role === 'reviewer') args.push('--settings', p('roles/review.json'))
			const child = spawnSync(process.execPath, [cli, 'start', '--', ...args], {
				cwd: p('work/app'), encoding: 'utf8', timeout: 15000,
				env: { PATH: p('bin'), SWEKIT_HOME: p('state'), ORCH_ID: 'group', ORCH_ROLE: role, ORCH_TOKEN: 'fixture' }
			})
			assert.equal(child.status, code, child.stderr)
			assert.equal(child.stdout, 'group ' + role + ' ' + status + '\n')
			assert.deepEqual(fs.readdirSync(p('state/sessions')), [])
		}
	}
})
