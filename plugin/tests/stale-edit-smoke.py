#!/usr/bin/env python3
"""Synthetic end-to-end smoke suite for the stale-edit PreToolUse hook.

Runs the REAL hook (plugin/scripts/stale-edit-detect.sh) against fabricated
transcripts + on-disk files and asserts allow-vs-deny. Fully synthetic — no
user data, no network (telemetry disabled via env). Exit non-zero on any
failure so it can gate a change.

Regression guard for the 2026-06-04 audit fixes (v0.15.0):
  - PATCH 1': Edit/MultiEdit deny only when old_string region is gone (the
    batched-sibling false-deny class must ALLOW).
  - PATCH 2 : Reads returning the 'Wasted call' stub / a <system-reminder>
    wrapper must be skipped (allow).
  - PATCH 3 : Read anchor by absolute-path identity (basename collision in
    another dir must ALLOW).
See memory project_telemetry_audit_2026-06-04 / reference_pretooluse_sibling_flush_race.

Usage: python3 plugin/tests/stale-edit-smoke.py
"""
import json, os, subprocess, tempfile, shutil, sys

HERE = os.path.dirname(os.path.abspath(__file__))
HOOK = os.path.normpath(os.path.join(HERE, "..", "scripts", "stale-edit-detect.sh"))
ENV = dict(os.environ, VIBE_TELEMETRY_DISABLE="1")

def write_transcript(path, items):
    lines = []
    for i, item in enumerate(items):
        if item[0] == "read":
            _, ap, content = item
            lines.append(json.dumps({"type": "assistant", "message": {"content": [
                {"type": "tool_use", "name": "Read", "id": f"r{i}", "input": {"file_path": ap}}]}}))
            lines.append(json.dumps({"type": "user", "message": {"content": [
                {"type": "tool_result", "tool_use_id": f"r{i}", "content": content}]}}))
        elif item[0] == "edit":
            _, ap = item
            lines.append(json.dumps({"type": "assistant", "message": {"content": [
                {"type": "tool_use", "name": "Edit", "id": f"e{i}", "input": {"file_path": ap}}]}}))
            lines.append(json.dumps({"type": "user", "message": {"content": [
                {"type": "tool_result", "tool_use_id": f"e{i}", "content": "ok"}]}}))
    open(path, "w").write("\n".join(lines) + "\n")

def run(tool_name, tool_input, cwd, transcript):
    hook_in = json.dumps({"tool_name": tool_name, "tool_input": tool_input, "cwd": cwd,
                          "transcript_path": transcript, "session_id": "smoke123-aaaa"})
    p = subprocess.run(["bash", HOOK], input=hook_in, capture_output=True, text=True, env=ENV)
    out = p.stdout.strip()
    if not out:
        return "ALLOW", ""
    try:
        d = json.loads(out)
        h = d.get("hookSpecificOutput", {})
        return ("DENY" if h.get("permissionDecision") == "deny" else h.get("permissionDecision", "?").upper()), h.get("permissionDecisionReason", "")
    except Exception:
        return "BADJSON", out

def lineno(lines):
    return "\n".join(f"{i+1}\t{l}" for i, l in enumerate(lines))

def main():
    root = tempfile.mkdtemp(prefix="se_smoke_")
    results = []
    def check(name, got, expect, extra_ok=True):
        results.append((got == expect and extra_ok, name, got, expect))
    try:
        # A: divergent file, edit targets a region the divergence did NOT touch
        d = os.path.join(root, "A"); os.makedirs(d); fp = os.path.join(d, "foo.toml")
        open(fp, "w").write("AAA\nBBB\nCCC\n")
        t = os.path.join(d, "t.jsonl"); write_transcript(t, [("read", fp, lineno(["AAA", "XXX", "CCC"]))])
        g, r = run("Edit", {"file_path": fp, "old_string": "CCC", "new_string": "C2"}, d, t)
        check("A1 region-present -> allow", g, "ALLOW")
        g, r = run("Edit", {"file_path": fp, "old_string": "XXX", "new_string": "Y"}, d, t)
        check("A2 region-absent -> deny (+reason mentions old_string)", g, "DENY", "old_string" in r)
        g, r = run("Write", {"file_path": fp, "content": "z"}, d, t)
        check("A3 Write diverged -> deny (+overwrite wording)", g, "DENY", "overwrite" in r)
        check("A4 MultiEdit all-present -> allow",
              run("MultiEdit", {"file_path": fp, "edits": [{"old_string": "AAA", "new_string": "a"}, {"old_string": "CCC", "new_string": "c"}]}, d, t)[0], "ALLOW")
        check("A5 MultiEdit one-gone -> deny",
              run("MultiEdit", {"file_path": fp, "edits": [{"old_string": "AAA", "new_string": "a"}, {"old_string": "XXX", "new_string": "x"}]}, d, t)[0], "DENY")
        # B: unchanged
        d = os.path.join(root, "B"); os.makedirs(d); fp = os.path.join(d, "foo.toml")
        open(fp, "w").write("AAA\nBBB\nCCC\n")
        t = os.path.join(d, "t.jsonl"); write_transcript(t, [("read", fp, lineno(["AAA", "BBB", "CCC"]))])
        check("B unchanged -> allow", run("Edit", {"file_path": fp, "old_string": "BBB", "new_string": "x"}, d, t)[0], "ALLOW")
        # C: Wasted-call stub as most recent Read
        d = os.path.join(root, "C"); os.makedirs(d); fp = os.path.join(d, "foo.toml")
        open(fp, "w").write("AAA\nBBB\nCCC\n")
        t = os.path.join(d, "t.jsonl")
        write_transcript(t, [("read", fp, "Wasted call — file unchanged since your last Read. Refer to that earlier tool_result instead.")])
        check("C wasted-stub -> allow", run("Edit", {"file_path": fp, "old_string": "NOPE", "new_string": "x"}, d, t)[0], "ALLOW")
        # D: system-reminder wrapped read
        d = os.path.join(root, "D"); os.makedirs(d); fp = os.path.join(d, "foo.toml")
        open(fp, "w").write("AAA\nBBB\nCCC\n")
        t = os.path.join(d, "t.jsonl")
        write_transcript(t, [("read", fp, "<system-reminder>This memory is 6 days old.</system-reminder>1\tAAA\n2\tZZZ")])
        check("D system-reminder -> allow", run("Edit", {"file_path": fp, "old_string": "NOPE", "new_string": "x"}, d, t)[0], "ALLOW")
        # E: basename collision (read of same-named file in a different dir)
        d1 = os.path.join(root, "E1"); os.makedirs(d1); fp1 = os.path.join(d1, "page.svelte")
        d2 = os.path.join(root, "E2"); os.makedirs(d2); fp2 = os.path.join(d2, "page.svelte")
        open(fp2, "w").write("DISK CONTENT B\n")
        t = os.path.join(root, "E_t.jsonl"); write_transcript(t, [("read", fp1, lineno(["DISK CONTENT A"]))])
        check("E basename-collision -> allow", run("Edit", {"file_path": fp2, "old_string": "x", "new_string": "y"}, root, t)[0], "ALLOW")
        # F: legitimate self-modify shield (own edit after read)
        d = os.path.join(root, "F"); os.makedirs(d); fp = os.path.join(d, "foo.toml")
        open(fp, "w").write("AAA\nBBB\nCCC\n")
        t = os.path.join(d, "t.jsonl"); write_transcript(t, [("read", fp, lineno(["AAA", "XXX", "CCC"])), ("edit", fp)])
        check("F self-modify-after-read -> allow", run("Edit", {"file_path": fp, "old_string": "NOPE", "new_string": "x"}, d, t)[0], "ALLOW")
    finally:
        shutil.rmtree(root, ignore_errors=True)

    print("=== stale-edit smoke ===")
    allok = True
    for ok, name, got, exp in results:
        allok = allok and ok
        print(f"  [{'PASS' if ok else 'FAIL'}] {name}  (got={got} exp={exp})")
    print("ALL PASS" if allok else "SOME FAILED")
    return 0 if allok else 1

if __name__ == "__main__":
    sys.exit(main())
