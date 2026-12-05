#!/usr/bin/env bash
# Update Brain to the latest version. Run it from inside your brain folder (the one with server.js):
#   bash update.sh
# It replaces public/, server.js and the scripts in bin/ only. Your notes and your private settings in data/ are never touched.
set -euo pipefail

BRANCH="claude/lucid-hamilton-hv1ws3"
URL="${BRAIN_URL:-https://codeload.github.com/liamshea24/claude-mods/tar.gz/refs/heads/$BRANCH}"

if [ ! -f server.js ] || [ ! -d public ]; then
  echo "This does not look like your brain folder (no server.js and public/ here)."
  echo "Open a terminal in the folder that holds server.js, then run this again."
  exit 1
fi

# keep the name that is already filled in
NAME="$(sed -n "s/^const OWNER = '\(.*\)';.*/\1/p" public/app.js 2>/dev/null | head -n1)"
if [ -z "${NAME:-}" ] || [ "$NAME" = "{{NAME}}" ]; then NAME="friend"; fi

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

echo "Downloading the latest Brain..."
if command -v curl >/dev/null 2>&1; then
  curl -fsSL "$URL" -o "$TMP/brain.tgz"
elif command -v wget >/dev/null 2>&1; then
  wget -q "$URL" -O "$TMP/brain.tgz"
else
  echo "Neither curl nor wget is installed. On Ubuntu: sudo apt install curl"
  exit 1
fi

mkdir -p "$TMP/x"
tar -xzf "$TMP/brain.tgz" -C "$TMP/x"
SRC="$(find "$TMP/x" -maxdepth 3 -type d -path '*/claude-starter-kit-linux/brain' | head -n1)"
if [ -z "$SRC" ] || [ ! -f "$SRC/server.js" ]; then
  echo "The download did not contain Brain. Check your internet connection and try again."
  exit 1
fi

rm -rf public.new
cp -R "$SRC/public" public.new
sed -i.bak "s/{{NAME}}/$NAME/g" public.new/app.js && rm -f public.new/app.js.bak
rm -rf public.old
mv public public.old
mv public.new public
cp "$SRC/server.js" server.js.new && mv server.js.new server.js
# the helper scripts (connect-canvas, connect-calendar, ...): added or replaced one by one, nothing else in bin/ is removed
if [ -d "$SRC/bin" ]; then mkdir -p bin; for f in "$SRC"/bin/*; do cp "$f" "bin/$(basename "$f")" && chmod +x "bin/$(basename "$f")"; done; fi
[ -f "$SRC/update.sh" ] && cp "$SRC/update.sh" update.sh
rm -rf public.old

echo
echo "Updated. Restart Brain: press Ctrl+C in the terminal where it is running, start it again, then refresh the page (Ctrl+Shift+R)."
