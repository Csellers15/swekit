import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'

const run = (...args) => execFileSync(process.execPath, args, { encoding: 'utf8' })
switch (process.argv[2]) {
	case 'types':
		run('node_modules/typescript/bin/tsc', '--noEmit')
		break
	case 'adapters':
		for (const host of ['codex', 'claude', 'gemini', 'generic']) {
			const text = run('src/cli.ts', 'preview', host)
			assert.match(text, /Reopen failed work/)
			assert.match(text, /independent review/)
		}
		break
	case 'integration':
		run(
			'--test',
			...readdirSync('tests')
				.filter((f) => f.endsWith('.test.ts'))
				.map((f) => 'tests/' + f)
		)
		break
	default:
		throw Error('Unexpected check')
}
