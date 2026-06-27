#!/usr/bin/env python3
"""model-router corpus replay — regression harness on real transcripts.

Runs the SHARED model-router-classify.py `classify()` over every real
user-prompt turn of the maintainer's local transcripts and reports the
Tier-A / Tier-B / None breakdown, so any future cue change to the
corpus-calibrated classifier is regression-gated on REAL data. The router
was the only tuned detector without a replay (explanation-gate,
rhetoric-guard, read-honesty, claim-without-search each have one; the
router had only hardcoded smoke fixtures) — this closes that gap and is the
precondition for any Tier-B cue broadening (item b), which the hard rules
require to be replay-driven.

classify() keys off the USER PROMPT only (no assistant response needed), so
this is simpler than explanation-gate-replay: one classify() call per
user-string event.

Acceptance (property-based + rotation-robust, like explanation-gate-replay's
`wrapper_fires == 0`): exit 0 iff the corpus is non-empty AND the
classifier's continuation-summary shield (classify.py: a prompt starting
with SUMMARY_PREFIX -> (None, None)) holds on EVERY real summary prompt
(`summary_fires` == 0). Tier counts are REPORTED, not asserted — they drift
as the corpus grows (lesson: the rhetoric-guard-replay rotation-fragility,
2026-06-27). `--verbose` adds firing prompt heads for FP triage (e.g. the
unclosed-double-quote paste class found live 2026-06-27, where a paste
opening with `"` and no closing `"` on the line survives strip_quoted and
fires Tier A on the quoted cue).

Privacy: default output = counts + file-prefix/turn-index + closed-list cue
labels only. --verbose adds the prompt head (the maintainer's own private
transcripts).

Usage:
  python3 model-router-replay.py [--verbose]
  MR_REPLAY_DIR=<dir> python3 model-router-replay.py
"""
import glob
import importlib.util
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location(
    "mrc", os.path.join(HERE, "..", "scripts", "model-router-classify.py"))
mrc = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mrc)

CORPUS_DIR = os.environ.get(
    "MR_REPLAY_DIR", "/home/dev/.claude/projects/-workspace-vibe-next")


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


def user_prompts(events):
    """(index, prompt) for every user event with real string content.
    Summary prompts are NOT pre-filtered here — they are fed to classify()
    so the SUMMARY_PREFIX shield is exercised on real data."""
    out = []
    for i, ev in enumerate(events):
        if ev.get("type") != "user":
            continue
        c = (ev.get("message") or {}).get("content")
        if isinstance(c, str) and c.strip():
            out.append((i, c))
    return out


def replay(verbose=False):
    files = sorted(glob.glob(os.path.join(CORPUS_DIR, "*.jsonl")))
    if not files:
        print(f"NO CORPUS at {CORPUS_DIR}")
        return 1
    counts = {"A": 0, "B": 0, None: 0}
    fires = []             # (tier, pref, idx, cue, head)
    summary_total = 0
    summary_fires = []     # (pref, idx, tier, cue) — MUST stay empty
    total = 0
    for path in files:
        pref = os.path.basename(path)[:8]
        for i, prompt in user_prompts(load_jsonl(path)):
            total += 1
            is_summary = prompt.lstrip().startswith(mrc.SUMMARY_PREFIX)
            tier, cue = mrc.classify(prompt)
            counts[tier] += 1
            if is_summary:
                summary_total += 1
                if tier is not None:
                    summary_fires.append((pref, i, tier, cue))
            if tier in ("A", "B"):
                fires.append((tier, pref, i, cue, prompt.strip()[:80]))

    print("=== model-router real-transcript replay ===")
    print(f"corpus dir: {CORPUS_DIR}")
    print(f"corpus files: {len(files)}")
    print(f"user-prompt turns scanned: {total}")
    print(f"Tier A: {counts['A']}   Tier B: {counts['B']}   None: {counts[None]}")
    print(f"continuation-summary prompts: {summary_total}  (shield -> all must classify None)")
    print(f"summary-shield breaches: {len(summary_fires)}  (MUST be 0)")
    for pref, i, tier, cue in summary_fires:
        print(f"  BREACH {pref}#{i} -> {tier} ({cue})")
    print(f"fires (Tier A/B): {len(fires)}")
    for tier, pref, i, cue, head in sorted(fires):
        line = f"  {tier} {pref}#{i} ({cue})"
        if verbose:
            line += f"  {head!r}"
        print(line)
    ok = len(summary_fires) == 0
    print("PASS" if ok else "FAIL: continuation-summary shield breached")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(replay(verbose="--verbose" in sys.argv[1:]))
