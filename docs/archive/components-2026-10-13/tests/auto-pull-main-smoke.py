#!/usr/bin/env python3
"""Synthetic end-to-end smoke for auto-pull-main (v0.15.4).

Regression guard for the 2026-06-11 audit findings on issue #74:
  1. dirty/non_default cases forced an AskUserQuestion even at behind=0,
     where both offered options are no-ops (7/13 live events were this
     class) -> now expected SILENT.
  2. the stash option was a verified no-op on untracked-only dirt
     (bare `git stash` skips untracked) -> directive now mandates
     `git stash --include-untracked`.

Each detect scenario builds a bare origin + writer clone + work clone,
pipes a SessionStart input into the REAL detect script with TMPDIR
isolated, and asserts on stdout.
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
DETECT = os.path.join(HERE, "..", "scripts", "auto-pull-main-detect.sh")

GIT_ENV = {
    "GIT_AUTHOR_NAME": "smoke", "GIT_AUTHOR_EMAIL": "smoke@test",
    "GIT_COMMITTER_NAME": "smoke", "GIT_COMMITTER_EMAIL": "smoke@test",
}


def sh(cmd, cwd=None):
    env = dict(os.environ)
    env.update(GIT_ENV)
    subprocess.run(cmd, cwd=cwd, env=env, check=True,
                   capture_output=True, text=True)


def make_env(root):
    """bare origin (HEAD=main) + writer clone + work clone, 1 commit."""
    origin = os.path.join(root, "origin.git")
    writer = os.path.join(root, "writer")
    work = os.path.join(root, "work")
    sh(["git", "init", "--bare", origin])
    sh(["git", "-C", origin, "symbolic-ref", "HEAD", "refs/heads/main"])
    sh(["git", "clone", origin, writer])
    sh(["git", "-C", writer, "checkout", "-b", "main"])
    with open(os.path.join(writer, "README"), "w") as f:
        f.write("base\n")
    sh(["git", "-C", writer, "add", "README"])
    sh(["git", "-C", writer, "commit", "-m", "base"])
    sh(["git", "-C", writer, "push", "-u", "origin", "main"])
    sh(["git", "clone", origin, work])
    return writer, work


def advance_origin(writer, name="upstream"):
    with open(os.path.join(writer, name), "w") as f:
        f.write("x\n")
    sh(["git", "-C", writer, "add", name])
    sh(["git", "-C", writer, "commit", "-m", name])
    sh(["git", "-C", writer, "push", "origin", "main"])


def run_detect(work, root):
    env = dict(os.environ)
    env["TMPDIR"] = root
    env.pop("SWISSKNIFE_AUTOPULL_DISABLE", None)
    hook_input = json.dumps({
        "session_id": "apmsmoke", "cwd": work, "source": "startup",
        "hook_event_name": "SessionStart",
    })
    p = subprocess.run(["bash", DETECT], input=hook_input,
                       capture_output=True, text=True, env=env, timeout=60)
    return p.stdout.strip()


def scenario(name, setup, expect):
    """expect: 'silent' | list of substrings required in stdout."""
    root = tempfile.mkdtemp(prefix="apm-smoke.")
    try:
        writer, work = make_env(root)
        setup(writer, work)
        out = run_detect(work, root)
        if expect == "silent":
            ok = out == ""
            detail = f"stdout={'empty' if ok else out[:120]}"
        else:
            ok = all(s in out for s in expect)
            missing = [s for s in expect if s not in out]
            detail = "all markers present" if ok else f"missing={missing}"
        print(f"[{'PASS' if ok else 'FAIL'}] {name}: {detail}")
        return ok
    finally:
        shutil.rmtree(root, ignore_errors=True)


def touch_untracked(_, work):
    os.makedirs(os.path.join(work, "references"), exist_ok=True)
    with open(os.path.join(work, "references", "junk.txt"), "w") as f:
        f.write("u\n")


def main():
    results = []
    results.append(scenario(
        "dirty untracked-only, behind=0 -> SILENT (was forced ask)",
        touch_untracked, "silent"))
    results.append(scenario(
        "non-default branch, behind=0 -> SILENT (was forced ask)",
        lambda w, k: sh(["git", "-C", k, "checkout", "-b", "feature"]), "silent"))
    results.append(scenario(
        "aligned -> silent",
        lambda w, k: None, "silent"))
    results.append(scenario(
        "dirty + behind=1 -> ask with --include-untracked",
        lambda w, k: (advance_origin(w), touch_untracked(w, k)),
        ["AskUserQuestion", "git stash --include-untracked", "1 commit(s) behind"]))
    results.append(scenario(
        "clean + behind=1 -> auto ff-only pull, no ask",
        lambda w, k: advance_origin(w),
        ["git pull --ff-only", "auto-safe"]))
    results.append(scenario(
        "non-default + behind=1 -> ask",
        lambda w, k: (sh(["git", "-C", k, "checkout", "-b", "feature"]), advance_origin(w)),
        ["AskUserQuestion", "Checkout main"]))
    results.append(scenario(
        "ahead only -> push ask (unchanged)",
        lambda w, k: (open(os.path.join(k, "local"), "w").write("l\n"),
                      sh(["git", "-C", k, "add", "local"]),
                      sh(["git", "-C", k, "commit", "-m", "local"])),
        ["AskUserQuestion", "Push to origin/main"]))

    passed = sum(1 for r in results if r)
    print(f"\n{passed}/{len(results)} groups passed")
    sys.exit(0 if all(results) else 1)


if __name__ == "__main__":
    main()
