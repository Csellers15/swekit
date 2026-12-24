import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { stringify } from 'yaml'

test('routes by ownership, preserves host settings and separates work rules', async (t) => {
	const previousPath = process.env.PATH
	t.after(() => { process.env.PATH = previousPath })
	const original = process.cwd()
	const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'route-')))
	const dir = (...names: string[]) => path.join(root, ...names)
	const home = dir('config')
	process.env.SWEKIT_HOME = home
	process.env.CODEX_HOME = dir('codex')
	t.after(() => {
		process.chdir(original)
		fs.rmSync(root, { recursive: true, force: true })
	})
	for (const name of ['config/profiles', 'personal', 'clients', 'work/app', 'work/private', 'other'])
		fs.mkdirSync(dir(name), { recursive: true })
	fs.writeFileSync(dir('config/profiles.yaml'), stringify({
		[dir('personal')]: 'personal', [dir('clients')]: 'personal',
		[dir('work')]: 'work', [dir('work/private')]: 'personal'
	}))
	const cli = fileURLToPath(new URL('../src/cli.ts', import.meta.url))
	function run(cwd: string, ...args: string[]) {
		return execFileSync(process.execPath, [cli, 'start', ...args], {
			cwd: dir(cwd), stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8'
		})
	}
	const preview = (cwd: string) => JSON.parse(run(cwd, '--dry-run'))
	assert.equal(preview('personal').assistant, 'codex')
	assert.equal(preview('clients').profile, 'personal')
	assert.throws(() => preview('other'), /restricted/)
	assert.throws(() => preview('work/private'), /restricted/)
	assert.throws(() => run('work', '--host', 'codex'), /Usage/)
	const rule = dir('config/profiles/work.md')
	fs.writeFileSync(rule, 'Synthetic review convention')
	fs.writeFileSync(dir('config/notebook.txt'), 'Never read this sentinel')
	const work = preview('work/app')
	assert.equal(work.assistant, 'claude')
	assert.equal(work.notebook, 'disabled')
	assert.equal(work.extraRules, true)
	assert.doesNotMatch(JSON.stringify(work), /Synthetic|sentinel/)
	assert.equal(preview('personal').extraRules, false)
	const { start, childEnvironment, executable } = await import('../src/start.ts')
	const { managed } = await import('../src/install.ts')
	process.chdir(dir('personal'))
	assert.throws(() => start([], () => 0), /Codex/)
	fs.mkdirSync(dir('tools'))
	fs.writeFileSync(dir('tools', process.platform === 'win32' ? 'codex.exe' : 'codex'), 'fake', { mode: 0o700 })
	process.env.PATH = dir('tools')
	managed('setup', 'codex')
	start([], (host, args) => {
		assert.equal(host, 'codex')
		assert.deepEqual(args, [])
		return 0
	})
	const { hash } = await import('../src/core.ts')
	const file = dir('codex/AGENTS.md')
	const updated = '# SWEKit 1.2.0\nUpdated shared rules\n'
	fs.writeFileSync(file, updated)
	fs.writeFileSync(dir('config/managed', hash(file), 'state.json'), JSON.stringify({ digest: hash(updated) }))
	assert.equal(start([], () => 0), 'Codex session ended.')
	fs.appendFileSync(file, 'unmanaged')
	assert.throws(() => start([], () => 0), /edited/)
	process.chdir(dir('work/app'))
	const secrets = { CODEX_HOME: 'personal', OPENAI_API_KEY: 'dummy', ANTHROPIC_API_KEY: 'dummy',
		CLAUDE_CONFIG_DIR: 'personal', GH_TOKEN: 'dummy', PATH: 'test' }
	const env = childEnvironment('claude', secrets)
	assert.equal(env.CLAUDE_CONFIG_DIR, dir('config/hosts/claude-work'))
	assert.equal(env.OPENAI_API_KEY ?? env.ANTHROPIC_API_KEY ?? env.CODEX_HOME ?? env.GH_TOKEN, undefined)
	assert.equal(childEnvironment('codex', secrets).CLAUDE_CONFIG_DIR, undefined)
	const name = process.platform === 'win32' ? 'claude.exe' : 'claude'
	fs.mkdirSync(dir('work/bin'))
	fs.writeFileSync(dir('work/bin', name), 'fake', { mode: 0o700 })
	assert.throws(() => executable('claude', dir('work/bin')), /Cannot find/)
	fs.writeFileSync(dir('tools', name), 'fake', { mode: 0o700 })
	assert.equal(executable('claude', dir('tools')), dir('tools', name))
	let temp = ''
	assert.throws(() => start([], (host, args) => {
		assert.equal(host, 'claude')
		assert.equal(args[0], '--append-system-prompt-file')
		temp = args[1]
		const contents = fs.readFileSync(temp, 'utf8')
		assert.match(contents, /# SWEKit/)
		assert.match(contents, /Synthetic review convention/)
		assert.doesNotMatch(contents, /sentinel/)
		throw Error('synthetic failure')
	}), /synthetic failure/)
	assert.ok(temp && !fs.existsSync(temp))
	assert.deepEqual(fs.readdirSync(process.cwd()), [])
	fs.mkdirSync('.ai')
	fs.writeFileSync('.ai/project.yaml', stringify({
		type: 'cli', maturity: 'prototype', visibility: 'private', ownership: 'personal'
	}))
	assert.throws(() => preview('work/app'), /ownership/)
})
