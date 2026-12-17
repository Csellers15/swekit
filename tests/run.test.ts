import test from 'node:test'
import assert from 'node:assert/strict'
import os from 'node:os'
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
test('plan validation, reviewed execution, dependency blocking and isolated evidence', async (t) => {
	const cwd = process.cwd()
	const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'plan-')))
	t.after(() => {
		process.chdir(cwd)
		fs.rmSync(tmp, { recursive: true, force: true })
	})
	process.env.SWEKIT_HOME = path.join(tmp, 'home')
	const { coordinate } = await import('../src/run.ts')
	process.chdir(tmp)
	const git = (...args: string[]) => execFileSync('git', args)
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
	fs.writeFileSync('job.mjs', "console.log('sensitive-example');process.exit(Number(process.argv[2]))")
	const job = (id: string, after: string[] = [], scope = id) => ({
		id,
		scope,
		role: 'qa',
		script: 'job.mjs',
		args: [id === 'A' ? '1' : '0'],
		timeout: 10,
		after
	})
	const plan = (...jobs: any[]) =>
		fs.writeFileSync('plan.yaml', JSON.stringify({ objective: 'smoke', jobs }))
	plan(job('A', ['B']), job('B', ['A']))
	await assert.rejects(coordinate('plan.yaml'), /cycle/)
	plan(job('A'), job('B', ['A']), job('C'), job('D', [], 'C'))
	git('add', 'plan.yaml', 'job.mjs')
	git('-c', 'user.name=test', '-c', 'user.email=test@example.invalid', 'commit', '-qm', 'fixture')
	const preview = await coordinate('plan.yaml')
	assert.deepEqual(preview.schedule, [
		['A', 'C'],
		['B', 'D']
	])
	await assert.rejects(coordinate('plan.yaml', 'wrong'), /Preview changed/)
	const run = await coordinate('plan.yaml', preview.reviewToken)
	assert.equal(run.passed, false)
	assert.equal(run.results!.B.state, 'blocked')
	assert.equal(run.results!.D.state, 'pass')
	assert.doesNotMatch(fs.readFileSync(run.log!, 'utf8'), /sensitive-example/)
})
