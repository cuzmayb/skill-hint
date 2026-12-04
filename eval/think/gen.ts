// Thinking skills for everyone: each of the 200 people in eval/people and eval/people-en
// gets 1-3 skills for thinking a decision through (named and described as varied
// marketplace authors would), and the messages they would type when one fits, written
// by a model that never sees the matcher. bun eval/think/gen.ts [-j 6]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const ask = async (prompt: string): Promise<string> => {
  const p = Bun.spawn(['claude', '-p', '--model', 'sonnet', '--tools', '', '--output-format', 'text'], { stdin: Buffer.from(prompt), stdout: 'pipe', stderr: 'pipe' })
  const out = await new Response(p.stdout).text()
  await p.exited
  return out
}
const json = (t: string) => {
  const m = t.match(/\{[\s\S]*\}/)
  return m ? JSON.parse(m[0]) : undefined
}

const PROMPT = (lang: 'ko' | 'en', people: { id: string; who: string }[]) => `Below are ${people.length} people who use an AI assistant (Claude) with installed "skills" (slash commands). They are of every age and walk of life.

For each person:

1) Invent 1-3 general-purpose thinking skills they might have installed from a public marketplace: skills that question or stress-test a plan, play devil's advocate, gather several independent viewpoints, weigh options against each other, or help make a hard decision. Real authors name and describe these very differently, so vary them across people: do not reuse the same name twice, and do not always use words like grill or council. Name: short kebab-case, optionally "plugin:name". Description: 1-3 sentences in marketplace style, ${lang === 'ko' ? 'mostly English, about 1 in 4 written in Korean' : 'in English'}.

2) Write 10 messages this person would actually type, in ${lang === 'ko' ? 'their natural Korean (반말 or 존댓말 as fits them, varied endings and lengths, typos or English words where natural)' : 'their natural English (casual or formal as fits them, lowercase and typos where natural)'}, about their own work or life:
- 7 where one of their thinking skills is genuinely the right tool: they doubt their own plan or decision, are torn between options, want pushback, or want other viewpoints before deciding. Most of these must not use any word from the skill's name or description; describe only the situation. Mix questions and statements, short and long. "want" lists every one of their thinking skills that fits.
- 3 that look similar but need no such skill: a trivial everyday choice (food, clothes, what to watch), asking the assistant's opinion on news or a show, or a quick factual "is it true that..." question.

JSON only, keyed by id:
{"<id>": {"think": [{"name": "...", "desc": "..."}], "cases": [{"q": "...", "want": ["..."]}], "nothing": ["..."]}, ...}

People:
${people.map(p => `- ${p.id}: ${p.who}`).join('\n')}`

const jobs = Number(process.argv[process.argv.indexOf('-j') + 1]) || 6
const batches: { lang: 'ko' | 'en'; people: { id: string; who: string }[] }[] = []
for (const lang of ['ko', 'en'] as const) {
  const src = `${import.meta.dir}/../${lang === 'ko' ? 'people' : 'people-en'}/personas.json`
  mkdirSync(`${import.meta.dir}/${lang}`, { recursive: true })
  const todo = (JSON.parse(readFileSync(src, 'utf8')) as { id: string; who: string }[]).filter(p => !existsSync(`${import.meta.dir}/${lang}/${p.id}.json`))
  for (let i = 0; i < todo.length; i += 10) batches.push({ lang, people: todo.slice(i, i + 10) })
}
let next = 0
const worker = async () => {
  while (next < batches.length) {
    const b = batches[next++]!
    try {
      const v = json(await ask(PROMPT(b.lang, b.people))) as Record<string, unknown>
      let n = 0
      for (const p of b.people) {
        const e = v?.[p.id] as { think?: unknown[]; cases?: unknown[] } | undefined
        if (!e?.think?.length || !e?.cases?.length) continue
        writeFileSync(`${import.meta.dir}/${b.lang}/${p.id}.json`, JSON.stringify({ who: p.who, ...e }, null, 1))
        n++
      }
      console.log(`ok ${b.lang} ${b.people[0]!.id}.. ${n}/${b.people.length}`)
    } catch (e) {
      console.log(`fail ${b.lang} ${b.people[0]!.id} ${String(e).slice(0, 80)}`)
    }
  }
}
await Promise.all(Array.from({ length: jobs }, worker))
