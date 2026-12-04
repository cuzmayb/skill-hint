import { atom, read, update } from 'claude-code'
import type { EngineInterface as Engine, Register } from 'claude-code'

import type { Draft, Focus, Rec } from '../types'
import { after, asks, candidates, frontmatter, recall, suggest, thinks, tokens, words } from './match'
import type { Hit, Learned, Skill } from './match'
import { KW_MAX_TOKENS, KW_PROMPT, parseKw, withKw, type Kw, type Lang } from './kw'
import { PICK_PROMPT, parsePick } from './pick'

const PANE = 'skill-hint'
const focus = atom({ plugin: 'skill-hint', key: 'focus' } as const, { recs: [], prompts: 0, last: '' } as Focus, {
  shape: 'focus-2',
})
const draft = atom({ plugin: 'skill-hint', key: 'draft' } as const, { text: '', recs: [] } as Draft, {
  shape: 'draft-1',
})
// The band above the prompt, hidden for this session by its × or /skill-hint off.
const off = atom({ plugin: 'skill-hint', key: 'off' } as const, false, { shape: 'off-1' })
const setOff = async ($: Engine, v: boolean) => {
  await update($, off, () => v)
  $.ui.toast(v ? 'Suggestions above the prompt are off. /skill-hint on turns them back on.' : 'Suggestions above the prompt are on.')
}
let draftKey = ''
// Bumped by each keystroke and each send: a scoring that finishes after a newer one is dropped.
let draftSeq = 0
// The text being typed in the prompt box, kept without a redraw.
let latestText = ''

// ponytail: catalog lives in a module variable, rebuilt lazily after a reload.
// The promise is kept, so keystrokes that arrive while it loads share one scan.
let catalog: Promise<Skill[]> | undefined


async function skillsIn($: Engine, dir: string, prefix: string): Promise<Skill[]> {
  const found: Skill[] = []
  let entries
  try {
    entries = await $.fs.list(dir)
  } catch {
    return found
  }
  for (const ent of entries) {
    if (ent.kind === 'file') continue
    try {
      const head = await $.fs.read(`${dir}/${ent.name}/SKILL.md`, { length: 4000 })
      const fm = frontmatter(String(head))
      const name = prefix + (fm.name || ent.name)
      const desc = (fm.desc || '').slice(0, 400)
      found.push({ name, desc, hay: `${name} ${desc}`.toLowerCase() })
    } catch {
      // no SKILL.md in this folder
    }
  }
  return found
}

function loadCatalog($: Engine): Promise<Skill[]> {
  catalog ??= buildCatalog($)
    .then(async base => {
      baseList = base
      ko ??= (await $.store.get(KO).catch(() => undefined)) === true
      for (const l of langs()) {
        indexes[l] = await readKw($, l)
        void indexMissing($, base, l).catch(() => {})
      }
      return withAll(base)
    })
    .catch(err => {
      catalog = undefined
      throw err
    })
  return catalog
}

// --- keyword index: how people ask for each skill, written once by a small model ---
// Kept in $.store by skill name with a hash of the description it was written
// from; a changed description is written again. Matching itself never calls a model.
// ponytail: one haiku call per 40 new skills, once, three at a time; nothing retries a failed batch this session.
// English always; Korean too once the person has typed Hangul (remembered in KO).
const KW: Record<Lang, string> = { en: 'kw-en', ko: 'kw-v2' }
const KO = 'ko-seen'
const BATCH = 40
type KwIndex = Record<string, { h: string; k: Kw }>
const indexing = new Set<Lang>()
const indexes: Partial<Record<Lang, KwIndex>> = {}
let baseList: Skill[] | undefined
let ko: boolean | undefined
const langs = (): Lang[] => (ko ? ['en', 'ko'] : ['en'])
const withAll = (base: Skill[]) => base.map(s => langs().reduce((x, l) => withKw(x, fresh(indexes[l] ?? {}, s)), s))
const hash = (t: string) => {
  let h = 5381
  for (let i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0
  return h.toString(36)
}
const fresh = (kw: KwIndex, s: Skill) => (kw[s.name]?.h === hash(s.desc) ? kw[s.name]!.k : undefined)
const readKw = async ($: Engine, lang: Lang) => ((await $.store.get(KW[lang]).catch(() => undefined)) ?? {}) as KwIndex

// The first Hangul the person types turns the Korean index on, for this and later sessions.
async function noticeKo($: Engine, text: string): Promise<void> {
  if (ko !== false || !/[\uac00-\ud7a3]/.test(text) || !baseList) return
  ko = true
  await $.store.set(KO, true)
  indexes.ko = await readKw($, 'ko')
  catalog = Promise.resolve(withAll(baseList))
  await indexMissing($, baseList, 'ko')
}

async function indexMissing($: Engine, base: Skill[], lang: Lang): Promise<void> {
  const todo = base.filter(s => s.desc && !fresh(indexes[lang] ?? {}, s))
  if (indexing.has(lang) || todo.length === 0) return
  indexing.add(lang)
  const batches: Skill[][] = []
  for (let i = 0; i < todo.length; i += BATCH) batches.push(todo.slice(i, i + BATCH))
  // Three batches at a time; their writes go one after another so none is lost.
  let writes = Promise.resolve()
  const run = async (batch: Skill[]) => {
    const r = await $.model.complete({ model: 'haiku', prompt: KW_PROMPT(batch, lang), maxTokens: KW_MAX_TOKENS })
    if (!r.isAnswered) return
    const got = parseKw(r.text)
    writes = writes.then(async () => {
      // Re-read so another session's batches are kept.
      const all = await readKw($, lang)
      for (const s of batch) if (got[s.name]?.k.length) all[s.name] = { h: hash(s.desc), k: got[s.name]! }
      await $.store.set(KW[lang], all)
      indexes[lang] = all
      catalog = Promise.resolve(withAll(base))
    })
    await writes
  }
  try {
    let next = 0
    await Promise.all(Array.from({ length: 3 }, async () => {
      while (next < batches.length) await run(batches[next++]!)
    }))
  } finally {
    indexing.delete(lang)
  }
}

async function buildCatalog($: Engine): Promise<Skill[]> {
  const home = (await $.env.get('HOME')) ?? ''
  const all = await skillsIn($, `${home}/.claude/skills`, '')
  try {
    const installed = JSON.parse(String(await $.fs.read(`${home}/.claude/plugins/installed_plugins.json`))) as {
      plugins: Record<string, { installPath: string }[]>
    }
    for (const [key, list] of Object.entries(installed.plugins)) {
      const plugin = key.split('@')[0]
      for (const one of list.slice(0, 1)) all.push(...(await skillsIn($, `${one.installPath}/skills`, `${plugin}:`)))
    }
  } catch {
    // no plugins file
  }
  // Every slash command this session can run (built-ins, plugin commands, synced
  // skills) is a candidate; a SKILL.md read above keeps its longer description.
  try {
    const byName = new Map(all.map(s => [s.name, s]))
    for (const c of await $.command.list()) {
      if (c.name === 'skill-hint') continue
      const known = byName.get(c.name)
      if (!known) byName.set(c.name, { name: c.name, desc: c.description, hay: `${c.name} ${c.description}`.toLowerCase() })
      else if (c.description.length > known.desc.length) byName.set(c.name, { ...known, desc: c.description, hay: `${c.name} ${c.description}`.toLowerCase() })
    }
    return [...byName.values()]
  } catch {
    return all
  }
}



// --- learned from use (kept in $.store across sessions) -------------------
// Nothing is hand-listed: each person's own use teaches it. Only a skill the
// person chose counts (typed as /name or picked from the list): the Skill tool
// and subagents fire skill.prompt too, and their picks are not the person's.
// v2: 'learned' held pairs taught by those calls; it is dropped, not migrated.
const LEARNED = 'learned-v2'
let learned: Learned | undefined
// The words of the last plain prompt not yet paired, this session's last chosen
// skill, and the skill a list button put in the box.
let pendingWords: string[] = []
let lastSkill = ''
let picked = ''

const readLearned = async ($: Engine): Promise<Learned> => {
  const v = (await $.store.get(LEARNED).catch(() => undefined)) as Learned | undefined
  return { pairs: v?.pairs ?? [], next: v?.next ?? {} }
}

async function loadLearned($: Engine): Promise<Learned> {
  learned ??= await readLearned($)
  return learned
}

// Read the store again before writing, so another session's pairs since this one
// loaded are kept. ponytail: read-then-write, two sessions in the same instant can still race.
async function learn($: Engine, w: string[], skill: string): Promise<Learned> {
  const l = await readLearned($)
  if (w.length > 0) l.pairs = [...l.pairs, { w, s: skill }].slice(-300)
  if (lastSkill && lastSkill !== skill) {
    const row = (l.next[lastSkill] ??= {})
    row[skill] = (row[skill] ?? 0) + 1
  }
  await $.store.set(LEARNED, l)
  learned = l
  return l
}

// --- after a send: a small model picks one of the word match's candidates ---
// The prompt goes on at once; the pick lands in the pane when it comes back.
// ponytail: one haiku call per sent prompt that shares a word with any skill.
let sendSeq = 0
async function pickFor($: Engine, text: string, skills: Skill[]): Promise<void> {
  const seq = ++sendSeq
  const cands = candidates(skills, text)
  if (cands.length === 0) return
  const r = await $.model.complete({ model: 'haiku', prompt: PICK_PROMPT(text, cands) })
  if (!r.isAnswered || seq !== sendSeq) return
  const name = parsePick(r.text, cands)
  await update($, focus, f => {
    const rest = f.recs.map(x => ({ ...x, sure: false }))
    if (!name) return { ...f, recs: rest }
    const old = rest.find(x => x.name === name)
    const top: Rec = { name, desc: old?.desc || cands.find(c => c.name === name)!.desc, score: Math.max(0, ...rest.map(x => x.score)) + 1, used: old?.used ?? false, why: old?.why ?? [], sure: true }
    return { ...f, recs: [top, ...rest.filter(x => x.name !== name)].slice(0, 14) }
  })
}

const pick = ($: Engine, name: string, text: string) => {
  picked = name
  return $.prompt.fill({ text })
}



function merge(prev: Rec[], fresh: Map<string, Hit>, skills: Skill[]): Rec[] {
  const byName = new Map<string, Rec>(prev.map(r => [r.name, { ...r, score: r.score * 0.5, sure: false }]))
  for (const [name, h] of fresh) {
    const old = byName.get(name)
    const desc = old?.desc ?? skills.find(k => k.name === name)?.desc ?? ''
    byName.set(name, { name, desc, score: (old?.score ?? 0) + h.score, used: old?.used ?? false, why: h.why })
  }
  const list = [...byName.values()].filter(r => r.used || r.score > 0.5)
  list.sort((a, b) => b.score - a.score)
  return list.slice(0, 14)
}


// Rescore what is being typed; a redraw only when its search words changed.
async function setDraft($: Engine, text: string): Promise<void> {
  latestText = text
  // The same words can be a request or a remark (PDF 두 개 / why are pdfs so big?).
  const found = [...tokens(text).keys()].join(' ')
  // A doubt or a choice can carry no search word at all (thoughts?), and still asks for a thinking skill.
  const think = thinks(text.toLowerCase()).join(' ')
  const key = `${found}|${asks(text)}|${think}`
  if (key === draftKey) return
  draftKey = key
  const seq = ++draftSeq
  // A box that starts with a slash command has its skill already.
  const recs = (found === '' && think === '') || text.trimStart().startsWith('/') ? [] : suggest(await loadCatalog($), text, recall(await loadLearned($), text))
  void noticeKo($, text).catch(() => {})
  if (seq !== draftSeq) return
  await update($, draft, () => ({ text, recs }))
}

function oneLine(desc: string): string {
  const first = desc.split(/(?<=[.!?])\s/)[0] ?? ''
  return first.length > 90 ? `${first.slice(0, 89)}…` : first
}

// The first four of a list are pressed by 1-4 while their band or pane has the keys.
const digit = (i: number) => (i < 4 ? { hotkey: String(i + 1) } : {})
// The terminal draws a plain Button's hotkey itself (`1: label`); elsewhere the label carries it.
const numbered = (surface: string, i: number, name: string) => (i < 4 && surface !== 'terminal' ? `${i + 1}  /${name}` : `/${name}`)

// --- hooks ---------------------------------------------------------------

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    lastSkill = ''
    pendingWords = []
    await $.command.register({ name: 'skill-hint', description: 'Open the skill suggestions for this session' })
    // The pane opens only on /skill-hint; the band above the prompt needs no pane.
    return next(e)
  })

  on('command.run', { command: 'skill-hint' }, async ($, e) => {
    const arg = e.args.trim()
    if (arg === 'off' || arg === 'on') {
      await setOff($, arg === 'off')
      return { text: arg === 'off' ? 'Skill hint band off.' : 'Skill hint band on.' }
    }
    await $.ui.open({ id: PANE, title: 'Skill hint' })
    return { text: 'Skill hint opened.' }
  })

  on('prompt.submit', async ($, e, next) => {
    try {
      draftKey = ''
      draftSeq++
      await update($, draft, () => ({ text: '', recs: [] }))
      const skills = await loadCatalog($)
      const last = e.text.trim().replace(/\s+/g, ' ').slice(0, 40)
      const cmd = e.text.trimStart().match(/^\/(\S+)/)?.[1]
      if (cmd && skills.some(s => s.name === cmd)) {
        // A picked button carries the words typed before it; a typed /name pairs the plain prompt before it.
        const w = picked === cmd ? words(e.text) : pendingWords
        const l = await learn($, w, cmd)
        pendingWords = []
        lastSkill = cmd
        const followers = after(l, cmd)
        await update($, focus, f => ({
          ...f,
          prompts: f.prompts + 1,
          last,
          recs: merge(f.recs.map(r => (followers.has(r.name) ? { ...r, used: false } : r)), followers, skills),
        }))
      } else {
        // The list keeps only what the band would show: the same MIN/NEAR cutoffs.
        const fresh = new Map(suggest(skills, e.text, recall(await loadLearned($), e.text)).map(r => [r.name, { score: r.score, why: r.why }]))
        pendingWords = cmd ? [] : words(e.text)
        await update($, focus, f => ({ recs: merge(f.recs, fresh, skills), prompts: f.prompts + 1, last }))
        if (!cmd && !(await read($, off))) void pickFor($, e.text, skills).catch(() => {})
      }
    } catch {
      // a scoring failure never blocks the prompt
    }
    picked = ''
    return next(e)
  })

  on('prompt.edit', async ($, e, next) => {
    const box = await next(e)
    // Not awaited: the key's answer never waits for the scoring.
    void setDraft($, box.text).catch(() => {})
    return box
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const { text, recs } = await read($, draft)
    if (recs.length === 0 || e.props.hasSurvey || (await read($, off))) return next(e)
    const { Box, Text, Button } = $.ui.resolve(e)
    return (
      <Box flexDirection="row" gap={2} flexWrap="wrap">
        <Text dimColor>Try</Text>
        {recs.map((r, i) => (
          <Button key={r.name} {...digit(i)} plain onPress={() => pick($, r.name, `/${r.name} ${latestText || text}`)}>
            {/* The sure one in bold; the rest are dim guesses. */}
            <Text bold={r.sure} dimColor={!r.sure}>{numbered(e.surface, i, r.name)}</Text>
            {r.sure && <Text color="green"> {r.why.slice(0, 2).map(w => `'${w}'`).join(' ')}</Text>}
          </Button>
        ))}
        <Button key="off" plain onPress={() => void setOff($, true).catch(() => {})}>
          <Text dimColor>×</Text>
        </Button>
      </Box>
    )
  })

  on('skill.prompt', async ($, e, next) => {
    // Shown as used this session, however it ran; learning is prompt.submit's (typed or picked only).
    const desc = typeof e.frontmatter.description === 'string' ? e.frontmatter.description.slice(0, 400) : ''
    await update($, focus, f => {
      const old = f.recs.find(r => r.name === e.skill)
      const used: Rec = { name: e.skill, desc: old?.desc || desc, score: old?.score ?? 0, used: true, why: old?.why ?? [] }
      return { ...f, recs: [used, ...f.recs.filter(r => r.name !== e.skill)].slice(0, 14) }
    }).catch(() => {})
    return next(e)
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { recs, last } = await read($, focus)
    const bandOff = await read($, off)
    const { Box, Text, Button } = $.ui.resolve(e)
    const toggle = (
      <Button key="band" plain onPress={() => void setOff($, !bandOff).catch(() => {})}>
        <Text dimColor>Suggestions above the prompt: {bandOff ? 'off (press to turn on)' : 'on (press to turn off)'}</Text>
      </Button>
    )
    const top = recs.filter(r => !r.used).slice(0, 6)
    const used = recs.filter(r => r.used)

    if (recs.length === 0)
      return (
        <Box flexDirection="column" gap={1}>
          <Text dimColor>Send a prompt and the skills that fit it, with the reason, collect here.</Text>
          {toggle}
        </Box>
      )

    return (
      <Box flexDirection="column" gap={1}>
        <Box flexDirection="column">
          <Text bold>Suggested now</Text>
          {last !== '' && <Text dimColor>Last prompt: {last}</Text>}
        </Box>
        {top.length === 0 && <Text dimColor>Nothing new to suggest.</Text>}
        {top.map((r, i) => (
          <Box key={r.name} flexDirection="column">
            <Button key={r.name} {...digit(i)} plain onPress={() => pick($, r.name, `/${r.name} `)}>
              <Text bold={r.sure}>{numbered(e.surface, i, r.name)}</Text>
              {r.sure && <Text color="cyan"> fits this prompt</Text>}
              {r.why.length > 0 && <Text color="green"> because of {r.why.slice(0, 3).map(w => `'${w}'`).join(' ')}</Text>}
            </Button>
            <Text dimColor>  {oneLine(r.desc)}</Text>
          </Box>
        ))}
        {used.length > 0 && (
          <Box flexDirection="column">
            <Text bold>Used this session</Text>
            <Text dimColor>{used.map(r => `/${r.name}`).join('  ')}</Text>
          </Box>
        )}
        <Text dimColor>Press one to put it in the prompt. Suggestions from older prompts sink over time.</Text>
        {toggle}
      </Box>
    )
  })
}
