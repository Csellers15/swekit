import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { stringify } from 'yaml'

test('only the named personal subtree can override a work binding', async (t) => {
	const before = process.cwd()
	const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'nested-profile-')))
	const dir = (...parts: string[]) => path.join(root, ...parts)
	const home = dir('config')
	process.env.SWEKIT_HOME = home
	process.env.CODEX_HOME = dir('codex')
	t.after(() => {
		process.chdir(before)
		fs.rmSync(root, { recursive: true, force: true })
	})
	const work = dir('projects')
	const personal = dir('projects', 'individual')
	const project = path.join(personal, 'app')
	const sibling = personal + '-other'
	const notes = dir('notes')
	for (const folder of [home, project, sibling, notes]) fs.mkdirSync(folder, { recursive: true })
	const change = (bindings: object) => fs.writeFileSync(path.join(home, 'profiles.yaml'), stringify(bindings))
	const approved = { profile: 'personal', overrideWorkRoot: work }
	const bindings = { [personal]: approved, [work]: 'work', [notes]: 'personal' }
	const { profile } = await import('../src/core.ts')
	const { start, executable, childEnvironment } = await import('../src/start.ts')
	function previewHost() {
		const plan = start(['--dry-run'])
		assert.ok(typeof plan === 'object')
		return plan.assistant
	}
	const { settings, startup } = await import('../src/options.ts')
	const { notebook, initNotebook } = await import('../src/sync.ts')
	const { lookup } = await import('../src/knowledge.ts')
	change({ ...bindings, [personal]: 'personal' })
	assert.equal(profile(project), 'restricted')
	change(bindings)
	assert.equal(profile(work), 'work')
	process.chdir(work)
	assert.throws(previewHost, /mixed/i)
	process.chdir(root)
	assert.equal(profile(sibling), 'work')
	assert.equal(profile(personal), 'personal')
	assert.equal(profile(project), 'personal')
	process.chdir(project)
	assert.equal(settings().options.autoCommit, true)
	assert.equal(previewHost(), 'codex')
	const binary = path.join(project, process.platform === 'win32' ? 'codex.exe' : 'codex')
	fs.writeFileSync(binary, 'fixture', { mode: 0o700 })
	assert.throws(() => executable('codex', project), /Cannot find/)
	for (const invalid of [
		{ [personal]: approved },
		{ ...bindings, [work]: 'client' },
		{ ...bindings, [personal]: { ...approved, overrideWorkRoot: root } },
		{ ...bindings, [root]: 'work' },
		{ ...bindings, [project]: 'personal' },
		{ ...bindings, [project]: 'work' },
		{ ...bindings, [personal + path.sep]: 'work' },
		{ [work]: 'work', [work + path.sep]: approved }
	]) {
		change(invalid)
		assert.equal(profile(project), 'restricted')
		assert.throws(() => start(['--dry-run']), /restricted/)
		assert.throws(() => lookup('fixture'), /personal/)
	}
	change({ [work]: 'work', [personal]: 'personal', [notes]: 'personal' })
	assert.equal(settings().options.autoPush, false)
	assert.throws(() => initNotebook(notes, true, () => 'private'), /personal/)
	assert.equal((await startup()).update, 'Skipped outside personal workspace')
	change({ ...bindings, [personal]: { ...approved, extra: true } })
	assert.throws(() => profile(project), /additional properties/)
	change(bindings)
	const repository = (...args: string[]) => execFileSync('git', ['-C', sibling, ...args])
	repository('init', '-q', '-b', 'main')
	repository('-c', 'user.name=test', '-c', 'user.email=test@example.invalid', 'commit', '--allow-empty', '-qm', 'base')
	const local = path.join(work, 'local')
	repository('worktree', 'add', '--detach', '-q', local)
	assert.equal(profile(local), 'work')
	const reverse = path.join(work, 'reverse')
	const fromPersonal = (...args: string[]) => execFileSync('git', ['-C', project, ...args])
	fromPersonal('init', '-q', '-b', 'main')
	fromPersonal('-c', 'user.name=test', '-c', 'user.email=test@example.invalid', 'commit', '--allow-empty', '-qm', 'base')
	fromPersonal('worktree', 'add', '--detach', '-q', reverse)
	assert.equal(profile(reverse), 'restricted')
	process.chdir(reverse)
	assert.throws(previewHost, /restricted/)
	const { instructions } = await import('../src/instructions.ts')
	assert.throws(() => instructions(['compose', 'claude', '--dry-run']), /blocked/)
	process.chdir(project)
	const linked = path.join(personal, 'linked')
	repository('worktree', 'add', '--detach', '-q', linked)
	assert.equal(profile(linked), 'restricted')
	change({ [work]: 'work', [linked]: approved })
	assert.equal(profile(linked), 'restricted')
	change(bindings)
	fs.mkdirSync(path.join(work, '.git'))
	assert.equal(profile(project), 'restricted')
	fs.rmdirSync(path.join(work, '.git'))
	fs.mkdirSync('.ai')
	fs.writeFileSync('.ai/project.yaml', stringify({
		type: 'cli', maturity: 'prototype', visibility: 'private', ownership: 'work'
	}))
	assert.equal(profile(project), 'restricted')
	assert.throws(() => notebook(), /personal/)
	fs.unlinkSync('.ai/project.yaml')
	const { tools } = await import('../src/tools.ts')
	tools.init('cli')
	assert.match(fs.readFileSync('.ai/project.yaml', 'utf8'), /ownership: personal/)
	const link = dir('alias')
	fs.symlinkSync(personal, link, 'junction')
	change({ [work]: 'work', [link]: approved })
	assert.equal(profile(project), 'restricted')
	change(bindings)
	const git = (...args: string[]) => execFileSync('git', ['-C', notes, ...args])
	git('init', '-q', '-b', 'main')
	git('remote', 'add', 'origin', 'https://github.com/example/notes.git')
	fs.mkdirSync(path.join(notes, 'lessons'))
	fs.writeFileSync(path.join(notes, 'lessons/example.md'), 'Synthetic fixture')
	git('add', '.')
	git('-c', 'user.name=test', '-c', 'user.email=test@example.invalid', 'commit', '-qm', 'fixture')
	initNotebook(notes, true, () => 'private')
	assert.equal(lookup('fixture').matches.length, 1)
	// A command spawned by a work assistant can change directories into the child.
	const cli = fileURLToPath(new URL('../src/cli.ts', import.meta.url))
	const workEnv = childEnvironment('claude', process.env)
	const personalEnv = childEnvironment('codex', process.env)
	const run = (env: NodeJS.ProcessEnv, cwd: string, ...args: string[]) =>
		execFileSync(process.execPath, [cli, ...args], {
			env, cwd, stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8'
		}).trim()
	assert.equal(run(workEnv, project, 'profile'), 'restricted')
	assert.throws(() => run(workEnv, project, 'lookup', 'fixture'), /unambiguous personal/)
	assert.equal(run(personalEnv, sibling, 'profile'), 'restricted')
	assert.equal(run(workEnv, sibling, 'profile'), 'work')
	assert.equal(run(personalEnv, project, 'profile'), 'personal')
	for (const key of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_COMMON_DIR']) {
		const redirected = { ...personalEnv, [key]: path.join(sibling, '.git') }
		assert.equal(run(redirected, project, 'profile'), 'restricted')
		assert.throws(() => run(redirected, project, 'lookup', 'fixture'), /unambiguous personal/)
	}
	assert.equal(run({ ...personalEnv, SWEKIT_SESSION_PROFILE: 'invalid' }, project, 'profile'), 'restricted')
	change({ ...bindings, [notes]: 'work' })
	assert.throws(() => lookup('fixture'), /personal binding/)
	change(bindings)
	change({ ...bindings, [personal]: 'personal' })
	assert.throws(() => lookup('fixture'), /personal/)
	assert.throws(() => notebook('status'), /personal/)
	change(bindings)
	process.chdir(sibling)
	assert.throws(() => tools.init('cli'), /Shared or unknown/)
	assert.equal(settings().options.autoCommit, false)
	tools.init('cli', '--approved')
	assert.match(fs.readFileSync('.ai/project.yaml', 'utf8'), /ownership: work/)
	assert.equal(previewHost(), 'claude')
	assert.throws(() => initNotebook(notes, true, () => 'private'), /personal/)
	assert.throws(() => notebook('sync'), /personal/)
	assert.throws(() => lookup('fixture'), /personal/)
	assert.equal((await startup()).update, 'Skipped outside personal workspace')
	const hook = fileURLToPath(new URL('../src/session.ts', import.meta.url))
	assert.equal(execFileSync(process.execPath, [hook], {
		input: JSON.stringify({ hook_event_name: 'SessionStart', cwd: sibling }), encoding: 'utf8'
	}), '')
})
