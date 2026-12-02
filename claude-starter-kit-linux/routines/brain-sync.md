# Brain sync (scheduled task prompt)

Name: brain-sync · Schedule: 8:45, 17:45 and 22:45 {{TIMEZONE}} · Runs only while the Claude app is open.

Prompt to paste:

> Keep {{NAME}}'s Brain app in sync. Small mechanical job: do exactly these steps, few tool calls, no plan, no other edits.
> 1. Run `python3 "<BRAIN_PROJECT_FOLDER>/scripts/dash_snapshot.py"`. Exit code 0 means success (it prints the file it wrote). Only a non-zero exit is a failure: note the last error line and continue.
> 2. Refresh the "Right now" box in `{{NOTES_PATH}}/Home.md`. Read only: the "Current status" section of each active project note in `30 Projects/`, `10 Classes/_checklist.md` (open items, due in 7 days, past due) and the count of `- [ ]` lines in `40 Personal/Reminders from Claude.md`. Rewrite only the lines between `> [!abstract] Right now (updated <date>)` and `> Brain sync rewrites this box every run.`: today's date in the heading, one line per active project (most recently changed first, at most 5), then a School line (n due in 7 days, n past due, soonest item) and a Waiting on you line. Plain words. No secrets or grades. Keep everything else in Home.md exactly.
> 3. Reply with one line: what was refreshed, or what failed. Send no messages. Do not open any other file or website. Never delete anything; use `trash`.

Replace `<BRAIN_PROJECT_FOLDER>` with the full path of the `brain` folder.
Touches: reads project and class notes; writes `Brain/data/local/dash-system.json` and the Right now box in Home.md.
