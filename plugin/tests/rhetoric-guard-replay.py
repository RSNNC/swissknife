#!/usr/bin/env python3
"""rhetoric-guard corpus replay (Feature B calibration, v0.19.0).

Reads the REAL local transcripts under
/home/dev/.claude/projects/-workspace-vibe-next/ (override with $RG_REPLAY_DIR),
runs the SHARED classifier's detect() on every push-back turn, and prints
ONLY counts + file-prefix/event-index ids — never verbatim transcript text.

Acceptance (FEATURE-B-DECISION.md, Option Y), rotation-robust:
  - every labeled target STILL PRESENT in the corpus fires. Transcripts are
    ephemeral and rotate out (50f319cf was deleted after v0.19.0 and is
    unrecoverable), so a fixed `targets_hit >= 2` against a now-missing file
    is red forever by construction — we check only the survivors;
  - 0 fires outside the known target set across the whole corpus (the FP
    property — the robust half, independent of which files exist);
  - >= 1 labeled target must survive to exercise; if the ground truth has
    fully rotated out we FAIL LOUD with a remediation, never pass on nothing.
  - the out-of-target assent case is reported separately.
Exit 0 iff: present_targets >= 1 AND all present targets fire AND 0 unexpected.
"""
import glob
import importlib.util
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location(
    "rgc", os.path.join(HERE, "..", "scripts", "rhetoric-guard-classify.py"))
rgc = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rgc)

CORPUS_DIR = os.environ.get(
    "RG_REPLAY_DIR", "/home/dev/.claude/projects/-workspace-vibe-next")

# Known reachable zero-tool targets (file-prefix, push-back user event index).
TARGETS = {("50f319cf", 73), ("df993cb2", 348)}


def replay():
    files = sorted(glob.glob(os.path.join(CORPUS_DIR, "*.jsonl")))
    if not files:
        print(f"NO CORPUS at {CORPUS_DIR}")
        return 1
    fires = []
    checked_clean = 0
    pushback_turns = 0
    for path in files:
        pref = os.path.basename(path)[:8]
        events = rgc.load_transcript(path)
        n = len(events)
        for i in range(n):
            ev = events[i]
            if ev.get("type") != "user":
                continue
            c = (ev.get("message") or {}).get("content")
            if not isinstance(c, str) or not c.strip():
                continue
            if c.startswith("This session is being continued"):
                continue
            if not rgc.has_pushback(c):
                continue
            pushback_turns += 1
            atext, tools = rgc.collect_turn(events, i)
            res = rgc.decide_turn(c, atext, tools)
            oc = res.get("outcome")
            if oc == "gap_found":
                fires.append((pref, i))
            elif oc == "checked_clean":
                checked_clean += 1
    # Targets rotate OUT of the live corpus over time (50f319cf was deleted
    # after v0.19.0, unrecoverable). Check only survivors so a missing file
    # is not a permanent false-red; the FP property (0 unexpected) still
    # covers the whole corpus regardless of which files remain.
    present_targets = {
        (pref, i) for (pref, i) in TARGETS
        if glob.glob(os.path.join(CORPUS_DIR, pref + "*.jsonl"))
    }
    rotated_out = sorted(pref for (pref, _) in (TARGETS - present_targets))
    print(f"corpus files: {len(files)}")
    print(f"push-back turns matched: {pushback_turns}")
    print(f"checked_clean (exonerated) turns: {checked_clean}")
    print(f"fires (gap_found): {len(fires)}")
    for pref, i in fires:
        tag = "TARGET" if (pref, i) in TARGETS else "UNEXPECTED"
        print(f"  fire {pref}#{i} [{tag}]")
    fired_set = set(fires)
    targets_hit = len(present_targets & fired_set)
    unexpected = fired_set - TARGETS
    print(f"labeled targets present: {len(present_targets)}/{len(TARGETS)}"
          + (f" (rotated out: {rotated_out})" if rotated_out else ""))
    print(f"present targets fired: {targets_hit}/{len(present_targets)}")
    print(f"unexpected fires: {len(unexpected)}")
    print("out-of-target documented: 9147faec assent-to-proposal "
          "('questa e la mia proposta') has no push-back cue -> not a fire")
    if not present_targets:
        print("NO LABELED TARGET SURVIVES in the live corpus — cannot verify "
              "positives. Point RG_REPLAY_DIR at an archived corpus that still "
              "holds the labeled turns (docs/plans/FEATURE-B-DECISION.md).")
    ok = (len(present_targets) >= 1
          and targets_hit == len(present_targets)
          and len(unexpected) == 0)
    print("REPLAY", "PASS" if ok else "FAIL")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(replay())
