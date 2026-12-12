#!/usr/bin/env python3
"""Run explicitly declared project acceptance checks at Stop. No telemetry/state."""
import argparse
import json
import os
import signal
import subprocess
import sys
import tempfile
from pathlib import Path

CHECK_TIMEOUT = 120


def terminal(message):
    # systemMessage is visible in both clients; stopReason is also visible in Claude.
    return {"continue": False, "stopReason": message, "systemMessage": message}


def check_command(cwd):
    current = cwd / ".swissknife" / "check.cmd"
    renamed = cwd / ".vibe-next" / "check.cmd"  # the plugin's name until 0.53.x
    legacy = cwd / ".claude" / "done-gate.cmd"
    for path in (current, renamed):
        if path.exists():
            return path.read_text(encoding="utf-8"), path
    if legacy.exists():
        # Keep the existing first non-comment line convention for old projects.
        lines = legacy.read_text(encoding="utf-8").splitlines()
        return next((line for line in lines if line.strip() and
                     not line.lstrip().startswith("#")), ""), legacy
    return None, None


def run_check(command, cwd, timeout):
    # A temporary output file bounds memory and is deleted before returning.
    with tempfile.TemporaryFile() as output:
        process = subprocess.Popen(["bash", "-e", "-o", "pipefail", "-c", command], cwd=cwd,
                                   stdin=subprocess.DEVNULL, stdout=output,
                                   stderr=subprocess.STDOUT, start_new_session=True)
        timed_out = False
        try:
            rc = process.wait(timeout=timeout)
        except subprocess.TimeoutExpired:
            timed_out = True
            try:
                os.killpg(process.pid, signal.SIGKILL)
            except ProcessLookupError:
                pass
            process.wait()
            rc = process.returncode
        output.seek(0, os.SEEK_END)
        output.seek(max(0, output.tell() - 8192))
        tail = output.read().decode("utf-8", errors="replace")
    return rc, timed_out, "\n".join(tail.splitlines()[-40:])[-2000:]


def handle(data, timeout=CHECK_TIMEOUT):
    if os.environ.get("SWISSKNIFE_DONE_GATE_DISABLE") == "1" or data.get("agent_type"):
        return None
    if not isinstance(data.get("cwd"), str) or not data["cwd"]:
        return terminal("[swissknife check: not executed] Missing project directory.")
    cwd = Path(data["cwd"]).resolve()
    try:
        command, config = check_command(cwd)
        if command is None:
            return None  # Explicitly opt-in: no declared check means no hook output.
        if not any(line.strip() and not line.lstrip().startswith("#")
                   for line in command.splitlines()):
            return terminal(f"[swissknife check: not executed] Empty command in {config}.")
        rc, timed_out, tail = run_check(command, cwd, timeout)
    except (OSError, UnicodeError) as error:
        return terminal(f"[swissknife check: not executed] {error}")
    if rc == 0 and not timed_out:
        return {"systemMessage": f"[swissknife check: passed] {config} exited 0."}
    if timed_out:
        status = f"not completed: exceeded {timeout}s"
    elif rc in (126, 127):
        status = f"not executed successfully: command unavailable (exit {rc})"
    else:
        status = f"failed: exit {rc}"
    message = f"[swissknife check: {status}] {config}\n{tail}"
    if data.get("stop_hook_active"):
        return terminal(message + "\nThe project check remains unresolved; work is not verified.")
    return {"decision": "block", "reason": message +
            "\nFix the failure and re-run the declared check before ending. "
            "Do not remove, weaken or skip checks to obtain a pass. If it remains "
            "unresolved, report that plainly; do not claim the work is verified."}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--runtime", choices=["claude", "codex", "lumo"])
    parser.parse_args()  # All runtimes use the documented common Stop output.
    try:
        data = json.load(sys.stdin)
        if not isinstance(data, dict):
            raise ValueError("Expected an object")
    except (ValueError, TypeError):
        print(json.dumps(terminal("[swissknife check: not executed] Invalid hook input.")))
        return 0
    result = handle(data)
    if result is not None:
        print(json.dumps(result))
    return 0


if __name__ == "__main__":
    sys.exit(main())
