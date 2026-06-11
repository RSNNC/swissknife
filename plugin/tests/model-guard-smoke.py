#!/usr/bin/env python3
"""Synthetic end-to-end smoke for model-guard-detect.sh (v0.15.3).

Regression guard for the 2026-06-11 audit finding: the closed family
regex ^claude-(opus|sonnet|haiku)-(maj)-(min) could not parse
single-digit families (claude-fable-5 / claude-fable-5[1m]), so the
detector exited silently on every fable-resumed session and was blind
to fable entries on the scan side too (memory
project_hooks_audit_2026-06-11).

Each case builds a fake projects-root with a resumed transcript plus a
sibling-project transcript, pipes a SessionStart resume input into the
REAL script, and asserts fire (directive JSON on stdout) or silence
(empty stdout). TMPDIR is pointed inside the case dir so the telemetry
sentinel never touches the real /tmp namespace.
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
SCRIPT = os.path.join(HERE, "..", "scripts", "model-guard-detect.sh")

CASES = [
    # (name, resumed_model, sibling_model, expect_fire)
    ("fable resumed older, newer fable exists", "claude-fable-5", "claude-fable-6", True),
    ("fable[1m] resumed older, newer fable exists", "claude-fable-5[1m]", "claude-fable-6", True),
    ("fable aligned (bracket vs bare)", "claude-fable-5[1m]", "claude-fable-5", False),
    ("opus 4-6 resumed, 4-8 exists", "claude-opus-4-6", "claude-opus-4-8", True),
    ("opus aligned", "claude-opus-4-8", "claude-opus-4-8", False),
    ("haiku dated id parses", "claude-haiku-4-5-20251001", "claude-haiku-4-6", True),
    ("cross-family never compared", "claude-fable-5", "claude-opus-4-8", False),
    ("unparseable current model -> silent", "gpt-oss-120b", "claude-opus-4-8", False),
]


def write_transcript(path, model):
    with open(path, "w") as f:
        f.write(json.dumps({
            "type": "assistant",
            "timestamp": "2026-06-11T00:00:00.000Z",
            "message": {"model": model, "content": [{"type": "text", "text": "x"}]},
        }) + "\n")


def run_case(resumed_model, sibling_model):
    root = tempfile.mkdtemp(prefix="mg-smoke.")
    try:
        os.makedirs(os.path.join(root, "projA"))
        os.makedirs(os.path.join(root, "projB"))
        resumed = os.path.join(root, "projA", "resumed.jsonl")
        write_transcript(resumed, resumed_model)
        write_transcript(os.path.join(root, "projB", "other.jsonl"), sibling_model)

        env = dict(os.environ)
        env["TMPDIR"] = root
        env.pop("VIBE_MODEL_GUARD_DISABLE", None)

        hook_input = json.dumps({
            "session_id": "mgsmoke0",
            "source": "resume",
            "transcript_path": resumed,
            "hook_event_name": "SessionStart",
            "cwd": root,
        })
        p = subprocess.run(
            ["bash", SCRIPT], input=hook_input,
            capture_output=True, text=True, env=env, timeout=60,
        )
        return p.stdout.strip()
    finally:
        shutil.rmtree(root, ignore_errors=True)


def main():
    failures = 0
    for name, resumed, sibling, expect_fire in CASES:
        out = run_case(resumed, sibling)
        fired = '"additionalContext"' in out and "model-guard" in out
        ok = fired == expect_fire
        status = "PASS" if ok else "FAIL"
        if not ok:
            failures += 1
        print(f"[{status}] {name}: expect_fire={expect_fire} fired={fired}")
        if not ok and out:
            print(f"        stdout: {out[:200]}")
    print(f"\n{len(CASES) - failures}/{len(CASES)} passed")
    sys.exit(1 if failures else 0)


if __name__ == "__main__":
    main()
