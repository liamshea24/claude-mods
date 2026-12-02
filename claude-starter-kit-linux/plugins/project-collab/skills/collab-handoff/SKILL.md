---
name: collab-handoff
description: Saves this person's progress to a shared project at the end of a work session, so teammates and their Claudes can pick up where they left off. Use when someone says "hand off", "I'm done for today", "save my progress for the team", "update my status", or "write up what I did".
---

# Hand off your work

Write only this person's own files. Never touch anyone else's.

## 1. Confirm who this is

Use the project folder's `collab/` directory. Ask for the person's name unless it is already clear. Open `collab/people/<name>.md` (if it doesn't exist, run `collab-join` first). Tell the person its `author:` and `updated:` values and ask "Is this your file?" If not, stop and ask for a different name. Never write to a file the person says is not theirs.

## 2. Work out what happened

From the conversation and the files changed (use `git status` or file dates if available), list what was done, what is in progress, what is blocked or needs someone else, and the next steps. Check each claim against the files. Do not guess. Show the draft and ask the person to correct anything before saving.

## 3. Update `collab/people/<name>.md`

Rewrite it in the format given in `collab/README.md`. Set `author` to the name, `updated` to now (UTC, `date -u +%Y-%m-%d-%H%M`, or from the conversation if there is no shell). Keep the existing `last_seen` and the "Seen logs" section exactly as they are. "Working on" lists only what is still in progress, so teammates can see which files are taken. Remove finished items from it.

## 4. Add a log entry

Create `collab/log/<time>-<name>.md` (never edit an old one) starting with `author: <name>`, then what changed and which files, any decisions made, any `Proposal:` lines for changes to PROJECT.md (only its owner edits that file), and questions for specific people by name. Keep it under 15 lines. If a log file with that exact name already exists (two entries in the same minute), use the next minute for the new one.

## 5. Check before sharing

Look at the files you will share. If any look private (a name like `.env`, `*.key`, or text that looks like a password, token or API key), stop and ask first. Do not put private information or grades into collab files.

## 6. Tell them what to do next

- Google Drive: nothing, wait for it to finish syncing.
- GitHub: offer to commit only `collab/people/<name>.md`, the new log file and the project files they changed. Do not push unless they say so.
- Zip file: offer `collab-bundle` (skip this if you were sent here by `collab-bundle`).
