#!/usr/bin/env node
import { records } from './records.ts'
import { instructions } from './instructions.ts'
import { startCli, diagnose } from './start.ts'
import { initNotebook } from './sync.ts'
import fs from 'node:fs'
import path from 'node:path'
import { createInterface } from 'node:readline/promises'
import { settings } from './options.ts'
import { adapters, managed, render, target } from './install.ts'
import { ensure, profile, config, version } from './core.ts'
import { tools } from './tools.ts'

async function main([cmd = 'help', ...args]: string[]) {
	if (cmd === 'help') {
		const basics = [
			'SWEKit ' + version,
			'Try     swekit preview codex   | swekit skill debug',
			'Set up  swekit setup codex     | swekit doctor codex',
			'Undo    swekit remove codex --apply (unchanged managed instructions only)',
			'Use     swekit skills --grouped | swekit start --dry-run',
			'More    swekit help all'
		]
		if (args[0] === 'all') basics.push(
			'Hosts   codex | claude | gemini | generic',
			'Files   preview|setup|doctor|rollback|remove HOST [--dir PATH] [--apply]',
			'Launch  start [--dry-run|--check] [--new-session LABEL|--resume LABEL] [-- ARGS] | diagnose [--json] [-- ARGS]',
			'Roles   instructions render HOST | instructions compose claude [--role FILE] [--output FILE] [--dry-run]',
			'Notes   knowledge init [PATH] [--apply] | knowledge handoff|lesson ACTION [ID] [DIGEST]',
			'Lessons enable | disable | observe | propose | pending | approve | reject | reverse | list | recall | share | import',
			'Tools   validate | profile | config | ' + Object.keys(tools).join(' | ')
		)
		return basics.join('\n')
	}
	if (cmd === 'instructions') return instructions(args)
	if (cmd === 'start') return startCli(args)
	if (cmd === 'diagnose') {
		const { blocked, output } = diagnose(args)
		if (blocked) process.exitCode = 1
		return output
	}
	if (cmd === 'knowledge') {
		if (['handoff', 'lesson'].includes(args[0])) return records(args)
		const usage = 'swekit knowledge init [PATH] [--apply] | knowledge handoff|lesson ACTION [ID] [DIGEST]'
		ensure(args.shift() === 'init' && args.length <= 2, usage)
		if (args.length) {
			ensure(!args[0].startsWith('--') && (args.length === 1 || args[1] === '--apply'), usage)
			return initNotebook(args[0], args[1] === '--apply')
		}
		const intro = 'Create a private GitHub repository with a README on main. Clone it via HTTPS outside your projects.\n' +
			'Bind both folders to the same personal or work profile in profiles.yaml. Sign in with gh auth login.\n' + usage
		if (!process.stdin.isTTY) return intro
		console.log(intro)
		const ui = createInterface({ input: process.stdin, output: process.stdout })
		try {
			const folder = (await ui.question('Local notebook clone (blank to cancel): ')).trim()
			if (!folder) return 'Cancelled'
			console.log(initNotebook(folder))
			if ((await ui.question('Type connect to check privacy and save locally: ')) !== 'connect') return 'Cancelled'
			return initNotebook(folder, true)
		} finally {
			ui.close()
		}
	}
	if (cmd === 'profile') return profile()
	if (cmd === 'config') return settings(args[0])
	if (cmd === 'validate') {
		for (const host of Object.keys(adapters)) render(host)
		if (fs.existsSync('.ai/project.yaml')) config('.ai/project.yaml', 'project')
		tools['skill-validator']?.()
		return 'Validated adapters, instruction budgets and available project metadata'
	}
	if (Object.hasOwn(tools, cmd)) return tools[cmd](...args)
	ensure(['preview', 'setup', 'doctor', 'remove', 'rollback'].includes(cmd), 'Unknown command. Run help.')
	const interactive = cmd === 'setup' && !args.includes('--apply') && process.stdin.isTTY
	const ui = interactive ? createInterface({ input: process.stdin, output: process.stdout }) : null
	try {
		let host = args[0]?.startsWith('--') ? undefined : args.shift()
		if (!host && ui) {
			console.log(
				'Existing directories:',
				Object.keys(adapters).filter((h) => fs.existsSync(path.dirname(target(h))))
			)
			host = (await ui.question('Adapter (codex, claude, gemini, generic) [codex] ')).trim()
		}
		host ||= 'codex'
		let dir: string | undefined
		let apply = false
		while (args.length) {
			const flag = args.shift()
			if (flag === '--apply') apply = true
			else if (flag === '--dir') {
				dir = args.shift()
				ensure(dir && !dir.startsWith('--'), 'Missing directory')
			} else throw Error('Unknown option ' + flag)
		}
		if (cmd === 'preview') return render(host)
		if (cmd === 'doctor') return managed(cmd, host, dir)
		if (!apply && ui) {
			console.log(render(host), target(host, dir))
			apply = (await ui.question('Type install to activate: ')) === 'install'
		}
		if (!apply) return 'Preview only. No changes to ' + target(host, dir)
		return managed(cmd, host, dir)
	} finally {
		ui?.close()
	}
}
try {
	const result = await main(process.argv.slice(2))
	if (result && typeof result === 'object' && 'passed' in result && !result.passed) process.exitCode = 1
	if (result !== undefined) console.log(typeof result === 'string' ? result : JSON.stringify(result, null, 2))
} catch (e) {
	console.error(e instanceof Error ? e.message : 'Command failed')
	process.exitCode = 1
}
