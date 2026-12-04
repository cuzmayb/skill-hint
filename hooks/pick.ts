// After a prompt is sent, a small model reads it with the few skills the word
// match found and says which one, if any, the person needs. One call per prompt
// that has candidates; idle chat with none costs nothing.
import type { Skill } from './match'

export const PICK_RULES = `Decide whether the person is asking for work that one of the listed tools does. Most messages need no tool: answer "none" for small talk, venting, news about their day, remarks, and quick fact or definition questions the assistant can answer by itself, even when they mention the tool's topic. Pick a tool only when the message asks for that tool's kind of work (make, fix, review, analyze, convert, draft...). Tools that question a plan or weigh options are asked for by the message's shape, not its topic: pick one when the person doubts their own plan or decision (is this right, what am I missing, 이대로 가도 될까) or weighs choices and wants views (A or B, pros and cons, 뭐가 나을까, 고민돼), but not for trivial everyday choices like what to eat. Pick only from the list.`

const line = (s: Skill) => `- ${s.name}: ${s.desc.slice(0, 200)}`

export const PICK_PROMPT = (text: string, cands: Skill[]) => `${PICK_RULES}

Message: ${text}

Tools:
${cands.map(line).join('\n')}

Answer with the tool name only, or none.`

// Several messages at once, for the eval: the same rules, one answer line each.
export const PICK_MANY = (items: { text: string; cands: Skill[] }[]) => `${PICK_RULES}

Do this for each numbered message below, each with its own tools. Answer with JSON only: {"1": "<tool name or none>", ...}

${items.map((it, i) => `## ${i + 1}\nMessage: ${it.text}\nTools:\n${it.cands.map(line).join('\n')}`).join('\n\n')}`

export function parsePick(text: string, cands: Skill[]): string {
  const t = text.trim().replace(/^[`"'\s]+|[`"'.\s]+$/g, '')
  return cands.find(s => s.name === t)?.name ?? ''
}
