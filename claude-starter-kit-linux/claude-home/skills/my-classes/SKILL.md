---
name: my-classes
description: "Use when {{NAME}} asks about any class, assignment, lab, worksheet, test, homework, grade, or what's due in {{CLASS}} (or any class added later). Answers from the notes folder first."
---

# {{NAME}}'s classes: answer from the notes first

TEMPLATE: if this file still contains `{{` placeholders, run the `school-setup` skill first. It interviews {{NAME}} and fills them in.

{{NAME}} is a student at {{SCHOOL}}. Class: {{CLASS}}, taught by {{TEACHER}} (site: {{TEACHER_SITE}}). Time zone: {{TIMEZONE}}. Grading scale: {{GRADING_SCALE}}.

## Step 1: read the notes folder
The class knowledge base lives in `{{NOTES_PATH}}/10 Classes/<class>/`:
- `class.md`: teacher, schedule, platforms (where work is posted and which sites the teacher uses), grading rules, current unit, next test.
- `lessons/`, `assignments/`, `tests/`: one note per lesson, assignment or test.
- `{{NOTES_PATH}}/10 Classes/_checklist.md`: the running to-do list with due dates.
If Brain is running, `brain-cli tasks --human` and `brain-cli grades --human` show live due dates and grades (when Canvas or another source is connected).

## Step 2: go deeper only when needed
- For exact questions ("what is #6 on the worksheet"), open the original file or page again. Never answer from memory of it.
- If the notes look stale (latest lesson is older than the last school day) or lack the item, look at the live source in `class.md` (read-only: never submit, post, or message anyone).
- When you learn something new, save it back into the notes folder. Never change a checklist item's done state and never delete notes.

## Step 3: schedule help
Use the bell schedule in `class.md` to answer "when should I do this".

## Style
Answer directly and completely. No lecturing or assumptions about cheating. When helping {{NAME}} study, quiz or explain, use the real notes and examples from the notes folder. Follow {{TEACHER}}'s AI policy: help {{NAME}} learn and check work; do not write work to be turned in if the class forbids it.
