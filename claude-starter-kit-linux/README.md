# Claude starter kit

A ready-to-copy setup for Claude Code and the Claude desktop app, made for a self-directed student who also codes. It gives Claude good working rules, a few small skills and plugins, a notes app (Brain) and templates for tracking one class. Nothing in it belongs to anyone in particular: every personal detail is a `{{PLACEHOLDER}}` that you fill in.

## What is inside
- **Working rules** (`claude-home/CLAUDE.md`): background-only computer use, cheap model routing, usage habits, notes habits, school safety rules.
- **Skills** (`claude-home/skills/`): `usage-saver`, `computer-use-background-only`, and school templates that interview you: `school-setup`, `my-classes`, `teacher-method-check`, `calendar-add`, `class-command`.
- **Plugins** (`plugins/`): `model-router` (do it alone by default, helpers only when needed), `school-tools` (new-semester interview, grade what-if, health check), `project-collab` (group projects with separate Claude accounts), `prompt-fixer` (cleans up your prompts and adds model-specific notes).
- **Brain** (`brain/`): a local Mac notes app with search, a live note graph and a School tab. Includes build steps, tests and an optional nightly backup.
- **Notes folder template** (`notes-template/`): the folders, a sample note, templates and a class note to start from.
- **Routines** (`routines/`): prompts for three optional scheduled jobs (Brain sync, study builder, due alerts).
- **Scripts** (`scripts/`): fill in placeholders, install, scan for secrets, install the nightly backup.

**On Ubuntu / Linux:** read `LINUX.md` instead of SETUP.md.

## 5-minute quick start
1. `cp my-info.env.example my-info.env`, then edit it (name, school, class, teacher, teacher's site, grading scale, calendar, time zone, notes folder).
2. `scripts/fill-placeholders.sh` fills every `{{PLACEHOLDER}}`.
3. `scripts/install.sh` copies the skills, CLAUDE.md and your notes folder into place. It never overwrites anything.
4. Install the plugins: see SETUP.md step 4 (two commands).
5. `cd brain && node server.js`, then open http://localhost:4810.

Full steps and how to test each skill: `SETUP.md`.

## Folder map
```
README.md SETUP.md SECURITY.md LEGAL-AND-RULES.md CUSTOMIZE.md LICENSE CHANGELOG.md
my-info.env.example      the nine values to fill in
claude-home/             goes into ~/.claude (CLAUDE.md, skills/)
plugins/                 local plugin marketplace: model-router, school-tools, project-collab, prompt-fixer
brain/                   the notes app: server, web app, Mac app source, tests, BUILD.md
notes-template/          copy this to make your notes folder
routines/                scheduled-job prompts (optional)
scripts/                 helper scripts
```

## What is not here, on purpose
No accounts, keys, tokens, sign-ins, browser data, chat history or notes belonging to anyone. Connectors (Gmail, Google Calendar, Google Drive and so on) are set up by you, with your own accounts: see SECURITY.md. Read SECURITY.md and LEGAL-AND-RULES.md before you start.
