// How often the right skill is among the first N raw candidates: bun eval/people/cand.ts [-kw2]
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { withKw } from '../../hooks/kw'
import { score, type Skill } from '../../hooks/match'
import { BUILTIN } from '../builtin'
const dir = import.meta.dir
const f = process.argv.includes('-kw2') ? 'kw2' : 'kw'
const kwOf = (id: string) => (existsSync(`${dir}/${id}.${f}.json`) ? JSON.parse(readFileSync(`${dir}/${id}.${f}.json`, 'utf8')) : null)
const kwB = kwOf('builtin') ?? {}
const sk = (n: string, d: string, kw: any): Skill => withKw({ name: n, desc: d.slice(0, 400), hay: `${n} ${d.slice(0, 400)}`.toLowerCase() }, kw[n])
const at = [1, 4, 8, 15]
const hit = at.map(() => 0)
let n = 0
for (const file of readdirSync(dir).filter(x => /^p\d+\.json$/.test(x))) {
  const id = file.slice(0, -5)
  const kw = kwOf(id)
  if (!kw) continue
  const p = JSON.parse(readFileSync(`${dir}/${file}`, 'utf8'))
  const cat = [...BUILTIN.map(([a, b]) => sk(a, b, kwB)), ...p.skills.map((s: any) => sk(s.name, s.desc, kw))]
  for (const c of p.cases.filter((x: any) => Array.isArray(x.want) && x.want.length)) {
    n++
    const raw = [...score(cat, c.q)].sort((a, b) => b[1].score - a[1].score).map(x => x[0])
    at.forEach((k, i) => (hit[i]! += +raw.slice(0, k).some(x => c.want.includes(x))))
  }
}
console.log(`${n} cases`, at.map((k, i) => `top${k} ${Math.round((hit[i]! / n) * 100)}%`).join(' '))
