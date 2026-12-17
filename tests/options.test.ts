import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
test('a project cannot enable publishing or raise a worker ceiling', async (t) => {
	const cwd = process.cwd()
	const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'settings-')))
	t.after(() => {
		process.chdir(cwd)
		fs.rmSync(dir, { recursive: true, force: true })
	})
	process.env.SWEKIT_HOME = path.join(dir, 'home')
	process.chdir(dir)
	fs.mkdirSync('.ai')
	const { settings, startup } = await import('../src/options.ts')
	fs.writeFileSync('.ai/options.yaml', 'autoPush: true\nmaxWorkers: 10\ntesting: strict\n')
	const a = settings()
	assert.equal(a.options.autoPush, false)
	assert.equal(a.options.maxWorkers, 4)
	assert.equal(a.options.testing, 'strict')
	assert.match(String((await startup()).update), /Skipped/)
	fs.writeFileSync('.ai/options.yaml', 'unknown: true')
	assert.throws(() => settings())
})
