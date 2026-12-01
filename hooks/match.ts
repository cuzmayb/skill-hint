import type { Rec } from '../types'

export type Skill = { name: string; desc: string; hay: string }

// Everyday English that names no task (time, worked, keep...), so a remark does not reach a skill by it.
const STOP_EN = `have has had having was were been being did does done doing get gets got getting go goes going gone went come comes came coming take takes took give gives gave keep keeps kept keeping need needs needed want wants wanted wanting let lets put puts say says said tell told know knows knew think thinks thought feel feels felt look looks looked looking see saw seen work works worked working try tries tried trying help helped thanks thank thx pls please sorry yes yeah yep nope okay sure fine cool nice great good bad better best worse really very just still even again already also too much many more most less some few lot lots little bit kind sort thing things stuff something anything everything nothing someone anyone everyone way ways time times now then today tonight tomorrow yesterday day days week weeks month months year years morning afternoon evening night later soon ago before after since until while during lately recently always never often sometimes usually maybe probably actually basically literally honestly anyway though although because but yet still here there where when who whom whose which while new old big small long short quick quickly fast first last next same other another each every both either own back away out off over under again around through these those them they their theirs she her hers he him his i'm i've i'd i'll im ive id it's its that's what's there's let's don't doesn't didn't can't won't isn't aren't wasn't dont doesnt didnt cant wont isnt arent wasnt lol lmao haha ugh hmm wow oh hey hi hello man guys`
const STOP = new Set(
  'is it to in on of an as at be by do go if me my no or so up us we ok the and for use when with this make why that from into your you are can any not its all how what user asks want like also only one should will about using used 해줘 해봐 해야 이거 그거 저거 있어 있나 하는 하고 같은 그런 이런 어떻게 뭐야 알려줘 그냥 내가 우리 만들 만들어 만들어줘 만들어야 먼저 동안 부터 시간 예쁘게 거야 할게 하자 모든 전부 전체 각각 다른 다시 계속 항상 매번 지금 오늘 여기 거기 근데 그래서 하지만 정말 진짜 너무 많이 조금 같이 함께 나중 이제 아직 바로 시작 시작한다 필요 없어 없이 없는 있는 정도 하는 하면 해서 하게 되게 받을 비슷 새로 적절 치고 좋아 좋은 싶어 싶은 같아 것도 이것 그것 저것 됐어 했어 보고 봐줘 어떤 무슨 제일 가장 보다 대로 번이 김에'.split(' ').concat(STOP_EN.split(' ')),
)

// Most skill descriptions are English: a Korean word also searches its English words.
// Plain English for each word, never the wording of one installed skill: the
// dictionary has to serve any catalog (eval/generic.ts checks that).

const KO: Record<string, string> = {
  고민: 'decision', 결정: 'decision decide', 판단: 'judge decision', 의견: 'opinion feedback', 조언: 'advice',
  디자인: 'design ui', 랜딩: 'landing', 페이지: 'page website', 웹사이트: 'website', 프론트: 'frontend',
  배포: 'deploy deployment', 데모: 'demo', 영상: 'video', 동영상: 'video', 애니메이션: 'animation',
  슬라이드: 'slides deck', 발표: 'presentation slides', 덱: 'deck', 피피티: 'pptx',
  브레인스토밍: 'brainstorm', 아이디어: 'idea brainstorm', 기획: 'plan prd', 계획: 'plan',
  테스트: 'test testing', 버그: 'bug debug', 디버그: 'debug', 에러: 'error debug bug', 리뷰: 'review',
  리팩토링: 'refactor', 문서: 'docs documentation', 리드미: 'readme', 깃허브: 'github', 커밋: 'commit',
  보안: 'security', 성능: 'performance', 데이터: 'data', 차트: 'chart', 대시보드: 'dashboard',
  크롤링: 'scrape crawl', 스크래핑: 'scrape', 검색: 'search', 조사: 'research', 리서치: 'research',
  앱: 'app', 모바일: 'mobile', 서버: 'server backend', 백엔드: 'backend', 데이터베이스: 'database',
  접근성: 'accessibility', 로고: 'logo brand', 브랜드: 'brand', 워크플로: 'workflow', 자동화: 'automation',
  코드: 'code', 고쳐: 'fix debug', 고치: 'fix debug', 오류: 'error debug bug', 느려: 'slow performance', 최적화: 'optimize performance',
  이력서: 'resume', 링크드인: 'linkedin', 프로필: 'profile', 면접: 'interview', 채용: 'hiring',
  논문: 'paper literature', 번역: 'translate', 요약: 'summarize summary', 설명: 'explain',
  메일: 'email', 메시지: 'message', 이메일: 'email', 일정: 'calendar schedule', 캘린더: 'calendar', 노션: 'notion', 슬랙: 'slack',
  스킬: 'skill', 플러그인: 'plugin', 프롬프트: 'prompt', 에이전트: 'agent', 메모리: 'memory', 기억: 'memory',
  엑셀: 'xlsx spreadsheet', 스프레드시트: 'spreadsheet xlsx', 워드: 'docx', 피디에프: 'pdf', 그래프: 'chart graph',
  이미지: 'image', 사진: 'image photo', 아이콘: 'icon', 다이어그램: 'diagram', 도식: 'diagram',
  설계: 'architecture design', 아키텍처: 'architecture', 마이그레이션: 'migration', 릴리즈: 'release', 릴리스: 'release',
  도커: 'docker', 쿠버네티스: 'kubernetes', 파이썬: 'python', 리액트: 'react', 타입스크립트: 'typescript',
  자바스크립트: 'javascript', 스위프트: 'swift', 코틀린: 'kotlin', 플러터: 'flutter', 장고: 'django', 러스트: 'rust',
  만들: 'create', 복잡: 'complex simplify', 단순: 'simple simplify', 질문: 'question interview', 검증: 'verify validate', 따져: 'grill question challenge', 몰아붙: 'grill push', 허점: 'flaw weakness stress-test', 반박: 'challenge', 생각: 'thinking',
  원인: 'root cause debug bug', 공고: 'job posting', 저장소: 'repository codebase', 구조: 'structure', 파악: 'understand explore',
  함수: 'function', 호출: 'callers', 블로그: 'blog article', 노출: 'seo', 말투: 'tone humanize', 확인: 'check',
  failing: 'debug', fails: 'debug', broken: 'debug', faster: 'performance', slow: 'performance',
  // Everyday dev loanwords and verbs (외래어 spelled in Hangul), so English descriptions are reachable.
  빌드: 'build', 컴파일: 'compile build', 깨졌: 'broken fix', 깨진: 'broken fix', 타입: 'type typescript', 린트: 'lint',
  스키마: 'schema database', 디비: 'database', 쿼리: 'query sql', 테이블: 'table', 인덱스: 'index',
  취약: 'vulnerability security', 해킹: 'security', 인증: 'auth authentication', 로그인: 'login auth', 권한: 'permission',
  플랜: 'plan', 계획서: 'plan', 스펙: 'spec', 요구사항: 'requirements prd', 로드맵: 'roadmap plan',
  드래그: 'drag gesture', 스와이프: 'swipe gesture', 제스처: 'gesture', 스크롤: 'scroll', 모션: 'motion animation', 트랜지션: 'transition',
  토큰: 'token', 컨텍스트: 'context', 비용: 'cost', 압축: 'compress',
  트위터: 'twitter', 레딧: 'reddit', 유튜브: 'youtube', 인스타: 'instagram', 소셜: 'social', 게시: 'post publish',
  녹음: 'recording transcript', 강의: 'lecture', 회의록: 'meeting notes', 메모: 'notes memo', 노트: 'notes',
  자기소개: 'cover letter resume', 포트폴리오: 'portfolio',
  스크린샷: 'screenshot', 폼: 'form', 클릭: 'click', 자동: 'automation',
  컴포넌트: 'component', 레이아웃: 'layout', 폰트: 'font typography', 색상: 'color', 반응형: 'responsive',
  배너: 'banner', 썸네일: 'thumbnail', 로딩: 'loading performance', 속도: 'speed performance',
  커밋메시지: 'commit message', 브랜치: 'branch git', 머지: 'merge', 충돌: 'conflict merge', 이슈: 'issue',
  설치: 'install setup', 설정: 'config settings setup', 환경: 'environment', 훅: 'hook', 권장: 'recommend',
  분석: 'analyze analysis', 정리: 'organize', 요약본: 'summary', 비교: 'compare', 추천: 'recommend',
  합치: 'merge combine', 나누: 'split', 변환: 'convert', 추출: 'extract', 업로드: 'upload', 다운로드: 'download',
  예약: 'schedule', 반복: 'recurring repeat', 알림: 'notification',
  돈: 'cost money', 요금: 'cost billing', 명령: 'command', 명령어: 'command', 슬래시: 'slash command', 단축키: 'shortcut keybinding',
  구현: 'implement implementation', 따로: 'separate isolated', 분리: 'separate split isolated', 격리: 'isolated isolation',
  코멘트: 'comment feedback', 피드백: 'feedback', 깔끔: 'clean cleanup simplify', 중복: 'duplicate duplication', 겹치: 'duplicate overlap',
  비효율: 'inefficient efficiency', 효율: 'efficiency', 모듈: 'module', 경계: 'boundary', 연결: 'connect integration', 통합: 'integration',
  대화: 'conversation', 기록: 'history log', 맥락: 'context',
  깃: 'git', 풀리퀘: 'pull request', 브라우저: 'browser', 크롬: 'chrome browser', 역공학: 'reverse', 리버싱: 'reverse',
}


export function frontmatter(text: string): { name?: string; desc?: string } {
  const m = text.match(/^---\n([\s\S]*?)\n---/)
  if (!m) return {}
  const lines = (m[1] ?? '').split('\n')
  const out: { name?: string; desc?: string } = {}
  for (let i = 0; i < lines.length; i++) {
    const kv = (lines[i] ?? '').match(/^(name|description):\s*(.*)$/)
    if (!kv) continue
    let v = (kv[2] ?? '').trim()
    // Indented lines that follow carry on the value, block scalar (|, >) or plain.
    const more: string[] = /^[|>][-+]?$/.test(v) ? [] : [v]
    while (i + 1 < lines.length && /^\s+/.test(lines[i + 1] ?? '')) more.push((lines[++i] ?? '').trim())
    v = more.join(' ').trim()
    v = v.replace(/^["']|["']$/g, '')
    if (kv[1] === 'name') out.name = v
    else out.desc = v
  }
  return out
}

// Each search word with the prompt's own word that produced it, shown as the reason.
// Korean: a noun takes one particle (자소서를, 생각이); a verb chains its endings
// (검증해줘, 되는지). Strip one particle and stop, or else the verb endings while
// three or more syllables remain; a one-syllable leftover is no word (전에, 맞는지).
const PARTICLE = new Set('은는이가을를에의도만로와과'.split(''))
const VERB_END = new Set('지면다요줘해하한할함게라어아야더겠했죠까냐나며고서는'.split(''))
function stemKo(t: string): string {
  if (PARTICLE.has(t[t.length - 1]!)) t = t.slice(0, -1)
  else while (t.length > 2 && VERB_END.has(t[t.length - 1]!)) t = t.slice(0, -1)
  // 되는, 맞는: a one-syllable verb still carrying its ending.
  return t.length < 2 || (t.length === 2 && '는은을한할던'.includes(t[1]!)) ? '' : t
}

// English endings, so trace meets tracing and callers meets calls (matching is by word start).
const stemEn = (t: string) => {
  const s = t.replace(/(ings?|ers?|ed|ies|es|s|e|y)$/, '')
  return s.length >= 3 && !STOP.has(s) ? s : t
}

// What a phrase is for, when no single word says it. Korean strings its intent across
// words (안 돼, 이 줄만, 전에 어떻게 했), so these read the whole text.
// ponytail: a short fixed list of common phrasings; the learned pairs cover the rest.
const PHRASES: [RegExp, string][] = [
  [/안\s?(돼|되|됨|먹)/, 'bug debug'],
  [/(이|한)\s?줄만|살짝|여기만/, 'minimal small'],
  [/그대로\s?두고|동작은?\s?그대로/, 'refactor behavior'],
  [/(끝났|됐|되었)는지|진짜\s?(끝|됐|되)/, 'verify'],
  [/먼저\s?테스트|테스트\s?먼저|테스트부터/, 'test-driven tdd'],
  [/동시에|병렬|나눠서/, 'parallel'],
  [/어디서\s?(호출|쓰|불)/, 'callers trace'],
  [/ai\s?(가\s?쓴|티|같)|사람이\s?쓴/, 'humanize ai-sounding'],
  [/(전에|지난번|예전에|저번에).*(했|어떻게|뭐)/, 'past previous session'],
  [/짧게|간단히\s?(답|말)/, 'terse brief'],
  [/\d+\s?(분|시간|초)\s?마다|매일|주기적/, 'recurring interval'],
  [/앞으로.*(마다|때)|할\s?때마다/, 'from now on whenever'],
  [/검색\s?노출/, 'seo'],
  [/스킬\s?(있|찾|뭐)/, 'find discover'],
]

// Each search word with the prompt's own word that produced it, shown as the reason.
export function tokens(text: string): Map<string, string> {
  const lower = text.toLowerCase()
  // Two letters count in English too: pr, db, ui, qa, ci.
  const raw = lower.match(/[a-z][a-z0-9+#.-]{1,}|[가-힣]{2,}/g) ?? []
  const out = new Map<string, string>()
  const add = (search: string, label: string) => {
    if (search && !out.has(search) && !STOP.has(search)) out.set(search, label)
  }
  for (const t of raw) {
    if (STOP.has(t)) continue
    const ko = /[가-힣]/.test(t)
    // The longest dictionary word it starts with (리뷰해줘 -> 리뷰), or the word itself in English.
    let word = ''
    if (ko) for (let k = t.length; k >= 2 && !word; k--) if (KO[t.slice(0, k)]) word = t.slice(0, k)
    if (!ko && KO[t]) word = t
    const stem = ko ? word || stemKo(t) : stemEn(t)
    add(stem, word || (ko ? stem : t))
    for (const en of (KO[word] ?? '').split(' ')) add(stemEn(en), word)
  }
  // plan.md, next.js: the name before the dot is a word too.
  for (const t of raw) if (/^[a-z][a-z0-9-]+\.[a-z0-9]+$/.test(t)) add(stemEn(t.split('.')[0]!), t)
  for (const [re, en] of PHRASES) {
    const m = lower.match(re)
    if (m) for (const w of en.split(' ')) add(stemEn(w), m[0].trim())
  }
  return out
}

export type Hit = { score: number; why: string[] }

// A prompt's words paired with the skill opened after it, and how often one
// skill followed another (kept by register.tsx in $.store).
export type Pair = { w: string[]; s: string }
export type Learned = { pairs: Pair[]; next: Record<string, Record<string, number>> }

// Korean words keep their first two syllables, so 검증해줘 and 검증을 meet.
// ponytail: crude stemming, a 1-syllable word or a shared 2-syllable prefix can mismatch.
export const key2 = (t: string) => (/[가-힣]/.test(t) ? t.slice(0, 2) : t)
export const words = (text: string) => [...new Set([...tokens(text.replace(/^\/\S+\s*/, '')).keys()].map(key2))].slice(0, 12)

// A past prompt sharing words with this one brings back the skill used then.
// ponytail: plain word overlap over the last 300 pairs; fine at this size.
export function recall(l: Learned, text: string): Map<string, Hit> {
  // Each shared search word, shown by the word typed now that produced it.
  const now = new Map([...tokens(text.replace(/^\/\S+\s*/, ''))].map(([t, label]) => [key2(t), label]))
  const hits = new Map<string, Hit>()
  for (const p of l.pairs) {
    const shared = p.w.filter(w => now.has(w))
    if (shared.length === 0) continue
    const h = hits.get(p.s) ?? { score: 0, why: ['last time'] }
    h.score = Math.max(h.score, shared.length * 3)
    for (const w of shared) if (!h.why.includes(now.get(w)!)) h.why.push(now.get(w)!)
    hits.set(p.s, h)
  }
  return hits
}

// Skills that followed this one at least twice before.
export function after(l: Learned, skill: string): Map<string, Hit> {
  const hits = new Map<string, Hit>()
  for (const [s, n] of Object.entries(l.next[skill] ?? {}))
    if (n >= 2 && s !== skill) hits.set(s, { score: n, why: [`after ${skill}`] })
  return hits
}

// Word matches and learned ones together; the larger score of the two wins.
export function both(a: Map<string, Hit>, b: Map<string, Hit>): Map<string, Hit> {
  const out = new Map(a)
  for (const [s, h] of b) {
    const old = out.get(s)
    out.set(s, old && old.score >= h.score ? old : h)
  }
  return out
}

// A word's start, never mid-word ('plan' finds planning, not explanation). An English
// stem takes only an ending after it, so post finds posting but not postgres; Korean
// takes any (자소서 finds 자소서를).
const SUFFIX = '(?:e|s|es|ed|er|ers|ing|ings|ies|y|ion|ions|or|ors|ation|ations|ication|ications|ment|ments|ly|able|ning|ned|ted|ting|ged|ging|ped|ping)?(?![a-z0-9])'
function wordAt(t: string): RegExp {
  const esc = t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`(^|[^a-z0-9가-힣])${esc}${/[가-힣]/.test(t) ? '' : SUFFIX}`)
}

export function score(skills: Skill[], text: string): Map<string, Hit> {
  const n = skills.length || 1
  // Each word of the prompt counts about once per skill, however many search
  // words it became (배포 -> deploy, deployment).
  const best = new Map<string, Map<string, number[]>>()
  for (const [t, label] of tokens(text)) {
    const at = wordAt(t)
    const found = skills.filter(s => at.test(s.hay))
    if (found.length === 0 || found.length > Math.max(3, n / 4)) continue
    const idf = Math.log(n / found.length)
    for (const s of found) {
      // The name after its plugin prefix: 'anthropic-skills:docx' is not named for skills.
      const v = idf * (at.test(s.name.toLowerCase().split(':').pop()!) ? 2 : 1)
      const row = best.get(s.name) ?? new Map<string, number[]>()
      row.set(label, [...(row.get(label) ?? []), v])
      best.set(s.name, row)
    }
  }
  const hits = new Map<string, Hit>()
  // Its best search word in full, the others it also matched at half.
  const worth = (vs: number[]) => Math.max(...vs) / 2 + vs.reduce((a, b) => a + b, 0) / 2
  for (const [name, row] of best) hits.set(name, { score: [...row.values()].reduce((a, vs) => a + worth(vs), 0), why: [...row.keys()] })
  return hits
}

// Two tiers. A candidate is shown dim once the best one clears DIM (one rare word in
// the catalog is about 1). It is shown sure, as the one to pick, when it also clears
// MIN and leads the next one by MARGIN. MIN above 1 means one description word alone
// never makes a skill sure: it takes two words, the skill's name, or its keywords (kw.ts).
// ponytail: cutoffs read off `bun eval/people/score.ts -kw` (50 tune people); retune there.
// A prompt that asks (해줘, 하자, 싶어), reports trouble (안 돼, 깨졌어, 느려), is still
// being typed (no sentence ending yet: 배포 자동) gets the usual bar, and so does English
// that opens like a command (merge these pdfs) or asks for help.
// A finished remark or a question about a fact (뭐였지, 왜 그럴까, 시간 안 간다 ㅋㅋ)
// mentions a topic in passing and needs a much surer match.
// ponytail: endings read off the last word; a noun-final remark passes as unfinished.
export const GATE = { DIM: 0.6, MIN: 1.25, MIN_REMARK: 3.0, MARGIN: 1.0, NEAR: 0.5 }
const ASKS = /(줘|주세요|주실|줄래|줄\s?수|봐|보자|하자|할래|싶어|싶은데|싶습니다|부탁|필요해|해야\s?(해|돼|되)|안\s?(돼|되|됨|먹|나와|열려)|깨졌|깨져|느려|느리|버벅|에러|오류|실패|막혔|막혀|모르겠|이상해|꼬였|날아갔|멈췄|죽었|튕겨)/
const DONE = /([요다어아야지네까니냐죠래게자라군걸데듯음함됨임]|[.?!~]|ㅋ|ㅎ)\s*$/
// English: a sentence that opens like a remark or a question about a fact
// (why are pdfs so big?, my build was slow today.) and asks for nothing.
// ponytail: opening word and a fixed list of asking phrases; retune on eval/people-en.
const ASKS_EN = /\b(can|could|would|will) (you|u)\b|\bplease\b|\bpls\b|\bhelp\b|\bi (need|want|have to|gotta)\b|\bi'd like\b|\bneed to\b|\blet'?s\b|\bhow (do|can|should|would) (i|we|you)\b|\bhow to\b|\bis there (a|any) way\b|\bwhat'?s the best way\b|\bbroken\b|\berrors?\b|\bfail(s|ed|ing)?\b|\bcrash|\bnot working\b|\b(doesn|isn|won|can)'?t (work|load|build|run|open|start|compile)|\bstuck\b/
const REMARK_EN = /^(why|i|i'm|im|i've|ive|i was|my|we|we're|our|it|it's|its|this|that|that's|the|so|just|thinking|should i|what's a good|whats a good|is the|are the|was|were|lol|lmao|haha|ugh|wow|oh|man|thanks|thank|thx|ok thanks|good morning|morning|happy|finally|honestly|anyone|fun fact|random|who|when|where|how come|how many|how much|how long|how do you (say|spell|pronounce)|what('?s| is| was| does| do) (the|a|an) (difference|meaning|name|time|weather|date|word|capital)|what does|what year|what day|whats the difference|is it (normal|true|ok|okay|weird)|did you know|do you (know|think|remember))\b/
// Casual English rarely ends a sentence with a mark, so the opening word decides.
const asksEn = (t: string) => ASKS_EN.test(t) || !REMARK_EN.test(t)
export const asks = (t: string) => (/[가-힣]/.test(t) ? ASKS.test(t) || !DONE.test(t.trim()) : asksEn(t.trim().toLowerCase()))

// The word match's first few, for the small model to choose from after a send (pick.ts).
export const candidates = (skills: Skill[], text: string, n = 8): Skill[] =>
  [...score(skills, text)].sort((a, b) => b[1].score - a[1].score).slice(0, n).map(([name]) => skills.find(s => s.name === name)!)

export function suggest(skills: Skill[], text: string, extra: Map<string, Hit> = new Map()): Rec[] {
  const ranked = [...both(score(skills, text), extra)].sort((a, b) => b[1].score - a[1].score)
  const top = ranked[0]?.[1].score ?? 0
  const second = ranked[1]?.[1].score ?? 0
  const log = Math.log(skills.length || 1)
  const ask = asks(text)
  if (top < (ask ? GATE.DIM : GATE.MIN_REMARK) * log) return []
  const sure = top >= (ask ? GATE.MIN : GATE.MIN_REMARK) * log && top >= second * (1 + GATE.MARGIN)
  // Kept short: the sure one and two dim guesses at most, or two dim guesses alone.
  return ranked
    .filter(([, h]) => h.score >= top * GATE.NEAR)
    .slice(0, sure ? 3 : 2)
    .map(([name, h], i) => ({ name, desc: skills.find(k => k.name === name)?.desc ?? '', score: h.score, used: false, why: h.why, sure: sure && i === 0 }))
}
