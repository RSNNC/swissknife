#!/usr/bin/env python3
"""read-honesty-gate corpus replay (Passo 2 audit, 2026-06-13).

The read-honesty-gate is the only BLOCKING detector flagged RISKY-UNPROVEN
in project_hooks_audit_2026-06-11 (it returns {"decision":"block"} on Stop,
burning a turn) with only 4 live events and no replay ever run. This harness
runs the SHARED detector's detect_*() over EVERY turn of every local
transcript and reports which turns would have blocked, so the fires can be
hand-classified FP vs TP BEFORE the gate bites a real session.

Faithful by construction: it imports read-honesty-gate-detect.py and calls
the exact functions the Stop hook calls (collect_turn + the three detect_*),
so a fire here == a block in production for the same transcript state.

Caveat: detect_limit_truncation consults the file ON DISK NOW for line
counts; historical turns may have referenced files that since changed size.
missing_tool_use and corpus_overclaim do not touch the filesystem, so they
replay exactly. limit_truncation fires are tagged so the caveat is visible.

Privacy: default output is counts + file-prefix/event-index ids only (the
norm from rhetoric-guard-replay.py). Pass --verbose to also print the
capped claim snippet for hand-triage (maintainer's own private transcripts).

Usage:
  python3 read-honesty-gate-replay.py [--verbose]
  RH_REPLAY_DIR=<dir> python3 read-honesty-gate-replay.py
"""
import glob
import importlib.util
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location(
    "rhg", os.path.join(HERE, "..", "scripts", "read-honesty-gate-detect.py"))
rhg = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rhg)

CORPUS_DIR = os.environ.get(
    "RH_REPLAY_DIR", "/home/dev/.claude/projects/-workspace-vibe-next")


def turn_starts(events):
    """Indices of every user event with plain-string content (a real
    UserPromptSubmit), excluding compaction-continuation synthetic turns."""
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
    fires = []  # (pref, turn_start_idx, kind, claim)
    by_kind = {"limit_truncation": 0, "missing_tool_use": 0, "corpus_overclaim": 0}
    for path in files:
        pref = os.path.basename(path)[:8]
        events = rhg.load_jsonl(path)
        if not events:
            continue
        starts = turn_starts(events)
        for k, start in enumerate(starts):
            end = starts[k + 1] if k + 1 < len(starts) else len(events)
            total_turns += 1
            text, tool_uses = rhg.collect_turn(events, start, end)
            if not text:
                continue
            gaps = []
            gaps.extend(rhg.detect_limit_truncation(text, tool_uses))
            gaps.extend(rhg.detect_missing_tool_use(text, tool_uses))
            gaps.extend(rhg.detect_corpus_overclaim(text, tool_uses))
            for g in gaps:
                kind = g.get("kind", "unknown")
                by_kind[kind] = by_kind.get(kind, 0) + 1
                claim = (g.get("claim") or "").strip().replace("\n", " ")
                if len(claim) > 160:
                    claim = claim[:157] + "..."
                fires.append((pref, start, kind, claim))

    print(f"corpus files: {len(files)}")
    print(f"turns scanned: {total_turns}")
    print(f"fires (would block): {len(fires)}")
    print(f"  by kind: {by_kind}")
    blocked_turns = len({(p, i) for (p, i, _, _) in fires})
    print(f"distinct turns that would block: {blocked_turns}")
    for pref, i, kind, claim in fires:
        line = f"  fire {pref}#{i} kind={kind}"
        if verbose and claim:
            line += f"\n     claim: {claim}"
        print(line)
    # No PASS/FAIL verdict: this is a diagnostic replay, not an acceptance
    # gate. The numbers feed a human triage of FP-rate before the gate ships.
    return 0


if __name__ == "__main__":
    sys.exit(replay(verbose="--verbose" in sys.argv[1:]))
