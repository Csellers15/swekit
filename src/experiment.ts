import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { ensure, safe, save, home, hash, read } from './core.ts'
import { settings } from './options.ts'
export function median(values: number[]) {
	ensure(
		Array.isArray(values) && values.length >= 3 && values.every((x) => Number.isFinite(x) && x > 0),
		'Need three or more positive measurements'
	)
	const sorted = [...values].sort((a, b) => a - b)
	const mid = Math.floor(values.length / 2)
	return values.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}
export function evaluate(rows: any[], min: number) {
	ensure(
		rows.length > 0 && rows[0].pass === true && Number.isFinite(min) && min > 0,
		'Invalid baseline or threshold'
	)
	const base = median(rows[0].values)
	let best = base
	return rows.map(({ values, pass, label }, i) => {
		const score = median(values)
		const improvement = (100 * (base - score)) / base
		const keep = pass === true && improvement >= min && score < best
		if (keep) best = score
		return { label, score, improvement, decision: !i ? 'baseline' : keep ? 'keep' : 'discard' }
	})
}
export function experiment(
	script: string,
	count: string,
	seconds: string,
	percent: string,
	approval: string
) {
	ensure(
		approval === '--trusted' && script.endsWith('.mjs'),
		'Explicitly authorize a reviewed local benchmark with --trusted'
	)
	const trials = Number(count),
		limit = Number(seconds),
		min = Number(percent)
	const { options } = settings()
	ensure(
		trials <= Number(options.maxExperiments) && limit <= Number(options.maxMinutes) * 60,
		'Configured experiment budget exceeded'
	)
	ensure(
		Number.isInteger(trials) &&
			trials > 0 &&
			trials <= 100 &&
			Number.isInteger(limit) &&
			limit >= 1 &&
			limit <= 7200 &&
			min > 0 &&
			min <= 100,
		'Invalid limits'
	)
	const file = path.resolve(script)
	safe(file)
	const digest = hash(read(file))
	const start = Date.now()
	const history = path.join(home, 'experiments', hash(process.cwd()), start + '.json')
	const rows = []
	for (let n = 0; n <= trials; n++) {
		const timeout = start + limit * 1000 - Date.now()
		ensure(timeout > 0 && digest === hash(read(file)), 'Time limit or evaluator changed')
		let row
		try {
			row = JSON.parse(
				execFileSync(process.execPath, [file, String(n)], {
					timeout,
					killSignal: 'SIGKILL',
					maxBuffer: 65536,
					encoding: 'utf8',
					stdio: ['ignore', 'pipe', 'ignore']
				})
			)
		} catch {
			throw Error('Benchmark stopped at trial ' + n + '. Prior results preserved.')
		}
		ensure(typeof row.label === 'string' && typeof row.pass === 'boolean', 'Invalid result')
		rows.push(row)
		const results = evaluate(rows, min)
		save(history, JSON.stringify({ digest, min, rows, results }, null, 2), n > 0)
	}
	return { history, results: evaluate(rows, min) }
}
