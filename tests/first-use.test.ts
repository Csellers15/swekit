import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { skills, skill } from '../src/skills.ts'

test('first use and routine fixes need no services, administration or notebook', (t) => {
	const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'first-')))
	t.after(() => fs.rmSync(root, { recursive: true, force: true }))
	const cli = fileURLToPath(new URL('../src/cli.ts', import.meta.url))
	const project = path.join(root, 'project')
	fs.mkdirSync(project)
	const run = (...args: string[]) => spawnSync(process.execPath, [cli, ...args], {
		cwd: project, encoding: 'utf8', env: { ...process.env, PATH: '', HOME: root, USERPROFILE: root,
			SWEKIT_HOME: path.join(root, 'state'), CODEX_HOME: path.join(root, 'codex') }
	})
	const help = run('help').stdout
	assert.match(help, /help all/)
	assert.doesNotMatch(help, /dispatch|coordinate|review-budget/)
	assert.match(run('help', 'all').stdout, /dispatch/)
	assert.match(run('skill', 'fix').stdout, /regression/)
	assert.match(run('preview', 'codex').stdout, /independent review/)
	assert.deepEqual(fs.readdirSync(root), ['project'])
	assert.equal(run('setup', 'codex', '--apply').status, 0)
	assert.equal(JSON.parse(run('doctor', 'codex').stdout).current, true)
	assert.equal(run('remove', 'codex', '--apply').status, 0)
	const file = path.join(root, 'codex', 'AGENTS.md')
	fs.writeFileSync(file, 'existing')
	assert.equal(run('setup', 'codex', '--apply').status, 1)
	assert.equal(fs.readFileSync(file, 'utf8'), 'existing')
	assert.deepEqual(fs.readdirSync(project), [])
	const groups = JSON.parse(run('skills', '--grouped').stdout)
	assert.ok(Object.keys(groups).length <= 18)
	assert.deepEqual(Object.values<string[]>(groups).flat().sort(), skills())
	assert.ok(groups.debug.includes('fix') && groups.plan.includes('spec') && groups.test.includes('qa'))
	for (const name of skills()) assert.match(skill(name), /## Limits/)
})
