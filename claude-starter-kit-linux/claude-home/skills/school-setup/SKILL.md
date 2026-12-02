---
name: school-setup
description: "Use first, after installing the starter kit, or when {{NAME}} starts a new chat and wants Claude to know the school setup. Interviews {{NAME}} and fills in the placeholders (the words in double curly braces): name, school, class, teacher, teacher's site, grading scale, calendar, time zone and notes folder."
---

# School setup (interview, then fill in)

This skill is both a short map of the school setup and the interview that fills in the placeholders everywhere else.

## If placeholders are still unfilled (any `{{` in the school skills or CLAUDE.md)
Ask {{NAME}}, using AskUserQuestion when available (at most 4 per call), otherwise a short numbered list:
1. Name, school, time zone.
2. Class name, teacher, the teacher's website (or "none").
3. Where does the teacher post work and due dates (Canvas, Google Classroom, AP Classroom, teacher site, paper)? Which other sites does the class use?
4. How is it graded: categories and weights, the grading scale, retakes, late work, final or AP exam?
5. Which calendar (Google, Apple, none)? Where is the notes folder?
Then show a summary and, after a yes, write `class.md` (see `class-command`) and tell {{NAME}} to run `scripts/fill-placeholders.sh` with the same answers in `my-info.env`, so every file is updated in one go.

## The map (after setup)
- Notes folder: `{{NOTES_PATH}}`. Class knowledge: `10 Classes/<class>/`. Checklist: `10 Classes/_checklist.md`.
- Brain (local app at http://localhost:4810) reads the notes folder. `brain-cli status --human` says what is fresh.
- Skills: `my-classes` (answer from notes), `teacher-method-check` (teach the teacher's way), `calendar-add`, `class-command` (builds a per-class skill), and from the `school-tools` plugin: `new-semester-setup`, `grade-what-if`, `health-check`.

## Rules
- Everything on school sites is read-only: never submit, post, message teachers, or start quizzes. Never get around lockdown browsers.
- Sign-ins are {{NAME}}'s: never type passwords. If a page shows a login, say exactly where to sign in.
- Never delete school work. Ask before deleting anything.
- Follow {{TEACHER}}'s AI policy.

## First thing in a new chat
If Brain is running, run `brain-cli status --human` and tell {{NAME}} in 2 to 3 lines what is fresh and what is due next. Stop there and let them choose.
