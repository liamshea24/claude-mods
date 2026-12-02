# Security

This kit contains no keys, tokens, passwords or sign-ins. Keep it that way.

## Rules
1. **Never put a key, token, password, cookie or `.env` file in this folder, in your notes folder, or in anything you share or commit.** Notes are plain files that Brain, backups and any sync will copy.
2. **Use your own accounts and connectors.** Gmail, Google Calendar, Google Drive, Canvas and the rest are connected by you in Claude's settings or with Brain's `bin/connect-*` scripts, which store secrets in the macOS Keychain, not in files. Never paste a secret into a chat unless you are sure that is what you want.
3. **Read before you run.** Hooks, plugins and scripts run on your Mac with your permissions. Open any script or `hooks/*.tsx` file and skim it first. Everything here is short and plain text.
4. **Least access.** Give an app Full Disk Access, Calendar or Gmail access only if you use that feature. Turn it off when you stop.
5. **Public or shared computer?** Do not install the connect scripts or backup.

On Linux the "Keychain" is your desktop keyring, used through `secret-tool` (see LINUX.md). The same rules apply.

## What each script touches
| Script | Reads | Writes | Network |
|---|---|---|---|
| `scripts/fill-placeholders.sh` | `my-info.env`, kit text files | the same kit files (placeholders replaced) | none |
| `scripts/install.sh` | the kit | `~/.claude/skills/<new>`, `~/.claude/CLAUDE.md` (only if absent), your notes folder (only if absent) | none |
| `scripts/scan-secrets.sh` | the folder you give it | nothing | none |
| `scripts/install-nightly-backup.sh` | the kit | builds Mac Backup.app, writes one LaunchAgent in `~/Library/LaunchAgents` | none |
| `brain/tools/backup.sh` | Documents, Desktop, Downloads, Pictures | a folder in iCloud Drive, a log in `~/Library/Logs` | iCloud syncs it |
| `brain/server.js` (Brain) | your notes folder, `~/.claude/skills`, `~/.claude/projects` memory files | notes you edit or create, `brain/data/local/*` | listens on 127.0.0.1 only; calls Canvas or Gmail only if you connected them |
| `brain/scripts/dash_snapshot.py` | your notes, optional usage file | `brain/data/local/dash-system.json` | none |
| `brain/bin/connect-canvas`, `connect-gmail`, `connect-classroom` | a token you paste | macOS Keychain | Canvas, Gmail or Google sign-in only |
| `plugins/prompt-fixer` | each prompt you type | its own state in Claude Code | one small Claude model call on your account per longer prompt |
| `routines/*.md` | note files | as written in each file | only the connectors you enable |

## How to revoke access
- **Plugins:** `claude plugin uninstall <name>`; marketplace: `claude plugin marketplace remove starter-kit`.
- **Skills and rules:** move the folders in `~/.claude/skills` and `~/.claude/CLAUDE.md` to the Trash.
- **Keychain items:** open Keychain Access, search `brain-`, delete `brain-canvas-token`, `brain-gmail-app`, `brain-google-client`.
- **Canvas token:** Canvas, Account, Settings, delete the token. **Gmail app password:** myaccount.google.com, Security, App passwords, remove it. **Google sign-in:** myaccount.google.com, Security, Third-party access, remove Brain.
- **Connectors:** Claude settings, Connectors, disconnect.
- **Backup:** `launchctl unload ~/Library/LaunchAgents/local.starterkit.backup.plist`, move the plist to the Trash, and remove the app in System Settings, Privacy and Security, Full Disk Access.
- **Scheduled tasks:** delete them where you created them.

## Check for secrets before sharing
```bash
scripts/scan-secrets.sh /path/to/folder
```
It searches for key-like words and formats, env and key files, and absolute home paths. Review every hit yourself: words like "token" also appear in harmless documentation. Also delete `my-info.env` and `brain/data/` before you zip anything to share.

## If you leak a secret
Revoke it first (see above), then fix the file. Removing a file from a shared folder or a commit does not un-leak it.
