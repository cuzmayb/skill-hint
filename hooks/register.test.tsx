import { expect, test } from 'claude-code/testing'
import { tokens } from './match'

const PANE = {
  plugin: 'skill-hint',
  component: 'Pane',
  requestId: 'skill-hint',
  props: {
    title: 'Skill hint',
    isFocused: false,
    bodyColumns: 60,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 30 },
    view: {},
  },
} as const

// The row above the prompt box, where suggestions show while typing.
const BAND = {
  plugin: 'skill-hint',
  component: 'AbovePrompt',
  requestId: 'band',
  surface: 'desktop',
  props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 5, bodyColumns: 80, scroll: { offset: 0, bodyRows: 5 }, view: {} },
} as const

const FILES: Record<string, string> = {
  '/h/.claude/skills/jaso/SKILL.md': '---\nname: jaso\ndescription: 볼트 근거로 기업별 자소서 초안을 쓴다\n---\n',
  '/h/.claude/skills/deploy/SKILL.md': '---\nname: deploy\ndescription: >\n  Deploy the app to vercel\n---\n',
  '/h/.claude/skills/other/SKILL.md': '---\nname: other\ndescription: unrelated thing\n---\n',
}

test('a prompt lists the matching skill with its reason', async ($, on) => {
  on('env.get', () => ({ value: '/h' }))
  on('fs.list', (_, e) =>
    e.path === '/h/.claude/skills'
      ? { value: ['jaso', 'deploy', 'other'].map(name => ({ name, kind: 'dir' as const, size: 0, mtimeMs: 0, isLink: false })) }
      : { value: [] },
  )
  on('fs.read', (_, e) => {
    const text = FILES[e.path]
    if (text === undefined) throw new Error('missing')
    return { value: text }
  })
  on('prompt.submit', (_, e) => ({ text: e.text }))

  // Two words of jaso's description: one description word alone is below the bar (match.ts MIN).
  await $.prompt.submit({ text: '볼트 근거로 삼성 자소서를 써줘', wait: false, origin: { kind: 'composer' } })

  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const button = await ui.find({ type: 'Button', key: 'jaso' })
  expect(button).toBeTruthy()
  expect(await ui.find({ type: 'Button', key: 'deploy' })).toBeFalsy()
  expect((await ui.find({ type: 'Text', text: /because of .*'자소서'/ }))?.text).toBeTruthy()
  await ui.unmount()

  // The same list draws on the terminal.
  const term = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await term.find({ type: 'Button', key: 'jaso' })).toBeTruthy()
  await term.unmount()
})

test('an empty session says what will appear', async $ => {
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /Send a prompt/ }))?.text).toBeTruthy()
  await ui.unmount()
})

test('typing shows the suggestion above the prompt before sending', async ($, on) => {
  on('env.get', () => ({ value: '/h' }))
  on('fs.list', (_, e) =>
    e.path === '/h/.claude/skills'
      ? { value: ['jaso', 'deploy', 'other'].map(name => ({ name, kind: 'dir' as const, size: 0, mtimeMs: 0, isLink: false })) }
      : { value: [] },
  )
  on('fs.read', (_, e) => {
    const text = FILES[e.path]
    if (text === undefined) throw new Error('missing')
    return { value: text }
  })
  on('prompt.edit', (_, e) => {
    const text = e.text.slice(0, e.start) + e.inputText + e.text.slice(e.end)
    return { text, cursor: text.length }
  })

  // prompt.edit is the engine's own event, not a call on $.prompt's type.
  await ($.prompt as unknown as { edit: (e: object) => Promise<unknown> }).edit({ origin: { kind: 'composer' }, text: '', cursor: 0, start: 0, end: 0, inputText: '배포 해야 해' })

  const band = await $.ui.mount({
    plugin: 'skill-hint',
    component: 'AbovePrompt',
    requestId: 'band',
    surface: 'desktop',
    props: {
      hasSurvey: false,
      isCollapsed: false,
      isWorking: false,
      maxRows: 5,
      bodyColumns: 80,
      scroll: { offset: 0, bodyRows: 5 },
      view: {},
    },
  })
  expect(await band.find({ type: 'Button', key: 'deploy' })).toBeTruthy()

  // Once a suggestion is taken the box starts with its command: nothing more to offer.
  await ($.prompt as unknown as { edit: (e: object) => Promise<unknown> }).edit({ origin: { kind: 'composer' }, text: '배포 해야 해', cursor: 0, start: 0, end: 0, inputText: '/deploy ' })
  expect(await band.find({ type: 'Button', key: 'deploy' })).toBeFalsy()
  await band.unmount()
})

test('a Korean word with an ending still finds its skill while typing', async ($, on) => {
  on('env.get', () => ({ value: '/h' }))
  on('fs.list', (_, e) =>
    e.path === '/h/.claude/skills'
      ? { value: ['jaso', 'deploy', 'other'].map(name => ({ name, kind: 'dir' as const, size: 0, mtimeMs: 0, isLink: false })) }
      : { value: [] },
  )
  on('fs.read', (_, e) => {
    const text = FILES[e.path]
    if (text === undefined) throw new Error('missing')
    return { value: text }
  })
  on('prompt.edit', (_, e) => ({ text: e.inputText, cursor: e.inputText.length }))

  await ($.prompt as unknown as { edit: (e: object) => Promise<unknown> }).edit({ origin: { kind: 'composer' }, text: '', cursor: 0, start: 0, end: 0, inputText: '이거 배포해줘' })

  const ui = await $.ui.mount(BAND)
  expect(await ui.find({ type: 'Button', key: 'deploy' })).toBeTruthy()
  await ui.unmount()
})

test('wondering aloud suggests nothing, a word asking for scrutiny does', async ($, on) => {
  on('env.get', () => ({ value: '/h' }))
  on('fs.list', (_, e) =>
    e.path === '/h/.claude/skills'
      ? { value: ['grilling', 'jaso', 'deploy', 'other'].map(name => ({ name, kind: 'dir' as const, size: 0, mtimeMs: 0, isLink: false })) }
      : { value: [] },
  )
  on('fs.read', (_, e) => {
    if (e.path === '/h/.claude/skills/grilling/SKILL.md') return { value: '---\nname: grilling\ndescription: Grill the user about a plan, decision, or idea to stress-test it\n---\n' }
    const text = FILES[e.path]
    if (text === undefined) throw new Error('missing')
    return { value: text }
  })
  on('prompt.edit', (_, e) => ({ text: e.inputText, cursor: e.inputText.length }))
  const edit = (inputText: string) =>
    ($.prompt as unknown as { edit: (e: object) => Promise<unknown> }).edit({ origin: { kind: 'composer' }, text: '', cursor: 0, start: 0, end: 0, inputText })

  const ui = await $.ui.mount(BAND)
  // 할까 alone names no task: lunch is not a plan to grill.
  await edit('점심 뭐 먹을까')
  expect(await ui.find({ type: 'Button', key: 'grilling' })).toBeFalsy()
  await edit('이 계획 허점 좀 따져봐')
  expect(await ui.find({ type: 'Button', key: 'grilling' })).toBeTruthy()
  // Doubting one's own plan, in either language, with no topic word at all.
  for (const q of ['이대로 가도 될까', 'does this make sense?']) {
    await edit('점심 뭐 먹을까')
    await edit(q)
    expect(await ui.find({ type: 'Button', key: 'grilling' })).toBeTruthy()
  }
  await ui.unmount()
})

test('a skill used after a prompt comes back for a similar prompt, and one that followed twice is offered next', async ($, on) => {
  on('env.get', () => ({ value: '/h' }))
  on('fs.list', (_, e) =>
    e.path === '/h/.claude/skills'
      ? { value: ['grilling', 'plans', 'other'].map(name => ({ name, kind: 'dir' as const, size: 0, mtimeMs: 0, isLink: false })) }
      : { value: [] },
  )
  const skillFiles: Record<string, string> = {
    '/h/.claude/skills/grilling/SKILL.md': '---\nname: grilling\ndescription: Grill the user about a plan\n---\n',
    '/h/.claude/skills/plans/SKILL.md': '---\nname: plans\ndescription: Write an implementation plan\n---\n',
    '/h/.claude/skills/other/SKILL.md': '---\nname: other\ndescription: unrelated thing\n---\n',
  }
  on('fs.read', (_, e) => {
    const text = skillFiles[e.path]
    if (text === undefined) throw new Error('missing')
    return { value: text }
  })
  const store: Record<string, unknown> = {}
  on('store.get', (_, e) => ({ value: store[e.key] }))
  on('store.set', (_, e) => {
    store[e.key] = JSON.parse(JSON.stringify(e.value))
    return { value: undefined }
  })
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('prompt.edit', (_, e) => ({ text: e.inputText, cursor: e.inputText.length }))
  on('skill.prompt', (_, e) => ({ text: e.text }))
  // The person types the skill; the Skill tool running one (skill.prompt alone) teaches nothing.
  const use = (skill: string) => $.prompt.submit({ text: `/${skill}`, wait: false, origin: { kind: 'composer' } })
  const modelRuns = (skill: string) =>
    ($.skill as unknown as { prompt: (e: object) => Promise<unknown> }).prompt({ skill, text: '', frontmatter: {}, source: 'userSettings' })

  await $.prompt.submit({ text: '필요 없어 그 정도면 돼', wait: false, origin: { kind: 'composer' } })
  await modelRuns('other')
  expect(JSON.stringify(store['learned-v2'] ?? null)).not.toContain('other')

  // No word of this prompt is in grilling's description; typing it after teaches the pair.
  await $.prompt.submit({ text: '이 생각 허점 검증해줘', wait: false, origin: { kind: 'composer' } })
  await use('grilling')
  expect(JSON.stringify(store['learned-v2'])).toContain('grilling')
  // Filler words are not learned, so they never bring a skill back.
  expect(JSON.stringify(store['learned-v2'])).not.toContain('필요')

  const band = await $.ui.mount(BAND)
  await ($.prompt as unknown as { edit: (e: object) => Promise<unknown> }).edit({ origin: { kind: 'composer' }, text: '', cursor: 0, start: 0, end: 0, inputText: '이것도 검증을 좀' })
  expect(await band.find({ type: 'Button', key: 'grilling' })).toBeTruthy()
  expect((await band.find({ type: 'Text', text: /'last time' '검증'/ }))?.text).toBeTruthy()
  await band.unmount()
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })

  // grilling then plans twice: opening grilling again offers plans.
  await use('plans')
  await use('grilling')
  await use('plans')
  await use('other')
  await use('grilling')
  expect(await ui.find({ type: 'Button', key: 'plans' })).toBeTruthy()
  expect((await ui.find({ type: 'Text', text: /'after grilling'/ }))?.text).toBeTruthy()
  await ui.unmount()
})

test('a filler word shared by chance with a description suggests nothing', async ($, on) => {
  on('env.get', () => ({ value: '/h' }))
  on('fs.list', (_, e) =>
    e.path === '/h/.claude/skills' ? { value: [{ name: 'apply', kind: 'dir' as const, size: 0, mtimeMs: 0, isLink: false }] } : { value: [] },
  )
  on('fs.read', () => ({ value: '---\nname: apply\ndescription: 채용 지원서 통합 스킬. 모든 지원은 여기서 시작한다\n---\n' }))
  on('prompt.edit', (_, e) => ({ text: e.inputText, cursor: e.inputText.length }))
  const edit = (inputText: string) =>
    ($.prompt as unknown as { edit: (e: object) => Promise<unknown> }).edit({ origin: { kind: 'composer' }, text: '', cursor: 0, start: 0, end: 0, inputText })
  const ui = await $.ui.mount(BAND)
  await edit('모든 파일 정리')
  expect(await ui.find({ type: 'Button', key: 'apply' })).toBeFalsy()
  await edit('채용 공고 정리')
  expect(await ui.find({ type: 'Button', key: 'apply' })).toBeTruthy()
  await ui.unmount()
})

test('a slash command the session lists is suggested though no SKILL.md is on disk', async ($, on) => {
  on('env.get', () => ({ value: '/h' }))
  on('fs.list', () => ({ value: [] }))
  on('fs.read', () => {
    throw new Error('missing')
  })
  on('command.list', () => ({
    value: [
      { name: 'loop', description: 'Run a prompt on a recurring interval', source: 'builtin' as const },
      { name: 'clear', description: 'Clear conversation history', source: 'builtin' as const },
    ],
  }))
  on('prompt.edit', (_, e) => ({ text: e.inputText, cursor: e.inputText.length }))
  const ui = await $.ui.mount(BAND)
  await ($.prompt as unknown as { edit: (e: object) => Promise<unknown> }).edit({ origin: { kind: 'composer' }, text: '', cursor: 0, start: 0, end: 0, inputText: '5분마다 확인해' })
  expect(await ui.find({ type: 'Button', key: 'loop' })).toBeTruthy()
  await ui.unmount()
})

test('the band hides by its × or /skill-hint off, and /skill-hint on brings it back', async ($, on) => {
  on('env.get', () => ({ value: '/h' }))
  on('fs.list', (_, e) =>
    e.path === '/h/.claude/skills'
      ? { value: ['jaso', 'deploy', 'other'].map(name => ({ name, kind: 'dir' as const, size: 0, mtimeMs: 0, isLink: false })) }
      : { value: [] },
  )
  on('fs.read', (_, e) => {
    const text = FILES[e.path]
    if (text === undefined) throw new Error('missing')
    return { value: text }
  })
  on('prompt.edit', (_, e) => ({ text: e.inputText, cursor: e.inputText.length }))
  await ($.prompt as unknown as { edit: (e: object) => Promise<unknown> }).edit({ origin: { kind: 'composer' }, text: '', cursor: 0, start: 0, end: 0, inputText: '배포 해야 해' })

  const band = await $.ui.mount({
    plugin: 'skill-hint',
    component: 'AbovePrompt',
    requestId: 'band',
    surface: 'desktop',
    props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 5, bodyColumns: 80, scroll: { offset: 0, bodyRows: 5 }, view: {} },
  })
  expect(await band.find({ type: 'Button', key: 'deploy' })).toBeTruthy()
  await band.press({ key: 'off' })
  expect(await band.find({ type: 'Button', key: 'deploy' })).toBeFalsy()

  await ($.command as unknown as { run: (e: object) => Promise<unknown> }).run({ command: 'skill-hint', args: 'on' })
  expect(await band.find({ type: 'Button', key: 'deploy' })).toBeTruthy()
  await ($.command as unknown as { run: (e: object) => Promise<unknown> }).run({ command: 'skill-hint', args: 'off' })
  expect(await band.find({ type: 'Button', key: 'deploy' })).toBeFalsy()
  await band.unmount()
})

test('a noun is not cut into another word, and a stop-word stem keeps the English word', async () => {
  // 이미지 is not 이미 ('already') with an ending.
  expect([...tokens('이미지 파일 줄여줘').keys()]).toContain('이미지')
  expect([...tokens('이미지 파일 줄여줘').keys()]).not.toContain('이미')
  // notes is not cut to 'not', a stop word that would drop it.
  expect([...tokens('회의록 정리').keys()]).toContain('notes')
})

test('words a small model wrote once for a skill find it, Hangul adds a Korean index, and typing never calls the model', async ($, on) => {
  on('env.get', () => ({ value: '/h' }))
  on('fs.list', (_, e) =>
    e.path === '/h/.claude/skills'
      ? { value: ['jaso', 'deploy', 'other'].map(name => ({ name, kind: 'dir' as const, size: 0, mtimeMs: 0, isLink: false })) }
      : { value: [] },
  )
  on('fs.read', (_, e) => {
    const text = FILES[e.path]
    if (text === undefined) throw new Error('missing')
    return { value: text }
  })
  const store: Record<string, unknown> = {}
  on('store.get', (_, e) => ({ value: store[e.key] }))
  on('store.set', (_, e) => {
    store[e.key] = JSON.parse(JSON.stringify(e.value))
    return { value: undefined }
  })
  const asked: string[] = []
  const caps: unknown[] = []
  on('model.complete', (_, e) => {
    asked.push(e.prompt)
    caps.push(e.maxTokens)
    return { value: { isAnswered: true as const, text: '{"deploy": ["서버에 올려", "운영 반영"], "jaso": ["자기소개서"], "other": ["기타"]}', usage: { input_tokens: 1, output_tokens: 1, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 } } }
  })
  on('prompt.edit', (_, e) => ({ text: e.inputText, cursor: e.inputText.length }))
  const edit = (inputText: string) =>
    ($.prompt as unknown as { edit: (e: object) => Promise<unknown> }).edit({ origin: { kind: 'composer' }, text: '', cursor: 0, start: 0, end: 0, inputText })

  const ui = await $.ui.mount(BAND)
  // The first keystroke starts the index in the background; the box rescored after it lands finds deploy.
  // English is indexed for everyone; the first Hangul adds one Korean batch.
  await edit('운영')
  await ui.find({ type: 'Text', text: /Try/ })
  await edit('운영 서버에 올려줘')
  expect(await ui.find({ type: 'Button', key: 'deploy' })).toBeTruthy()
  expect(asked).toHaveLength(2)
  expect(asked[0]).toContain('They type in English')
  expect(asked[1]).toContain('They type in Korean')
  // Without a cap the reply for 40 skills comes back empty (kw.ts KW_MAX_TOKENS).
  expect(caps).toEqual([64000, 64000])
  expect(store['ko-seen']).toBe(true)
  expect(JSON.stringify(store['kw-v2'])).toContain('운영 반영')
  await edit('deploy this to prod')
  expect(asked).toHaveLength(2)
  await ui.unmount()
})

test('a remark that mentions a topic stays quiet, a request for it does not', async ($, on) => {
  on('env.get', () => ({ value: '/h' }))
  on('fs.list', (_, e) =>
    e.path === '/h/.claude/skills'
      ? { value: ['pdf', 'deploy', 'other'].map(name => ({ name, kind: 'dir' as const, size: 0, mtimeMs: 0, isLink: false })) }
      : { value: [] },
  )
  on('fs.read', (_, e) => {
    if (e.path === '/h/.claude/skills/pdf/SKILL.md') return { value: '---\nname: pdf\ndescription: Merge, split and fill PDF files\n---\n' }
    const text = FILES[e.path]
    if (text === undefined) throw new Error('missing')
    return { value: text }
  })
  on('prompt.edit', (_, e) => ({ text: e.inputText, cursor: e.inputText.length }))
  const edit = (inputText: string) =>
    ($.prompt as unknown as { edit: (e: object) => Promise<unknown> }).edit({ origin: { kind: 'composer' }, text: '', cursor: 0, start: 0, end: 0, inputText })
  const ui = await $.ui.mount(BAND)
  await edit('PDF 파일은 왜 이렇게 용량이 큰 걸까?')
  expect(await ui.find({ type: 'Button', key: 'pdf' })).toBeFalsy()
  await edit('PDF 두 개 합쳐줘')
  expect(await ui.find({ type: 'Button', key: 'pdf' })).toBeTruthy()
  // Still being typed: no ending yet, the usual bar.
  await edit('PDF 두 개')
  expect(await ui.find({ type: 'Button', key: 'pdf' })).toBeTruthy()
  await edit('why are pdfs so big anyway?')
  expect(await ui.find({ type: 'Button', key: 'pdf' })).toBeFalsy()
  await edit('merge these two pdfs')
  expect(await ui.find({ type: 'Button', key: 'pdf' })).toBeTruthy()
  await ui.unmount()
})

test('after a send, the small model picks one candidate and the pane marks it', async ($, on) => {
  on('env.get', () => ({ value: '/h' }))
  on('fs.list', (_, e) =>
    e.path === '/h/.claude/skills'
      ? { value: ['jaso', 'deploy', 'other'].map(name => ({ name, kind: 'dir' as const, size: 0, mtimeMs: 0, isLink: false })) }
      : { value: [] },
  )
  on('fs.read', (_, e) => {
    const text = FILES[e.path]
    if (text === undefined) throw new Error('missing')
    return { value: text }
  })
  on('prompt.submit', (_, e) => ({ text: e.text }))
  const usage = { input_tokens: 1, output_tokens: 1, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 }
  const asked: string[] = []
  on('model.complete', (_, e) => {
    asked.push(e.prompt)
    // The keyword index gets nothing; the pick answers deploy.
    return { value: { isAnswered: true as const, text: e.prompt.startsWith('Decide') ? 'deploy' : '{}', usage } }
  })

  await $.prompt.submit({ text: 'vercel에 앱 올려줘', wait: false, origin: { kind: 'composer' } })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  // The send does not wait for the pick, so look until it lands in the pane.
  let mark
  for (let i = 0; i < 100 && !mark; i++) {
    mark = await ui.find({ type: 'Text', text: /fits this prompt/ })
    if (!mark) await new Promise(r => setTimeout(r, 10))
  }
  expect(mark).toBeTruthy()
  expect(asked.filter(p => p.startsWith('Decide'))).toHaveLength(1)
  await ui.unmount()

  // Idle chat that shares no word with any skill costs no call.
  await $.prompt.submit({ text: '고마워', wait: false, origin: { kind: 'composer' } })
  expect(asked.filter(p => p.startsWith('Decide'))).toHaveLength(1)
})
