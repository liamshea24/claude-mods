# Notes folder template

Copy this whole folder to where your notes will live (the default is `~/Brain Notes`, set as `NOTES_PATH` in `my-info.env`). Brain reads and edits it live. It is plain Markdown, so any editor works.

| Folder | What goes there |
|---|---|
| `10 Classes/<class>/` | `class.md` (teacher, platforms, grading, current unit), `lessons/`, `assignments/`, `tests/`; plus `_checklist.md` |
| `20 Study` | Study guides, practice tests, flashcards you make |
| `30 Projects` | One note per project (status, next step, decisions) |
| `40 Personal` | Everything else; new notes made in Brain land here; `Reminders from Claude.md` |
| `50 Wiki` | Sources and linked notes; clipped web pages go in `50 Wiki/Sources` |
| `90 Templates` | Note templates (`{{date}}` and `{{title}}` are filled in by Brain) |
| `Daily` | One note per day |
| `Claude Memory` | `MEMORY.md` index plus notes Claude reads |

`Home.md` is the main file in the middle of Brain's galaxy view. Every new note starts with `created: YYYY-MM-DD` frontmatter. Do not put passwords, tokens or anything private you would not want backed up in this folder, because Brain's backup and any sync you set up will copy it.
