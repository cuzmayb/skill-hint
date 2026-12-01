# skill-hint

[한국어](README.ko.md)

Once you have dozens or hundreds of skills installed in Claude Code, it gets hard to remember which one fits the moment. skill-hint watches what you type and suggests the installed skill that fits, with the reason.

- **While you type**, a line above the prompt shows candidates: the sure one in bold, guesses dimmed. Press 1-3 to put `/skill-name` in the prompt.
- **After you send**, a small model (haiku) reads the top 8 word-match candidates and picks the one that fits this prompt, or none. The pick shows at the top of the `/skill-hint` pane. Your prompt never waits for it.
- **It learns from use.** A skill you choose is remembered with the words you used, and comes back for similar prompts.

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

## Develop

```bash
claude plugin test .
claude plugin validate .
```

`hooks/match.ts` does the word match, `hooks/kw.ts` the keyword index, `hooks/pick.ts` the pick after send, and `hooks/register.tsx` the UI and events.

## License

MIT
