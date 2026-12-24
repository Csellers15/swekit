import test from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import fs from 'node:fs'
import os from 'node:os'
import { execFileSync } from 'node:child_process'

test('release guards in isolated home and linked worktrees', async (t) => {
	const before = process.cwd()
	const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'release-')))
	t.after(() => {
		process.chdir(before)
		fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 })
	})
	process.env.SWEKIT_HOME = path.join(dir, 'state')
	const { managed, render, target } = await import('../src/install.ts')
	const { native } = await import('../src/native.ts')
	const { settings } = await import('../src/options.ts')
	const { hash, home, save } = await import('../src/core.ts')
	const { task, checks } = await import('../src/tasks.ts')
	const { scan } = await import('../src/privacy.ts')
	const { dispatch } = await import('../src/dispatch.ts')
	const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' }).trim()
	git('init', '-q', '-b', 'main', path.join(dir, 'repo'))
	process.chdir(path.join(dir, 'repo'))
	fs.mkdirSync('task')
	fs.writeFileSync('tracked', 'example')
	git('add', 'tracked')
	git('-c', 'user.name=test', '-c', 'user.email=test@example.invalid', 'commit', '-qm', 'base')
	await t.test('nested folder named task is not a missing override', () => {
		process.chdir('task')
		try {
			assert.equal(settings().profile, 'restricted')
		} finally {
			process.chdir('..')
		}
	})
	await t.test('subdirectory scan cannot silently skip another file', () => {
		process.chdir('task')
		try {
			assert.throws(() => scan('tracked'), /root/)
		} finally {
			process.chdir('..')
		}
	})
	await t.test('updates serialize and protect newer installations', () => {
		const host = 'generic'
		const file = target(host, dir)
		managed('setup', host, dir)
		const lock = path.join(home, 'managed', hash(file), 'state.json.lock')
		save(lock, 'busy')
		assert.throws(() => managed('remove', host, dir), /EEXIST|busy/)
		fs.unlinkSync(lock)
		const future = render(host).replace(/^# SWEKit .+/, '# SWEKit 99.0.0')
		managed('setup', host, dir, future)
		assert.throws(() => managed('setup', host, dir), /downgrade/)
		assert.equal(fs.readFileSync(file, 'utf8'), future)
		managed('rollback', host, dir)
		assert.equal(fs.readFileSync(file, 'utf8'), render(host))
	})
	await t.test('native install respects the destination lock', () => {
		const base = path.join(dir, 'skills')
		save(path.join(home, 'native', hash(base) + '.json.lock'), 'busy')
		assert.throws(() => native('generic', 'install', '--dir', base, '--apply'), /EEXIST|busy/)
		assert.ok(!fs.existsSync(base))
	})
	await t.test('linked checkouts share dependency evidence', () => {
		const revision = git('rev-parse', 'HEAD')
		git('worktree', 'add', '-q', '-b', 'second', '../second')
		fs.appendFileSync('.git/info/exclude', '\n.ai/\n')
		fs.mkdirSync('.ai/evidence', { recursive: true })
		task('A', 'BACKLOG', 'initial', 'low')
		for (const state of ['READY', 'ACTIVE', 'VERIFYING']) task('A', state, 'progress')
		const data = {
			event: 'DELIVERY',
			id: 'A',
			risk: 'low',
			revision,
			checks: Object.fromEntries(checks.map((k) => [k, { status: 'pass', detail: 'Verified linked checkouts for ' + k }]))
		}
		fs.writeFileSync('.ai/evidence/A.json', JSON.stringify(data))
		task('A', 'COMPLETE', 'tested')
		const brief = {
			id: 'B',
			role: 'developer',
			owner: 'test',
			objective: 'Test behavior',
			paths: ['src'],
			risk: 'standard',
			target: 'main',
			criteria: ['works'],
			dependencies: ['A']
		}
		fs.writeFileSync('../brief.yaml', JSON.stringify(brief))
		process.chdir('../second')
		dispatch('claim', '../brief.yaml')
		dispatch('release', 'B', 'test')
		process.chdir('../repo')
		task('A', 'REWORK', 'failure')
		process.chdir('../second')
		assert.throws(() => dispatch('claim', '../brief.yaml'), /Dependencies/)
	})
})
