import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { stringify } from 'yaml'

test('trusted launch settings, arguments, supplementary roots and private session identity', async (t) => {
	const cwd = process.cwd()
	const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'launch-')))
	const p = (s: string) => path.join(root, s)
	t.after(() => {
		process.chdir(cwd)
		fs.rmSync(root, { recursive: true, force: true })
	})
	for (const name of ['state/profiles', 'bin', 'tools', 'native', 'work/app', 'work/other Ω', 'personal', 'roles'])
		fs.mkdirSync(p(name), { recursive: true })
	process.chdir(p('work/app'))
	process.env = { CODEX_HOME: p('native'), SWEKIT_HOME: p('state'), PATH: p('bin'), CLAUDE_CONFIG_DIR: p('native'),
		ORCH_ID: 'private-id', ORCH_TOKEN: 'private-token', ORCH_UNUSED: 'private-unused', TERM: 'xterm' }
	const { start } = await import('../src/start.ts')
	const { hash } = await import('../src/core.ts')
	const binary = process.platform === 'win32' ? 'claude.exe' : 'claude'
	fs.writeFileSync(p('bin/' + binary), 'trusted', { mode: 0o700 })
	fs.writeFileSync(p('tools/' + binary), 'wrong', { mode: 0o700 })
	fs.writeFileSync(p('native/settings.json'), 'untouched')
	fs.writeFileSync(p('state/profiles.yaml'), stringify({ [p('work')]: 'work', [p('personal')]: 'personal' }))
	const config = (launch: object) => fs.writeFileSync(p('state/profiles/work.yaml'), stringify({ launch }))
	const policy = { host: 'inherit', executableSha256: hash('trusted'), models: ['opus'], directories: [p('work/other Ω')],
		required: ['ORCH_ID'], credentials: ['ORCH_TOKEN'], tools: [p('tools')] }
	config(policy)
	let calls = 0
	const deny = (...args: string[]) => {
		assert.throws(() => start(args, () => { calls++; return 0 }))
		assert.equal(calls, 0)
	}
	start(['--', '--model=opus', '--add-dir', p('work/other Ω')], (host, args, file, env) => {
		assert.equal(host, 'claude')
		assert.equal(file, p('bin/' + binary))
		assert.deepEqual(args.slice(2), ['--model', 'opus', '--add-dir', p('work/other Ω')])
		assert.equal(env.CLAUDE_CONFIG_DIR, p('native'))
		assert.equal(env.ORCH_ID, 'private-id')
		assert.equal(env.ORCH_TOKEN, 'private-token')
		assert.equal(env.ORCH_UNUSED, undefined)
		assert.equal(env.TERM, 'xterm')
		assert.ok(env.PATH?.endsWith(p('tools')))
		return 0
	})
	assert.equal(fs.readFileSync(p('native/settings.json'), 'utf8'), 'untouched')
	for (const flags of [['--model', 'opus', '--model=opus'], ['--model', 'opus;echo'], ['--', 'prompt'],
		['resume'], ['-m', 'opus'], ['--settings', '{}'], ['--add-dir', p('personal')], ['--add-dir', p('work')],
		['--dangerously-skip-permissions'], ['--continue'], ['--fork-session']]) deny('--', ...flags)
	for (const bad of [{ required: ['PATH'] }, { required: ['ORCH_MISSING'] }, { credentials: ['ANTHROPIC_API_KEY'] },
		{ tools: [p('work')] }, { executableSha256: hash('older') }]) {
		config({ ...policy, ...bad })
		deny('--', '--model', 'opus')
	}
	config({ credentials: ['ORCH_TOKEN'] })
	deny()
	deny('--check')
	config(policy)
	fs.mkdirSync(p('native/.git'))
	deny()
	fs.rmdirSync(p('native/.git'))
	start(['--check'], (_, args, __, env) => {
		assert.deepEqual(args, ['--version'])
		assert.equal(env.ORCH_TOKEN, undefined)
		return 0
	})
	process.env.ANTHROPIC_API_KEY = 'fixture'
	deny()
	delete process.env.ANTHROPIC_API_KEY
	const settings = JSON.stringify({ permissions: { deny: ['Bash', 'Write'] } })
	const role = p('roles/review.json')
	fs.writeFileSync(role, settings)
	config({ ...policy, settings: { file: role, sha256: hash(settings) } })
	start(['--', '--settings', role], (_, args) => {
		assert.deepEqual(args.slice(2), ['--settings', settings])
		return 0
	})
	fs.writeFileSync(role, '{}')
	deny('--', '--settings', role)
	for (const unsafe of ['{"hooks":{}}', '{"permissions":{"allow":["Bash"]}}', '{"permissions":{"deny":["Edit"],"deny":["Read"]}}']) {
		fs.writeFileSync(role, unsafe)
		config({ ...policy, settings: { file: role, sha256: hash(unsafe) } })
		deny('--', '--settings', role)
	}
	config(policy)
	const preview = JSON.stringify(start(['--dry-run', '--', '--model', 'opus']))
	assert.doesNotMatch(preview, /private-|opus|ORCH_|launch-/)
	assert.match(preview, /inherit/)
	fs.mkdirSync(p('state/hosts/claude-work'), { recursive: true })
	config({ ...policy, host: 'default', sessions: true })
	let id = ''
	start(['--new-session', 'review'], (_, args) => {
		assert.equal(args[2], '--session-id')
		deny('--new-session', 'review')
		id = args[3]
		assert.match(id, /^[a-f0-9-]{36}$/)
		return 0
	})
	start(['--resume', 'review'], (_, args) => {
		assert.deepEqual(args.slice(2), ['--resume', id])
		return 0
	})
	process.env.ORCH_ID = 'another-worker'
	deny('--resume', 'review')
	process.env.ORCH_ID = 'private-id'
	const records = p('state/sessions/bindings')
	fs.copyFileSync(path.join(records, hash('review') + '.json'), path.join(records, hash('copy') + '.json'))
	deny('--resume', 'copy')
	deny('--resume', id)
	deny('--resume', 'other')
	deny('--new-session', 'review')
	process.chdir(p('work/other Ω'))
	deny('--resume', 'review')
	process.chdir(p('work/app'))
	fs.writeFileSync(p('state/profiles/work.md'), 'changed')
	deny('--resume', 'review')
	fs.unlinkSync(p('state/profiles/work.md'))
	config({ ...policy, sessions: true })
	deny('--resume', 'review')
	config(policy)
	process.env.GIT_DIR = p('personal')
	deny('--', '--add-dir', p('work/other Ω'))
	delete process.env.GIT_DIR
	const link = p('work/alias')
	fs.symlinkSync(p('personal'), link, 'junction')
	config({ ...policy, directories: [link] })
	deny('--', '--add-dir', link)
	config(policy)
	fs.mkdirSync(p('work/other Ω/.ai'))
	fs.writeFileSync(p('work/other Ω/.ai/project.yaml'), 'type: cli\nownership: personal\nmaturity: prototype\nvisibility: private\n')
	deny('--', '--add-dir', p('work/other Ω'))
	process.chdir(p('personal'))
	const codex = process.platform === 'win32' ? 'codex.exe' : 'codex'
	fs.writeFileSync(p('bin/' + codex), 'trusted', { mode: 0o700 })
	const { managed } = await import('../src/install.ts')
	assert.equal((await import('../src/install.ts')).target('codex'), p('native/AGENTS.md'))
	managed('setup', 'codex')
	fs.writeFileSync(p('state/profiles/personal.yaml'), stringify({
		launch: { host: 'inherit', models: ['example'], executableSha256: hash('trusted') }
	}))
	start(['--', '-m', 'example'], (_, args) => {
		assert.deepEqual(args, ['--model', 'example'])
		return 0
	})
	deny('--', '-m', 'example', '--model=example')
	process.env.CODEX_HOME = p('work')
	deny('--dry-run')
})
