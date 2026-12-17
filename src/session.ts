// Entry point for a reviewed, user-level Codex SessionStart hook.
import path from 'node:path'
import { profile } from './core.ts'
import { startup } from './options.ts'

async function run() {
	let input = ''
	for await (const part of process.stdin) {
		input += part
		if (input.length > 65536) return
	}
	const { cwd, hook_event_name } = JSON.parse(input)
	if (hook_event_name !== 'SessionStart' || typeof cwd !== 'string' || !path.isAbsolute(cwd)) return
	if (profile(cwd) !== 'personal') return
	process.chdir(cwd)
	const result = await startup('codex')
	if (result.knowledge === 'Current' && result.update === 'Already current') return
	if (result.update === 'Already current' && result.knowledge === 'Unconfigured') return
	// No note text, project details or command output goes into the host.
	const message =
		typeof result.update === 'string' && result.update.endsWith('AGENTS.md')
			? 'SWEKit updated. Start a new session for the new instructions.'
			: 'SWEKit sync was incomplete. Local instructions remain available.'
	console.log(JSON.stringify({ systemMessage: message }))
}
run().catch(() =>
	console.log(JSON.stringify({ systemMessage: 'SWEKit startup unavailable. Check local configuration.' }))
)
