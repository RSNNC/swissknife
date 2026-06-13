#!/usr/bin/env python3
"""claim-without-search corpus replay (Track B / P-FP-claim).

Runs the SHARED detector's detect() over EVERY turn of every local transcript
and reports which turns would have RECORDED a telemetry event (this gate is
telemetry-only, never blocks). Faithful by construction: it imports
claim-without-search-detect.py and calls the exact detect() the Stop hook
calls, so a fire here == a recorded event in production for the same state.

Use it as a regression guard for the P-FP-claim hedge-exoneration: re-run
after changing the cue/hedge lists and confirm the would-record count moves
the way you expect (and that benign turns do not start firing).

Privacy: default output is counts + file-prefix/turn-index ids only. Pass
--verbose to also print the matched cue + fact-shape token (maintainer's own
private transcripts).

Usage:
  python3 claim-without-search-replay.py [--verbose]
  CWS_REPLAY_DIR=<dir> python3 claim-without-search-replay.py
"""
import glob
import importlib.util
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location(
    "cws", os.path.join(HERE, "..", "scripts", "claim-without-search-detect.py"))
cws = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cws)

CORPUS_DIR = os.environ.get(
    "CWS_REPLAY_DIR", "/home/dev/.claude/projects/-workspace-vibe-next")


def turn_starts(events):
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


def replay(verbose=False):
    files = sorted(glob.glob(os.path.join(CORPUS_DIR, "*.jsonl")))
    if not files:
        print(f"NO CORPUS at {CORPUS_DIR}")
        return 1
    total_turns = 0
    fires = []  # (pref, turn_idx, cue, fact_shape)
    for path in files:
        pref = os.path.basename(path)[:8]
        events = cws.load_jsonl(path)
        if not events:
            continue
        starts = turn_starts(events)
        for k, start in enumerate(starts):
            end = starts[k + 1] if k + 1 < len(starts) else len(events)
            total_turns += 1
            prompt = (events[start].get("message") or {}).get("content") or ""
            response, tool_uses = cws.collect_turn(events, start, end)
            if not response:
                continue
            for g in cws.detect(prompt, response, tool_uses):
                fires.append((pref, start, g.get("cue", ""), g.get("fact_shape_hit", "")))

    print(f"corpus files: {len(files)}")
    print(f"turns scanned: {total_turns}")
    print(f"fires (would record): {len(fires)}")
    for pref, i, cue, shape in fires:
        line = f"  fire {pref}#{i}"
        if verbose:
            line += f"  cue={cue!r} shape={shape!r}"
        print(line)
    return 0


if __name__ == "__main__":
    sys.exit(replay(verbose="--verbose" in sys.argv[1:]))
