// Optional discovery probes. Supply trusted absolute paths to claude(.exe) and Gemini's bundle/gemini.js.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { skills } from '../src/skills.ts'

const [claude, gemini] = process.argv.slice(2)
assert.ok(claude && gemini && path.isAbsolute(claude) && path.isAbsolute(gemini))
const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'swekit-hosts-')))
const env: NodeJS.ProcessEnv = {
	PATH: process.env.PATH,
	SystemRoot: process.env.SystemRoot,
	TEMP: home,
	TMP: home,
	TMPDIR: home,
	HOME: home,
	USERPROFILE: home,
	SWEKIT_HOME: path.join(home, 'state'),
	CLAUDE_CONFIG_DIR: path.join(home, '.claude'),
	CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1',
	CLAUDE_CODE_DISABLE_AUTOUPDATER: '1',
	ANTHROPIC_BASE_URL: 'http://127.0.0.1:1',
	GEMINI_CLI_HOME: home,
	GEMINI_CLI_NO_RELAUNCH: 'true',
	NO_COLOR: '1'
}
const project = path.join(home, 'project')
function invoke(exe: string, args: string[], input = '') {
	return execFileSync(exe, args, {
		env,
		cwd: project,
		encoding: 'utf8',
		timeout: 30000,
		windowsHide: true,
		stdio: ['pipe', 'pipe', 'ignore'],
		input
	})
}
try {
	fs.mkdirSync(project)
	const expected = skills().map((name) => 'swekit-' + name)
	for (const host of ['claude', 'gemini']) {
		invoke(process.execPath, [
			path.resolve('src/cli.ts'),
			'native',
			host,
			'install',
			'--dir',
			path.join(home, '.' + host, 'skills'),
			'--apply'
		])
	}
	// Exercise the native argument boundary without sending a user prompt.
	const state = path.join(home, 'state')
	const roles = path.join(home, 'roles')
	const role = path.join(roles, 'review.md')
	const prompt = path.join(state, 'sessions', 'work', 'review.md')
	fs.mkdirSync(roles)
	fs.mkdirSync(path.join(state, 'profiles'), { recursive: true })
	fs.writeFileSync(path.join(state, 'profiles.yaml'), JSON.stringify({ [project]: 'work' }))
	fs.writeFileSync(path.join(state, 'profiles/work.yaml'), JSON.stringify({ instructions: { roleRoots: [roles] } }))
	fs.writeFileSync(role, 'Review the synthetic fixture without edits.')
	invoke(process.execPath, [path.resolve('src/cli.ts'), 'instructions', 'compose', 'claude',
		'--role', role, '--output', prompt])
	assert.ok(fs.readFileSync(prompt, 'utf8').includes(fs.readFileSync(role, 'utf8')))
	const request = { type: 'control_request', request_id: 'probe', request: { subtype: 'initialize' } }
	const output = invoke(
		claude,
		[
			'-p',
			'--input-format',
			'stream-json',
			'--output-format',
			'stream-json',
			'--verbose',
			'--no-session-persistence',
			'--append-system-prompt-file', prompt,
			'--settings', JSON.stringify({ permissions: { deny: ['Write', 'Edit', 'Bash'] } }),
			'--setting-sources',
			'user'
		],
		JSON.stringify(request) + '\n'
	)
	fs.unlinkSync(prompt)
	const reply = output
		.trim()
		.split(/\r?\n/)
		.map((line) => JSON.parse(line))
		.find((x) => x.type === 'control_response')
	const names = reply.response.response.commands.map((item: { name: string }) => item.name)
	assert.ok(expected.every((key) => names.includes(key)))
	console.log('Claude Code registered', expected.length, 'skills')
	const list = invoke(process.execPath, [gemini, 'skills', 'list'])
	assert.ok(expected.every((key) => list.includes(key + ' [Enabled]')))
	console.log('Gemini CLI enabled', expected.length, 'skills')
} finally {
	fs.rmSync(home, { recursive: true, force: true, maxRetries: 3 })
}
