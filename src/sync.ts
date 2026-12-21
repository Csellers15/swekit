import { notebookPath, owner, primary, sources, type Owner } from './sources.ts'
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import fs from 'node:fs'
import { ensure, git, hash, home, launchProfile, profile, read, safe, save, version, locked } from './core.ts'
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
	ensure(['status', 'sync'].includes(action), 'Choose status or sync')
	const scope = owner()
	const file = notebookPath(scope)
	ensure(fs.existsSync(file), 'Connect a notebook for this profile. No personal fallback.')
	safe(file)
	return locked(file, () => {
		const entry = primary(scope)
		ensure(entry, 'Missing connection')
		sources(scope, entry)
		const { folder, origin } = entry
		const g = checkNotebook(folder, origin, scope)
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

export function notebookGit(folder: string, ...args: string[]) {
	return git('--no-optional-locks', '--no-replace-objects', '-c', 'core.fsmonitor=false',
		'-c', 'core.untrackedCache=false', '-C', folder, ...args)
}

export function checkNotebook(folder: string, expected: string, scope: Owner, mode: 'primary' | 'read-only' = 'primary') {
	safe(folder)
	ensure(profile(folder) === scope && launchProfile(folder, true) === scope,
		'Notebook requires a matching ' + scope + ' binding. Never reuse a personal clone for work.')
	const dot = path.join(folder, '.git')
	safe(dot)
	ensure(fs.statSync(dot).isDirectory() && !fs.existsSync(path.join(dot, 'objects/info/alternates')),
		'Use an independent notebook clone')
	const g = (...args: string[]) => notebookGit(folder, ...args)
	ensure(!g('config', '--name-only', '--list').split(/\r?\n/).some((key) =>
		/^(extensions\.partialclone|remote\..*\.(promisor|partialclonefilter))$/i.test(key)),
		'Use a full clone without lazy fetching')
	ensure(
		g('rev-parse', '--show-prefix') === '' && g('rev-parse', '--is-inside-work-tree') === 'true',
		'Wrong notebook root'
	)
	ensure(
		/^https:\/\/github\.com\/[\w-]+\/[\w.-]+\.git$/.test(expected) &&
			g('remote', 'get-url', '--all', 'origin') === expected,
		'Unexpected notebook remote'
	)
	ensure(
		g('branch', '--show-current') === 'main' && (mode === 'read-only' || !g('status', '--porcelain')),
		'Preserving notebook changes'
	)
	return g
}

function githubVisibility(repo: string) {
	try {
		return execFileSync('gh', ['api', '--hostname', 'github.com', 'repos/' + repo, '--jq', '.visibility'], {
			encoding: 'utf8', timeout: 15000, stdio: ['ignore', 'pipe', 'pipe'],
			env: { ...process.env, GH_PROMPT_DISABLED: '1' }
		}).trim()
	} catch {
		throw Error('Cannot verify visibility. Check GitHub CLI, gh auth status and repository access.')
	}
}

export function initNotebook(input: string, apply = false, visibility = githubVisibility) {
	ensure(input.trim() && !/[\r\n]/.test(input), 'Supply one notebook directory')
	const folder = path.resolve(input)
	const scope = owner()
	const file = notebookPath(scope)
	function inspect() {
		ensure(owner() === scope, 'Profile changed during connection')
		safe(file)
		safe(folder)
		ensure(!fs.existsSync(file), 'Notebook already configured. Existing settings preserved.')
		ensure(fs.existsSync(folder) && profile(folder) === scope, 'Choose an existing clone with matching personal or work ownership')
		for (let parent = path.dirname(folder); ; parent = path.dirname(parent)) {
			ensure(!fs.existsSync(path.join(parent, '.git')) && !fs.existsSync(path.join(parent, '.ai', 'project.yaml')),
				'Keep the notebook outside other projects')
			if (parent === path.dirname(parent)) break
		}
		const rel = path.relative(folder, home)
		ensure(path.isAbsolute(rel) || rel === '..' || rel.startsWith('..' + path.sep),
			'Keep SWEKIT_HOME outside the notebook')
		const origin = git('-C', folder, 'remote', 'get-url', '--all', 'origin')
		const g = checkNotebook(folder, origin, scope)
		sources(scope, { name: 'primary', folder, origin })
		ensure(g('remote', 'get-url', '--push', '--all', 'origin') === origin, 'Unexpected push remote')
		g('rev-parse', '--verify', 'HEAD^{commit}')
		return origin
	}
	const origin = inspect()
	const repo = origin.slice('https://github.com/'.length, -4)
	ensure(!repo.endsWith('/.') && !repo.endsWith('/..'), 'Invalid repository name')
	if (!apply) return 'Preview only. Verify ' + repo + ' with GitHub CLI and save ' + file + ' using --apply.'
	ensure(visibility(repo) === 'private', 'Only a private GitHub repository can be connected.')
	return locked(path.join(home, 'notebook-registration'), () => {
		ensure(inspect() === origin, 'Origin changed during setup')
		save(file, folder + '\n' + origin + '\n')
		return 'Notebook connected. Run swekit notebook to check the revision.'
	})
}
