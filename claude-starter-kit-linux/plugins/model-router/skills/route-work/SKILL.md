---
name: route-work
description: "Run at the start of EVERY task, any model. First line of your reply: `Router ▸ ALONE|HELPERS|TEAM · overseer YOUR-MODEL · agents NONE-OR-LIST · REASON`. If lookup, short answer, small edit, single-file change or under ~45 tool calls: do it alone on this chat's model, no agents, and stop. Otherwise read this skill. Teams only if the user says \"use agents\"/\"run a team\"."
---

# Pre-check (one or two sentences, in the main chat, no agent)

Is it a lookup, short answer, small edit, or single-file change, or under about 45 tool calls in total? **Then do it here, on this model, with no helper, reviewer or team. Stop reading.**

Otherwise pick the cheapest model that is certain to be right, one model for the whole task:

| Task | Model |
|---|---|
| Plain-fact lookup (list, exists, exact string) | Haiku `quick-lookup`, only if main chat would need 5+ calls |
| Clear edit/draft/format from a given source | Sonnet (this chat if Sonnet; else `mid-worker` only for 10+ calls) |
| Hard debug, multi-step solve, study material | Opus (this chat if Opus; else `opus-worker`) |
| Plan, design, safety, grades, final answer | Main chat, never delegated |

Escalate one tier only on evidence (failed test, wrong check, real doubt), never by default. Haiku never touches school content (grades, due dates, notes). If a helper says "NEEDS A STRONGER MODEL", redo it one tier up.

`opus-reviewer` only when a helper produced something that could change a grade, due date, calendar event, study material or file the user cares about. Skip it for work the main chat did itself.

# Team

Only if the user asked ("use agents", "run a team") or the job has 3+ independent chunks of 15+ calls each, or a costly-to-undo hard decision. Then read `team.md` (next to this file) and follow its gate. No other path starts a team.

# Status line (costs ~25 tokens, no tools)

Start the first reply of each new task with one line, so the user can see what the router is doing:
`Router ▸ ALONE · overseer Opus (this chat) · agents none · small edit`
`Router ▸ HELPERS · overseer Sonnet (this chat) · agents 1× mid-worker (Sonnet), 1× opus-reviewer (Opus) · 12-call draft, feeds a due date`
`Router ▸ TEAM · overseer Opus (this chat) · agents 2× mid-worker (Sonnet), 1× opus-worker (Opus), 1× opus-reviewer (Opus) · you asked for a team`
For a team, add a tiny table after it: agent, model, its piece. If the plan changes (escalation, a helper added), print the line again with what changed. Never print it for follow-up turns of the same task. If the router did nothing, the line says ALONE and that is the proof.

# Context hygiene (biggest saving; 97% of tokens are re-reads)

- About 40 turns: say once that the chat is long and offer a short handoff note for a fresh chat.
- Big output: pipe through `head`/`grep`/`wc` or save to a file and read the part you need. Read files with offset/limit; never re-read a file already in this chat.
- Do not edit a file the app watches mid-chat unless needed.
- If `get_usage` exists and weekly use is 80%+, prefer short fresh chats and no teams.
- Never shorten or weaken an answer, notes, study material or code to save usage.
