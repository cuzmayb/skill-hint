// Where misses come from: bun eval/people/diag.ts
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { withKw } from '../../hooks/kw'
import { score, suggest, type Skill } from '../../hooks/match'
import { BUILTIN } from '../builtin'
const dir = import.meta.dir
const kwOf = (id: string) => (existsSync(`${dir}/${id}.kw.json`) ? JSON.parse(readFileSync(`${dir}/${id}.kw.json`, 'utf8')) : {})
const kwB = kwOf('builtin')
const sk = (n: string, d: string, kw: any): Skill => withKw({ name: n, desc: d.slice(0, 400), hay: `${n} ${d.slice(0, 400)}`.toLowerCase() }, kw[n])
const c = { nomatch: 0, gated: 0, wrongTop: 0, ok: 0 }
const rank: number[] = []
const ex: string[] = []
for (const f of readdirSync(dir).filter(f => /^p\d+\.json$/.test(f)).sort()) {
  const id = f.slice(0, -5)
  if (Number(id.slice(1)) % 2 === 1) continue
  const p = JSON.parse(readFileSync(`${dir}/${f}`, 'utf8'))
  const kw = kwOf(id)
  const cat = [...BUILTIN.map(([n, d]) => sk(n, d, kwB)), ...p.skills.map((s: any) => sk(s.name, s.desc, kw))]
  for (const k of p.cases.filter((x: any) => Array.isArray(x.want) && x.want.length)) {
    const r = suggest(cat, k.q).map(x => x.name)
    if (r.some(x => k.want.includes(x))) { c.ok++; continue }
    const raw = [...score(cat, k.q)].sort((a, b) => b[1].score - a[1].score).map(x => x[0])
    const i = raw.findIndex(x => k.want.includes(x))
    if (i < 0) { c.nomatch++; if (ex.length < 40) ex.push(`${id} ${k.q}  want ${k.want[0]}`) }
    else if (r.length === 0) { c.gated++; rank.push(i) }
    else c.wrongTop++
  }
}
console.log(c, 'gated rank', rank.filter(x => x === 0).length, 'at #1')
console.log(ex.join('\n'))
