import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { ensure, hash, home, read, safe, save } from './core.ts'

export type Session = { action: 'new' | 'resume', label: string }

export function sessionPlan(session: Session, directories: string[], context: unknown) {
	const record = path.join(home, 'sessions', 'bindings', hash(session.label) + '.json')
	safe(record)
	const identity = directories.map((folder) => {
		safe(folder)
		const stat = fs.statSync(folder, { bigint: true })
		ensure(stat.isDirectory(), 'Expected directory')
		return [fs.realpathSync.native(folder), String(stat.dev), String(stat.ino)]
	})
	const fingerprint = hash(JSON.stringify([session.label, identity, context]))
	if (session.action === 'resume') {
		const stat = fs.lstatSync(record)
		ensure(stat.isFile() && stat.nlink === 1 && stat.size < 512, 'Invalid session record')
		const { id, binding } = JSON.parse(read(record))
		ensure(typeof id === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(id)
			&& binding === hash(id + fingerprint), 'Unverified session')
		return { record, argv: ['--resume', id] }
	}
	ensure(!fs.existsSync(record), 'Session label already assigned')
	const id = randomUUID()
	return {
		record, argv: ['--session-id', id],
		complete() {
			save(record, JSON.stringify({ id, binding: hash(id + fingerprint) }))
		}
	}
}


export function exclusive<T>(record: string, launch: () => T) {
	const lock = record + '.lock'
	try { save(lock, String(process.pid)) }
	catch { throw Error('Session busy or private state unavailable.') }
	function release() {
		safe(lock)
		if (fs.existsSync(lock) && read(lock) === String(process.pid)) fs.unlinkSync(lock)
	}
	let pending = false
	try {
		const result = launch()
		if (result instanceof Promise) {
			pending = true
			return result.finally(release) as T
		}
		return result
	} finally {
		if (!pending) release()
	}
}
