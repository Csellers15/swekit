import { git, ensure } from './core.ts'
import { execFileSync } from 'node:child_process'
export function suspicious(text: string) {
	return /-----BEGIN [A-Z ]*PRIVATE KEY-----|(?:gh[pousr]_|github_pat_|sk-)[a-z0-9_-]{20,}|AKIA[A-Z0-9]{16}|https?:\/\/[^/\s]+:[^/\s]+@|(?:password|api_key|access_token)\s*[:=]\s*["']?[a-z0-9_/.+-]{12,}|(?:[a-z]:[\\/]users[\\/]|\/Users\/|\/home\/)[\w.-]+[\\/]/i.test(
		text
	)
}
export function scan(mode = 'staged') {
	ensure(git('rev-parse', '--show-prefix') === '', 'Run scan at the repository root')
	ensure(['staged', 'tracked'].includes(mode), 'Choose staged or tracked')
	const raw = git(
		...(mode === 'staged'
			? ['diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z']
			: ['ls-files', '-z'])
	)
	const files = raw.split('\0').filter(Boolean)
	let flagged = 0
	for (const name of files) {
		const data = execFileSync('git', ['show', ':' + name], { maxBuffer: 8 * 1024 * 1024 })
		if (
			/(^|\/)(\.env(?!\.example)|\.local\/|.*\.(?:pem|key|zip|sqlite|tgz)$)/i.test(name) ||
			data.includes(0) ||
			suspicious(data.toString())
		)
			flagged++
	}
	ensure(!flagged, flagged + ' candidate(s) require private inspection. No values printed.')
	return { checked: files.length, mode }
}
