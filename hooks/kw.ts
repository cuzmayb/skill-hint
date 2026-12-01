// The words people type for a skill, in their own language, written once per
// skill by a small model: descriptions are mostly English and say what a skill
// is, not how someone asks for it. Matching against them stays local.
import type { Skill } from './match'

// k: words and phrases, q: whole requests as typed. All tools in one batch are
// written together so each one gets the words that tell it apart from the others.
// (Words for what a tool is NOT were tried and cut: they took the right tool down
// more often than a wrong one, eval/people.)
export type Kw = { k: string[]; q: string[] }

// English is written for everyone; Korean is added once the person types Hangul.
export type Lang = 'en' | 'ko'
const HOW: Record<Lang, string> = {
  en: `They type in English.

For each tool give:
- "k": 12-20 short words or phrases (1-4 words): nouns, casual verbs (fix, clean up, run), symptoms, situations, and the jargon of that person's trade.
- "q": 6 whole requests the way people really type them: casual and formal mixed, short and long, some lowercase or with typos, some that never name the topic directly.

Every word in "k" and "q" must point to this tool and not to another tool in the list. Skip generic words that would fit many tools (code, task, file, help, organize).`,
  ko: `They type in Korean, sometimes mixing English terms.

For each tool give:
- "k": 12-20 short Korean words or phrases (2-6 syllables): nouns, casual verbs (고쳐, 정리해, 돌려), symptoms, situations, and the jargon of that person's trade.
- "q": 6 whole requests the way people really type them: 반말 and 존댓말 mixed, short and long, some with English terms or typos, some that never name the topic directly.

Every word in "k" and "q" must point to this tool and not to another tool in the list. Skip generic words that would fit many tools (코드, 작업, 파일, 도와줘, 정리).`,
}

export const KW_PROMPT = (skills: Skill[], lang: Lang = 'en') => `Below is the list of tools one person has installed. For each tool, write what that person would actually type in a chat box when they need it. ${HOW[lang]}

Answer with JSON only: {"<tool name>": {"k": [...], "q": [...]}, ...}

${skills.map(s => `- ${s.name}: ${s.desc}`).join('\n')}`

// One batch of 40 skills is 18-25k output tokens from haiku, thinking included.
// With no cap the call takes $.model.complete's default (1024) and comes back
// with no text (empty-reply), so the index is never written. 64000 is the most
// one reply can hold.
export const KW_MAX_TOKENS = 64000

const strs = (v: unknown, max: number) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, max) : [])

export function parseKw(text: string): Record<string, Kw> {
  const m = text.match(/\{[\s\S]*\}/)
  if (!m) return {}
  try {
    const v = JSON.parse(m[0]) as Record<string, unknown>
    const out: Record<string, Kw> = {}
    for (const [name, e] of Object.entries(v)) {
      // An older index kept a plain list of words.
      if (Array.isArray(e)) out[name] = { k: strs(e, 24), q: [] }
      else if (e && typeof e === 'object') {
        const o = e as Record<string, unknown>
        out[name] = { k: strs(o.k, 24), q: strs(o.q, 8) }
      }
    }
    return out
  } catch {
    return {}
  }
}

// Words and requests join the haystack, so score() treats them as description words.
export function withKw(s: Skill, kw: Kw | string[] | undefined): Skill {
  if (!kw) return s
  const e = Array.isArray(kw) ? { k: kw, q: [] } : kw
  if (!e.k.length && !e.q.length) return s
  return { ...s, hay: `${s.hay} ${[...e.k, ...e.q].join(' ')}`.toLowerCase() }
}
