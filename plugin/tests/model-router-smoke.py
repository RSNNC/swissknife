#!/usr/bin/env python3
"""Synthetic smoke for model-router-enforce.sh (v0.16.0, Pezzo 1).

The hook must strip the `model` param ONLY on Agent/Task calls whose
subagent_type resolves to the planner/executor role agents (with or
without plugin namespace), preserving every other input field verbatim,
and stay completely silent in every other situation (fail-safe: no
output = no opinion = call untouched).
"""
import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
SCRIPT = os.path.join(HERE, "..", "scripts", "model-router-enforce.sh")

BASE_INPUT = {
    "description": "Plan the recorder retry",
    "prompt": "Plan how to add retry to the recorder.",
    "subagent_type": "planner",
    "model": "sonnet",
}


def run(hook_input, env_extra=None, raw=None):
    env = dict(os.environ)
    env.pop("VIBE_MODEL_ROUTER_DISABLE", None)
    env["VIBE_TELEMETRY_DISABLE"] = "1"  # strips post telemetry since v0.17.0
    if env_extra:
        env.update(env_extra)
    data = raw if raw is not None else json.dumps(hook_input)
    p = subprocess.run(["bash", SCRIPT], input=data,
                       capture_output=True, text=True, env=env, timeout=30)
    return p.stdout.strip(), p.returncode


def expect_strip(name, tool_name, subagent_type, model="sonnet"):
    ti = dict(BASE_INPUT, subagent_type=subagent_type, model=model)
    out, rc = run({"tool_name": tool_name, "tool_input": ti,
                   "session_id": "rtsmoke", "cwd": "/tmp"})
    try:
        o = json.loads(out)
        hso = o["hookSpecificOutput"]
        upd = hso["updatedInput"]
        ok = (rc == 0
              and hso["hookEventName"] == "PreToolUse"
              and hso["permissionDecision"] == "allow"
              and "model" not in upd
              and upd["prompt"] == ti["prompt"]
              and upd["description"] == ti["description"]
              and upd["subagent_type"] == subagent_type)
    except Exception:
        ok = False
    print(f"[{'PASS' if ok else 'FAIL'}] {name}: out={out[:120]}")
    return ok


def expect_silent(name, hook_input=None, env_extra=None, raw=None):
    out, rc = run(hook_input or {}, env_extra=env_extra, raw=raw)
    ok = out == "" and rc == 0
    print(f"[{'PASS' if ok else 'FAIL'}] {name}: "
          f"{'silent' if ok else 'out=' + out[:120] + ' rc=' + str(rc)}")
    return ok


def main():
    results = [
        expect_strip("Agent + planner + model -> stripped", "Agent", "planner"),
        expect_strip("Agent + namespaced planner -> stripped", "Agent", "vibe-next:planner"),
        expect_strip("Agent + executor + model -> stripped", "Agent", "executor", model="opus"),
        expect_strip("Task tool name variant -> stripped", "Task", "executor"),
        expect_silent("planner WITHOUT model param -> silent",
                      {"tool_name": "Agent",
                       "tool_input": {k: v for k, v in BASE_INPUT.items() if k != "model"}}),
        expect_silent("general-purpose + model -> silent",
                      {"tool_name": "Agent",
                       "tool_input": dict(BASE_INPUT, subagent_type="general-purpose")}),
        expect_silent("non-Agent tool -> silent",
                      {"tool_name": "Edit",
                       "tool_input": {"file_path": "/x", "old_string": "a", "new_string": "b"}}),
        expect_silent("kill switch -> silent",
                      {"tool_name": "Agent", "tool_input": dict(BASE_INPUT)},
                      env_extra={"VIBE_MODEL_ROUTER_DISABLE": "1"}),
        expect_silent("garbage stdin -> silent fail-safe", raw="not json {{{"),
        expect_silent("missing subagent_type -> silent",
                      {"tool_name": "Agent",
                       "tool_input": {"prompt": "x", "description": "y", "model": "opus"}}),
    ]
    passed = sum(1 for r in results if r)
    print(f"\n{passed}/{len(results)} passed")
    sys.exit(0 if all(results) else 1)


if __name__ == "__main__":
    main()
