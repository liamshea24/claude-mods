#!/bin/zsh
# Scans a folder for things that should never be shared. Run it before you send or post the kit (or anything).
# Usage: scripts/scan-secrets.sh [folder]   Exit code 1 if anything suspicious is found.
D=${1:-${0:A:h:h}}
bad=0
echo "== secret-looking words and key formats"
grep -rInE -i '(api[_-]?key|secret|token|passw(or)?d|bearer |sk-[A-Za-z0-9]{10,}|ghp_[A-Za-z0-9]{10,}|AKIA[0-9A-Z]{12,}|xox[bap]-|-----BEGIN [A-Z ]*PRIVATE KEY)' "$D" --exclude-dir=node_modules --exclude-dir=.git --exclude=scan-secrets.sh | grep -v 'EXPECTED' && bad=1
echo "== env, key and credential files"
find "$D" \( -name '.env*' -o -name '*.pem' -o -name '*.p12' -o -name 'id_rsa*' -o -name 'id_ed25519*' -o -name 'credentials*' -o -name 'settings.local.json' -o -name '*.jsonl' -o -name 'history*' -o -name 'client_secret*' \) -not -path '*/node_modules/*' | grep . && bad=1
echo "== absolute home paths"
grep -rIn -E '/Users/[A-Za-z0-9._-]+' "$D" --exclude-dir=node_modules --exclude-dir=.git --exclude=scan-secrets.sh | grep -v '/Users/x/' && bad=1
(( bad )) && { echo "\nREVIEW the lines above before sharing."; exit 1; } || echo "\nNothing suspicious found."
