---
name: grade-what-if
description: "Works out what {{NAME}} needs on an upcoming test, quiz, project or final to keep or reach a grade, and what a given score does to the quarter or semester grade. Use when {{NAME}} asks 'what do I need on...', 'what if I get...', 'can I still get an A', 'how much will this test hurt', or wants a grade calculator."
---

# Grade what-if

Answer with exact numbers from {{NAME}}'s real grades. Never guess a category total.

## 1. Load the data
If Brain is running, `brain-cli grades --human` gives the freshest percent per class. Then read `{{NOTES_PATH}}/10 Classes/<class>/class.md` for the **Grade model** and the current category totals (earned and possible per category) with the date they are from. Skip classes marked `archived`. If the grade model is missing, build it from the class's policies, show it to {{NAME}}, and offer to save it.

## 2. Check freshness
If the totals are more than 7 days old, or a score {{NAME}} mentions is not in them, say so and offer to read the grades page live (browser tools; {{NAME}} signs in; read-only). If declined, run the numbers on stored totals labeled "as of <date>".

## 3. Do the math in a short script
Run the numbers in a script so they are exact, and show the formula once in plain words. Grading scale: {{GRADING_SCALE}}.

- **Weighted**: grade = sum over categories of weight x earned / possible. A new item worth P points scored s adds s to earned and P to possible in its category. For target T, solve for s. If s is more than P, the target cannot be reached on this item alone.
- **Standards-based**: use the formula in the class's grade model (base points plus a share for standards earned, and any bonus).
- **Total points**: grade = total earned / total possible; a new item gives (earned + s) / (possible + P).
- **Semester**: Q1 x q1Weight + Q2 x q2Weight + final x finalWeight, from the grade model. Honor an exemption rule only if {{NAME}} qualifies (check absences); if unknown, show both cases.
- **Retakes**: if there is a cap, a retake only helps when the original score is below it, and the new score is capped.
- **Rounding**: say "assuming .5 rounds up" when it matters.

## 4. Answer
Lead with the answer in one line ("You need 34/50 (68%) on the Unit 2 test to stay at 90"). Then a small table of scenarios (100%, 90%, 80%, 70%) with the resulting quarter and semester grade. End with the date of the totals and anything assumed. No lecturing.

## Rules
Read-only unless {{NAME}} agrees to save a grade model or refreshed totals. Do grade math in the main chat or a script, never a lookup helper. If a category's totals are not stored, ask or read the grades page; never invent them.
