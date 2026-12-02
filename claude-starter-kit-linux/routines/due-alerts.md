# Due alerts (scheduled task prompt)

Name: due-alerts · Schedule: 07:30 {{TIMEZONE}} every day.

Prompt to paste:

> Tell {{NAME}} what is due in the next 3 days. Read only.
> 1. Read `{{NOTES_PATH}}/10 Classes/_checklist.md`. If Brain is running, also run `brain-cli tasks --human` for live Canvas status (submitted or missing).
> 2. List unchecked items due today, tomorrow and in 3 days, soonest first, with class, title, due time and points. Flag past-due items first.
> 3. If nothing is due, say so in one line.
> 4. Write the list at the top of today's note in `{{NOTES_PATH}}/Daily/<YYYY-MM-DD>.md` under `## Due`. Send nothing anywhere else. Never delete anything.

Touches: reads the checklist and Canvas status; writes one section in today's daily note.
