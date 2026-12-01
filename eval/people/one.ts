// The app's way, one prompt per call, against the batched pick: bun eval/people/one.ts p029 p071
import { readFileSync } from 'node:fs'
import { candidates } from '../../hooks/match'
import { PICK_PROMPT, parsePick } from '../../hooks/pick'
import { catalog } from './pick'
// EVAL_LANG=en: the English speakers in eval/people-en.
const dir = process.env.EVAL_LANG === 'en' ? `${import.meta.dir}/../people-en` : import.meta.dir
let same = 0, all = 0, right1 = 0, picks1 = 0, rightB = 0, picksB = 0
for (const id of process.argv.slice(2)) {
  const cat = catalog(id)!
  const p = JSON.parse(readFileSync(`${dir}/${id}.json`, 'utf8'))
  const batch = JSON.parse(readFileSync(`${dir}/${id}.pick.json`, 'utf8')) as Record<string, string>
  const want = new Map<string, string[]>(p.cases.map((c: any) => [c.q, Array.isArray(c.want) ? c.want : []]))
  const qs: string[] = [...p.cases.map((c: any) => c.q), ...p.nothing]
  const jobs = qs.map(q => async () => {
    const cands = candidates(cat, q)
    if (!cands.length) return
    const r = Bun.spawn(['claude', '-p', '--model', 'haiku', '--tools', '', '--output-format', 'text'], { stdin: Buffer.from(PICK_PROMPT(q, cands)), stdout: 'pipe' })
    const one = parsePick(await new Response(r.stdout).text(), cands)
    const b = batch[q] ?? ''
    all++; if (one === b) same++
    else console.log(`  ${id} one=${one || 'none'} batch=${b || 'none'} want=${(want.get(q) ?? []).join('|') || '-'}  ${q}`)
    const w = want.get(q) ?? []
    if (one) { picks1++; if (w.includes(one)) right1++ }
    if (b) { picksB++; if (w.includes(b)) rightB++ }
  })
  for (let i = 0; i < jobs.length; i += 3) await Promise.all(jobs.slice(i, i + 3).map(j => j()))
}
console.log(`same answer ${same}/${all}; one-by-one right ${right1}/${picks1}, batched right ${rightB}/${picksB}`)
