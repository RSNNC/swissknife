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


CONTRACT_MARKER = "[vibe-next·sonnet-exec-contract]"


def run(hook_input, env_extra=None, raw=None):
    env = dict(os.environ)
    # Hermetic: drop any inherited router kill switches so the maintainer's
    # exported env can't flip a test's expectation (cf. telemetry-raw-cases).
    env.pop("VIBE_MODEL_ROUTER_DISABLE", None)
    env.pop("VIBE_MODEL_ROUTER_FORCE_DISABLE", None)
    env["VIBE_TELEMETRY_DISABLE"] = "1"  # strip/force post telemetry since v0.17.0
    if env_extra:
        env.update(env_extra)
    data = raw if raw is not None else json.dumps(hook_input)
    p = subprocess.run(["bash", SCRIPT], input=data,
                       capture_output=True, text=True, env=env, timeout=30)
    return p.stdout.strip(), p.returncode


def expect_strip(name, tool_name, subagent_type, model="sonnet", env_extra=None):
    ti = dict(BASE_INPUT, subagent_type=subagent_type, model=model)
    out, rc = run({"tool_name": tool_name, "tool_input": ti,
                   "session_id": "rtsmoke", "cwd": "/tmp"}, env_extra=env_extra)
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


def expect_force(name, tool_name="Agent", subagent_type="general-purpose",
                 model="opus", prompt="search the codebase",
                 expect_contract=True, env_extra=None):
    """The FORCE bucket (v0.25.0): rewrite model->sonnet and (if a string
    prompt) append the Sonnet-exec contract; preserve every other field."""
    ti = {"description": "d", "prompt": prompt}
    if subagent_type is not None:
        ti["subagent_type"] = subagent_type
    if model is not None:
        ti["model"] = model
    out, rc = run({"tool_name": tool_name, "tool_input": ti,
                   "session_id": "rtsmoke", "cwd": "/tmp"}, env_extra=env_extra)
    try:
        upd = json.loads(out)["hookSpecificOutput"]["updatedInput"]
        ok = (rc == 0
              and upd.get("model") == "sonnet"
              and upd["description"] == "d"
              and upd.get("subagent_type") == subagent_type)
        if expect_contract:
            ok = ok and upd["prompt"].startswith(prompt) and CONTRACT_MARKER in upd["prompt"]
        else:
            ok = ok and upd["prompt"] == prompt
    except Exception:
        ok = False
    print(f"[{'PASS' if ok else 'FAIL'}] {name}: out={out[:90]}")
    return ok


def body_force_case():
    """The telemetry composer renders the v0.25.0 `force` kind."""
    import tempfile
    body = os.path.join(HERE, "..", "scripts", "telemetry-body-model-router.sh")
    with tempfile.TemporaryDirectory(prefix="mr-body.") as d:
        info = os.path.join(d, "info.json")
        with open(info, "w") as f:
            json.dump({"kind": "force", "session_id_prefix": "abc12345",
                       "role": "general-purpose", "original_model": "opus",
                       "contract_appended": True}, f)
        out = subprocess.run(
            ["bash", body, "--mode", "comment", "--kind", "force",
             "--strip-info", info, "--plugin-version", "0.25.0"],
            capture_output=True, text=True, timeout=30).stdout
    ok = ("**kind**: `force`" in out
          and "**forced model**: `sonnet` (was `opus`)" in out
          and "contract appended**: yes" in out)
    print(f"[{'PASS' if ok else 'FAIL'}] body: force event renders")
    return ok


def main():
    results = [
        # --- STRIP bucket (unchanged): vibe-next role agents keep frontmatter ---
        expect_strip("Agent + planner + model -> stripped", "Agent", "planner"),
        expect_strip("Agent + namespaced planner -> stripped", "Agent", "vibe-next:planner"),
        expect_strip("Agent + executor + model -> stripped", "Agent", "executor", model="opus"),
        expect_strip("Task tool name variant -> stripped", "Task", "executor"),
        # research=haiku: override stripped (frontmatter haiku governs), and
        # crucially NOT force-rewritten to sonnet — regression guard for the
        # pin the FORCE path would otherwise defeat.
        expect_strip("Agent + research + opus override -> stripped (haiku pin)",
                     "Agent", "research", model="opus"),
        expect_strip("Agent + namespaced research -> stripped", "Agent", "vibe-next:research"),
        expect_silent("research WITHOUT model param -> silent (frontmatter haiku governs)",
                      {"tool_name": "Agent",
                       "tool_input": {"description": "d", "subagent_type": "research",
                                      "prompt": "recon the latest stable version of X"}}),
        expect_silent("planner WITHOUT model param -> silent",
                      {"tool_name": "Agent",
                       "tool_input": {k: v for k, v in BASE_INPUT.items() if k != "model"}}),
        # --- FORCE bucket (v0.25.0): everything else -> sonnet + contract ---
        expect_force("general-purpose + opus -> forced sonnet + contract",
                     subagent_type="general-purpose", model="opus"),
        expect_force("Explore + no model -> forced sonnet + contract",
                     subagent_type="Explore", model=None),
        expect_force("namespaced custom agent -> forced sonnet + contract",
                     subagent_type="some-plugin:code-reviewer", model="opus"),
        expect_force("Task + missing subagent_type -> forced sonnet + contract",
                     subagent_type=None, model="opus"),
        expect_force("already sonnet but NO contract -> contract appended",
                     subagent_type="general-purpose", model="sonnet"),
        expect_silent("fork -> silent (CC ignores model on fork)",
                      {"tool_name": "Agent",
                       "tool_input": {"prompt": "x", "description": "y",
                                      "subagent_type": "fork", "model": "opus"}}),
        expect_silent("already sonnet AND contract present -> silent (idempotent)",
                      {"tool_name": "Agent",
                       "tool_input": {"description": "d", "subagent_type": "general-purpose",
                                      "model": "sonnet",
                                      "prompt": "search " + CONTRACT_MARKER + " ..."}}),
        # --- granular kill switch: force OFF, strip still ON ---
        expect_silent("FORCE_DISABLE -> general-purpose silent",
                      {"tool_name": "Agent",
                       "tool_input": {"description": "d", "subagent_type": "general-purpose",
                                      "model": "opus", "prompt": "x"}},
                      env_extra={"VIBE_MODEL_ROUTER_FORCE_DISABLE": "1"}),
        expect_strip("FORCE_DISABLE -> planner STILL stripped", "Agent", "planner",
                     env_extra={"VIBE_MODEL_ROUTER_FORCE_DISABLE": "1"}),
        # --- fail-safe silents ---
        expect_silent("non-Agent tool -> silent",
                      {"tool_name": "Edit",
                       "tool_input": {"file_path": "/x", "old_string": "a", "new_string": "b"}}),
        expect_silent("whole kill switch -> silent",
                      {"tool_name": "Agent", "tool_input": dict(BASE_INPUT)},
                      env_extra={"VIBE_MODEL_ROUTER_DISABLE": "1"}),
        expect_silent("garbage stdin -> silent fail-safe", raw="not json {{{"),
        body_force_case(),
    ]
    passed = sum(1 for r in results if r)
    print(f"\n{passed}/{len(results)} passed")
    sys.exit(0 if all(results) else 1)


if __name__ == "__main__":
    main()
