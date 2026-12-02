import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
import dash_snapshot as ds  # noqa: E402

REM = """# Reminders
## Open
- [ ] 2026-11-11 · Install the screensaver ([[project-wallpaper-app]])
- [x] 2026-11-11 · Already done ([[project-notes-app]])
- [ ] Email the teacher about the project
## Done
- [ ] Added later by a chat, below Done
"""

MEM = """- [[Extras]]: not a project-* line
- [[project-demo-site]]: Demo Site, LIVE at demo.example
- [[project-old-app]]: FAILED and CLOSED 2026-11-10
- [[project-design-tool]]: design studio; feature freeze until further notice
- [[project-study-app]]: study plan app
"""


class Snapshot(unittest.TestCase):
    def test_reminders_keep_open_lines_only(self):
        r = ds.reminders(REM)
        self.assertEqual([x["text"] for x in r], ["Install the screensaver", "Email the teacher about the project", "Added later by a chat, below Done"])
        self.assertEqual(r[0]["project"], "Wallpaper App")
        self.assertEqual(r[0]["date"], "2026-11-11")
        self.assertIsNone(r[1]["project"])

    def test_projects_state_and_recency(self):
        envs = [{"path": "/Users/x/Developer/study-app", "last": "2026-11-14T07:00:00Z"},
                {"path": "/Users/x/Developer/demo-site", "last": "2026-11-12T07:00:00Z"}]
        p = ds.projects(MEM, envs)
        states = {x["name"]: x["state"] for x in p}
        self.assertEqual(states, {"Demo Site": "live", "Old App": "closed", "Design Tool": "paused", "Study App": "active"})
        self.assertEqual(p[0]["name"], "Study App")  # most recent first
        self.assertEqual(p[-1]["name"], "Old App")  # closed last

    def test_usage_numbers(self):
        stats = {"days": {"2025-01-01": {"in": 9, "out": 9, "cr": 9, "cw": 9, "sessions": 9, "fa": 9},
                          "2026-11-13": {"in": 1, "out": 2, "cr": 3, "cw": 4, "sessions": 2, "fa": 5},
                          "2026-11-14": {"in": 10, "out": 0, "cr": 0, "cw": 0, "sessions": 1, "fa": 0}},
                 "models": [["claude-opus-5-5", 75], ["claude-fable-5-2", 25]],
                 "week": [["demo-project", 100], ["No-folder chats", 5]]}
        u = ds.usage(stats, {"limits": [{"kind": "five_hour", "percentUsed": 77, "resetsAt": "x"}], "measuredAt": 0}, "2026-11-14")
        self.assertEqual(list(u["days"]), ["2026-11-13", "2026-11-14"])  # older than a year is dropped
        self.assertEqual(u["dayFields"], ["in", "out", "cr", "cw", "sessions", "fa"])
        self.assertEqual(u["days"]["2026-11-13"], [1, 2, 3, 4, 2, 5])
        self.assertEqual(u["models"], [["Opus", 75], ["Fable", 25]])
        self.assertEqual(u["limits"][0]["pct"], 77)
        self.assertEqual(u["week"], [["demo-project", 100], ["No-folder chats", 5]])


if __name__ == "__main__":
    unittest.main()
