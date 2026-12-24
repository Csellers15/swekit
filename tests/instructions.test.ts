import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { stringify } from 'yaml'

const cli = fileURLToPath(new URL('../src/cli.ts', import.meta.url))

test('native composition preserves sources, keeps results private and rejects unsafe paths', (t) => {
	const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'compose-')))
	t.after(() => fs.rmSync(root, { recursive: true, force: true }))
	const home = path.join(root, 'state')
	const work = path.join(root, 'work')
	const personal = path.join(root, 'personal')
	const roles = path.join(root, 'approved roles')
	const project = path.join(work, 'project')
	const sessions = path.join(home, 'sessions', 'work')
	const out = path.join(sessions, 'review task.md')
	const role = path.join(roles, 'review task.md')
	const extra = path.join(home, 'profiles', 'work.md')
	for (const dir of [project, roles, personal, path.dirname(extra)]) fs.mkdirSync(dir, { recursive: true })
	const env = { ...process.env, SWEKIT_HOME: home, SWEKIT_SESSION_PROFILE: 'work' }
	const run = (cwd: string, ...args: string[]) =>
		spawnSync(process.execPath, [cli, ...args], { cwd, env, encoding: 'utf8' })
	const config = path.join(home, 'profiles', 'work.yaml')
	fs.writeFileSync(path.join(home, 'profiles.yaml'), stringify({ [work]: 'work', [personal]: 'personal' }))
	fs.writeFileSync(config, stringify({ testing: 'strict', instructions: { roleRoots: [roles] } }))
	const body = 'SECRET-ROLE\nReview only. Preserve spacing.  \n'
	fs.writeFileSync(role, body)
	fs.writeFileSync(extra, 'SECRET-PROFILE')
	const base = ['instructions', 'compose', 'claude']
	const args = [...base, '--role', role, '--output', out]
	const render = run(project, 'instructions', 'render', 'claude')
	assert.equal(render.status, 0, render.stderr)
	assert.equal(render.stdout, run(project, 'preview', 'claude').stdout)
	assert.doesNotMatch(render.stdout, /SECRET/)
	const settings = run(project, 'config')
	assert.equal(JSON.parse(settings.stdout).options.testing, 'strict')
	assert.doesNotMatch(settings.stdout, /roleRoots|approved roles/)
	function blocked(cwd: string, ...flags: string[]) {
		const r = run(cwd, ...flags)
		assert.equal(r.status, 1, r.stdout)
		assert.doesNotMatch(r.stdout + r.stderr, /SECRET|review task|approved roles/)
	}
	const preview = run(project, ...args, '--dry-run')
	assert.equal(preview.status, 0, preview.stderr)
	assert.equal(JSON.parse(preview.stdout).role, true)
	assert.doesNotMatch(preview.stdout, /SECRET|review task|approved roles/)
	assert.ok(!fs.existsSync(sessions))
	blocked(personal, ...args)
	blocked(project, ...args, '--role', role)
	blocked(project, ...base, '--role', role, '--output', path.join(project, 'bad.md'))
	blocked(project, ...base, '--role', extra, '--output', out)
	blocked(project, ...base, '--role', role, '--output', path.join(sessions, 'bad.cmd'))
	blocked(project, ...base, '--role', role)
	blocked(project, 'instructions', 'compose', 'codex', '--dry-run')
	fs.mkdirSync(path.join(project, '.ai'))
	fs.writeFileSync(path.join(project, '.ai/options.yaml'), stringify({ instructions: { roleRoots: [project] } }))
	const untrusted = path.join(project, 'file.md')
	fs.writeFileSync(untrusted, 'SECRET-UNTRUSTED')
	blocked(project, ...base, '--role', untrusted, '--dry-run')
	assert.notEqual(run(project, 'config').status, 0)
	fs.writeFileSync(config, stringify({ instructions: { roleRoots: [project] } }))
	blocked(project, ...base, '--role', untrusted, '--dry-run')
	fs.writeFileSync(config, stringify({ instructions: { roleRoots: [roles] } }))
	const link = path.join(roles, 'link')
	fs.symlinkSync(project, link, 'junction')
	blocked(project, ...base, '--role', path.join(link, 'file.md'), '--dry-run')
	fs.writeFileSync(extra, '@~/private.md')
	blocked(project, ...args, '--dry-run')
	fs.writeFileSync(extra, 'SECRET-PROFILE')
	for (const bad of ['@~/private.md', '# SWEKit 1.0.0', 'See [rules](../local.md)', '@./local', 'x'.repeat(32769), 'a\0b', 'SECRET-PROFILE']) {
		fs.writeFileSync(role, bad)
		blocked(project, ...args)
		assert.ok(!fs.existsSync(out))
	}
	fs.writeFileSync(role, body)
	const result = run(project, ...args)
	assert.equal(result.status, 0, result.stderr)
	assert.doesNotMatch(result.stdout + result.stderr, /SECRET|review task/)
	const composed = fs.readFileSync(out, 'utf8')
	assert.equal(composed.match(/^# SWEKit /gm)?.length, 1)
	assert.ok(composed.startsWith(render.stdout) && composed.endsWith(body))
	assert.ok(composed.indexOf('SECRET-PROFILE') < composed.indexOf('SECRET-ROLE'))
	// Simulate a launcher passing one file argument to a fresh assistant process.
	const mock = spawnSync(process.execPath, ['-e', `
		const fs = require('node:fs')
		const [flag, file] = process.argv.slice(1)
		const prompt = fs.readFileSync(file, 'utf8')
		if (flag !== '--append-system-prompt-file' || !prompt.includes('SECRET-ROLE') ||
			!prompt.includes('SECRET-PROFILE') || !prompt.startsWith('# SWEKit')) process.exit(1)
	`, '--', '--append-system-prompt-file', out], { cwd: project, env })
	assert.equal(mock.status, 0)
	assert.equal(fs.readFileSync(role, 'utf8'), body)
	assert.equal(fs.readFileSync(extra, 'utf8'), 'SECRET-PROFILE')
	if (process.platform !== 'win32') assert.equal(fs.statSync(out).mode & 0o077, 0)
	blocked(project, ...args)
	assert.equal(fs.readFileSync(out, 'utf8'), composed)
	fs.unlinkSync(out)
	fs.rmdirSync(sessions)
	fs.symlinkSync(personal, sessions, 'junction')
	blocked(project, ...args)
	assert.deepEqual(fs.readdirSync(personal), [])
})
