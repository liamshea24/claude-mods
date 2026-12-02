---
name: health-check
description: "Checks whether {{NAME}}'s school setup is working: notes freshness, Brain running, scheduled tasks and routines, sign-ins that need {{NAME}}, stale grades, and the Mac backup. Read-only. Use when {{NAME}} asks 'is my setup working', 'health check', 'did my runs work', or after any setup change."
---

# Health check

Report what works, what needs {{NAME}} and what is broken, in one short table. Read-only: never fix, delete or change anything during the check. Offer fixes at the end.

## 1. Notes freshness
For each non-archived `{{NOTES_PATH}}/10 Classes/<class>/class.md`: is the latest lesson within about 2 school days? Is `_checklist.md` modified recently? Count overdue unchecked items.

## 2. Brain
- Running: `curl -s -o /dev/null -w "%{http_code}" http://localhost:4810/api/ping` (200 is running; otherwise Brain.app is not open, which is fine).
- `brain-cli status --human` for stale sources.
- Scheduled tasks and routines you set up (see `routines/`): list their recent runs; flag a failed last run or none in about 12 hours.

## 3. Sign-ins (only for a full check)
Open each platform from `class.md` in a browser tab, check whether it shows a login page, then close the tab. Never type a password.

## 4. The Mac (only on macOS, when a shell on the Mac is available; on Linux skip this section)
- Backup (if installed): `launchctl list | grep starterkit` shows the last exit code (0 worked); read `~/Library/Mobile Documents/com~apple~CloudDocs/Mac Backup/last-backup.txt`.
- Background programs: list `~/Library/LaunchAgents`. Flag anything you do not recognize with its program path and say plainly if it looks risky. Never remove or stop it; tell {{NAME}}.

## 5. Report
One table: Check | Status (OK, Needs you, Broken) | Detail. Then "What to do" as a short numbered list with exact steps, most important first. If everything is OK, say so in one line. Under about 20 lines.

## Rules
Read-only. This check reads for meaning, so it stays in the main chat.
