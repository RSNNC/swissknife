#!/usr/bin/env python3
"""Smoke tests for done-gate.sh (v0.30.0) — hermetic, no gh/network.

Each case builds a throwaway cwd (+ optional .claude/done-gate.cmd) and a
synthetic transcript, feeds a Stop payload on stdin, and asserts on stdout
(block JSON or silence) and exit code. Telemetry disabled; sentinel dir
isolated per case via TMPDIR.
"""
import json
import os
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
SCRIPT = os.path.join(HERE, "..", "scripts", "done-gate.sh")

FAILURES = []


def transcript_lines(cwd, mutate=True, path=None):
    """A minimal chain: user string prompt -> assistant Edit tool_use."""
    lines = [
        {"type": "user", "message": {"content": "fixa il parser"}},
    ]
    if mutate:
        lines.append({
            "type": "assistant",
            "message": {"content": [{
                "type": "tool_use", "name": "Edit",
                "input": {"file_path": path or os.path.join(cwd, "src", "a.ts")},
            }]},
        })
    return lines


def run_case(name, *, cmd_file, mutate, stop_active=False, mutate_path=None,
             env_extra=None, expect_block, prompt_id="p1", reuse_tmp=None,
             expect_rc=0):
    tmp = reuse_tmp or tempfile.mkdtemp(prefix="done-gate-smoke-")
    cwd = os.path.join(tmp, "proj")
    os.makedirs(os.path.join(cwd, ".claude"), exist_ok=True)
    if cmd_file is not None:
        with open(os.path.join(cwd, ".claude", "done-gate.cmd"), "w") as fh:
            fh.write(cmd_file + "\n")
    tp = os.path.join(tmp, "transcript.jsonl")
    with open(tp, "w") as fh:
        for line in transcript_lines(cwd, mutate=mutate, path=mutate_path):
            fh.write(json.dumps(line) + "\n")
    payload = json.dumps({
        "session_id": "cafebabe-0000-0000-0000-000000000000",
        "transcript_path": tp,
        "cwd": cwd,
        "prompt_id": prompt_id,
        "stop_hook_active": stop_active,
        "hook_event_name": "Stop",
    })
    env = dict(os.environ)
    env["VIBE_TELEMETRY_DISABLE"] = "1"
    env["TMPDIR"] = tmp  # isolate the sentinel per case (unless reuse_tmp)
    env.pop("VIBE_DONE_GATE_DISABLE", None)
    env.update(env_extra or {})
    r = subprocess.run(["bash", SCRIPT], input=payload, capture_output=True,
                       text=True, env=env, timeout=150)
    blocked = False
    if r.stdout.strip():
        try:
            out = json.loads(r.stdout)
            blocked = out.get("decision") == "block"
        except json.JSONDecodeError:
            FAILURES.append(f"{name}: stdout is not valid JSON: {r.stdout[:200]!r}")
            print(f"[FAIL] {name} (bad stdout)")
            return tmp
    ok = blocked == expect_block and r.returncode == expect_rc
    if ok:
        print(f"[PASS] {name}")
    else:
        FAILURES.append(
            f"{name}: blocked={blocked} (want {expect_block}) "
            f"rc={r.returncode} (want {expect_rc}) stdout={r.stdout[:200]!r} "
            f"stderr={r.stderr[-200:]!r}")
        print(f"[FAIL] {name}")
    return tmp


def main():
    # 1. no config file -> inert
    run_case("no-config -> silent", cmd_file=None, mutate=True, expect_block=False)

    # 2. config but no mutations in the chain -> inert
    run_case("no-mutations -> silent", cmd_file="false", mutate=False, expect_block=False)

    # 3. red oracle + mutations -> block with reason
    tmp3 = run_case("red -> block", cmd_file="echo FAILING LINE; exit 1",
                    mutate=True, expect_block=True)

    # 4. same chain already blocked (same TMPDIR sentinel, same prompt_id)
    #    -> allow (rearm_red_allowed), no second block
    run_case("red again same chain -> no re-block",
             cmd_file="echo STILL RED; exit 1", mutate=True,
             expect_block=False, reuse_tmp=tmp3, prompt_id="p1")

    # 5. new chain (new prompt_id) resets the sentinel -> blocks again
    run_case("red new chain -> block again",
             cmd_file="echo RED; exit 1", mutate=True,
             expect_block=True, reuse_tmp=tmp3, prompt_id="p2")

    # 6. green oracle -> pass, silent
    run_case("green -> silent", cmd_file="true", mutate=True, expect_block=False)

    # 7. stop_hook_active -> never blocks even on red
    run_case("stop_hook_active -> no block", cmd_file="exit 1", mutate=True,
             stop_active=True, expect_block=False)

    # 8. infra: command not found (127) -> never blocks
    run_case("infra 127 -> no block", cmd_file="definitely-not-a-command-xyz",
             mutate=True, expect_block=False)

    # 9. mutations outside cwd only -> inert
    run_case("outside-cwd mutation -> silent", cmd_file="exit 1", mutate=True,
             mutate_path="/tmp/elsewhere/b.ts", expect_block=False)

    # 10. kill switch -> inert even on red
    run_case("kill switch -> silent", cmd_file="exit 1", mutate=True,
             env_extra={"VIBE_DONE_GATE_DISABLE": "1"}, expect_block=False)

    # 11. block reason carries the output tail + command
    tmp = tempfile.mkdtemp(prefix="done-gate-smoke-")
    cwd = os.path.join(tmp, "proj")
    os.makedirs(os.path.join(cwd, ".claude"))
    open(os.path.join(cwd, ".claude", "done-gate.cmd"), "w").write(
        "echo UNIQUE_MARKER_42; exit 3\n")
    tp = os.path.join(tmp, "t.jsonl")
    with open(tp, "w") as fh:
        for line in transcript_lines(cwd):
            fh.write(json.dumps(line) + "\n")
    env = dict(os.environ)
    env.update({"VIBE_TELEMETRY_DISABLE": "1", "TMPDIR": tmp})
    r = subprocess.run(["bash", SCRIPT], input=json.dumps({
        "session_id": "deadbeef-0000-0000-0000-000000000000",
        "transcript_path": tp, "cwd": cwd, "prompt_id": "p1",
        "stop_hook_active": False}), capture_output=True, text=True, env=env,
        timeout=150)
    try:
        reason = json.loads(r.stdout).get("reason", "")
    except Exception:
        reason = ""
    if "UNIQUE_MARKER_42" in reason and "exited 3" in reason and "done-gate" in reason:
        print("[PASS] reason carries tail + exit code")
    else:
        FAILURES.append(f"reason content: {reason[:300]!r}")
        print("[FAIL] reason carries tail + exit code")

    print()
    if FAILURES:
        print(f"{len(FAILURES)} FAILURE(S):")
        for f in FAILURES:
            print(" -", f)
        sys.exit(1)
    print("ALL PASS")


if __name__ == "__main__":
    main()
