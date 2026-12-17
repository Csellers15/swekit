import path from 'node:path'
import fs from 'node:fs'
import { ensure, git, hash, home, profile, read, safe, save, version, locked } from './core.ts'
import { adapters, managed, render, target } from './install.ts'
import { skillBundle, refreshNative } from './native.ts'

const repo = 'Csellers15/swekit'
export function newer(candidate: string, base: string) {
	ensure(/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(candidate), 'Stable versions only')
	const parts = base.split('-')[0].split('.').map(Number)
	for (const [i, n] of candidate.split('.').map(Number).entries()) if (n !== parts[i]) return n > parts[i]
	return base.includes('-')
}
export function bundle() {
	const files = Object.fromEntries(Object.keys(adapters).map((h) => [h, render(h)]))
	return JSON.stringify({ version, files, skills: skillBundle() })
}
export function parseBundle(body: string, digest: string, tag: string, host: string) {
	ensure(body.length < 100000 && digest === 'sha256:' + hash(body), 'Release digest mismatch')
	const release = JSON.parse(body)
	const text = release.files[host]
	ensure(
		tag === 'v' + release.version &&
			typeof text === 'string' &&
			text.startsWith('# SWEKit ' + release.version + '\n') &&
			Buffer.byteLength(text) <= 16384,
		'Malformed release'
	)
	return text
}
async function fetchSafe(url: string) {
	const r = await fetch(url, { signal: AbortSignal.timeout(10000) })
	ensure(r.ok, 'Release service unavailable, local version retained')
	return r
}
export async function sync(host = 'codex', apply = '') {
	const file = target(host)
	managed('doctor', host)
	ensure(fs.existsSync(file), 'First installation requires separate approval')
	const current = read(file)
	const installed = current.split('\n')[0].split(' ')[2]
	const release: any = await (
		await fetchSafe('https://api.github.com/repos/' + repo + '/releases/latest')
	).json()
	ensure(!release.draft && !release.prerelease && release.tag_name.startsWith('v'), 'No stable release')
	const next = release.tag_name.slice(1)
	if (!newer(next, installed) && next !== installed) return 'Already current'
	const a = release.assets.find((v: any) => v.name === 'instructions.json')
	ensure(
		a &&
			a.size <= 100000 &&
			a.browser_download_url ===
				'https://github.com/' + repo + '/releases/download/v' + next + '/instructions.json',
		'Missing instruction bundle'
	)
	const body = await (await fetchSafe(a.browser_download_url)).text()
	const text = parseBundle(body, a.digest, release.tag_name, host)
	if (apply !== '--apply') return text
	ensure(read(file) === current, 'Installation changed during sync')
	ensure(next !== installed || text === current, 'Installed release differs at the same version')
	return refreshNative(host, JSON.parse(body).skills, () =>
		managed('setup', host, undefined, text, current)
	)
}
export function notebook(action = 'status') {
	return withNotebook(action, (_folder, revision) => revision)
}
export function withNotebook<T>(action: string, callback: (folder: string, revision: string) => T) {
	ensure(profile() === 'personal', 'Private knowledge requires an unambiguous personal profile')
	const file = path.join(home, 'notebook.txt')
	safe(file)
	return locked(file, () => {
		const [folder, expected] = read(file).trim().split(/\r?\n/)
		ensure(path.isAbsolute(folder), 'Expected absolute notebook path')
		safe(folder)
		ensure(profile(folder) === 'personal', 'Notebook must also have a personal binding')
		const g = (...args: string[]) => git('-C', folder, ...args)
		ensure(
			g('rev-parse', '--show-prefix') === '' && g('rev-parse', '--is-inside-work-tree') === 'true',
			'Wrong notebook root'
		)
		ensure(
			/^https:\/\/github\.com\/[\w-]+\/[\w.-]+\.git$/.test(expected) &&
				g('remote', 'get-url', 'origin') === expected,
			'Unexpected notebook remote'
		)
		ensure(
			g('branch', '--show-current') === 'main' && !g('status', '--porcelain'),
			'Preserving notebook changes'
		)
		if (action === 'sync') {
			g(
				'fetch',
				'--no-tags',
				'--no-write-fetch-head',
				'origin',
				'refs/heads/main:refs/remotes/origin/main'
			)
			const sha = g('rev-parse', '--verify', 'refs/remotes/origin/main^{commit}')
			ensure(
				!g('status', '--porcelain') && g('branch', '--show-current') === 'main',
				'Notebook changed during fetch'
			)
			g('merge-base', '--is-ancestor', 'HEAD', sha)
			g('merge', '--ff-only', sha)
			ensure(g('rev-parse', 'HEAD') === sha, 'Unexpected notebook revision')
		}
		return callback(folder, g('rev-parse', 'HEAD'))
	})
}
export function handoff(id: string) {
	ensure(/^[A-Z][A-Z0-9-]{0,39}$/.test(id), 'Expected task ID')
	const base = git('rev-parse', '--show-toplevel')
	const file = path.join(base, '.ai', 'handoffs', id + '.md')
	ensure(git('check-ignore', '--', '.ai/handoffs/' + id + '.md'), 'Ignore handoffs before writing')
	save(
		file,
		[
			'# HANDOFF ' + id,
			git('branch', '--show-current'),
			git('rev-parse', 'HEAD'),
			git('status', '--short'),
			'',
			'Objective, decisions, evidence, blockers and next action:'
		].join('\n')
	)
	return file
}
