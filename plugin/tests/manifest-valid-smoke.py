#!/usr/bin/env python3
"""Manifest validity smoke (v0.17.1).

Regression guard for the 2026-06-11 incident: a hand-edited changelog
entry in plugin/.claude-plugin/plugin.json carried a double-backslash
escape that terminated the JSON string — the manifest was committed AND
pushed broken, and no existing smoke parsed it (they only exercise the
hook scripts). A broken manifest means the marketplace update ships a
plugin that fails to load: the highest-blast-radius failure the repo
can produce, caught only because a routine pre-update check ran
json.load on origin/main.

Checks, all hard requirements:
  - plugin/.claude-plugin/plugin.json parses and carries name+version;
  - plugin/hooks/hooks.json parses; every hook entry has type=command
    and a command path that exists and is executable once
    ${CLAUDE_PLUGIN_ROOT} is resolved to the plugin root;
  - every agents/*.md has frontmatter with name and description.
"""
import json
import os
import re
import shlex
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
PLUGIN_ROOT = os.path.abspath(os.path.join(HERE, ".."))

failures = []


def check(label, ok, detail=""):
    print(f"[{'PASS' if ok else 'FAIL'}] {label}{': ' + detail if detail and not ok else ''}")
    if not ok:
        failures.append(label)


# 1. plugin.json
manifest_path = os.path.join(PLUGIN_ROOT, ".claude-plugin", "plugin.json")
try:
    manifest = json.load(open(manifest_path))
    check("plugin.json parses", True)
    check("plugin.json has name+version",
          bool(manifest.get("name")) and bool(manifest.get("version")))
except Exception as e:
    check("plugin.json parses", False, str(e))
    manifest = {}

# 2. hooks.json + referenced scripts
hooks_path = os.path.join(PLUGIN_ROOT, "hooks", "hooks.json")
try:
    hooks = json.load(open(hooks_path))
    check("hooks.json parses", True)
    for event, groups in (hooks.get("hooks") or {}).items():
        for group in groups:
            for h in group.get("hooks", []):
                ok_type = h.get("type") == "command"
                cmd = (h.get("command") or "").replace(
                    "${CLAUDE_PLUGIN_ROOT}", PLUGIN_ROOT)
                executable = shlex.split(cmd)[0] if cmd else ""
                ok_exec = os.path.isfile(executable) and os.access(executable, os.X_OK)
                check(f"{event}: {os.path.basename(executable)} exists+executable",
                      ok_type and ok_exec, cmd)
except Exception as e:
    check("hooks.json parses", False, str(e))

# 3. agent frontmatter
agents_dir = os.path.join(PLUGIN_ROOT, "agents")
if os.path.isdir(agents_dir):
    for fn in sorted(os.listdir(agents_dir)):
        if not fn.endswith(".md"):
            continue
        text = open(os.path.join(agents_dir, fn)).read()
        m = re.match(r"\A---\n(.*?)\n---\n", text, re.S)
        ok = bool(m) and "name:" in m.group(1) and "description:" in m.group(1)
        check(f"agents/{fn} frontmatter", ok)
        # v0.29.0: the executor must NOT be able to spawn subagents. Root cause of
        # the "executor morto dopo 1 sola azione" hang (2026-06-29, session
        # reasonance-next/253499be): Sonnet delegated to a nested background Agent
        # then went idle waiting for a completion notification that never reaches a
        # background parent. The deterministic fix (not a prompt plea) is a tools
        # allowlist that excludes Agent/Task; this guards against a regression to
        # all-tools or a re-added Agent. See memory project_executor_nested_agent_hang.
        if fn == "executor.md" and m:
            fm = m.group(1)
            tools_line = next((l for l in fm.splitlines() if l.strip().startswith("tools:")), "")
            tools = {t.strip() for t in tools_line.split(":", 1)[1].split(",")} if ":" in tools_line else set()
            check("agents/executor.md has a tools allowlist", bool(tools), tools_line)
            check("agents/executor.md tools exclude Agent/Task",
                  bool(tools) and not (tools & {"Agent", "Task"}), tools_line)

print(f"\n{'ALL PASS' if not failures else str(len(failures)) + ' FAILURES'}")
sys.exit(1 if failures else 0)
