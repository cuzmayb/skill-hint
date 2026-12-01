// Scores the small model's pick (pNNN.pick.json) next to the word match: bun eval/people/pickscore.ts [-held]
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { suggest } from '../../hooks/match'
import { catalog, PICK } from './pick'
// EVAL_LANG=en: the English speakers in eval/people-en.
const dir = process.env.EVAL_LANG === 'en' ? `${import.meta.dir}/../people-en` : import.meta.dir
const held = process.argv.includes('-held')
const pct = (a: number, b: number) => `${Math.round((a / (b || 1)) * 100)}%`
let cases = 0, picked = 0, pickRight = 0, found = 0, foundPick = 0, nothing = 0, nPick = 0, nBand = 0, people = 0
const per: { id: string; recall: number; sure: number; quiet: number }[] = []
for (const f of readdirSync(dir).filter(f => f.endsWith(`.${PICK}.json`) && /^p\d+\./.test(f))) {
  const id = f.split('.')[0]!
  if ((Number(id.slice(1)) % 2 === 1) !== held) continue
  const pick = JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')) as Record<string, string>
  const cat = catalog(id)!
  const p = JSON.parse(readFileSync(`${dir}/${id}.json`, 'utf8'))
  const cs = p.cases.filter((c: any) => Array.isArray(c.want) && c.want.length)
  const ns: string[] = [...p.nothing, ...p.cases.filter((c: any) => !Array.isArray(c.want) || !c.want.length).map((c: any) => c.q)]
  people++
  let pc = 0, pr = 0, fd = 0, q = 0
  for (const c of cs) {
    cases++
    const k = pick[c.q] ?? ''
    const band = suggest(cat, c.q).map(r => r.name)
    if (k) { picked++; pc++; if (c.want.includes(k)) { pickRight++; pr++ } }
    if (c.want.includes(k)) foundPick++
    if (c.want.includes(k) || band.some(x => c.want.includes(x))) { found++; fd++ }
  }
  for (const n of ns) {
    nothing++
    const k = pick[n] ?? ''
    if (k) { nPick++; pc++ }
    const b = suggest(cat, n).length > 0
    if (b) nBand++
    if (!k && !b) q++
  }
  per.push({ id, recall: fd / cs.length, sure: pc ? pr / pc : 1, quiet: q / ns.length })
}
console.log(`${held ? 'held' : 'tune'} ${people} people, ${cases} cases, ${nothing} idle`)
console.log(`  pick alone: recall ${pct(foundPick, cases)}, right when it picks ${pct(pickRight, picked + nPick)}, quiet on idle ${pct(nothing - nPick, nothing)}`)
console.log(`  band (word match) on idle: shows something ${pct(nBand, nothing)}`)
console.log(`  pick or band: recall ${pct(found, cases)}`)
const v = (k: 'recall' | 'sure' | 'quiet') => per.map(r => r[k]).sort((a, b) => a - b)
for (const k of ['recall', 'sure', 'quiet'] as const) console.log(`  per person ${k}: p10 ${pct(v(k)[Math.floor(per.length / 10)]!, 1)} min ${pct(v(k)[0]!, 1)}`)
console.log(`  meets recall .95 & sure .9: ${per.filter(r => r.recall >= 0.95 && r.sure >= 0.9).length}/${per.length}`)
