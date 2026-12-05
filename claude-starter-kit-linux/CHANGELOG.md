# Changelog

## Unreleased (Brain)
- Brain: Courses tab gets a fake practice terminal (14 missions), a security toolbox, a "Using AI well" course with a prompt builder, and a learning streak.
- Brain: React Bits animated backgrounds (Silk, Aurora, Iridescence, Galaxy, Threads, Light rays, Dark veil) replace the photos; "Glass: Smooth" is the fast default, "Fancy" is opt-in.
- Brain: School reads due dates from a calendar share link (iCloud public calendar or Google secret iCal address): `bin/connect-calendar`.
- Brain: the Canvas address can be saved in data/local/settings.json (bin/connect-canvas asks for it), so no environment variable is needed.
- Brain: School has a "Paste a list of assignments" box (class | title | date per line) for classes that are not on Canvas.
- Brain: new logo (a glowing brain) and a turning network-brain animation in the sidebar replace the wheel.
- Brain: the sidebar shows a dithered head (React Bits Dither Veil look); where the pointer comes close it dissolves into see-through and shows the brain inside. Nothing rotates. Browsers without WebGL2 keep the flat network brain.
- Brain: `update.sh` updates `public/` and `server.js` without touching `data/`.

## 1.0.1-linux (2026-12-02)
- Linux support: keyring logins via `secret-tool`, portable paths, bash launchers, app-menu launcher, LINUX.md. Fixed the `install.sh` placeholder check for GNU grep. macOS-only pieces guarded. Mac behavior unchanged.

## 1.0.1 (2026-11-30)
- prompt-fixer 0.5.0: new-build prompts get a "restate the goal and assumptions first" note, and the rewriter adds a "Not stated:" line for missing details (never guesses, never adds tech choices).
- claude-home/CLAUDE.md: "never" rules rewritten as plain rules with their reason; safety rules for school sites kept.

## 1.0.0 (2026-11-30)
First release.
- CLAUDE.md working rules, generalized.
- Skills: usage-saver, computer-use-background-only, school-setup, my-classes, teacher-method-check, calendar-add, class-command (school ones are interview templates).
- Plugins: model-router, school-tools (new-semester-setup, grade-what-if, health-check), project-collab, prompt-fixer.
- Brain: notes app source, Mac app build, tests, BUILD.md, optional nightly backup.
- Notes folder template, routine prompts (brain-sync, study-builder, due-alerts), helper scripts (fill-placeholders, install, scan-secrets, install-nightly-backup).
- Docs: README, SETUP, SECURITY, LEGAL-AND-RULES, CUSTOMIZE.
