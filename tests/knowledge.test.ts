import test from 'node:test'
import assert from 'node:assert/strict'
import os from 'node:os'
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { stringify } from 'yaml'
test('search allows only reviewed personal notebook paths and rejects dirty state', async (t) => {
	const cwd = process.cwd()
	const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'notes-')))
	t.after(() => {
		process.chdir(cwd)
		fs.rmSync(tmp, { recursive: true, force: true })
	})
	process.chdir(tmp)
	process.env.SWEKIT_HOME = tmp
	const { lookup } = await import('../src/knowledge.ts')
	assert.throws(() => lookup('debug'), /personal/)
	const folder = path.join(tmp, 'notes')
	const url = 'https://github.com/example/test.git'
	fs.mkdirSync(path.join(folder, 'lessons'), { recursive: true })
	fs.writeFileSync('profiles.yaml', stringify({ [tmp]: 'personal' }))
	fs.writeFileSync('notebook.txt', folder + '\n' + url)
	const git = (...args: string[]) => execFileSync('git', ['-C', folder, ...args])
	git('init', '-q', '-b', 'main')
	git('remote', 'add', 'origin', url)
	fs.writeFileSync('notes/lessons/example.md', 'Debug the missing input first')
	fs.writeFileSync('notes/other.md', 'debug excluded')
	git('add', '.')
	git('-c', 'user.name=test', '-c', 'user.email=test@example.invalid', 'commit', '-qm', 'fixture')
	assert.equal(lookup('debug').matches.length, 1)
	fs.appendFileSync('notes/lessons/example.md', 'edited')
	assert.throws(() => lookup('debug'), /Preserving/)
})
