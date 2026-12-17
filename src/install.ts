import path from 'node:path'
import os from 'node:os'
import fs from 'node:fs'
import { asset, ensure, hash, home, read, safe, save, version } from './core.ts'

export const adapters = {
  codex: [process.env.CODEX_HOME || path.join(os.homedir(), '.codex'), 'AGENTS.md'],
  claude: [process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), 'CLAUDE.md'],
  gemini: [path.join(os.homedir(), '.gemini'), 'GEMINI.md'],
  generic: [home, 'INSTRUCTIONS.md']
}
export function target(host: string, dir?: string) {
  ensure(Object.hasOwn(adapters, host), 'Select codex, claude, gemini or generic')
  const [base,name] = adapters[host as keyof typeof adapters]
  return path.resolve(dir || base, name)
}
export function render(host: string) {
  target(host)
  const rules = ['general','routing','operating','development','quality','review','experiments']
  const text = ['# SWEKit ' + version, asset('adapters/' + host + '.md'),
    ...rules.map(n => asset('rules/' + n + '.md'))].map(s => s.trim()).join('\n\n') + '\n'
  ensure(Buffer.byteLength(text) <= 16384, 'Instruction budget exceeded')
  return text
}
export function managed(action: string, host: string, dir?: string, update?: string) {
  const file = target(host, dir)
  safe(file)
  const store = path.join(home, 'managed', hash(file))
  const state = path.join(store,'state.json')
  safe(state)
  const meta = fs.existsSync(state) ? JSON.parse(read(state)) : null
  const current = fs.existsSync(file) ? read(file) : null
  ensure(meta ? current !== null && meta.digest === hash(current) : current === null,
    'Unmanaged, missing or edited file preserved: ' + file)
  if (action === 'doctor') return { file, installed: !!meta, current: current === render(host),
    override: host === 'codex' && fs.existsSync(path.join(path.dirname(file),'AGENTS.override.md')) }
  if (action === 'remove' && !meta) return 'Already absent'
  let next = update ?? render(host)
  if (action === 'rollback') {
    ensure(meta && /^[a-f0-9]{64}$/.test(meta.previous), 'No rollback snapshot')
    const backup = path.join(store,meta.previous)
    safe(backup)
    next = read(backup)
    ensure(hash(next) === meta.previous, 'Backup verification failed')
  }
  if (current !== null) {
    const backup = path.join(store,hash(current))
    safe(backup)
    if (!fs.existsSync(backup)) save(backup,current)
    ensure(read(backup) === current, 'Snapshot mismatch')
  }
  if (action === 'remove') {
    fs.unlinkSync(file)
    fs.unlinkSync(state)
    return 'Removed managed instructions. Snapshots retained locally.'
  }
  if (current === next) return 'Already current'
  save(file,next,current !== null)
  try {
    save(state,JSON.stringify({digest:hash(next),previous:meta?.digest}),!!meta)
  } catch (err) {
    if (current === null) fs.unlinkSync(file)
    else save(file,current,true)
    throw err
  }
  return file
}
