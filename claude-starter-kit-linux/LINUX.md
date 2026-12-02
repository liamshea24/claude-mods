# Using the kit on Ubuntu / Linux

This copy is patched so Brain's web app, the Claude rules, skills and plugins, and the Canvas / Google Classroom / Gmail connections work on Ubuntu. Tested on Ubuntu with Node 22: Brain's tests, server, CLI, the install scripts and the connect scripts (with a stand-in for the keyring). Not tested against a real Canvas, Google or Gmail account.

## What works, what doesn't
| Piece | On Linux |
|---|---|
| Brain (server + web app) | Works. Open it in your browser at http://localhost:4810. |
| `brain/bin/brain-cli` | Works. |
| Canvas, Google Classroom, Gmail in Brain | Work. Logins go in your desktop keyring (via `secret-tool`), never in files. |
| CLAUDE.md, skills, plugins | Work (they are text and TypeScript). |
| Brain.app (native window, `brain/mac/`) | macOS only. Use the browser tab, or `brain/bin/install-linux-launcher` for an app-menu entry. |
| Nightly iCloud backup | macOS only. `install-nightly-backup.sh` stops with a message. |
| `computer-use-background-only` skill, health-check section 4 | Mac-specific. Ignore them. |

## Setup
```bash
sudo apt install zsh perl python3 curl libsecret-tools nodejs   # Node must be 20 or newer: node --version
cp my-info.env.example my-info.env && nano my-info.env          # the nine values
scripts/fill-placeholders.sh
scripts/install.sh
claude plugin marketplace add "$PWD/plugins"
claude plugin install model-router@starter-kit
claude plugin install school-tools@starter-kit
claude plugin install project-collab@starter-kit
claude plugin install prompt-fixer@starter-kit      # optional: overlaps with other prompt fixers
cd brain && npm test && bin/brain                   # starts the server and opens your browser
```
If Ubuntu's `nodejs` is older than 20, install a newer one (for example from nodesource.com or `nvm`).

## Connect school sources
The keyring needs a desktop session (GNOME Keyring or KWallet, which Ubuntu Desktop has). Over plain SSH with no desktop session, `secret-tool` will not work.
- **Canvas:** make a token in Canvas (Account, Settings, New Access Token), set `BRAIN_CANVAS` (see BUILD.md), then run `brain/bin/connect-canvas`. Paste the token when asked (nothing shows).
- **Gmail:** `brain/bin/connect-gmail you@gmail.com`, and start Brain with `BRAIN_GMAIL=you@gmail.com`.
- **Classroom:** `brain/bin/connect-classroom`. It opens your browser; if it can't, it prints the link.

Restart Brain after connecting (`pkill -f "node .*server.js"; brain/bin/brain`). To set environment variables permanently, put `export` lines in `brain/bin/brain-server`.

## Logs, stopping, removing
- Log: `~/.local/state/brain.log`. Stop: `pkill -f "node .*server.js"`.
- Remove a saved login: `secret-tool clear service brain-canvas-token` (also `brain-gmail-app`, `brain-google-client`, `brain-google-refresh`).

## Obsidian
Your notes folder is plain Markdown, so you can also open it in Obsidian. Brain ignores Obsidian's `.obsidian` folder.

## What was changed from the original kit
`brain/server.js` (keyring lookup, no hard-coded `/usr/bin` paths), `brain/bin/*` (Linux branches, bash), `scripts/install.sh` (grep pattern GNU grep accepts), `scripts/install-nightly-backup.sh` (macOS guard), health-check skill (macOS note), new `brain/bin/install-linux-launcher`. Mac behavior is unchanged.
