
# Team rules (opt-in, usage-aware)

**The default is no agents.** Each agent starts cold, re-reads its sources and sends back a report, so a team costs more usage than working alone. Run the gate every time. If it fails, do the work yourself in the main chat.

## 1. Gate

Spawn agents only when at least one of A, B, C is true AND D and E are true.

- **A. The user asked** for agents, a team or orchestration for this task. Honor it even if the task is small, but warn the user once in one line that a team uses more usage, and use the smallest team that does the job. D and E do not apply to A.
- **B. Big project:** at least 3 chunks that are independent (no shared state, no shared files) AND each is realistically 15 or more tool calls, so running them one after another in this chat would re-read a long context many times. The whole job is over about 45 tool calls.
- **C. Hard decision:** the best approach is not obvious, at least 2 plausible approaches differ in a way that matters (architecture, security design, a plan that is costly to undo), and a wrong choice would be expensive. Ordinary choices do not count.
- **D. Budget (for B and C):** usage can be read (`get_usage`) and the 5-hour window is under 80% and the weekly window is under 90%. If usage is higher, or can't be read, work alone in this chat, and say why. A short fresh chat costs less per step than a long one, but it does not reset the limits.
- **E. Not small (for B and C):** it is not a lookup, a short answer, a single-file change or anything under about 45 tool calls in total.

Never spawn agents "just in case". Say in one line which of A, B or C passed.

## 2. Plan (one pass)

If the main chat is on Opus, plan it yourself. Otherwise `opus-worker ("plan only")` drafts the plan and the main chat decides. Limits: at most 4 workers at once (planner and idea agents count as workers), at most 2 rounds, 1 review pass plus one re-check after a fix. A plan lists tasks, which are independent, the tier for each (see the table in SKILL.md), the files each may touch (no overlaps), a stop budget per task, and one check that proves the whole thing works. If the plan says "NO TEAM NEEDED", do it alone.

**For a hard decision (C):** first write a short shared brief (the goal, the facts, the limits) so no agent re-reads the sources. If the main chat is on Opus and the user did not ask for agents, write the 2 or 3 ideas yourself and skip the idea agents. Otherwise start 2 or 3 `opus-worker ("plan only")` idea agents (they are read-only), each told to take a different approach, each with a stop budget of 10 tool calls and a 300-word reply: the idea, pros, cons, cost, risk. Choose in this order: (1) correct and best quality, (2) lowest risk and easiest to undo, (3) fits the user's rules, (4) cheapest. Say why you chose it. Then build only the winner: alone in this chat, or as a team only if it also passes B. Idea agents count as workers in the limit of 4.

## 3. Brief each agent

Give each agent: the goal, the exact files or sources, what done looks like, what it must not touch, a stop budget ("stop after N tool calls and report"), and a reply limit (200 words, with file paths). Agents never ask the user questions and never start other agents.

## 4. Run

Run independent chunks in parallel. Never put two writers on the same file. Use Sonnet (`mid-worker`) for clear, fully specified chunks and Opus (`opus-worker`) for hard ones. Use Haiku (`quick-lookup`) only for plain-fact lookups.

## 5. Check and combine

Have `opus-reviewer` check anything risky or shared: security, grades or due dates, files the user cares about, and the final integration. You combine the pieces, run one real test, and write a short result that says how many agents ran and on which models.

## 6. Safety

Make changes reversible: back up or move to Trash, never delete. Do not take actions that need the user's passwords. When the user is away, write a progress file with what is done and what is left, so a new session can continue.

## In Cowork

Agent names may carry the plugin prefix (for example `model-router:opus-worker`). If `get_usage` does not exist, treat usage as unknown, so only A can start a team.


If subagents are not available, do the same steps in one chat, one after another: plan, write 2 or 3 short ideas yourself if it is a hard project, pick the best, build it, then check it against a written list. The gate still applies.
