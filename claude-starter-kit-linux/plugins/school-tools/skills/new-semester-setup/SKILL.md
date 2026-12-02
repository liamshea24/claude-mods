---
name: new-semester-setup
description: "Sets up the school notes for new classes: a new semester, a schedule change, a new teacher or a class that moved. Interviews {{NAME}} about each class (where work is posted, sites the teacher uses, grading, tests), then writes the class notes and the checklist. Use when {{NAME}} says 'set up my classes', 'new semester', 'my schedule changed', 'add a class' or 'my teacher uses a new site'."
---

# New-semester setup

Goal: after this runs, the notes folder knows every class and every site it uses, and nothing about old classes is lost.

## 0. See what already exists
Read `{{NOTES_PATH}}/10 Classes/`: each `<class>/class.md`, and `_setup.md` (this skill's own record of terms and bell schedule). Tell {{NAME}} in 3 to 5 lines what is already known.

## 1. Find before asking
For each new class, look first with the browser tools (read-only; {{NAME}} signs in, never type a password): the learning platform's class list and syllabus (Canvas, Google Classroom), AP Classroom for AP classes, and the teacher's site ({{TEACHER_SITE}}). Record course IDs, links and grading weights.

## 2. Ask, one class at a time
Use AskUserQuestion when available (at most 4 per call), otherwise a short numbered list. State what you found and ask {{NAME}} to confirm or correct it. For each class:
1. Where does the teacher post classwork and due dates? (multi-select; ask for the teacher's site address)
2. Which other sites does the class use? (Delta Math, IXL, Quizlet, Edpuzzle, Khan Academy, an online textbook, and so on; with addresses)
3. How is it graded? Show what the syllabus says (category weights, retakes, late work, final or exam) and ask {{NAME}} to confirm. The scale is {{GRADING_SCALE}} unless the class differs.
4. How does the teacher run tests and notes? (notes allowed, review sheet, where slides are posted, regular quiz days)
Ask once for the whole schedule: bell schedule, free periods, anything to handle differently. Never ask about something already confirmed.

## 3. Write the class notes
Show a short summary first, then write `10 Classes/<slug>/class.md` with front matter (`created:` today) and sections: Teacher, Schedule, Platforms (name, address, what is there, which account), Policies, Grade model (type weighted / standards / points, categories and weights, semester weights, final or exam, retake rule), Exam info, Method notes, Current unit, Student preferences. Mark old classes `archived: true` with the date; never delete them. Update `_setup.md` with the term, bell schedule and the class list.

## 4. Update the parts that keep their own copy
Prepare and show each change, apply after a yes: recurring class events in the calendar (use `calendar-add`), countdowns for exam dates, and any class names hard-coded in Brain (search `~/Developer/brain/public` and `server.js` for the old names).

## 5. Check it worked
Run `health-check`. Then list what was set up and what still needs {{NAME}} (sign-ins to new sites).

## Rules
Ask before any change to the calendar or Brain. Never delete anything. Re-check every changed line against the source.
