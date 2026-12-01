// Keyword index for each person's catalog, by the plugin's own prompt (haiku):
// bun eval/people/kw.ts [-j 8]. Built-ins are indexed once, in builtin.kw2.json.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { KW_PROMPT, parseKw, type Kw, type Lang } from '../../hooks/kw'
import type { Skill } from '../../hooks/match'
import { BUILTIN } from '../builtin'

// EVAL_LANG=en: the English speakers in eval/people-en.
const dir = process.env.EVAL_LANG === 'en' ? `${import.meta.dir}/../people-en` : import.meta.dir
// The index language is the set's own; -en on the Korean set writes the English one beside it (.kwen.json).
const lang: Lang = process.env.EVAL_LANG === 'en' || process.argv.includes('-en') ? 'en' : 'ko'
const file = process.env.EVAL_LANG !== 'en' && lang === 'en' ? 'kwen' : 'kw2'
const jobs = Number(process.argv[process.argv.indexOf('-j') + 1]) || 8
const skill = (name: string, desc: string): Skill => ({ name, desc, hay: `${name} ${desc}`.toLowerCase() })
async function index(skills: Skill[]): Promise<Record<string, Kw>> {
  const out: Record<string, Kw> = {}
  for (let i = 0; i < skills.length; i += 40) {
    const p = Bun.spawn(['claude', '-p', '--model', 'haiku', '--tools', '', '--output-format', 'text'], { stdin: Buffer.from(KW_PROMPT(skills.slice(i, i + 40), lang)), stdout: 'pipe', stderr: 'pipe' })
    Object.assign(out, parseKw(await new Response(p.stdout).text()))
    await p.exited
  }
  return out
}
const todo: [string, Skill[]][] = []
if (!existsSync(`${dir}/builtin.${file}.json`)) todo.push(['builtin', BUILTIN.map(([n, d]) => skill(n, d))])
for (const f of readdirSync(dir).filter(f => /^p\d+\.json$/.test(f))) {
  const id = f.slice(0, -5)
  if (existsSync(`${dir}/${id}.${file}.json`)) continue
  const v = JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')) as { skills: { name: string; desc: string }[] }
  todo.push([id, v.skills.map(s => skill(s.name, s.desc))])
}
let next = 0
await Promise.all(
  Array.from({ length: jobs }, async () => {
    while (next < todo.length) {
      const [id, skills] = todo[next++]!
      const kw = await index(skills)
      writeFileSync(`${dir}/${id}.${file}.json`, JSON.stringify(kw))
      console.log(`${id} ${Object.keys(kw).length}/${skills.length}`)
    }
  }),
)
