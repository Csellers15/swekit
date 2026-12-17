import path from 'node:path'
import os from 'node:os'
import fs from 'node:fs'
import { ensure, safe, save, hash, home, read, locked, unchanged } from './core.ts'
import { skill, skills } from './skills.ts'

const folders: Record<string,string> = {codex:'.agents',gemini:'.gemini',claude:'.claude',generic:'.swekit'}
export function native(host:string, action='preview', ...flags:string[]) {
  ensure(Object.hasOwn(folders,host),'Unknown adapter')
  ensure(['preview','install','remove','rollback'].includes(action),'Invalid operation')
  const apply=flags.includes('--apply')
  const args=flags.filter(f=>f!=='--apply')
  ensure(!args.length || (args.length===2 && args[0]==='--dir' && args[1]),'Expected --dir DIRECTORY')
  const base=path.resolve(args[1] || path.join(os.homedir(),folders[host],'skills'))
  safe(base)
  const state=path.join(home,'native',hash(base)+'.json')
  const run=()=>applyNative(state,base,action,apply)
  return apply && action!=='preview'?locked(state,run):run()
}
function applyNative(state:string,base:string,action:string,apply:boolean){
  safe(state)
  type Files = Record<string,string>
  const meta:{current:Files,previous?:Files}=fs.existsSync(state)?JSON.parse(read(state)):{current:{}}
  const proposed:Files={}
  for(const name of skills()){
    const key='swekit-'+name
    proposed[key]=skill(name).replace(/^name: .+$/m,'name: '+key)
  }
  const next=action==='remove'?{}:action==='rollback'?meta.previous:proposed
  ensure(next,'No previous skill snapshot')
  const changes=[]
  for(const key of new Set([...Object.keys(next),...Object.keys(meta.current)])){
    ensure(/^swekit-[a-z-]+$/.test(key),'Invalid skill name')
    const file=path.join(base,key,'SKILL.md')
    safe(file)
    const old=meta.current[key]
    ensure(old!==undefined ? fs.existsSync(file) && read(file)===old : !fs.existsSync(path.dirname(file)),'Unmanaged, edited or missing skill: '+key)
    if(old!==next[key])changes.push({key,file,old,content:next[key]})
  }
  if(apply && action!=='preview' && changes.length){
    const done=[]
    try {
      for(const c of changes){
        unchanged(c.file,c.old??null)
        if(c.content===undefined) fs.unlinkSync(c.file)
        else save(c.file,c.content,c.old!==undefined)
        done.push(c)
      }
      save(state,JSON.stringify({current:next,previous:meta.current}),fs.existsSync(state))
    } catch(err) {
      for(const c of done.reverse()){
        unchanged(c.file,c.content??null)
        if(c.old===undefined) fs.unlinkSync(c.file)
        else save(c.file,c.old,true)
      }
      throw err
    }
    for(const c of changes) if(c.content===undefined) {
      try {fs.rmdirSync(path.dirname(c.file))} catch { /* preserve additional files */ }
    }
  }
  return {base,action,applied:apply && action!=='preview',changed:changes.map(c=>c.key)}
}
