# Customize

## Add a class
1. In Claude: "add a class" (runs `new-semester-setup`). It looks at your platforms first, then asks one class at a time and writes `10 Classes/<slug>/class.md`.
2. Optionally say "make a skill for <class>" inside that class's chat. `class-command` builds `~/.claude/skills/class-<slug>/SKILL.md` that knows every file and rule for that class.
3. Add recurring class events with `calendar-add`. Add the class to Brain's Home note as a link.

By hand: copy `10 Classes/Example Class/` to `10 Classes/<new class>/`, edit `class.md`, and add its lines to `_checklist.md`.

## Change schedules
- Bell schedule and free periods: edit the Schedule section of each `class.md` and tell Claude "my schedule changed" (`new-semester-setup`).
- Scheduled jobs: edit the Schedule line at the top of the file in `routines/`, then update the scheduled task where you created it.
- Brain sync times: change the cron or time in the scheduled task, not in Brain.
- Nightly backup time: edit the Hour and Minute in `~/Library/LaunchAgents/local.starterkit.backup.plist`, then `launchctl unload` and `launchctl load` it.

## Edit a skill
A skill is a folder with a `SKILL.md` file: a header (`name`, `description`) and instructions. Edit the text in `~/.claude/skills/<name>/SKILL.md`. The `description` decides when Claude uses the skill on its own, so keep it as "what it does. Use when <your own words>." Start a new chat after editing.

## Write a new skill
```bash
claude plugin init my-skill     # creates ~/.claude/skills/my-skill/
```
or make the folder yourself:
```
~/.claude/skills/my-skill/SKILL.md
---
name: my-skill
description: Does X. Use when I say "do X" or ...
---
Steps, rules and examples here.
```
Tips: one job per skill; write steps Claude can follow; list what it must never do; say what to read first; keep it short. Test by asking Claude to do the job in a new chat. The `skill-creator` skill (if you have it) helps.

## Change the rules in CLAUDE.md
`~/.claude/CLAUDE.md` is read at the start of every chat. Keep each rule short with its reason. Delete rules you do not want.

## Change the prompt fixer
Edit `MODEL_NOTES` and `TASK_NOTES` in `plugins/prompt-fixer/hooks/register.tsx`, run `claude plugin test plugins/prompt-fixer`, then reinstall or update the plugin: `claude plugin update prompt-fixer@starter-kit` (restart Claude Code). Turn it off in a chat with `/fixer off`.

## Change Brain
Brain is plain files: `server.js` (server), `public/` (web app). Run `npm test` after changes. To change the Mac app, edit `mac/Brain.swift` and run `mac/build.sh` again. Settings are listed in `brain/BUILD.md`.

## Add connectors
Gmail, Google Calendar and Drive connectors are added in Claude's settings by you. Then the `calendar-add`, `study-builder` and `due-alerts` pieces can use them.
