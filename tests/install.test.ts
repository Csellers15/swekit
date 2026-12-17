import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'

test('four adapters with isolated state, no writes on preview, refresh and removal', (t) => {
	const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'swekit-')))
	t.after(() => fs.rmSync(dir, { force: true, recursive: true }))
	const run = (...args: string[]) =>
		spawnSync(process.execPath, ['src/cli.ts', ...args, '--dir', dir], {
			encoding: 'utf8',
			env: { ...process.env, SWEKIT_HOME: path.join(dir, 'state') }
		})
	for (const [host, file] of Object.entries({
		codex: 'AGENTS.md',
		claude: 'CLAUDE.md',
		gemini: 'GEMINI.md',
		generic: 'INSTRUCTIONS.md'
	})) {
		const dest = path.join(dir, file)
		const preview = run('preview', host)
		assert.equal(preview.status, 0, preview.stderr)
		assert.equal(fs.existsSync(dest), false)
		for (let n = 0; n < 2; n++) assert.equal(run('setup', host, '--apply').status, 0)
		assert.equal(fs.readFileSync(dest, 'utf8').trim(), preview.stdout.trim())
		assert.equal(run('remove', host, '--apply').status, 0)
		assert.equal(fs.existsSync(dest), false)
		fs.writeFileSync(dest, 'existing')
		assert.equal(run('setup', host, '--apply').status, 1)
		assert.equal(fs.readFileSync(dest, 'utf8'), 'existing')
	}
})
