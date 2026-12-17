import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { fileURLToPath } from 'node:url'
import { createHash, randomUUID } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { parse } from 'yaml'
import { Ajv } from 'ajv'

export const root = fileURLToPath(new URL('../', import.meta.url))
export const read = (file: string) => fs.readFileSync(file, 'utf8')
export const asset = (name: string) => read(path.join(root, name))
export const version = JSON.parse(asset('package.json')).version as string
export const hash = (s: string) => createHash('sha256').update(s).digest('hex')
export const home = path.resolve(process.env.SWEKIT_HOME || path.join(os.homedir(), '.swekit'))
export function ensure(ok: unknown, message: string): asserts ok {
  if (!ok) throw Error(message)
}
export function safe(file: string) {
  let p = path.resolve(file)
  for (;;) {
    const stat = fs.lstatSync(p, { throwIfNoEntry: false })
    ensure(!stat?.isSymbolicLink(), 'Refusing linked path: ' + p)
    if (p === path.dirname(p)) break
    p = path.dirname(p)
  }
}
export function save(file: string, data: string, replace = false) {
  safe(file)
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 })
  if (!replace) return fs.writeFileSync(file, data, { flag: 'wx', mode: 0o600 })
  const tmp = file + '.' + randomUUID()
  fs.writeFileSync(tmp, data, { flag: 'wx', mode: 0o600 })
  fs.renameSync(tmp, file)
}
export function git(...args: string[]) {
  return execFileSync('git', args, { encoding: 'utf8', timeout: 30000, stdio: ['ignore','pipe','pipe'],
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' } }).trimEnd()
}
export function locked<T>(file:string, operation:()=>T) {
  const lock=file+'.lock'
  save(lock,String(process.pid))
  try {return operation()} finally {fs.unlinkSync(lock)}
}
export function unchanged(file:string, expected:string|null) {
  safe(file)
  ensure((fs.existsSync(file)?read(file):null)===expected,'File changed during operation: '+file)
}
export function taskStore(){
  const common=fs.realpathSync.native(git('rev-parse','--git-common-dir'))
  const store=path.join(home,'projects',hash(common),'tasks.json')
  safe(store)
  return store
}
export function config(file: string, schema: string) {
  safe(file)
  let data
  try { data = parse(read(file), { maxAliasCount: 0 }) }
  catch { throw Error('Invalid YAML in '+file) }
  const ajv = new Ajv()
  ensure(ajv.validate(JSON.parse(asset('schemas/' + schema + '.json')), data), ajv.errorsText())
  return data
}
export function profile(cwd = process.cwd()) {
  const file = path.join(home, 'profiles.yaml')
  if (!fs.existsSync(file)) return 'restricted'
  const bindings = config(file,'profiles') as Record<string,string>
  const actual = fs.realpathSync(cwd)
  const matches = Object.entries(bindings).filter(([base]) => {
    ensure(path.isAbsolute(base), 'Profile roots must be absolute')
    if (!fs.existsSync(base)) return false
    const rel = path.relative(fs.realpathSync(base), actual)
    return !path.isAbsolute(rel) && rel !== '..' && !rel.startsWith('..' + path.sep)
  })
  if (new Set(matches.map(x => x[1])).size !== 1) return 'restricted'
  const selected = matches[0][1]
  if (selected === 'personal') {
    let folder = actual
    for (;;) {
      const metadata = path.join(folder,'.ai','project.yaml')
      if (fs.existsSync(metadata)) {
        const data = config(metadata,'project') as {ownership:string}
        if (data.ownership !== 'personal') return 'restricted'
      }
      if (path.dirname(folder) === folder) break
      folder = path.dirname(folder)
    }
  }
  return selected
}
