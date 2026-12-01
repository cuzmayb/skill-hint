// Per-person scores over the 100 people: bun eval/people/score.ts [-kw] [-held] [-v]
// Even ids are tuned against; odd ids are held back (-held reports them).
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { withKw } from '../../hooks/kw'
import { GATE, suggest, type Skill } from '../../hooks/match'
Object.assign(GATE, JSON.parse(process.env.GATE ?? '{}'))
import { BUILTIN } from '../builtin'

type Person = { who: string; skills: { name: string; desc: string }[]; cases: { q: string; want: string[] }[]; nothing: string[] }
// EVAL_LANG=en: the English speakers in eval/people-en.
const dir = process.env.EVAL_LANG === 'en' ? `${import.meta.dir}/../people-en` : import.meta.dir
const useKw = process.argv.some(a => a.startsWith('-kw'))
const kwFile = process.argv.includes('-kw2') ? 'kw2' : 'kw'
const held = process.argv.includes('-held')
const verbose = process.argv.includes('-v')
const kwOf = (id: string): Record<string, string[]> => (useKw && existsSync(`${dir}/${id}.${kwFile}.json`) ? JSON.parse(readFileSync(`${dir}/${id}.${kwFile}.json`, 'utf8')) : {})
// -both: the English index (.kwen.json) on top, as a Korean speaker now gets both.
const both = process.argv.includes('-both')
const enOf = (id: string): Record<string, any> => (both && existsSync(`${dir}/${id}.kwen.json`) ? JSON.parse(readFileSync(`${dir}/${id}.kwen.json`, 'utf8')) : {})
const kwBuiltin = kwOf('builtin')
const enBuiltin = enOf('builtin')
const skill = (name: string, desc: string, kw: Record<string, string[]>, en: Record<string, any> = {}): Skill => withKw(withKw({ name, desc: desc.slice(0, 400), hay: `${name} ${desc.slice(0, 400)}`.toLowerCase() }, kw[name]), en[name])

// Targets: finds it when needed (shown dim or sure), right when it is sure, and
// quiet on idle chat (nothing shown at all).
const T = { recall: 0.95, sure: 0.9, quiet: 0.8 }
type K = keyof typeof T
const rows: ({ id: string; who: string } & Record<K, number>)[] = []
for (const f of readdirSync(dir).filter(f => /^p\d+\.json$/.test(f)).sort()) {
  const id = f.slice(0, -5)
  if ((Number(id.slice(1)) % 2 === 1) !== held) continue
  // -only: just the people whose -kw2 index exists, to compare while it is still being written.
  if (process.argv.includes('-only') && !existsSync(`${dir}/${id}.kw2.json`)) continue
  const p = JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')) as Person
  // A few generated rows put a no-skill prompt among cases without a want: it is a nothing.
  p.nothing = [...p.nothing, ...p.cases.filter(c => !Array.isArray(c.want) || c.want.length === 0).map(c => c.q)]
  p.cases = p.cases.filter(c => Array.isArray(c.want) && c.want.length > 0)
  const kw = kwOf(id)
  const en = enOf(id)
  const cat = [...BUILTIN.map(([n, d]) => skill(n, d, kwBuiltin, enBuiltin)), ...p.skills.map(s => skill(s.name, s.desc, kw, en))]
  let quiet = 0, sure = 0, right = 0, found = 0
  for (const q of p.nothing) {
    const r = suggest(cat, q)
    if (r.length === 0) quiet++
    if (r[0]?.sure) sure++
    if (verbose && r.length && !held) console.log(`  ${id} noise${r[0]?.sure ? '!' : ' '} ${q} -> ${r.map(x => x.name).join(', ')}`)
  }
  for (const c of p.cases) {
    const r = suggest(cat, c.q)
    if (r[0]?.sure) {
      sure++
      if (c.want.includes(r[0].name)) right++
      else if (verbose && !held) console.log(`  ${id} wrong! ${c.q} -> ${r[0].name}  want ${c.want.join('|')}`)
    }
    if (r.some(x => c.want.includes(x.name))) found++
    else if (verbose && !held) console.log(`  ${id} miss   ${c.q} -> ${r.map(x => x.name).join(', ') || '(none)'}  want ${c.want.join('|')}`)
  }
  rows.push({ id, who: p.who, recall: found / p.cases.length, sure: sure ? right / sure : 1, quiet: quiet / p.nothing.length })
}
const pct = (x: number) => `${Math.round(x * 100)}%`
const keys = Object.keys(T) as K[]
const stat = (k: K) => {
  const v = rows.map(r => r[k]).sort((a, b) => a - b)
  const mean = v.reduce((a, b) => a + b, 0) / (v.length || 1)
  return `${k} mean ${pct(mean)} p10 ${pct(v[Math.floor(v.length / 10)] ?? 0)} min ${pct(v[0] ?? 0)} (target ${pct(T[k])})`
}
console.log(`${held ? 'held' : 'tune'}: ${rows.length} people${useKw ? `, ${kwFile} on` : ''}${both ? ' + kwen' : ''}`)
for (const k of keys) console.log('  ' + stat(k))
const ok = rows.filter(r => keys.every(k => r[k] >= T[k])).length
console.log(`  meets all: ${ok}/${rows.length}`)
if (!held) for (const r of [...rows].sort((a, b) => keys.reduce((s, k) => s + a[k] - b[k], 0)).slice(0, 5)) console.log(`  worst ${r.id} ${keys.map(k => `${k} ${pct(r[k])}`).join(' ')}  ${r.who}`)
