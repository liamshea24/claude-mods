#!/bin/zsh
# Builds ~/Applications/Brain.app (a small native window around Brain). Run it again after editing Brain.swift.
# Needs Xcode Command Line Tools (xcode-select --install). The icon is made from public/icon.png.
set -e
HERE=${0:A:h}; ROOT=${HERE:h}; OUT="$HOME/Applications/Brain.app"
[[ -e "$OUT" ]] && /usr/bin/trash "$OUT" 2>/dev/null || true
mkdir -p "$OUT/Contents/MacOS" "$OUT/Contents/Resources"
TMPSRC=$(mktemp -d)/Brain.swift   # the project folder is baked in, so Brain.app finds bin/brain-server wherever you put the project
sed "s#__BRAIN_ROOT__#$ROOT#g" "$HERE/Brain.swift" > "$TMPSRC"
swiftc -O -o "$OUT/Contents/MacOS/Brain" "$TMPSRC" -framework Cocoa -framework WebKit
SET=$(mktemp -d)/AppIcon.iconset; mkdir -p "$SET"
for s in 16 32 128 256 512; do
  sips -z $s $s "$ROOT/public/icon.png" --out "$SET/icon_${s}x${s}.png" >/dev/null
  sips -z $((s*2)) $((s*2)) "$ROOT/public/icon.png" --out "$SET/icon_${s}x${s}@2x.png" >/dev/null
done
iconutil -c icns "$SET" -o "$OUT/Contents/Resources/AppIcon.icns"
cat > "$OUT/Contents/Info.plist" <<PL
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleName</key><string>Brain</string>
<key>CFBundleDisplayName</key><string>Brain</string>
<key>CFBundleIdentifier</key><string>local.starterkit.brain</string>
<key>CFBundleExecutable</key><string>Brain</string>
<key>CFBundleIconFile</key><string>AppIcon</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>1.1</string>
<key>LSMinimumSystemVersion</key><string>13.0</string>
<key>NSHighResolutionCapable</key><true/>
<key>NSAppTransportSecurity</key><dict><key>NSAllowsLocalNetworking</key><true/></dict>
</dict></plist>
PL
codesign --force --deep -s - "$OUT"
echo "built $OUT"
