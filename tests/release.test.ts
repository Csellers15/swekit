import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { execFileSync } from 'node:child_process'
import { stringify } from 'yaml'

test('approved stable upgrade refreshes managed skills, preserves user edits and works offline', async (t) => {
	const original = globalThis.fetch
	const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'stable-')))
	const cwd = process.cwd()
	t.after(() => {
		globalThis.fetch = original
		process.chdir(cwd)
		fs.rmSync(dir, { recursive: true, force: true })
	})
	process.env.SWEKIT_HOME = path.join(dir, 'state')
	process.env.CODEX_HOME = path.join(dir, 'codex')
	process.env.USERPROFILE = dir
	process.env.HOME = dir
	assert.equal(os.homedir(), dir)
	const { managed, target, render } = await import('../src/install.ts')
	const { hash, home, save, read } = await import('../src/core.ts')
	const { native } = await import('../src/native.ts')
	const { sync, bundle } = await import('../src/sync.ts')
	const { startup } = await import('../src/options.ts')
	const file = target('codex')
	const data = JSON.parse(bundle())
	const name = 'swekit-debug'
	const skill = path.join(dir, '.agents', 'skills', name, 'SKILL.md')
	native('codex', 'install', '--apply')
	const prior = render('codex')
	const previous = prior.replace(/^# SWEKit .+/, '# SWEKit 0.1.0')
	managed('setup', 'codex', undefined, previous)
	managed('setup', 'codex')
	const next = '99.0.0'
	data.version = next
	data.files.codex = prior.replace(/^# SWEKit .+/, '# SWEKit ' + next)
	data.skills[name] += '\nNew version\n'
	const body = JSON.stringify(data)
	const url = 'https://github.com/Csellers15/swekit/releases/download/v99.0.0/instructions.json'
	const asset = {
		name: 'instructions.json',
		size: Buffer.byteLength(body),
		digest: 'sha256:' + hash(body),
		browser_download_url: url
	}
	const release = { tag_name: 'v99.0.0', assets: [asset] }
	globalThis.fetch = async (input) => new Response(String(input) === url ? body : JSON.stringify(release))
	assert.equal(await sync('codex'), data.files.codex)
	assert.equal(read(file), prior)
	const originalSkill = read(skill)
	fs.appendFileSync(skill, 'local changes')
	await assert.rejects(sync('codex', '--apply'), /edited/)
	assert.equal(read(file), prior)
	assert.equal(
		JSON.parse(read(path.join(home, 'managed', hash(file), 'state.json'))).previous,
		hash(previous)
	)
	assert.ok(read(skill).endsWith('local changes'))
	fs.writeFileSync(skill, originalSkill)
	await sync('codex', '--apply')
	assert.equal(read(file), data.files.codex)
	assert.equal(read(skill), data.skills[name])
	native('codex', 'rollback', '--apply')
	assert.equal(read(skill), originalSkill)
	await sync('codex', '--apply')
	assert.equal(read(skill), data.skills[name])
	assert.equal(await sync('codex', '--apply'), 'Already current')
	save(path.join(home, 'profiles.yaml'), stringify({ [dir]: 'personal' }))
	process.chdir(dir)
	globalThis.fetch = async () => {
		throw Error('offline')
	}
	assert.match(String((await startup()).update), /No update/)
	assert.equal(read(file), data.files.codex)
	const input = JSON.stringify({ hook_event_name: 'SessionStart', cwd })
	assert.equal(
		execFileSync(process.execPath, [path.join(cwd, 'src/session.ts')], { input, encoding: 'utf8' }),
		''
	)
})
