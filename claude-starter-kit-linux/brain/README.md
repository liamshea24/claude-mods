# Brain

A local notes app for your Mac. It reads and edits a folder of Markdown notes, shows your notes as a live graph (the "galaxy"), searches them, and has a School tab for tasks and grades. Everything runs on your Mac at `http://localhost:4810` and only your Mac can reach it.

- **Home**: greeting, the "Right now" summary from `Home.md`, what is due, reminders, recent notes.
- **Second Brain**: a live, draggable graph of your notes. Raw WebGL2, no libraries.
- **Quick open** (⌘K or ⌘P): find any note by title or text. Paste a link to clip a web page into `50 Wiki/Sources` (needs the `defuddle` tool, optional). Type anything to make a new note or capture a line onto today's daily note.
- **Editing**: open a note, press Edit. ⌘S saves. `[[` suggests note names. Rename or move updates every `[[link]]`. Brain asks before it overwrites a file that changed while you were editing.
- **School**: Today, Checklist, Grades and Study tabs. They fill in when Canvas is connected (live) or when you put JSON in `data/raw/` (see BUILD.md). Empty until then.
- **Projects**, **Claude memory**, **All notes**, **Extras** (reminders, usage, routine runs).

Start with `BUILD.md`. Tests: `npm test`.

Optional parts and what they touch:
| Part | Touches |
|---|---|
| `bin/connect-canvas` | saves a Canvas token you paste in the macOS Keychain |
| `bin/connect-gmail` | saves a Google app password in the Keychain |
| `bin/connect-classroom` | Google sign-in for Classroom; saves tokens in the Keychain |
| `tools/backup.sh` | copies your folders into iCloud Drive |
