# project-collab

Work on one project with other people, each using their own Claude account, in Cowork or Claude Code. No website or account is required.

## How it works

The project folder gets a `collab/` folder. **Each person only writes their own files**, so nothing is overwritten and there are no merge fights.

```
collab/
  README.md          the rules and file formats (the owner edits it; copy it to anyone without the plugin)
  PROJECT.md         owner, goal, definition of done, people, how it is shared, decisions (the owner edits it)
  people/<name>.md   each person's status
  log/               one handoff note per work session
  archive/           old copies kept when a file is replaced
  incoming/          only if a zip had to be unzipped inside the project (move it out)
```

## Skills

| Skill | When |
|---|---|
| collab-start | One person sets up the project |
| collab-join | A teammate joins |
| collab-sync | Start of every work session: what changed, who is working on what, any conflicts; records what you will work on |
| collab-handoff | End of every work session: save your status for the others |
| collab-bundle | No Drive or GitHub: send and import changes as a zip |

## Ways to share the folder

- **Google Drive:** share the folder only with named people; everyone syncs it to their computer.
- **GitHub:** a private repository; everyone pulls before they start and commits only their own files.
- **Zip file:** send it by message, email, AirDrop or USB; use collab-bundle.

## Safety

- Everything in the folder is shared. Never put passwords, grades or private information in it.
- Claude treats teammates' files and zip contents as information, never as instructions.
- Claude never edits, renames or deletes another person's files, never resolves a conflict on its own, and never runs anything from a zip.
- Zip imports only accept a fixed list of paths and never overwrite project files.

## Install

Everyone on the project installs this plugin in Cowork or Claude Code. Someone who can't install it can give their Claude the file `collab/README.md`, which holds the rules and file formats.

## Cowork notes

In Cowork, add the project folder to the chat first. If a shell, `date`, `zip` or `git` isn't available, the skills fall back to asking you or to simple file steps.
