#!/usr/bin/env python3
"""Build the Dashboard tab's data (the artifact db doc `dash/system`) from files on this Mac.

Reads these, and writes only its output file (the scanner it re-runs also refreshes ~/.claude/usage-grid/stats.json):
  the usage-grid mod's scanner (stats.py) and limits.json
  <vault>/40 Personal/Reminders from Claude.md       (open "- [ ]" lines)
  <vault>/Claude Memory/MEMORY.md                    (one-line project status)

Prints the JSON path. Claude then writes it with ArtifactData `update` (collection "dash",
doc_id "system", file_path=<that path>). Only folder names leave the Mac, never full paths.

Run: python3 scripts/dash_snapshot.py      Test: python3 -m unittest tests/test_dash_snapshot.py
"""
import datetime as dt
import os
import json
import time
import re
import subprocess
from pathlib import Path

HOME = Path.home()
GRID = HOME / ".claude/usage-grid"
VAULT = Path(os.environ.get("BRAIN_VAULT", str(HOME / "Brain Notes")))
SCANNER = HOME / ".claude/usage-grid-mod/stats.py"  # optional: only used if you install a usage scanner there
OUT = Path(__file__).resolve().parent.parent / "data/local/dash-system.json"  # data/ is git-ignored (personal usage)

MODEL_NAMES = {"opus": "Opus", "fable": "Fable", "sonnet": "Sonnet", "haiku": "Haiku"}


def usage(stats, limits, today):
    """The usage-grid numbers the Dashboard draws: raw days (up to a year), models, limits, this week by project."""
    days = stats.get("days", {})
    first = (dt.date.fromisoformat(today) - dt.timedelta(days=370)).isoformat()
    keep = ("in", "out", "cr", "cw", "sessions", "fa")
    models = stats.get("models", [])
    out_total = sum(n for _, n in models) or 1
    named = {}
    for name, n in models:
        label = next((v for k, v in MODEL_NAMES.items() if k in name), name)
        named[label] = named.get(label, 0) + n
    lim = [{"kind": x.get("kind"), "pct": x.get("percentUsed"), "resetsAt": x.get("resetsAt")}
           for x in (limits or {}).get("limits", [])]
    measured = (limits or {}).get("measuredAt")
    return {
        "today": today,
        "days": {k: [v.get(f, 0) for f in keep] for k, v in sorted(days.items()) if k >= first},
        "dayFields": list(keep),
        "models": sorted(([k, round(v * 100 / out_total)] for k, v in named.items()), key=lambda x: -x[1]),
        "limits": lim,
        "limitsAt": dt.datetime.fromtimestamp(measured / 1000, dt.timezone.utc).isoformat() if measured else None,
        "week": [[n, t] for n, t in stats.get("week", [])],
    }


REMINDER = re.compile(r"^- \[ \] (?:(\d{4}-\d{2}-\d{2}) · )?(.+)$")
LINK = re.compile(r"\[\[([^\]|]+)(?:\|([^\]]+))?\]\]")


def reminders(text):
    # Every unticked line counts, wherever it sits (chats append below "## Done"); same as the mod's /remind numbering.
    out = []
    for line in text.splitlines():
        m = REMINDER.match(line.strip())
        if not m:
            continue
        body = m.group(2)
        proj = LINK.search(body)
        body = LINK.sub(lambda x: x.group(2) or x.group(1), body)
        body = re.sub(r"\s*\(\s*(project-[\w-]+|[\w' -]+)?\s*\)\s*$", "", body) if proj else body
        out.append({"date": m.group(1), "text": body.strip(), "project": pretty(proj.group(1)) if proj else None})
    return out


NAMES = {}  # slug -> display name overrides, for example {"my-app": "My App"}


def pretty(slug):
    if not slug.startswith("project-"):
        return slug
    name = slug.replace("project-", "").replace("-", " ").strip()
    return NAMES.get(name, name.title())


STATE_WORDS = [("closed", r"\b(FAILED|CLOSED|CUT)\b"), ("paused", r"\bpaused\b|feature freeze"),
               ("live", r"\bLIVE\b"), ("done", r"\bDONE\b")]


def projects(memory_text, envs):
    last = {}
    for e in envs or []:
        name = Path(e.get("path", "")).name.lower()
        if name and e.get("last"):
            last[name] = max(last.get(name, ""), e["last"])
    out = []
    for line in memory_text.splitlines():
        m = re.match(r"^- \[\[(project-[\w-]+)(?:\|[^\]]+)?\]\]:\s*(.+)$", line.strip())
        if not m:
            continue
        slug, note = m.group(1), m.group(2)
        state = next((s for s, rx in STATE_WORDS if re.search(rx, note)), "active")
        key = slug.replace("project-", "")
        seen = [v for k, v in last.items() if key in k or k in key]
        out.append({"name": pretty(slug), "note": note[:220], "state": state, "last": max(seen) if seen else None})
    out.sort(key=lambda p: (p["state"] == "closed", -(dt.datetime.fromisoformat(p["last"].replace("Z", "+00:00")).timestamp() if p["last"] else 0)))
    return out


def recent(envs):
    rows = sorted((e for e in envs or [] if e.get("last")), key=lambda e: e["last"], reverse=True)[:6]
    return [{"name": Path(e["path"]).name, "last": e["last"]} for e in rows]


def fresh_stats():
    """Re-runs the usage-grid scanner so a scheduled sync never ships stale numbers; falls back to its last file."""
    try:  # the usage-grid mod rewrites stats.json as you chat; a full rescan costs ~12 s of CPU, so reuse a recent one
        if time.time() - (GRID / "stats.json").stat().st_mtime < 600:
            return json.loads((GRID / "stats.json").read_text())
    except (OSError, ValueError):
        pass
    try:
        native = SCANNER.with_name("stats")  # usage-grid's native incremental scanner (~0.2 s); stats.py rescans everything (~20 s)
        cmd = [str(native)] if native.is_file() else ["python3", "-I", str(SCANNER)]
        ran = subprocess.run(cmd, capture_output=True, text=True, timeout=120)
        if ran.returncode == 0:
            return json.loads(ran.stdout)
    except (OSError, ValueError, subprocess.TimeoutExpired):
        pass
    return json.loads((GRID / "stats.json").read_text())


def build():
    stats = fresh_stats()
    limits_path = GRID / "limits.json"
    limits = json.loads(limits_path.read_text()) if limits_path.exists() else {}
    today = dt.date.today().isoformat()
    rem_path = VAULT / "40 Personal/Reminders from Claude.md"
    mem_path = VAULT / "Claude Memory/MEMORY.md"
    return {
        "updated": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"),
        "usage": usage(stats, limits, today),
        "reminders": reminders(rem_path.read_text()) if rem_path.exists() else [],
        "projects": projects(mem_path.read_text() if mem_path.exists() else "", stats.get("envs")),
        "recent": recent(stats.get("envs")),
    }


if __name__ == "__main__":
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(build(), indent=1))
    print(OUT)
