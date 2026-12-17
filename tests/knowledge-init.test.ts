import test from 'node:test'
import assert from 'node:assert/strict'
import os from 'node:os'
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { stringify } from 'yaml'
import { fileURLToPath } from 'node:url'

test('knowledge init previews, verifies privacy and preserves existing settings', async (t) => {
	const cwd = process.cwd()
	const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'init-notes-')))
	t.after(() => {
		process.chdir(cwd)
		fs.rmSync(tmp, { recursive: true, force: true })
	})
	process.chdir(tmp)
	process.env.SWEKIT_HOME = path.join(tmp, 'config')
	const cli = fileURLToPath(new URL('../src/cli.ts', import.meta.url))
	const run = (...args: string[]) => execFileSync(process.execPath, [cli, 'knowledge', 'init', ...args], {
		encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']
	})
	assert.match(run(), /private GitHub/)
	const { initNotebook, notebook } = await import('../src/sync.ts')
	const folder = path.join(tmp, 'private notes')
	const file = path.join(process.env.SWEKIT_HOME, 'notebook.txt')
	fs.mkdirSync(folder)
	fs.mkdirSync(process.env.SWEKIT_HOME)
	const git = (...args: string[]) => execFileSync('git', ['-C', folder, ...args])
	git('init', '-q', '-b', 'main')
	git('-c', 'user.name=test', '-c', 'user.email=test@example.invalid', 'commit', '--allow-empty', '-qm', 'fixture')
	const url = 'https://github.com/example/notes.git'
	git('remote', 'add', 'origin', url)
	const apply = () => initNotebook(folder, true, (repo) => {
		assert.equal(repo, 'example/notes')
		return 'private'
	})
	assert.throws(apply, /personal/)
	const profiles = path.join(process.env.SWEKIT_HOME, 'profiles.yaml')
	fs.writeFileSync(profiles, stringify({ [tmp]: 'personal', [folder]: 'work' }))
	assert.throws(apply, /personal/)
	fs.writeFileSync(profiles, stringify({ [tmp]: 'personal' }))
	git('remote', 'set-url', '--push', 'origin', 'https://github.com/example/other.git')
	assert.throws(apply, /push remote/)
	git('config', '--unset', 'remote.origin.pushurl')
	assert.throws(() => initNotebook(folder, true, () => {
		git('remote', 'set-url', '--push', 'origin', 'https://github.com/example/other.git')
		return 'private'
	}), /push remote/)
	git('config', '--unset', 'remote.origin.pushurl')
	fs.mkdirSync(path.join(tmp, '.git'))
	assert.throws(apply, /outside/)
	fs.rmdirSync(path.join(tmp, '.git'))
	assert.match(run(folder), /Preview/)
	assert.throws(() => run(folder, '--force'))
	assert.throws(() => initNotebook(folder, true, () => 'public'), /private/)
	assert.throws(() => initNotebook(folder, true, () => { throw Error('offline') }), /offline/)
	git('remote', 'set-url', 'origin', 'https://example.invalid/notes.git')
	assert.throws(apply, /remote/)
	git('remote', 'set-url', 'origin', url)
	fs.writeFileSync(path.join(folder, 'pending'), 'draft')
	assert.throws(apply, /Preserving/)
	fs.unlinkSync(path.join(folder, 'pending'))
	assert.ok(!fs.existsSync(file) && !fs.existsSync(file + '.lock'))
	apply()
	assert.equal(fs.readFileSync(file, 'utf8'), folder + '\n' + url + '\n')
	assert.equal(notebook(), git('rev-parse', 'HEAD').toString().trim())
	fs.writeFileSync(file, 'existing settings')
	assert.throws(apply, /already/)
	assert.equal(fs.readFileSync(file, 'utf8'), 'existing settings')
})
