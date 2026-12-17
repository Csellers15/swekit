// Local release check. Run from a clean release checkout with Node 24+, npm and Git.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'

const root = path.dirname(fileURLToPath(import.meta.url))
process.chdir(root)
const info = JSON.parse(fs.readFileSync('package.json', 'utf8'))
const output = [
	'SWEKit ' + info.version,
	process.platform + ' ' + os.release() + ' ' + process.arch,
	process.version
]
if (Number(process.versions.node.split('.')[0]) < 24) throw Error('Install Node 24 or newer')
const temp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'swekit-verify-')))
const env = {
	...process.env,
	HOME: temp,
	USERPROFILE: temp,
	TMP: temp,
	TEMP: temp,
	TMPDIR: temp,
	CODEX_HOME: path.join(temp, 'codex'),
	SWEKIT_HOME: path.join(temp, 'state'),
	CLAUDE_CONFIG_DIR: path.join(temp, 'claude'),
	GIT_CONFIG_NOSYSTEM: '1',
	GIT_CONFIG_GLOBAL: path.join(temp, 'gitconfig')
}
fs.mkdirSync(env.CODEX_HOME)
function check(label, fn) {
	try {
		fn()
		output.push('PASS  ' + label)
	} catch {
		output.push('FAIL  ' + label)
		process.exitCode = 1
		return false
	}
	return true
}
const run = (...args) => execFileSync(process.execPath, args, { env, stdio: 'inherit', timeout: 180000 })
try {
	if (!fs.existsSync('node_modules/typescript/bin/tsc')) {
		if (process.platform === 'win32') throw Error('Run npm ci --ignore-scripts first on Windows')
		if (fs.existsSync('node_modules'))
			throw Error('Use a fresh checkout. Existing dependencies preserved.')
		execFileSync('npm', ['ci', '--ignore-scripts', '--no-fund', '--no-audit'], {
			env,
			stdio: 'inherit',
			timeout: 180000
		})
	}
	check('Git', () => execFileSync('git', ['--version'], { env }))
	check('TypeScript', () => run('node_modules/typescript/bin/tsc', '--noEmit'))
	check('Installation, rollback, isolation, verification and updates', () =>
		run(
			'--test',
			...fs
				.readdirSync('tests')
				.filter((f) => f.endsWith('.test.ts'))
				.map((f) => 'tests/' + f)
		)
	)
	check('Generated configuration', () => run('src/cli.ts', 'validate'))
	try {
		execFileSync('codex', ['--version'], { env, timeout: 10000 })
		check('Codex discovery', () => run('tests/codex-smoke.ts'))
	} catch {
		output.push('SKIP  Codex CLI unavailable')
	}
} catch (err) {
	console.error(err.message)
	output.push('FAIL  environment setup')
	process.exitCode = 1
} finally {
	fs.rmSync(temp, { recursive: true, force: true, maxRetries: 3 })
	const report = output.join('\n') + '\n'
	console.log(report)
	const file = path.join(root, 'swekit-report-' + Date.now() + '.txt')
	fs.writeFileSync(file, report, { flag: 'wx' })
	console.log('Local report: ' + path.basename(file))
}
