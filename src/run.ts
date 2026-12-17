import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { ensure, git, hash, home, read, safe, save, config } from './core.ts'
import { settings } from './options.ts'

type Job = {
	id: string
	role: string
	scope: string
	after: string[]
	script: string
	args: string[]
	timeout: number
}
type Result = {
	state: 'pass' | 'fail' | 'blocked'
	duration?: number
	outputDigest?: string
	reason?: string
}
const execute = promisify(execFile)
export async function coordinate(manifest: string, approval = '') {
	ensure(manifest, 'Provide a reviewed YAML plan')
	const plan = config(manifest, 'plan') as { objective: string; jobs: Job[] }
	const opts = settings().options
	const limit = opts.parallel ? Number(opts.maxWorkers) : 1
	const root = fs.realpathSync('.')
	ensure(git('rev-parse', '--show-prefix') === '', 'Start at the project root')
	const revision = git('rev-parse', 'HEAD')
	const before = git('status', '--porcelain')
	const pending = new Map(plan.jobs.map((j) => [j.id, j]))
	ensure(pending.size === plan.jobs.length, 'Duplicate job ID')
	const digests = new Map<string, string>()
	for (const j of plan.jobs) {
		ensure(
			j.after.every((x) => pending.has(x)),
			'Unknown dependency'
		)
		const full = path.resolve(j.script)
		safe(full)
		const rel = path.relative(root, full)
		ensure(
			!path.isAbsolute(rel) && !rel.startsWith('..') && rel.endsWith('.mjs'),
			'Use project-local .mjs scripts'
		)
		digests.set(j.id, hash(read(full)))
	}
	const batches: Job[][] = []
	while (pending.size) {
		const batch: Job[] = []
		for (const j of pending.values()) {
			if (j.after.some((x) => pending.has(x)) || batch.some((x) => x.scope === j.scope)) continue
			batch.push(j)
			if (batch.length === limit) break
		}
		ensure(batch.length, 'Dependency cycle')
		batches.push(batch)
		for (const j of batch) pending.delete(j.id)
	}
	const token = hash(JSON.stringify([plan, revision, root, [...digests], opts]))
	const schedule = batches.map((batch) => batch.map((j) => j.id))
	if (!approval) return { plan, schedule, revision, dirty: !!before, reviewToken: token }
	ensure(approval === token, 'Preview changed. Review the current plan first')
	ensure(!before, 'Commit or isolate pending changes before execution')
	const results: Record<string, Result> = Object.create(null)
	const directory = path.join(home, 'runs', hash(root))
	const log = path.join(directory, randomUUID() + '.json')
	const deadline = Date.now() + Number(opts.maxMinutes) * 60000
	let drift = false
	for (const batch of batches) {
		await Promise.all(
			batch.map(async (j) => {
				const timeout = Math.min(j.timeout * 1000, deadline - Date.now())
				if (drift || timeout <= 0 || j.after.some((id) => results[id].state !== 'pass')) {
					results[j.id] = {
						state: 'blocked',
						reason: drift
							? 'checkout changed'
							: timeout <= 0
								? 'budget exhausted'
								: 'dependency failed'
					}
					return
				}
				const start = Date.now()
				try {
					safe(j.script)
					ensure(hash(read(j.script)) === digests.get(j.id), 'Script changed')
					const { stdout, stderr } = await execute(
						process.execPath,
						[path.resolve(j.script), ...j.args],
						{
							encoding: 'utf8',
							timeout,
							maxBuffer: 1024 * 1024,
							killSignal: 'SIGKILL',
							windowsHide: true
						}
					)
					results[j.id] = {
						state: 'pass',
						duration: Date.now() - start,
						outputDigest: hash(stdout + '\0' + stderr)
					}
				} catch {
					results[j.id] = {
						state: 'fail',
						duration: Date.now() - start,
						reason: 'Check failed, changed, exceeded output limit or timed out'
					}
				}
			})
		)
		drift = drift || git('rev-parse', 'HEAD') !== revision || !!git('status', '--porcelain')
		save(
			log,
			JSON.stringify({ event: 'EVIDENCE', token, revision, schedule, results, drift }, null, 2),
			true
		)
	}
	return {
		log,
		revision,
		results,
		passed: !drift && Object.values(results).every((r) => r.state === 'pass')
	}
}
