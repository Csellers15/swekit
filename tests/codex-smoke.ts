// Optional integration check. No model turn, login, or persistent host configuration.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { once } from 'node:events'
import { spawn, execFileSync } from 'node:child_process'
import { createInterface } from 'node:readline'

const temp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'swekit-codex-')))
const cwd = path.join(temp, 'project')
const env = {
	...process.env,
	CODEX_HOME: path.join(temp, 'codex'),
	SWEKIT_HOME: path.join(temp, 'state'),
	HOME: temp,
	USERPROFILE: temp
}
try {
	fs.mkdirSync(cwd)
	fs.mkdirSync(env.CODEX_HOME)
	execFileSync('git', ['init', '-q', cwd])
	const folder = path.join(cwd, '.agents', 'skills')
	execFileSync(process.execPath, ['src/cli.ts', 'native', 'codex', 'install', '--dir', folder, '--apply'], {
		env
	})
	const expected = fs.readdirSync(folder)
	const proc = spawn('codex', ['app-server'], {
		cwd,
		env,
		stdio: ['pipe', 'pipe', 'ignore'],
		windowsHide: true
	})
	const ended = once(proc, 'close')
	const timer = setTimeout(() => proc.kill(), 20000)
	const lines = createInterface({ input: proc.stdout })
	const send = (msg: unknown) => proc.stdin.write(JSON.stringify(msg) + '\n')
	let found = false
	try {
		send({
			method: 'initialize',
			id: 1,
			params: { clientInfo: { name: 'swekit_test', title: 'SWEKit smoke test', version: '1.0.0' } }
		})
		for await (const line of lines) {
			const msg = JSON.parse(line)
			assert.ok(!msg.error, 'Codex returned an RPC error')
			if (msg.id === 1) {
				send({ method: 'initialized', params: {} })
				send({ method: 'skills/list', id: 2, params: { cwds: [cwd], forceReload: true } })
			}
			if (msg.id === 2) {
				const records = msg.result.data[0].skills
				const active = records
					.filter(
						(item: any) =>
							item.enabled !== false &&
							item.name.startsWith('swekit-') &&
							!path.relative(folder, item.path).startsWith('..')
					)
					.map((item: any) => item.name)
				assert.equal(active.length, expected.length, 'Unexpected number of discovered skills')
				assert.ok(expected.every((s) => active.includes(s)))
				console.log(
					'Codex discovered ' + active.length + ' SWEKit skills from the disposable project.'
				)
				found = true
				break
			}
		}
		assert.ok(found, 'No skills/list response')
	} finally {
		clearTimeout(timer)
		proc.kill()
		await ended
	}
} finally {
	fs.rmSync(temp, { recursive: true, force: true, maxRetries: 3 })
}
