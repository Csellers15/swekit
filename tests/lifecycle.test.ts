import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { execFileSync } from 'node:child_process'
import { stringify } from 'yaml'

test('rollback, edited instructions, profile isolation, task history and budgets', async (t) => {
	const before = process.cwd()
	const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'swekit-life-')))
	t.after(() => {
		process.chdir(before)
		fs.rmSync(dir, { recursive: true, force: true })
	})
	process.env.SWEKIT_HOME = path.join(dir, 'state')
	const { managed, render } = await import('../src/install.ts')
	const { profile, home } = await import('../src/core.ts')
	const { task, budget, checks } = await import('../src/tasks.ts')
	const dest = path.join(dir, 'INSTRUCTIONS.md')
	managed('setup', 'generic', dir)
	managed('setup', 'generic', dir, 'changed')
	managed('rollback', 'generic', dir)
	assert.equal(fs.readFileSync(dest, 'utf8'), render('generic'))
	fs.appendFileSync(dest, 'edited')
	for (const a of ['setup', 'remove', 'rollback'])
		assert.throws(() => managed(a, 'generic', dir), /preserved/)
	const repo = path.join(dir, 'repo')
	fs.mkdirSync(repo)
	assert.equal(profile(repo), 'restricted')
	fs.writeFileSync(path.join(home, 'profiles.yaml'), stringify({ [dir]: 'personal', [repo]: 'work' }))
	assert.equal(profile(repo), 'restricted')
	assert.equal(profile(dir), 'personal')
	process.chdir(repo)
	const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' }).trim()
	git('init', '-q', '-b', 'main')
	git(
		'-c',
		'user.name=test',
		'-c',
		'user.email=test@example.invalid',
		'commit',
		'--allow-empty',
		'-qm',
		'initial'
	)
	fs.mkdirSync('.ai/evidence', { recursive: true })
	fs.writeFileSync(path.join(home, 'profiles.yaml'), stringify({ [dir]: 'personal' }))
	fs.writeFileSync(
		'.ai/project.yaml',
		stringify({ type: 'cli', maturity: 'personal', ownership: 'work', visibility: 'private' })
	)
	assert.equal(profile(repo), 'restricted')
	const { notebook } = await import('../src/sync.ts')
	assert.throws(() => notebook(), /unambiguous personal/)
	fs.appendFileSync('.git/info/exclude', '\n.ai/\n')
	task('A', 'BACKLOG', 'first', 'low')
	task('B', 'BACKLOG', 'second', 'standard', 'A')
	assert.throws(() => task('B', 'READY', 'dependency'), /incomplete/)
	for (const s of ['READY', 'ACTIVE', 'VERIFYING']) task('A', s, 'step')
	assert.throws(() => task('A', 'COMPLETE', 'missing evidence'))
	const data = {
		event: 'DELIVERY',
		id: 'A',
		risk: 'low',
		revision: git('rev-parse', 'HEAD'),
		checks: Object.fromEntries(checks.map((k) => [k, { status: 'pass', detail: 'Verified the isolated fixture for ' + k }]))
	}
	fs.writeFileSync('.ai/evidence/A.json', JSON.stringify(data))
	assert.equal(task('A', 'COMPLETE', 'verified').history.length, 5)
	task('B', 'READY', 'ok')
	task('A', 'REWORK', 'new evidence')
	assert.throws(() => task('B', 'ACTIVE', 'dependency'), /incomplete/)
	budget('local', 'main', 'standard')
	assert.throws(() => budget('local', 'main', 'standard'))
	budget('local', 'main', 'standard', 'logic changed')
	assert.throws(() => budget('local', 'main', 'standard', 'again'))
})
