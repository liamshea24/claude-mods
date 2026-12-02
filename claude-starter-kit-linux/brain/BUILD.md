# Build and run Brain on a Mac

(On Linux: see `../LINUX.md`. Brain runs in the browser; there is no native app.)

Needs macOS 13 or newer, Node 20 or newer, and Xcode Command Line Tools (for the app window and for `swiftc`). Python 3 is used for one small script and the tests.

## 1. Install the tools (once)
```bash
xcode-select --install          # skip if already installed
brew install node               # skip if `node --version` works
```
Brain has no npm dependencies, so there is no `npm install`.

## 2. Make your notes folder
Copy `../notes-template/` to where your notes will live. The default is `~/Brain Notes`.
```bash
cp -R ../notes-template ~/"Brain Notes"
```
To use another folder, set `BRAIN_VAULT` (see "Settings" below).

## 3. Run it in a browser (quickest)
```bash
cd brain
node server.js
```
Open http://localhost:4810. Stop it with Ctrl-C.

## 4. Build the Mac app (optional)
```bash
cd brain
./mac/build.sh
open ~/Applications/Brain.app
```
This compiles `mac/Brain.swift`, makes the icon from `public/icon.png`, and signs the app locally (ad hoc). Brain.app starts the server itself with `bin/brain-server` and logs to `~/Library/Logs/brain.log`. If macOS says the app is from an unidentified developer, right-click it, then Open.

## 5. Test it
```bash
cd brain && npm test
```
You should see all Node tests and the Python tests pass.

## Settings (environment variables)
| Variable | Meaning | Default |
|---|---|---|
| `BRAIN_VAULT` | notes folder | `~/Brain Notes` |
| `BRAIN_PORT` | port | `4810` |
| `BRAIN_CANVAS` | your Canvas address, for example `https://yourschool.instructure.com` | off |
| `BRAIN_GMAIL` | your Gmail address, if you use `bin/connect-gmail` | off |

Brain.app does not read your shell environment. To change settings for the app, edit `bin/brain-server` and add `export` lines.

## Connect school sources (all optional, none are required)
- Canvas: make a token in Canvas (Account, Settings, New Access Token), set `BRAIN_CANVAS`, then run `bin/connect-canvas`. The token goes in your Keychain only.
- Gmail label with forwarded Classroom emails: `bin/connect-gmail you@gmail.com`, set `BRAIN_GMAIL`.
- Classroom: `bin/connect-classroom` (needs a Google Cloud OAuth client file you create yourself).

## School data from your own files
The School tab reads JSON folders `data/raw/tasks`, `data/raw/kb` and `data/raw/dash` (git-ignored, private). They start empty. `server.js` shows the shapes it expects; the Canvas link needs none of this.

## Scripts
- `scripts/dash_snapshot.py`: builds `data/local/dash-system.json` (reminders and projects) from your notes. Usage numbers appear only if you add a usage scanner at `~/.claude/usage-grid-mod/stats.py`. Run it with `python3 scripts/dash_snapshot.py`.
- `tools/backup.sh` and `tools/mac-backup/`: nightly copy to iCloud Drive. Install with `../scripts/install-nightly-backup.sh`. You must give "Mac Backup.app" Full Disk Access once (System Settings, Privacy and Security).
- `bin/brain-cli`: command line for Claude and you (`brain-cli status --human`, `brain-cli tasks --human`, `brain-cli list`, `brain-cli garden`).

## Uninstall
Quit Brain, move `~/Applications/Brain.app`, the project folder and `~/Library/Logs/brain.log` to the Trash. Your notes folder stays.
