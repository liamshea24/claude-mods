#!/bin/zsh
# Copies the starter kit into place. It NEVER overwrites: anything that already exists is skipped and listed.
# Run it after you have filled in my-info.env and run scripts/fill-placeholders.sh (SETUP.md steps 1-2).
# Touches only: ~/.claude/skills/<new folders>, ~/.claude/CLAUDE.md (only if absent), and your notes folder (only if absent).
set -e
KIT=${0:A:h:h}
[[ -f "$KIT/my-info.env" ]] || { echo "Fill in my-info.env first (SETUP.md step 1)."; exit 1; }
set -a; source "$KIT/my-info.env"; set +a
grep -rIqF '{{NAME}}' "$KIT/claude-home" && { echo "Placeholders are not filled in yet. Run scripts/fill-placeholders.sh first."; exit 1; }
mkdir -p ~/.claude/skills
for d in "$KIT"/claude-home/skills/*(/); do
  n=${d:t}
  if [[ -e ~/.claude/skills/$n ]]; then echo "skip (exists): ~/.claude/skills/$n"; else cp -R "$d" ~/.claude/skills/$n; echo "installed skill: $n"; fi
done
if [[ -e ~/.claude/CLAUDE.md ]]; then
  cp "$KIT/claude-home/CLAUDE.md" ~/.claude/CLAUDE.starter.md; echo "~/.claude/CLAUDE.md exists: saved ours as ~/.claude/CLAUDE.starter.md. Merge by hand."
else cp "$KIT/claude-home/CLAUDE.md" ~/.claude/CLAUDE.md; echo "installed ~/.claude/CLAUDE.md"; fi
if [[ -e "$NOTES_PATH" ]]; then echo "skip (exists): $NOTES_PATH"; else mkdir -p "${NOTES_PATH:h}"; cp -R "$KIT/notes-template" "$NOTES_PATH"; echo "created notes folder: $NOTES_PATH"; fi
echo "Next: install the plugins (SETUP.md step 4) and build Brain (SETUP.md step 5)."
