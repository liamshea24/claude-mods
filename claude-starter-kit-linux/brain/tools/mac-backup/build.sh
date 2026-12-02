#!/bin/zsh
# Builds and ad-hoc signs "Mac Backup.app". Rebuilding changes its signature, so
# macOS forgets the Full Disk Access grant: remove it in System Settings and add it again.
set -e
cd "${0:A:h}"
A="Mac Backup.app/Contents"
mkdir -p "$A/MacOS"
swiftc -O main.swift -o "$A/MacOS/MacBackup"
cat > "$A/Info.plist" <<'P'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleName</key><string>Mac Backup</string>
<key>CFBundleIdentifier</key><string>local.starterkit.macbackup</string>
<key>CFBundleExecutable</key><string>MacBackup</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>LSUIElement</key><true/>
</dict></plist>
P
xattr -cr "Mac Backup.app"
codesign --force --sign - "Mac Backup.app"
codesign -v --strict "Mac Backup.app"
echo "Built $PWD/Mac Backup.app"
