#!/usr/bin/env python3
"""Per-bug missed analysis over multi-pass perception runs (H2).

Reads every complete per-cell record under --runs-root (one subdir per
model, as produced by run-perception.py --passes/--reps) and reports,
for each seeded bug x model: in how many reps it was missed at pass 1,
recovered by pass 2, still missed at pass 2.

Classification per (bug, model), over that model's complete reps:
  SYST  missed at final pass in ALL reps   (stable blind spot)
  noisy missed at final pass in SOME reps  (sampling-variance territory)
  rec   missed at p1 in >=1 rep but always found by final pass
  ok    found at p1 in all reps

The lens-design question this answers: do systematic misses concentrate
on specific bugs (structure -> targeted lenses) or spread evenly
(generic lens unlikely to help)?
"""
import argparse
import glob
import importlib
import json
import os
import sys
from collections import defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)


def load_cells(root):
    cells = []
    for path in sorted(glob.glob(os.path.join(root, "*", "*", "*.json"))):
        if os.path.basename(path) == "summary.jsonl":
            continue
        with open(path, encoding="utf-8") as f:
            d = json.load(f)
        if d.get("complete"):
            cells.append(d)
    return cells


def main():
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--runs-root", default="corpus/perception/runs-h2-multipass")
    ap.add_argument("--tasks-module", default="perception_tasks")
    args = ap.parse_args()

    tasks = {t["id"]: t for t in
             importlib.import_module(args.tasks_module).TASKS}
    cells = load_cells(args.runs_root)
    if not cells:
        sys.exit("no complete cells under %s" % args.runs_root)

    # stats[(task, bug_key, model)] = [reps, p1_missed, final_missed]
    stats = defaultdict(lambda: [0, 0, 0])
    models = set()
    for c in cells:
        models.add(c["model"])
        p1 = set(c["passes"][0]["cum_found"])
        final = set(c["passes"][-1]["cum_found"])
        for b in tasks[c["task"]]["seeded"]:
            s = stats[(c["task"], b["key"], c["model"])]
            s[0] += 1
            s[1] += b["key"] not in p1
            s[2] += b["key"] not in final
    models = sorted(models)

    def classify(reps, p1m, finm):
        if finm == reps:
            return "SYST"
        if finm > 0:
            return "noisy"
        if p1m > 0:
            return "rec"
        return "ok"

    print("coverage (complete reps per model): %s" % ", ".join(
        "%s=%d" % (m, sum(1 for c in cells if c["model"] == m))
        for m in models))
    print()
    hdr = "%-28s" + " %-16s" * len(models)
    print(hdr % tuple(["bug (task/key)"] + models))
    syst = defaultdict(list)
    for tid in sorted(tasks):
        for b in tasks[tid]["seeded"]:
            row = ["%s/%s" % (tid, b["key"])]
            interesting = False
            for m in models:
                reps, p1m, finm = stats[(tid, b["key"], m)]
                if reps == 0:
                    row.append("-")
                    continue
                cl = classify(reps, p1m, finm)
                row.append("%s p1:%d fin:%d/%d" % (cl, p1m, finm, reps))
                if cl != "ok":
                    interesting = True
                if cl == "SYST":
                    syst[m].append("%s/%s" % (tid, b["key"]))
            if interesting:
                print(hdr % tuple(row))
    print()
    print("systematic blind spots (missed at final pass in ALL reps):")
    for m in models:
        print("  %-8s %s" % (m, ", ".join(syst[m]) or "none"))
    everyone = set.intersection(*(set(syst[m]) for m in models)) \
        if models else set()
    print("  shared by all models: %s" % (", ".join(sorted(everyone)) or "none"))


if __name__ == "__main__":
    main()
