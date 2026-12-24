import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import { stringify } from 'yaml'
import { adapters, render } from '../src/install.ts'

const cli = fileURLToPath(new URL('../src/cli.ts', import.meta.url))
const defaults = {
	verbosity: 'concise', progress: 'milestones', explanations: 'on-request', challengeDecisions: true
}

test('communication follows the profile and one-task changes expire without changing safeguards', (t) => {
	const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'communication-')))
	t.after(() => fs.rmSync(root, { recursive: true, force: true }))
	const home = path.join(root, 'private')
	const work = path.join(root, 'work')
	const personal = path.join(root, 'personal')
	const profile = path.join(home, 'profiles', 'work.yaml')
	const task = path.join(root, 'one task.yaml')
	for (const dir of [path.dirname(profile), path.join(work, '.ai'), personal]) fs.mkdirSync(dir, { recursive: true })
	fs.writeFileSync(path.join(home, 'profiles.yaml'), stringify({ [work]: 'work', [personal]: 'personal' }))
	const env: NodeJS.ProcessEnv = { ...process.env, SWEKIT_HOME: home }
	delete env.SWEKIT_SESSION_PROFILE
	const run = (cwd: string, ...args: string[]) => execFileSync(process.execPath, [cli, ...args], {
		cwd, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']
	})
	const config = (dir: string, ...args: string[]) => JSON.parse(run(dir, 'config', ...args))
	fs.writeFileSync(profile, 'testing: strict\nreview: always\n')
	const baseline = config(work).options
	assert.deepEqual(baseline.communication, defaults)
	const custom = { verbosity: 'detailed', explanations: 'proactive', progress: 'blockers', challengeDecisions: false }
	const original = stringify({ testing: 'strict', review: 'always', communication: custom })
	fs.writeFileSync(profile, original)
	fs.writeFileSync(path.join(work, '.ai/options.yaml'), stringify({ communication: { verbosity: 'concise' } }))
	assert.deepEqual(config(work).options, { ...baseline, communication: custom })
	assert.deepEqual(config(personal).options.communication, defaults)
	assert.equal(config(personal).options.autoPush, false)
	assert.equal(config(personal).gitAuthorization, 'required')
	assert.match(run(personal, 'communication'), /outcome and checks/i)
	assert.match(run(personal, 'communication'), /blockers/i)
	fs.writeFileSync(task, stringify({ communication: { progress: 'frequent', verbosity: 'concise' },
		autoPush: true, testing: 'preferred', review: 'risk-based' }))
	const detail = JSON.parse(run(work, 'why', task))
	assert.deepEqual(detail.options, { ...baseline, communication: { ...custom, progress: 'frequent', verbosity: 'concise' } })
	assert.equal(detail.provenance['communication.progress'], 'task')
	assert.equal(detail.provenance['communication.explanations'], 'environment')
	const temporary = run(work, 'communication', task)
	assert.match(temporary, /brief/i)
	assert.match(temporary, /frequent/i)
	assert.match(temporary, /material risks/i)
	const next = run(work, 'communication')
	assert.match(next, /detailed/i)
	assert.match(next, /blockers/i)
	assert.doesNotMatch(next, /private|work\.yaml|one task/)
	assert.equal(fs.readFileSync(profile, 'utf8'), original)
	assert.match(run(personal, 'communication'), /challenge/i)
	for (const invalid of [{ verbosity: 'silent' }, { arbitrary: 'text' }, { challengeDecisions: 'false' }]) {
		fs.writeFileSync(task, stringify({ communication: invalid }))
		assert.throws(() => run(work, 'communication', task))
	}
})

test('all hosts get the same concise fallback and mandatory reporting instructions', () => {
	for (const host of Object.keys(adapters)) {
		const rules = render(host)
		assert.match(rules, /swekit communication/)
		assert.match(rules, /failed or skipped checks/)
		assert.match(rules, /required approvals/)
		assert.match(rules, /this task only/)
	}
})
