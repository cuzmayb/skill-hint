# skill-hint

[한국어](README.ko.md)

Once you have dozens or hundreds of skills installed in Claude Code, it gets hard to remember which one fits the moment. skill-hint watches what you type and suggests the installed skill that fits, with the reason.

- **While you type**, a line above the prompt shows candidates: the sure one in bold, guesses dimmed. Press 1-3 to put `/skill-name` in the prompt.
- **After you send**, a small model (haiku) reads the top 8 word-match candidates and picks the one that fits this prompt, or none. The pick shows at the top of the `/skill-hint` pane. Your prompt never waits for it.
- **It learns from use.** A skill you choose is remembered with the words you used, and comes back for similar prompts.
- **It reads doubt and choices too.** Skills that question a plan or weigh options (a devil's advocate, a panel of advisors, a decision matrix, whatever their author named them) come up when a message doubts a plan or weighs options ("should I go with A or B", "am I missing something"), even with no word from their description.

Works in English and Korean. Small talk and passing remarks ("ugh my build took forever today") mostly stay quiet: the pick after send says nothing for 94% of them, and the line above the prompt shows something for about 1 in 4.

## Install

In Claude Code, type:

```
/plugin install skill-hint --marketplace cuzmayb/skill-hint
```

Answer `y` to `Add marketplace?` and pick the user scope. From a shell:

```bash
claude plugin install skill-hint --marketplace cuzmayb/skill-hint
```

In the desktop app, press + next to the prompt, open Plugins, add the marketplace `cuzmayb/skill-hint`, then Add plugin.

## Use

| Command | What it does |
|---|---|
| `/skill-hint` | Open the suggestion pane |
| `/skill-hint off` | Turn off the line above the prompt and the pick after send |
| `/skill-hint on` | Turn them back on |

The × at the end of the suggestion line also turns it off.

## Cost

- **Keyword index.** On your first keystroke, haiku is called once per 40 skills to write down the words people use when they need each skill. It is written once and only rewritten when a skill's description changes. 600 skills is about 15 calls of roughly 20k output tokens each; suggestions are rougher for the 5 to 10 minutes until it finishes. If you type Korean, a Korean index is written once as well.
- **Pick after send.** One haiku call per sent prompt that shares a word with some skill. Prompts that match nothing cost nothing.
- **While you type, no model is called.**

## How well it works

Measured on 200 made-up people: 100 who write in English and 100 who write in Korean, across very different jobs (lawyers, nurses, accountants, translators, YouTubers, chip engineers, parents, retirees, and about 15 kinds of developer in each set). For each person a model (sonnet) wrote the 21-30 skills they would plausibly install and about 35 things they would actually type: about 21 requests that have a right skill, and about 14 lines that should get no suggestion (10 pieces of small talk, plus a few remarks that mention a skill's topic without asking for anything). Rules were tuned on the even-numbered half and checked on the odd-numbered half, which was never used for tuning.

Results on the held-out half:

| | English | Korean |
|---|---|---|
| The needed skill shows in the line or the pane | 98% | 98% |
| The skill picked after send is right | 95% | 95% |
| Small talk gets no pick after send | 94% | 94% |
| Small talk shows nothing in the line while typing | 78% | 76% |

Per person rather than on average, 41 of 50 English and 42 of 50 Korean speakers clear both "needed skill shows 95%" and "pick is right 90%". The worst person's picks were right 59% of the time in English and 71% in Korean. The prompts were written by a model, so real phrasing may differ. The data and scripts are in `eval/people-en/` and `eval/people/`.

```bash
EVAL_LANG=en bun eval/people/score.ts -kw2 -held    # line above the prompt, English
EVAL_LANG=en bun eval/people/pickscore.ts -held     # pick after send, English
bun eval/people/score.ts -kw2 -both -held           # Korean
KW_BOTH=1 bun eval/people/pickscore.ts -held
```

### Thinking skills

Skills that question a plan or weigh options are asked for by the shape of a message, not by its topic. skill-hint recognises them by what their description says (rebuttal, blind spots, several viewpoints, trade-offs, in English or Korean), and recognises three shapes in a message, listed side by side in both languages:

| Shape | English | Korean |
|---|---|---|
| Doubting your own plan | am I missing something, prove me wrong, would this hold up | 이대로 가도 될까, 내가 놓친 거 있나, 반박해줘 |
| Torn between options | A or B?, torn between, keep going back and forth | 할지 말지 고민, A랑 B 중 뭐가 나을까, 오락가락해 |
| Wanting other views | how would X and Y each see it, second opinion | 각각 어떻게 볼지, 찬반 다 들어보고 |

When a message has one of these shapes and you have such a skill, it keeps one place in the line next to the skills for the message's topic, and your thinking skills are always among the candidates the small model reads after send. These shapes count as a request only for people who have a thinking skill, so nothing changes for anyone else. Choices of food, clothes or what to watch, opinions on a show, and fact checks ("is it true that...") are left out.

Measured on the same 200 people. A model (sonnet) gave each person 1-3 thinking skills, named and described differently each time, 7 messages where one fits, and 3 look-alikes that should get none (what to eat, an opinion on a show, a fact check). Held-out half:

| | English | Korean |
|---|---|---|
| A thinking skill that fits shows in the line while typing | 60% | 71% |
| It shows in the line or as the pick after send (20 people each) | 79% | 84% |
| Look-alikes get no thinking skill, pick included | 93% | 98% |

The line catches what the phrase lists cover, and the pick after send catches more by meaning. The tuned half scores 90% or more on the line alone, so the lists still miss phrasings they were not tuned on. Part of the look-alike filter was widened after reading held-out misses, so the last row is a little optimistic. Before this, the same messages got a thinking skill 2-3% of the time. The data and scripts are in `eval/think/`.

```bash
bun eval/think/score.ts -held               # line above the prompt
bun eval/think/score.ts -held -pick -n 20   # with the pick after send (calls haiku)
```

## Develop

```bash
claude plugin test .
claude plugin validate .
```

`hooks/match.ts` does the word match and the thinking-skill shapes (`THINK`), `hooks/kw.ts` the keyword index, `hooks/pick.ts` the pick after send, and `hooks/register.tsx` the UI and events.

## License

MIT
