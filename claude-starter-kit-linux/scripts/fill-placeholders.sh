#!/bin/zsh
# Fills in the placeholders (the words in double curly braces) from my-info.env, in a folder you choose (default: this kit).
# Usage: scripts/fill-placeholders.sh [folder]
# It only edits text files in that folder and only replaces the nine names below. {{date}} and {{title}}
# (used by Brain's note templates) are left alone. Run it on your COPIES (after install), or on the kit.
set -e
KIT=${0:A:h:h}
TARGET=${1:-$KIT}
[[ -f "$KIT/my-info.env" ]] || { echo "Copy my-info.env.example to my-info.env and fill it in first."; exit 1; }
set -a; source "$KIT/my-info.env"; set +a
for v in NAME SCHOOL CLASS TEACHER TEACHER_SITE GRADING_SCALE CALENDAR TIMEZONE NOTES_PATH; do
  [[ -n "${(P)v}" ]] || { echo "$v is empty in my-info.env"; exit 1; }
done
find "$TARGET" -type f \( -name '*.md' -o -name '*.json' -o -name '*.js' -o -name '*.sh' \) -not -path '*/node_modules/*' -not -path '*/.git/*' -not -name 'my-info.env*' -not -name 'fill-placeholders.sh' -not -path "$KIT/[A-Z]*.md" -not -path '*/scripts/*' -print0 |
while IFS= read -r -d '' f; do
  grep -q '{{[A-Z_]*}}' "$f" || continue
  perl -pi -e 's/\{\{NAME\}\}/$ENV{NAME}/g; s/\{\{SCHOOL\}\}/$ENV{SCHOOL}/g; s/\{\{CLASS\}\}/$ENV{CLASS}/g; s/\{\{TEACHER\}\}/$ENV{TEACHER}/g; s/\{\{TEACHER_SITE\}\}/$ENV{TEACHER_SITE}/g; s/\{\{GRADING_SCALE\}\}/$ENV{GRADING_SCALE}/g; s/\{\{CALENDAR\}\}/$ENV{CALENDAR}/g; s/\{\{TIMEZONE\}\}/$ENV{TIMEZONE}/g; s/\{\{NOTES_PATH\}\}/$ENV{NOTES_PATH}/g' "$f"
  echo "filled $f"
done
left=$(grep -rIl '{{[A-Z_]*}}' "$TARGET" 2>/dev/null | grep -v 'my-info.env' | grep -v 'fill-placeholders.sh' | grep -v "$KIT/[A-Z][A-Z-]*\.md" || true)
[[ -n "$left" ]] && { echo "Placeholders still present in:"; echo "$left"; } || echo "All placeholders filled."
