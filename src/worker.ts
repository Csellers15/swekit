import { spawn } from 'node:child_process'
import { constants } from 'node:os'

export function worker(file: string, args: string[], env: NodeJS.ProcessEnv) {
	return new Promise<number>((resolve, reject) => {
		const child = spawn(file, args, { env, shell: false, stdio: 'inherit' })
		const signals = ['SIGINT', 'SIGTERM', 'SIGHUP'] as const
		const dispose = signals.map((signal) => {
			function forward() {
				// Console Ctrl+C already reaches the foreground process group.
				if (signal === 'SIGINT' && process.stdin.isTTY) return
				if (child.exitCode === null && child.signalCode === null) child.kill(signal)
			}
			process.on(signal, forward)
			return () => process.off(signal, forward)
		})
		let failed = false
		child.on('error', () => { failed = true })
		child.once('close', (code, signal) => {
			for (const off of dispose) off()
			if (failed) reject(Error('Could not run the selected assistant.'))
			else resolve(code ?? (signal ? 128 + constants.signals[signal] : 1))
		})
	})
}
