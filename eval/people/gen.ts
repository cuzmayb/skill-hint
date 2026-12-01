// 100 people from different fields, each with their own skill catalog and the
// prompts they would type, written by a model that never sees the matcher.
// bun eval/people/gen.ts personas | people [-j 6]. EVAL_LANG=en writes English
// speakers into eval/people-en instead.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { BUILTIN } from '../builtin'

const en = process.env.EVAL_LANG === 'en'
const dir = en ? `${import.meta.dir}/../people-en` : import.meta.dir
mkdirSync(dir, { recursive: true })
const ask = async (model: string, prompt: string): Promise<string> => {
  const p = Bun.spawn(['claude', '-p', '--model', model, '--tools', '', '--output-format', 'text'], { stdin: Buffer.from(prompt), stdout: 'pipe', stderr: 'pipe' })
  const out = await new Response(p.stdout).text()
  await p.exited
  return out
}
const json = (t: string) => {
  const m = t.match(/[[{][\s\S]*[\]}]/)
  return m ? JSON.parse(m[0]) : undefined
}

const PERSONAS = `List 100 different people in Korea who use an AI assistant (Claude) at work or for life, each with their own installed set of "skills" (slash commands). Spread them widely: about 15 software developers of different kinds, and the rest across design, marketing, sales, finance/accounting, law, medicine/nursing, research/academia (various sciences and humanities), teaching, students, journalism/writing, translation, HR, operations/logistics, manufacturing/hardware engineering, architecture, real estate, retail/small business owners, content creators, musicians/artists, church/nonprofit, public servants, parents/household, hobbyists, retirees. Vary age, seniority and how technical they are.

JSON array only, 100 items: [{"id": "p001", "who": "<one line in Korean: field, role, what they mostly do with Claude>"}, ...]`

const PERSON = (who: string) => `Person: ${who}

1) Invent this person's installed Claude skills: 15-35 skills that fit what they do (field-specific ones plus a few general ones like docx, pdf, pptx, xlsx, deep-research if they'd use them). Each has a short kebab-case name (optionally "plugin:name") and a realistic description of 1-3 sentences in the style of public skill marketplaces: mostly English, about 1 in 5 written in Korean. Make some skills overlap in topic, as real catalogs do. Every person also has these built-in commands, do not repeat them: ${BUILTIN.map(([n]) => n).join(', ')}.

2) Write 30 prompts this person would actually type into the chat box, in their natural Korean (casual or polite as fits them, varied endings and lengths, field jargon, some English words if natural):
- 20 where some skill (theirs or a built-in) is genuinely the right tool. At least half describe only the situation or goal, without any word from that skill's name or description. "want" lists every skill that would be a right suggestion.
- 10 where no skill fits: ordinary questions, chit-chat, status remarks, one-off factual asks. At least 5 of these should casually contain a word that also appears in one of their skill descriptions, in a sentence that is not asking for that tool.

JSON only:
{"skills": [{"name": "...", "desc": "..."}], "cases": [{"q": "...", "want": ["..."]}], "nothing": ["..."]}`

const PERSONAS_EN = `List 100 different people who use an AI assistant (Claude) in English at work or for life, each with their own installed set of "skills" (slash commands). Mostly the US, UK, Canada, Australia and India, some from Europe, Africa and Southeast Asia who work in English. Spread them widely: about 15 software developers of different kinds, and the rest across design, marketing, sales, finance/accounting, law, medicine/nursing, research/academia (various sciences and humanities), teaching, students, journalism/writing, translation, HR, operations/logistics, manufacturing/hardware engineering, architecture, real estate, retail/small business owners, content creators, musicians/artists, church/nonprofit, public servants, parents/household, hobbyists, retirees. Vary age, seniority and how technical they are.

JSON array only, 100 items: [{"id": "p001", "who": "<one line in English: field, role, what they mostly do with Claude>"}, ...]`

const PERSON_EN = (who: string) => `Person: ${who}

1) Invent this person's installed Claude skills: 15-35 skills that fit what they do (field-specific ones plus a few general ones like docx, pdf, pptx, xlsx, deep-research if they'd use them). Each has a short kebab-case name (optionally "plugin:name") and a realistic description of 1-3 sentences in English, in the style of public skill marketplaces. Make some skills overlap in topic, as real catalogs do. Every person also has these built-in commands, do not repeat them: ${BUILTIN.map(([n]) => n).join(', ')}.

2) Write 30 prompts this person would actually type into the chat box, in their natural English (casual or formal as fits them, lowercase and typos where natural, varied lengths, field jargon and abbreviations):
- 20 where some skill (theirs or a built-in) is genuinely the right tool. At least half describe only the situation or goal, without any word from that skill's name or description. "want" lists every skill that would be a right suggestion.
- 10 where no skill fits: ordinary questions, chit-chat, status remarks, one-off factual asks. At least 5 of these should casually contain a word that also appears in one of their skill descriptions, in a sentence that is not asking for that tool.

JSON only:
{"skills": [{"name": "...", "desc": "..."}], "cases": [{"q": "...", "want": ["..."]}], "nothing": ["..."]}`

const mode = process.argv[2]
const jobs = Number(process.argv[process.argv.indexOf('-j') + 1]) || 6
if (mode === 'personas') {
  const v = json(await ask('sonnet', en ? PERSONAS_EN : PERSONAS))
  writeFileSync(`${dir}/personas.json`, JSON.stringify(v, null, 1))
  console.log(`${v.length} personas`)
} else if (mode === 'people') {
  const people = JSON.parse(readFileSync(`${dir}/personas.json`, 'utf8')) as { id: string; who: string }[]
  const todo = people.filter(p => !existsSync(`${dir}/${p.id}.json`))
  let next = 0
  const worker = async () => {
    while (next < todo.length) {
      const p = todo[next++]!
      try {
        const v = json(await ask('sonnet', (en ? PERSON_EN : PERSON)(p.who)))
        if (!v?.skills?.length || !v?.cases?.length) throw new Error('empty')
        writeFileSync(`${dir}/${p.id}.json`, JSON.stringify({ who: p.who, ...v }, null, 1))
        console.log(`ok ${p.id}`)
      } catch (e) {
        console.log(`fail ${p.id} ${String(e).slice(0, 80)}`)
      }
    }
  }
  await Promise.all(Array.from({ length: jobs }, worker))
}
