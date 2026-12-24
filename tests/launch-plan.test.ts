import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import os from 'node:os'
import path from 'node:path'
import { stringify } from 'yaml'

test('launch plans keep private data out of previews and reject blocked requests before spawning', async (t) => {
	const original = process.cwd()
	const env = { ...process.env }
	const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'plan-')))
	const dir = (name: string) => path.join(root, name)
	t.after(() => {
		process.chdir(original)
		process.env = env
		fs.rmSync(root, { recursive: true, force: true })
	})
	process.env.SWEKIT_HOME = dir('config')
	process.env.CODEX_HOME = dir('codex')
	process.env.PATH = dir('tools')
	process.env.PRIVATE_TOKEN = 'SENTINEL'
	for (const name of ['tools', 'work', 'personal', 'config/profiles']) fs.mkdirSync(dir(name), { recursive: true })
	fs.writeFileSync(dir('config/profiles.yaml'), stringify({ [dir('work')]: 'work', [dir('personal')]: 'personal' }))
	fs.writeFileSync(dir('config/profiles/work.md'), 'PRIVATE-ROLE')
	const { start } = await import('../src/start.ts')
	const { managed } = await import('../src/install.ts')
	process.chdir(dir('work'))
	let calls = 0
	const blocked = () => { calls++; return 0 }
	const preview = () => {
		const summary = start(['--dry-run'], blocked)
		assert.ok(typeof summary === 'object')
		assert.doesNotMatch(JSON.stringify(summary), /plan-|PRIVATE-ROLE|SENTINEL|PRIVATE_TOKEN/)
		return summary
	}
	assert.equal(preview().executable, 'missing')
	assert.throws(() => start([], blocked), /Cannot find/)
	assert.throws(() => start(['--check'], blocked), /Cannot find/)
	assert.ok(!fs.existsSync(dir('config/sessions')))
	const binary = (name: string) => dir('tools/' + name + (process.platform === 'win32' ? '.exe' : ''))
	for (const host of ['claude', 'codex']) fs.writeFileSync(binary(host), 'fixture', { mode: 0o700 })
	const work = preview()
	assert.equal(work.executable, 'found')
	assert.equal(work.capabilities.promptFile, 'version-dependent')
	for (const capability of ['unknown', 'toString', '__proto__', 'resume', 'environment', 'promptFile'])
		assert.throws(() => start([], blocked, [capability]), /capability/)
	assert.throws(() => start(['--host', 'codex'], blocked), /Usage/)
	assert.equal(calls, 0)
	assert.deepEqual(start(['--check'], (host, args, file, child) => {
		assert.equal(host, work.assistant)
		assert.equal(file, binary(host))
		assert.deepEqual(args, ['--version'])
		assert.equal(child.PRIVATE_TOKEN, undefined)
		assert.equal(child.SWEKIT_SESSION_PROFILE, 'work')
		return 0
	}), work)
	assert.ok(!fs.existsSync(dir('config/sessions')))
	const cli = fileURLToPath(new URL('../src/cli.ts', import.meta.url))
	function rejectedPreview() {
		const result = spawnSync(process.execPath, [cli, 'start', '--dry-run'], { encoding: 'utf8' })
		assert.equal(result.status, 1)
		assert.doesNotMatch(result.stdout + result.stderr, /plan-|PRIVATE-ROLE|SENTINEL|PRIVATE_TOKEN/)
		assert.match(result.stderr, /blocked/i)
	}
	fs.mkdirSync(dir('config/hosts'))
	fs.symlinkSync(dir('tools'), dir('config/hosts/claude-work'), 'junction')
	rejectedPreview()
	const bindings = dir('config/profiles.yaml')
	const saved = fs.readFileSync(bindings)
	fs.writeFileSync(bindings, 'invalid: [')
	rejectedPreview()
	fs.writeFileSync(bindings, saved)
	process.chdir(dir('personal'))
	assert.equal(preview().managedRules, 'missing')
	assert.throws(() => start([], blocked), /Codex/)
	managed('setup', 'codex')
	const personal = preview()
	assert.equal(personal.managedRules, 'current')
	assert.equal(personal.capabilities.promptFile, 'unsupported')
	assert.equal(start([], (host, args, file, child) => {
		assert.equal(host, personal.assistant)
		assert.equal(file, binary(host))
		assert.deepEqual(args, [])
		assert.equal(child.SWEKIT_SESSION_PROFILE, 'personal')
		return 0
	}), 'Codex session ended.')
	assert.equal(calls, 0)
})
