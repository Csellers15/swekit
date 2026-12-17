import test from 'node:test'
import assert from 'node:assert/strict'
import os from 'node:os'
import fs from 'node:fs'
import path from 'node:path'

test('native skills preview, conflict protection, rollback and removal', async (t) => {
	const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'native-')))
	t.after(() => fs.rmSync(root, { recursive: true, force: true }))
	process.env.SWEKIT_HOME = path.join(root, 'private')
	const { native } = await import('../src/native.ts')
	for (const host of ['codex', 'gemini', 'claude', 'generic']) {
		const dir = path.join(root, host)
		const run = (action: string) => native(host, action, '--dir', dir, '--apply')
		assert.equal(run('preview').changed.length, 29)
		assert.ok(!fs.existsSync(dir))
		run('install')
		assert.equal(run('install').changed.length, 0)
		const file = path.join(dir, 'swekit-debug', 'SKILL.md')
		const original = fs.readFileSync(file, 'utf8')
		assert.match(original, /name: swekit-debug/)
		fs.appendFileSync(file, 'local')
		assert.throws(() => run('remove'), /edited/)
		assert.ok(fs.existsSync(path.join(dir, 'swekit-audit', 'SKILL.md')))
		fs.writeFileSync(file, original)
		run('remove')
		assert.ok(!fs.existsSync(file))
		run('rollback')
		assert.equal(fs.readFileSync(file, 'utf8'), original)
	}
})
