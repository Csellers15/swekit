import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
test('fresh project protects temporary artifacts and enforces configured experiment limits', async (t) => {
	const cwd = process.cwd()
	const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'limits-')))
	t.after(() => {
		process.chdir(cwd)
		fs.rmSync(tmp, { recursive: true, force: true })
	})
	process.chdir(tmp)
	process.env.SWEKIT_HOME = path.join(tmp, 'state')
	const { tools } = await import('../src/tools.ts')
	assert.throws(() => tools.init('cli'), /approved/)
	tools.init('cli', '--approved')
	execFileSync('git', ['init', '-q', '-b', 'main'])
	assert.equal(
		execFileSync('git', ['check-ignore', '.ai/evidence/ID.json'], { encoding: 'utf8' }).trim(),
		'.ai/evidence/ID.json'
	)
	fs.writeFileSync('.ai/options.yaml', 'maxExperiments: 1')
	assert.throws(() => tools.experiment('missing.mjs', '2', '20', '2', '--trusted'), /budget/)
})
