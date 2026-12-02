# Setup (step by step, on your Mac)

On Ubuntu / Linux, follow `LINUX.md` instead.

Time: about 30 minutes. You need macOS 13 or newer, Claude Code (and/or the Claude desktop app), Node 20 or newer, and Xcode Command Line Tools. Run commands in Terminal from inside this kit folder.

## 0. Check the basics
```bash
claude --version
node --version
xcode-select -p
```
If `node` is missing, `brew install node`. If `xcode-select -p` fails, run `xcode-select --install`.

## 1. Fill in your info
```bash
cp my-info.env.example my-info.env
open -e my-info.env
```
Set all nine values: `NAME`, `SCHOOL`, `CLASS`, `TEACHER`, `TEACHER_SITE`, `GRADING_SCALE`, `CALENDAR`, `TIMEZONE`, `NOTES_PATH`. Avoid quote marks and backslashes inside values. `my-info.env` stays on your Mac: do not share it.

## 2. Replace the placeholders
```bash
scripts/fill-placeholders.sh
```
It edits files inside this kit and prints each file it filled. At the end it should say "All placeholders filled." (it only touches the nine names, not `{{date}}` or `{{title}}`).

## 3. Install the skills, rules and notes folder
```bash
scripts/install.sh
```
This copies `claude-home/skills/*` into `~/.claude/skills`, `CLAUDE.md` into `~/.claude/` (if you already have one it saves ours as `CLAUDE.starter.md` for you to merge), and `notes-template` to your `NOTES_PATH`. It skips anything that exists. Read the script first if you like: it is short.

## 4. Install the plugins
```bash
claude plugin marketplace add "$PWD/plugins"
claude plugin install model-router@starter-kit
claude plugin install school-tools@starter-kit
claude plugin install project-collab@starter-kit
claude plugin install prompt-fixer@starter-kit
```
Restart Claude Code after this. Check with `claude plugin list`. To remove one later: `claude plugin uninstall <name>`.

## 5. Build and run Brain
Follow `brain/BUILD.md` (run in a browser, or build the Mac app). Then run its tests:
```bash
cd brain && npm test
```

## 6. Let Claude finish the setup
Open Claude Code and say: "run school-setup". It interviews you about your class, teacher, platforms and grading, and writes `class.md` in your notes folder.

## 7. Test that each piece works
| Piece | How to test | You should see |
|---|---|---|
| CLAUDE.md | start a new chat, ask "what are my working rules?" | it mentions background-only computer use and the Router line |
| model-router | ask for a small edit | first line starts with `Router ▸ ALONE` |
| usage-saver | ask "what does usage-saver do?" | it describes saving process waste without shortening answers |
| computer-use-background-only | ask "how will you control apps?" | it says background only, never full screen |
| school-setup | say "run school-setup" | it asks you questions, one class at a time |
| my-classes | ask "what is due this week?" | it reads your notes folder and answers (or says it is empty) |
| teacher-method-check | ask "how do I do <a topic from your class>?" | it checks your class notes and teacher's site before answering |
| calendar-add | ask "add a test on Friday to my calendar" | it asks for missing details, checks duplicates, writes the event or an .ics file |
| class-command | say "make a skill for my class" | it re-reads your sources and writes `~/.claude/skills/class-<slug>/SKILL.md` |
| new-semester-setup | say "set up my classes for next semester" | it looks first, then asks per class |
| grade-what-if | ask "what do I need on the next test to keep a 90?" | exact numbers from your grade model, or a request for totals |
| health-check | say "health check" | a short OK / Needs you / Broken table |
| prompt-fixer | type a messy long prompt, then `/fixer show` | your original and the cleaned prompt |
| project-collab | say "start a collab project" in a project folder | it creates a `collab/` folder |
| Brain | open http://localhost:4810, press ⌘K | search finds your sample note |

## 8. Optional extras
- Scheduled jobs: `routines/README.md`. Create them yourself, one at a time.
- Nightly backup to iCloud Drive: `scripts/install-nightly-backup.sh` (read `brain/tools/backup.sh` first).
- Connectors (Gmail, Google Calendar, Google Drive) are added by you inside Claude's settings, with your own sign-in. Nothing here signs in for you.
- Canvas in Brain: `brain/BUILD.md`, "Connect school sources".

## Before you share anything
Run `scripts/scan-secrets.sh` on the folder (see SECURITY.md).
