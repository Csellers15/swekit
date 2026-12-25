import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { stringify } from 'yaml'

test('separate profile notebooks, read-only sources and offline knowledge workflows', async (t) => {
	const before = process.cwd()
	const temp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'notebooks-')))
	t.after(() => {
		process.chdir(before)
		fs.rmSync(temp, { recursive: true, force: true })
	})
	const p = (name: string) => path.join(temp, name)
	process.env.SWEKIT_HOME = p('state')
	fs.mkdirSync(p('state'))
	const bindings = { [p('personal')]: 'personal', [p('work')]: 'work', [p('client')]: 'client' }
	fs.writeFileSync(p('state/profiles.yaml'), stringify(bindings))
	const git = (name: string, ...args: string[]) => execFileSync('git', ['-C', p(name),
		'-c', 'user.name=test', '-c', 'user.email=test@example.invalid', ...args], { encoding: 'utf8' }).trim()
	const url = (slug: string) => 'https://github.com/example/' + slug + '.git'
	function repo(name: string, slug: string) {
		fs.mkdirSync(p(name + '/lessons'), { recursive: true })
		git(name, 'init', '-q', '-b', 'main')
		git(name, 'remote', 'add', 'origin', url(slug))
		fs.writeFileSync(p(name + '/lessons/test.md'), 'Example ' + slug)
		git(name, 'add', '.')
		git(name, 'commit', '-qm', 'fixture')
	}
	for (const owner of ['personal', 'work']) {
		repo(owner + '/app', owner + '-project')
		repo(owner + '/notes', owner + '-notes')
	}
	repo('work/reference', 'reference')
	fs.mkdirSync(p('client'))
	const { initNotebook, notebook } = await import('../src/sync.ts')
	const { lookup } = await import('../src/knowledge.ts')
	const connect = (name: string) => initNotebook(p(name), true, () => 'private')
	process.chdir(p('personal/app'))
	connect('personal/notes')
	assert.equal(lookup('example').matches[0].excerpt, 'Example personal-notes')
	process.chdir(p('work/app'))
	assert.throws(() => lookup('example'))
	assert.throws(() => connect('personal/notes'))
	git('work/notes', 'remote', 'set-url', 'origin', url('personal-notes'))
	assert.throws(() => connect('work/notes'))
	git('work/notes', 'remote', 'set-url', 'origin', url('work-notes'))
	connect('work/notes')
	assert.equal(notebook(), git('work/notes', 'rev-parse', 'HEAD'))
	assert.equal(lookup('example').matches[0].excerpt, 'Example work-notes')
	for (const name of ['personal', 'work']) {
		const sibling = name + '/linked'
		const target = name === 'personal' ? 'work' : 'personal'
		git(name + '/notes', 'worktree', 'add', '-q', '-b', 'notes-copy', p(name + '/linked-notes'))
		process.chdir(p(name + '/linked-notes'))
		assert.throws(() => notebook(), /source|notebook/i)
		git(name + '/app', 'worktree', 'add', '-q', '-b', 'feature', p(sibling))
		process.chdir(p(sibling))
		assert.equal(notebook(), git(name + '/notes', 'rev-parse', 'HEAD'))
		assert.equal(lookup('example').matches[0].excerpt, 'Example ' + name + '-notes')
		const { records } = await import('../src/records.ts')
		assert.deepEqual(records(['lesson', 'list']), [])
		const dot = p(sibling + '/.git')
		const meta = fs.readFileSync(dot, 'utf8').trim().slice(8)
		const pointer = path.join(meta, 'gitdir')
		const saved = fs.readFileSync(pointer)
		fs.writeFileSync(pointer, p(target + '/app/.git'))
		assert.throws(() => notebook('sync'))
		fs.writeFileSync(pointer, saved)
		process.env.SWEKIT_SESSION_PROFILE = target
		assert.throws(() => lookup('example'))
		delete process.env.SWEKIT_SESSION_PROFILE
		process.env.GIT_COMMON_DIR = p(target + '/app/.git')
		assert.throws(() => notebook())
		delete process.env.GIT_COMMON_DIR
		const metadata = p(name + '/app/.ai/project.yaml')
		fs.mkdirSync(path.dirname(metadata), { recursive: true })
		fs.writeFileSync(metadata, stringify({ ownership: target, type: 'cli', maturity: 'personal', visibility: 'private' }))
		assert.throws(() => notebook())
		fs.unlinkSync(metadata)
		// A real submodule also uses a .git file, but is not a registered worktree.
		git(name + '/app', '-c', 'protocol.file.allow=always', 'submodule', 'add', '-q',
			p(target + '/app'), 'dependency')
		process.chdir(p(name + '/app/dependency'))
		assert.ok(fs.statSync('.git').isFile())
		assert.throws(() => notebook(), /Git context|unambiguous/)
		assert.throws(() => notebook('sync'), /Git context|unambiguous/)
		assert.throws(() => lookup('example'))
		assert.throws(() => records(['lesson', 'list']))
		const crossed = target + '/crossed'
		git(name + '/app', 'worktree', 'add', '-q', '--detach', p(crossed))
		process.chdir(p(crossed))
		const { startup } = await import('../src/options.ts')
		assert.equal((await startup()).update, 'Skipped outside personal workspace')
		assert.throws(() => notebook())
		assert.throws(() => lookup('example'))
		assert.throws(() => records(['lesson', 'list']))
	}
	process.chdir(p('work/app'))
	const refs = p('state/sources-work.yaml')
	const ref = { name: 'reference', folder: p('work/reference'), origin: url('reference') }
	const write = (list: object[]) => fs.writeFileSync(refs, stringify(list))
	write([ref])
	assert.deepEqual(lookup('example').matches.map((m) => m.source), ['primary', 'reference'])
	assert.equal(git('work/reference', 'status', '--porcelain'), '')
	const original = git('work/reference', 'rev-parse', 'HEAD:lessons/test.md')
	fs.writeFileSync(p('replacement'), 'Example replaced')
	const other = git('work/reference', 'hash-object', '-w', p('replacement'))
	git('work/reference', 'replace', original, other)
	assert.equal(lookup('example').matches[1].excerpt, 'Example reference')
	git('work/reference', 'config', 'remote.origin.promisor', 'true')
	assert.deepEqual(lookup('example').unavailable, ['reference'])
	git('work/reference', 'config', '--unset', 'remote.origin.promisor')
	write([{ ...ref, folder: p('work/notes') }])
	assert.throws(() => notebook())
	write([{ ...ref, folder: p('work/notes/child') }])
	assert.throws(() => notebook())
	write([ref])
	fs.appendFileSync(p('work/reference/lessons/test.md'), ' uncommitted')
	assert.equal(lookup('example').matches[1].excerpt, 'Example reference')
	write([ref, ref])
	assert.throws(() => lookup('example'))
	write([{ ...ref, mode: 'write' }])
	assert.throws(() => lookup('example'))
	write([{ ...ref, folder: p('personal/notes'), origin: url('personal-notes') }])
	assert.throws(() => lookup('example'))
	write([{ ...ref, folder: p('work/missing') }])
	assert.deepEqual(lookup('example').unavailable, ['reference'])
	write([ref])
	process.env.SWEKIT_SESSION_PROFILE = 'personal'
	assert.throws(() => notebook('sync'))
	assert.throws(() => lookup('example'))
	delete process.env.SWEKIT_SESSION_PROFILE
	process.chdir(p('client'))
	assert.throws(() => lookup('example'))
	process.chdir(p('personal/app'))
	assert.equal(lookup('example').matches.length, 1)
	process.chdir(p('work/app'))
	fs.appendFileSync(p('work/notes/lessons/test.md'), 'private edit')
	assert.throws(() => notebook('sync'), /Preserving/)
	assert.throws(() => lookup('example'), /Preserving/)
})
