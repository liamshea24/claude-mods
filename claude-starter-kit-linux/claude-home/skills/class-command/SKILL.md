---
name: class-command
description: "Use inside a class chat when {{NAME}} asks to make a command or skill for that class (for example 'make a skill for {{CLASS}}'). Builds one skill per class named class-<slug> that knows the teacher, every file, grading and upcoming work."
---

# Build a skill for one class

Output: one skill per class, named `class-<slug>` (for example `class-bio`), saved in `~/.claude/skills/class-<slug>/SKILL.md`. Any future chat that uses it must know everything about the class, where each file is, and how to get what is missing. Be specific: exact URLs, course IDs, local paths, dates, times, point values, teacher names and emails, weights, formulas, worked examples. No vague lines ("check Canvas"). Write unknown facts as "UNKNOWN as of <date>: get it from <exact source and how>".

## Step 1: which class
The class this chat is about. If unclear, ask once.

## Step 2: re-check every document (read-only)
1. This chat's history: what {{NAME}} said about the class and what helped.
2. The notes folder: `{{NOTES_PATH}}/10 Classes/<class>/`.
3. The class platform, every item: modules, assignments with rubrics, quizzes, pages, announcements, syllabus (Canvas or Google Classroom). Read, never submit.
4. Every linked document: notes, worksheets, labs, keys, review sheets, syllabus.
5. Grades page (read only) and the teacher's emails.
6. Local files for the class on the Mac.
Never type passwords. If a site is logged out, write "UNKNOWN + {{NAME}} needs to sign in at <url>".

## Step 3: save what you found
Update `class.md` and the lesson, assignment and test notes so every chat stays in sync.

## Step 4: write the skill (every section required)
```
---
name: class-<slug>
description: Use when {{NAME}} asks anything about <full class name> (<teacher>, <time>): homework, labs, tests, grades, notes, files, studying.
---
```
1. Class basics: full name, teacher and email, period and time, room, free times.
2. Source map: URLs, course IDs, which account, and exactly how to read each.
3. Every file: name, what it is, where it lives, date, how to open it.
4. Grading: categories and weights, scale ({{GRADING_SCALE}}), late and retake rules, exam rules, what {{NAME}} needs for the grade they want.
5. Units and content: each unit with dates and key concepts; for the current unit, dense lesson summaries with worked examples and answers.
6. Upcoming: every assignment, lab, quiz and test with date, due time, points, topics.
7. How {{NAME}} likes help here: formats that worked, length, tone.
8. Procedures: answer a lesson question, help with an assignment, build a practice test (only covered material, answers with explanations), add a due date (`calendar-add`).
9. Re-check rule: "If anything is missing, unclear, or older than the last school day, re-open the sources in section 2 and re-read the relevant documents before answering. When {{NAME}} says 'recheck', re-read everything for this class."
10. Rules: read-only on school platforms, never type passwords, never delete files without asking, follow {{TEACHER}}'s AI policy, never get around lockdown browsers.
11. Last updated: date, and "refresh by running class-command again in this class's chat".

## Step 5: verify and report
Re-read the draft, replace every vague reference with an exact file, ID, date or URL, double-check numbers against the sources, then tell {{NAME}} in 1 to 2 lines what it covers and the UNKNOWN items.
