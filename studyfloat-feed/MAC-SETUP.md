---
date: 2026-12-20
description: "How StudyFloat on the Mac feeds the iPhone StudyFloat widget: the data.json format and how the Mac publishes it to the widget artifact"
tags:
  - reference
---

# StudyFloat → iPhone widget: the Mac half

Part of [[Home|the vault]]'s tooling.

The iPhone widget (artifact "StudyFloat", https://claude.ai/artifact/C2sDADFW32k3vATbE5E9nV, slug `59573639-9e79-46f4-8c48-127d833e7556`) now shows only what StudyFloat on the Mac sends it. It reads one file, `data.json`, from the artifact.

## 1. StudyFloat writes `~/claude/outputs/study-float/widget-data.json`

Write it on every start, pause and course switch, and every 30 minutes while the app runs. Minutes count **up to `at`, the running session included**. The widget adds the live seconds after `at` itself.

```json
{
  "at": "2026-12-20T19:30:00Z",
  "day": "2026-12-20",
  "goal": 360,
  "grade": "C",
  "courses": [{"name": "Mechanics", "min": 125}, {"name": "Python", "min": 60}, {"name": "Calculus 1", "min": 25}, {"name": "Math Methods 1", "min": 15}],
  "week": [{"day": "2026-12-14", "min": 189}, {"day": "2026-12-20", "min": 225}],
  "run": {"course": "Math Methods 1", "start": "2026-12-20T19:15:00Z"}
}
```

- `at`: now, ISO 8601 in UTC. `day`: today's local date.
- `goal`: daily goal in minutes. `grade`: StudyFloat's own letter for today ("" if none yet).
- `courses`: at most 4, today's minutes each. `week`: this week's days, Sunday first, with total minutes.
- `run`: the running course and its start time, or `null` when paused.
- Keep it under 16 KB.

## 2. Send the file to the widget

Only a Claude session with the claude-artifacts tools can update the artifact. It calls `publish_files` with slug `59573639-9e79-46f4-8c48-127d833e7556`, the current version as `base_version` (from `get_artifact`), `mode: "patch"` and one file: `{"as": "data.json", "path": "<absolute path of widget-data.json>"}`.

To do this by itself, StudyFloat (on start or pause) and a launchd job (every 30 min) can run something like:

```sh
claude -p "Publish ~/claude/outputs/study-float/widget-data.json as data.json to my StudyFloat widget artifact 59573639-9e79-46f4-8c48-127d833e7556 (get_artifact for base_version, publish_files mode patch, only that file)."
```

Each send is a short Claude run and uses some of your usage. About 30 a day is typical.
