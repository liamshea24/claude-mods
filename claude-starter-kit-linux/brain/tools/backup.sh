#!/bin/zsh
# Copies the folders listed in FOLDERS (under your home folder) into an iCloud Drive folder.
# Never deletes anything: files removed from the Mac stay in the backup.
# Runs nightly if you install it: scripts/install-nightly-backup.sh creates a LaunchAgent that starts
# tools/mac-backup/"Mac Backup.app", which runs this script so macOS privacy checks that app, not bash.
# Symlinks are skipped (--no-links). Output goes to ~/Library/Logs/starterkit-backup.log.
# It only reads your folders and writes to the iCloud folder below; it sends nothing anywhere else.
FOLDERS=(Documents Desktop Downloads Pictures)   # edit to taste; names are relative to your home folder
DEST_NAME="Mac Backup"                           # folder created inside iCloud Drive
fail(){ print "$(date '+%F %T') FAILED: $1"; osascript -e 'on run a' -e 'display notification (item 1 of a) with title "Mac backup failed"' -e 'end run' "$1" >/dev/null 2>&1; exit 1; }
I="$HOME/Library/Mobile Documents/com~apple~CloudDocs"
[[ -d $I ]] || fail "can't reach iCloud Drive (off, or this job isn't allowed to see it)"
DEST="$I/$DEST_NAME"; mkdir -p "$DEST" || fail "can't create $DEST"
errs=0
for f in $FOLDERS; do
  [[ -d "$HOME/$f" ]] || continue
  rsync -a --no-links --exclude ".DS_Store" --exclude "*.photoslibrary" --exclude ".localized" "$HOME/$f/" "$DEST/$f/" || errs=$((errs+1))
done
(( errs )) && fail "$errs folder(s) didn't copy fully; see ~/Library/Logs/starterkit-backup.log"
date "+Last backup: %Y-%m-%d %H:%M" > "$DEST/last-backup.txt"
cat "$DEST/last-backup.txt"
