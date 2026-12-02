---
name: calendar-add
description: "Use when {{NAME}} asks to add, move, or remove a school assignment, test, or event on the calendar ({{CALENDAR}}) or the class checklist."
---

# Add things to {{NAME}}'s calendar

TEMPLATE: if `{{` placeholders remain, run `school-setup` first.

Calendar: {{CALENDAR}} (time zone {{TIMEZONE}}). Use the Google Calendar connector if it is set up; otherwise write a `.ics` file {{NAME}} can double-click.

## Steps
1. Find out: title, class, date, and when it is due (start of class, end of class, 11:59 PM, or an exact time). If the date is missing and cannot be inferred, ask once.
2. Check for duplicates on that date. If the event exists, update it instead of creating one.
3. Create the event with the format below. Never add attendees. Do not send notifications.
4. If it is schoolwork, add or update a line in `{{NOTES_PATH}}/10 Classes/_checklist.md`: `- [ ] <class>: <title> (due YYYY-MM-DD, <when>) <points>`.
5. Reply in one or two lines: what was added and when.

## Event format (edit these in the interview)
- Tests, quizzes: title like "TEST: <class> <unit>", placed during the class period, reminder the evening before (and 3 days before for tests).
- Everything else: title "DUE <class>: <title>", a 15-minute event ending at the deadline, availability free, reminder the evening before.
- Description: where it is due, points, link, and "Checklist: notes folder".
- Non-school events: plain title, default reminders, no checklist entry.

## Class times
{{NAME}}'s bell schedule is in `{{NOTES_PATH}}/10 Classes/<class>/class.md`. Never edit or duplicate recurring class events.

## Removing or moving
Move: update the event and the checklist line. Remove: delete the event, and ask before deleting a checklist item {{NAME}} did not ask to remove.
