#!/usr/bin/env python3
"""explanation-gate real-transcript replay (item A regression on real data).

Runs the SHARED classifier (explanation-gate-classify.py — the SAME
is_explanation_request / is_anomaly the Stop recorder and the issue-body
composer call) over every reconstructed turn of the maintainer's local
transcripts, and reports which turns would RECORD a #70 telemetry event
(anomaly == explanation_request AND markers<2). Faithful by construction: same
module, same predicate as production; the turn-stitching mirrors
explanation-gate-record.sh (prompt = user-string event, response = concat of
the assistant text blocks until the next user-string event).

Primary use (MASTER-SPEC item A, 2026-06-20): confirm the system-wrapper guard
removed the task-notification misfire class on REAL data. `wrapper_fires` MUST
be 0 (the test exits non-zero otherwise). Cross-check the before/after against
production ground truth: #70 recorded 9 task-notification events pre-guard.

This is also the standing replay harness the audits require before shipping any
classifier change (the file classify.py:7 named but that never existed until
v0.22.0).

Privacy: default output = counts + file-prefix/turn-index only. --verbose adds
the prompt head (maintainer's own private transcripts).

Usage:
  python3 explanation-gate-replay.py [--verbose]
  EXPLAIN_REPLAY_DIR=<dir> python3 explanation-gate-replay.py
"""
import glob
import importlib.util
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location(
    "egc", os.path.join(HERE, "..", "scripts", "explanation-gate-classify.py"))
egc = importlib.util.module_from_spec(spec)
spec.loader.exec_module(egc)

CORPUS_DIR = os.environ.get(
    "EXPLAIN_REPLAY_DIR", "/home/dev/.claude/projects/-workspace-vibe-next")


def load_jsonl(path):
    events = []
    try:
        with open(path, encoding="utf-8", errors="replace") as f:
            for line in f:
                try:
                    events.append(json.loads(line))
                except Exception:
                    pass
    except Exception:
        return []
    return events


def turn_starts(events):
    """Indices of user events whose content is a real (string) prompt."""
    starts = []
    for i, ev in enumerate(events):
        if ev.get("type") != "user":
            continue
        c = (ev.get("message") or {}).get("content")
        if not isinstance(c, str) or not c.strip():
            continue
        if c.startswith("This session is being continued"):
            continue
        starts.append(i)
    return starts


def collect_response(events, start, end):
    pieces = []
    for ev in events[start + 1:end]:
        if ev.get("type") != "assistant":
            continue
        for ct in (ev.get("message") or {}).get("content", []) or []:
            if isinstance(ct, dict) and ct.get("type") == "text" and ct.get("text"):
                pieces.append(ct["text"])
    return "\n\n".join(pieces)


def is_wrapper(prompt):
    return prompt.lstrip()[:32].lower().startswith(egc._SYSTEM_WRAPPER_PREFIXES)


def replay(verbose=False):
    files = sorted(glob.glob(os.path.join(CORPUS_DIR, "*.jsonl")))
    if not files:
        print(f"NO CORPUS at {CORPUS_DIR}")
        return 1
    total_turns = 0
    fires = []  # (pref, turn_idx, is_wrapper, prompt_head)
    for path in files:
        pref = os.path.basename(path)[:8]
        events = load_jsonl(path)
        if not events:
            continue
        starts = turn_starts(events)
        for k, start in enumerate(starts):
            end = starts[k + 1] if k + 1 < len(starts) else len(events)
            total_turns += 1
            prompt = (events[start].get("message") or {}).get("content") or ""
            response = collect_response(events, start, end)
            if not response:
                continue
            if egc.is_anomaly(prompt, response):
                fires.append((pref, start, is_wrapper(prompt), prompt.strip()[:80]))

    wrapper_fires = sum(1 for f in fires if f[2])
    print("=== explanation-gate real-transcript replay ===")
    print(f"corpus dir: {CORPUS_DIR}")
    print(f"corpus files: {len(files)}")
    print(f"turns scanned: {total_turns}")
    print(f"fires (would record #70): {len(fires)}")
    print(f"  of which task-notification wrappers: {wrapper_fires}  (MUST be 0 post-v0.22.0)")
    for pref, i, w, head in fires:
        line = f"  fire {pref}#{i} {'[WRAPPER]' if w else ''}"
        if verbose:
            line += f"  {head!r}"
        print(line)
    print("PASS" if wrapper_fires == 0 else "FAIL: wrapper misfire still present")
    return 0 if wrapper_fires == 0 else 1


if __name__ == "__main__":
    sys.exit(replay(verbose="--verbose" in sys.argv[1:]))
