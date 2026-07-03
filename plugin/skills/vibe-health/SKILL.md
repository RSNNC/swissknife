---
name: vibe-health
description: >
  Report the health of every vibe-next detector from local heartbeat files —
  last run, last fire, version, active kill-switches, and installed-vs-repo
  manifest drift. Local reads only, zero network. Use when the user says
  "vibe-health", "are the detectors alive", "is any hook broken", "show
  detector heartbeat", "controlla i detector", "sono vivi gli hook".
argument-hint: ""
---

# /vibe-health

When invoked, run the bundled reporter script and present its output verbatim,
then add a one-line plain-language summary. Do NOT invent data — the script is
the single source of truth.

1. Run this Bash command exactly:

   ```
   python3 "${CLAUDE_PLUGIN_ROOT}/skills/vibe-health/vibe-health-report.py"
   ```

   (If `${CLAUDE_PLUGIN_ROOT}` is not set, the plugin root is the directory two
   levels above this SKILL.md; run the same `.py` from there.)

2. The reporter reads ONLY local files:
   - heartbeat dir `${TMPDIR:-/tmp}/vibe-health-$(id -u)/` (one JSON per detector);
   - the currently-set `VIBE_*_DISABLE` and `VIBE_HEALTH_DISABLE` env vars;
   - the installed manifest at
     `~/.claude/plugins/marketplaces/vibe-next/plugin/.claude-plugin/plugin.json`;
   - the dev-repo manifest at `<cwd>/plugin/.claude-plugin/plugin.json` IF the
     current working directory is a vibe-next checkout, else it degrades and
     reports `repo-version: n/a (not in repo cwd)`.
   It performs NO network call and NO `gh` call.

3. Present the reporter's table verbatim. Then state, in one sentence, whether
   any detector is STALE (registered in the expected set but with no heartbeat
   this session) or whether installed-vs-repo versions differ.

## What "stale" means

A detector is STALE when it is in the expected detector set (the 17 wired hook
scripts) but has NO heartbeat file, meaning it never ran this session. A
deliberately broken (syntax-error) detector aborts before its heartbeat write,
so it shows up as STALE — that is the Feature A acceptance signal.
