// The small model's pick over the word match's first 8 candidates, cached in
// pNNN.pick.json: bun eval/people/pick.ts [-j 8]. Uses the -kw2 index.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { withKw } from '../../hooks/kw'
import { candidates, type Skill } from '../../hooks/match'
import { PICK_MANY } from '../../hooks/pick'
import { BUILTIN } from '../builtin'
// EVAL_LANG=en: the English speakers in eval/people-en.
const dir = process.env.EVAL_LANG === 'en' ? `${import.meta.dir}/../people-en` : import.meta.dir
const jobs = Number(process.argv[process.argv.indexOf('-j') + 1]) || 8
const kwOf = (id: string, f = 'kw2') => (existsSync(`${dir}/${id}.${f}.json`) ? JSON.parse(readFileSync(`${dir}/${id}.${f}.json`, 'utf8')) : null)
// KW_BOTH=1: the English index on top (.kwen.json), picks cached in .pickboth.json.
const both = process.env.KW_BOTH === '1'
export const PICK = both ? 'pickboth' : 'pick'
const kwB = kwOf('builtin') ?? {}
const enB = (both && kwOf('builtin', 'kwen')) || {}
const sk = (n: string, d: string, kw: any, en: any = {}): Skill => withKw(withKw({ name: n, desc: d.slice(0, 400), hay: `${n} ${d.slice(0, 400)}`.toLowerCase() }, kw[n]), en[n])
export function catalog(id: string): Skill[] | null {
  const kw = kwOf(id)
  if (!kw) return null
  const en = (both && kwOf(id, 'kwen')) || {}
  const p = JSON.parse(readFileSync(`${dir}/${id}.json`, 'utf8'))
  return [...BUILTIN.map(([a, b]) => sk(a, b, kwB, enB)), ...p.skills.map((s: any) => sk(s.name, s.desc, kw, en))]
}
if (import.meta.main) {
  const todo = readdirSync(dir).filter(f => /^p\d+\.json$/.test(f)).map(f => f.slice(0, -5)).filter(id => !existsSync(`${dir}/${id}.${PICK}.json`) && existsSync(`${dir}/${id}.kw2.json`) && (!both || existsSync(`${dir}/${id}.kwen.json`)))
  let next = 0
  await Promise.all(Array.from({ length: jobs }, async () => {
    while (next < todo.length) {
      const id = todo[next++]!
      const cat = catalog(id)!
      const p = JSON.parse(readFileSync(`${dir}/${id}.json`, 'utf8'))
      const qs: string[] = [...p.cases.map((c: any) => c.q), ...p.nothing]
      const items = qs.map(text => ({ text, cands: candidates(cat, text) })).filter(it => it.cands.length)
      const proc = Bun.spawn(['claude', '-p', '--model', 'haiku', '--tools', '', '--output-format', 'text'], { stdin: Buffer.from(PICK_MANY(items)), stdout: 'pipe', stderr: 'pipe' })
      const out = await new Response(proc.stdout).text()
      await proc.exited
      const m = out.match(/\{[\s\S]*\}/)
      let got: Record<string, string> = {}
      try { got = m ? JSON.parse(m[0]) : {} } catch {}
      const res: Record<string, string> = {}
      items.forEach((it, i) => { const v = String(got[String(i + 1)] ?? ''); res[it.text] = it.cands.some(s => s.name === v) ? v : '' })
      writeFileSync(`${dir}/${id}.${PICK}.json`, JSON.stringify(res))
      console.log(`${id} ${Object.values(res).filter(Boolean).length}/${items.length}`)
    }
  }))
}
