#!/bin/zsh
# Optional. Builds Mac Backup.app and installs a LaunchAgent that runs the backup every night at 21:30.
# It copies Documents, Desktop, Downloads and Pictures to iCloud Drive (see brain/tools/backup.sh to change that).
# To remove: launchctl unload ~/Library/LaunchAgents/local.starterkit.backup.plist, then move the plist to the Trash.
set -e
[[ "$(uname -s)" == Darwin ]] || { echo "The nightly backup is macOS only (it uses a LaunchAgent, Swift and iCloud Drive). Skipping. See LINUX.md."; exit 1; }
KIT=${0:A:h:h}; TOOLS="$KIT/brain/tools"
"$TOOLS/mac-backup/build.sh"
PL="$HOME/Library/LaunchAgents/local.starterkit.backup.plist"
[[ -e "$PL" ]] && { echo "$PL already exists. Move it to the Trash first if you want to reinstall."; exit 1; }
cat > "$PL" <<P
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>Label</key><string>local.starterkit.backup</string>
<key>ProgramArguments</key><array><string>$TOOLS/mac-backup/Mac Backup.app/Contents/MacOS/MacBackup</string></array>
<key>StartCalendarInterval</key><dict><key>Hour</key><integer>21</integer><key>Minute</key><integer>30</integer></dict>
<key>StandardOutPath</key><string>$HOME/Library/Logs/starterkit-backup.log</string>
<key>StandardErrorPath</key><string>$HOME/Library/Logs/starterkit-backup.log</string>
</dict></plist>
P
launchctl load "$PL"
echo "Installed. Now open System Settings, Privacy and Security, Full Disk Access, and add: $TOOLS/mac-backup/Mac Backup.app"
