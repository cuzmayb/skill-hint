// Do thinking skills reach everyone? Each person's own catalog (eval/people*) plus the
// thinking skills eval/think/gen.ts gave them, against the messages written for those.
// bun eval/think/score.ts [-held] [-v] [-pick [-n 20]]   (even ids are tuned against, odd ids held back)
// -pick: also the small model's pick after a send (cached in pNNN.pick.json), for the first n people.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { withKw } from '../../hooks/kw'
import { candidates, suggest, type Skill } from '../../hooks/match'
import { PICK_MANY } from '../../hooks/pick'
import { BUILTIN } from '../builtin'

const held = process.argv.includes('-held')
const verbose = process.argv.includes('-v')
const withPick = process.argv.includes('-pick')
const limit = withPick ? Number(process.argv[process.argv.indexOf('-n') + 1]) || 20 : Infinity
async function pickAll(file: string, cat: Skill[], qs: string[]): Promise<Record<string, string>> {
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'))
  const items = qs.map(text => ({ text, cands: candidates(cat, text) })).filter(it => it.cands.length)
  const proc = Bun.spawn(['claude', '-p', '--model', 'haiku', '--tools', '', '--output-format', 'text'], { stdin: Buffer.from(PICK_MANY(items)), stdout: 'pipe', stderr: 'pipe' })
  const out = await new Response(proc.stdout).text()
  await proc.exited
  let got: Record<string, string> = {}
  try { got = JSON.parse(out.match(/\{[\s\S]*\}/)?.[0] ?? '{}') } catch {}
  const res: Record<string, string> = {}
  items.forEach((it, i) => { const v = String(got[String(i + 1)] ?? ''); res[it.text] = it.cands.some(s => s.name === v) ? v : '' })
  writeFileSync(file, JSON.stringify(res))
  return res
}
const load = (f: string) => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : {})
const skill = (name: string, desc: string, ...kws: Record<string, any>[]): Skill =>
  kws.reduce((s, kw) => withKw(s, kw[name]), { name, desc: desc.slice(0, 400), hay: `${name} ${desc.slice(0, 400)}`.toLowerCase() } as Skill)

type Think = { who: string; think: { name: string; desc: string }[]; cases: { q: string; want: string[] }[]; nothing: string[] }
for (const lang of ['ko', 'en']) {
  const src = `${import.meta.dir}/../${lang === 'ko' ? 'people' : 'people-en'}`
  const b = [load(`${src}/builtin.kw2.json`), load(`${src}/builtin.kwen.json`)]
  let n = 0, found = 0, first = 0, quiet = 0, nothing = 0, people = 0, pFound = 0, pQuiet = 0
  const dir = `${import.meta.dir}/${lang}`
  if (!existsSync(dir)) continue
  for (const f of readdirSync(dir).filter(f => /^p\d+\.json$/.test(f)).sort()) {
    const id = f.slice(0, -5)
    if ((Number(id.slice(1)) % 2 === 1) !== held) continue
    const t = JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')) as Think
    const own = load(`${src}/${f}`) as { skills?: { name: string; desc: string }[] }
    const kw = [load(`${src}/${id}.kw2.json`), load(`${src}/${id}.kwen.json`)]
    const cat = [...BUILTIN.map(([nm, d]) => skill(nm, d, ...b)), ...(own.skills ?? []).map(s => skill(s.name, s.desc, ...kw)), ...t.think.map(s => skill(s.name, s.desc))]
    const thinkNames = new Set(t.think.map(s => s.name))
    if (people >= limit) break
    people++
    const asks = t.cases.filter(c => c.want?.length)
    const pick = withPick ? await pickAll(`${dir}/${id}.pick.json`, cat, [...asks.map(c => c.q), ...(t.nothing ?? [])]) : {}
    for (const c of t.cases.filter(c => c.want?.length)) {
      const r = suggest(cat, c.q).map(x => x.name)
      n++
      if (r.some(x => c.want.includes(x))) found++
      else if (verbose) console.log(`  ${lang} ${id} miss  ${c.q} -> ${r.join(', ') || '(none)'}  want ${c.want.join('|')}`)
      if (c.want.includes(r[0] ?? '')) first++
      if (r.some(x => c.want.includes(x)) || c.want.includes(pick[c.q] ?? '')) pFound++
    }
    for (const q of t.nothing ?? []) {
      const r = suggest(cat, q).map(x => x.name)
      nothing++
      if (!r.some(x => thinkNames.has(x))) quiet++
      if (!r.some(x => thinkNames.has(x)) && !thinkNames.has(pick[q] ?? '')) pQuiet++
      else if (verbose) console.log(`  ${lang} ${id} noise ${q} -> ${r.join(', ')}`)
    }
  }
  const pct = (a: number, b: number) => `${Math.round((a / (b || 1)) * 100)}%`
  console.log(`${lang} ${held ? 'held' : 'tune'}: ${people} people, shown ${pct(found, n)} (first ${pct(first, n)}) of ${n} thinking asks; quiet ${pct(quiet, nothing)} of ${nothing} look-alikes${withPick ? `; with the pick after a send: shown ${pct(pFound, n)}, quiet ${pct(pQuiet, nothing)}` : ''}`)
}
