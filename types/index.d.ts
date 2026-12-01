export type Rec = { name: string; desc: string; score: number; used: boolean; why: string[]; sure?: boolean }
export type Focus = { recs: Rec[]; prompts: number; last: string }
export type Draft = { text: string; recs: Rec[] }

declare module 'claude-code' {
  interface PluginState {
    'skill-hint': { focus: Shaped<Focus>; draft: Shaped<Draft>; off: Shaped<boolean> }
  }
}
