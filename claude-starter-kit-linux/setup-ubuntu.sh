#!/usr/bin/env bash
# One-command setup of the starter kit on Ubuntu.
#
#   ./setup-ubuntu.sh "/path/to/photos"           sets everything up, then picks the best photos and makes a contact sheet
#   ./setup-ubuntu.sh --paint "/path/to/photos"   paints the picks as Brain backgrounds (run after you looked at the sheet)
#
# It asks a few questions (your name, school) and saves the answers in my-info.env in this folder only.
# Reads only the folders named here; never changes your photos; never overwrites existing files.
# It runs `sudo apt-get install` for a few ordinary packages and asks for your password for that.
set -u
KIT=$(cd "$(dirname "$0")" && pwd)
chmod +x "$KIT"/setup-ubuntu.sh "$KIT"/scripts/*.sh "$KIT"/brain/bin/* 2>/dev/null || true   # unzipping can drop the "can run" flag
PAINT="$KIT/brain/tools/paint-backgrounds"
VENV="$HOME/.venvs/paint"
SHEET="$HOME/Brain picks.jpg"
say() { printf '\n== %s\n' "$*"; }
die() { printf '\nSTOP: %s\n' "$*" >&2; exit 1; }
clean() { local v="$1"; v=${v//\"/}; v=${v//\\/}; v=${v//\$/}; v=${v//\`/}; v=${v#"${v%%[![:space:]]*}"}; v=${v%"${v##*[![:space:]]}"}; printf '%s' "$v"; }   # keep answers safe inside my-info.env
ask() { # ask "question" "default"  (empty default = required)
  local ans
  while :; do
    if [[ -n "$2" ]]; then read -r -p "$1 [$2]: " ans; ans=${ans:-$2}; else read -r -p "$1: " ans; fi
    ans=$(clean "$ans"); [[ -n "$ans" ]] && break
    echo "  (needs an answer)"
  done
  printf '%s' "$ans"
}
paint_cmd() { "$VENV/bin/python" "$PAINT/paint_backgrounds.py" "$@"; }

if [[ "${1:-}" == "--paint" ]]; then
  [[ -n "${2:-}" && -d "$2" ]] || die "Give the photo folder: ./setup-ubuntu.sh --paint \"/path/to/photos\""
  [[ -x "$VENV/bin/python" ]] || die "Run ./setup-ubuntu.sh \"/path/to/photos\" first."
  PAINT_PLACE=""; PAINT_ARTIST=""; [[ -f "$KIT/my-info.env" ]] && { set -a; . "$KIT/my-info.env"; set +a; }
  say "Painting the best photos (about 30 seconds each)"
  paint_cmd all "$2" --count 12 --place "${PAINT_PLACE:-}" --artist "${PAINT_ARTIST:-${NAME:-Me}}" --sheet "$SHEET"
  say "Done. Open Brain (brain/bin/brain) and press 'New painting' to cycle through them."
  exit 0
fi

PHOTOS="${1:-}"
[[ -n "$PHOTOS" && -d "$PHOTOS" ]] || die "Give the photo folder: ./setup-ubuntu.sh \"/path/to/photos\""
[[ "$(uname -s)" == Linux ]] || die "This script is for Linux. On a Mac, follow SETUP.md."

say "1/6 Installing packages (asks for your password)"
if [[ "${SKIP_APT:-}" != 1 ]]; then
  sudo apt-get install -y zsh perl python3 python3-venv curl libsecret-tools || die "apt could not install the packages."
fi
command -v node >/dev/null || die "Node.js is missing. Install it with: sudo snap install node --classic --channel=22   then open a new terminal and run this again."
NODE_MAJOR=$(node -p 'process.versions.node.split(".")[0]')
(( NODE_MAJOR >= 20 )) || die "Node $NODE_MAJOR is too old (need 20 or newer). Ubuntu's own package is too old. Run: sudo snap install node --classic --channel=22   then open a new terminal and run this again."

say "2/6 Your details (saved only in $KIT/my-info.env)"
if [[ -e "$KIT/my-info.env" ]]; then
  echo "my-info.env already exists: leaving it as it is."
else
  N=$(ask "Your first name" "")
  S=$(ask "Your school" "")
  PL=$(ask "Name of the place the photos are from, for painting titles (e.g. Virginia)" "Painting")
  AR=$(ask "Your full name, for painting captions" "$N")
  cat > "$KIT/my-info.env" <<EOF
NAME="$N"
SCHOOL="$S"
CLASS="several classes (one folder each in 10 Classes)"
TEACHER="the teacher listed in each class.md"
TEACHER_SITE="none; teachers post on Canvas and Google Classroom"
GRADING_SCALE="A 90-100, B 80-89, C 70-79, D 60-69, F below 60 (NC 10-point scale, not yet confirmed)"
CALENDAR="Google Calendar (primary)"
TIMEZONE="America/New_York"
NOTES_PATH="\$HOME/Brain Notes"
PAINT_PLACE="$([[ "$PL" == Painting ]] && echo "" || echo "$PL")"
PAINT_ARTIST="$AR"
EOF
fi
zsh "$KIT/scripts/fill-placeholders.sh" | tail -1

say "3/6 Installing the Claude rules, skills and your notes folder (never overwrites)"
zsh "$KIT/scripts/install.sh"

say "4/6 Claude plugins"
if command -v claude >/dev/null; then
  claude plugin marketplace add "$KIT/plugins" || true
  for p in model-router school-tools project-collab; do claude plugin install "$p@starter-kit" || echo "could not install $p"; done
  echo "(prompt-fixer skipped on purpose: it overlaps with a prompt fixer you may already have.)"
else
  echo "The 'claude' command-line tool is not installed here, so the plugins were skipped."
  echo "In the Claude app: + > Plugins > Add marketplace, then add this folder: $KIT/plugins"
fi

say "5/6 Brain"
( cd "$KIT/brain" && node --test --test-reporter=tap test.js 2>&1 | grep -E "^# (tests|pass|fail)"; python3 -m unittest discover -s tests -p 'test_*.py' 2>&1 | tail -1 )
"$KIT/brain/bin/install-linux-launcher" || true

say "6/6 Photos: finding the best ones (nothing is painted yet)"
if [[ ! -x "$VENV/bin/python" ]]; then
  python3 -m venv "$VENV" || die "Could not make a Python environment (is python3-venv installed?)."
  "$VENV/bin/pip" install -q -r "$PAINT/requirements.txt" || die "Could not install the image libraries. Check your internet and try again."
fi
paint_cmd pick "$PHOTOS" --count 12 --sheet "$SHEET"

cat <<EOF

All set. What is left:
  1. Open "$SHEET" and look at the picks. (If you want a different mix, tell Claude.)
  2. Paint them:   $KIT/setup-ubuntu.sh --paint "$PHOTOS"
  3. Open Brain:   $KIT/brain/bin/brain
  4. Connect school (you paste a token / sign in; see LINUX.md):
       $KIT/brain/bin/connect-canvas      then      $KIT/brain/bin/connect-classroom
EOF
