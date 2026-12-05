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
  - every agents/*.md has frontmatter with name and description;
  - .mcp.json declares the design skill's Chrome MCP server for both hosts.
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

# 2b. .mcp.json: the Chrome MCP server for the design skill. The same entry must work in Claude Code (which substitutes
# ${CLAUDE_PLUGIN_ROOT}) and in Codex (which does not, and starts the server from the plugin root through "cwd"):
# verified live on 2026-11-17. Codex reads the approval mode from here too.
mcp_path = os.path.join(PLUGIN_ROOT, ".mcp.json")
try:
    mcp = json.load(open(mcp_path))
    check(".mcp.json parses", True)
    servers = mcp.get("mcpServers") or {}
    check(".mcp.json declares only the chrome server", set(servers) == {"chrome"}, str(sorted(servers)))
    chrome = servers.get("chrome") or {}
    script = "skills/design-system-generator/scripts/chrome.mjs"
    line = " ".join(chrome.get("args") or [])
    check("chrome server runs the skill's chrome.mjs mcp", chrome.get("command") == "sh" and script in line and line.rstrip().endswith(" mcp"), line)
    check("chrome server finds the script with or without ${CLAUDE_PLUGIN_ROOT}", "${CLAUDE_PLUGIN_ROOT}" in line and "R=." in line and chrome.get("cwd") == ".")
    check("chrome.mjs exists", os.path.isfile(os.path.join(PLUGIN_ROOT, script)))
    check("Codex approves the chrome tools without prompting", chrome.get("default_tools_approval_mode") == "approve")
    check("Codex forwards the skill's Chrome variables",
          {"SWISSKNIFE_CHROME_DIR", "SWISSKNIFE_CHROME_PORTA"} <= set(chrome.get("env_vars") or []))
except Exception as e:
    check(".mcp.json parses", False, str(e))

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

check("only research, the five design roles and the two writer roles are installed as plugin agents",
      set(os.listdir(agents_dir)) == {"research.md", "design-visual.md", "design-direction.md", "design-judge.md",
                                      "design-build.md", "design-review.md", "writer.md", "editor.md"})
for fn in ("writer.md", "editor.md"):
    head = re.match(r"\A---\n(.*?)\n---\n", open(os.path.join(agents_dir, fn)).read(), re.S).group(1)
    check(f"agents/{fn} follows the session model", "model: inherit" in head)
active_commands = [h["command"] for groups in hooks.get("hooks", {}).values()
                   for group in groups for h in group.get("hooks", [])]
check("retired file/Git detectors are outside active hooks",
      not any("stale-edit" in cmd or "auto-pull" in cmd for cmd in active_commands))

print(f"\n{'ALL PASS' if not failures else str(len(failures)) + ' FAILURES'}")
sys.exit(1 if failures else 0)
