#!/usr/bin/env python3
"""Combine run bundles + judge verdicts into a readable comparative report.

Reads run-ab.py bundles (per-model cost/latency/length/safety_switch) and
judge-ab.py judgments (quality wins/rank/score), and prints:
  - overall per-model table (quality + cost + latency + verbosity);
  - per-stratum quality breakdown;
  - the key signal for the filone modelli: tasks where the cheap fallback
    (sonnet) ranked >= the model being lost (fable) — i.e. where switching
    models costs nothing on quality;
  - safety-classifier false-positive switches observed.

Pure local read. No network, no API.
"""
import argparse
import json
import os
import sys
from collections import defaultdict


def load_runs(runs_dir, models):
    runs = {}
    for tid in sorted(os.listdir(runs_dir)):
        bd = os.path.join(runs_dir, tid)
        if not os.path.isdir(bd):
            continue
        rec = {}
        pj = os.path.join(bd, "prompt.json")
        rec["meta"] = json.load(open(pj)) if os.path.exists(pj) else {}
        for m in models:
            p = os.path.join(bd, "%s.json" % m)
            if os.path.exists(p):
                rec[m] = json.load(open(p))
        runs[tid] = rec
    return runs


def load_judgments(path):
    out = {}
    if os.path.exists(path):
        for line in open(path, encoding="utf-8"):
            line = line.strip()
            if line:
                j = json.loads(line)
                out[j["id"]] = j
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--runs-dir", default="corpus/suite/runs")
    ap.add_argument("--judgments", default="corpus/suite/judgments.jsonl")
    ap.add_argument("--models", default="fable,opus,sonnet")
    args = ap.parse_args()
    models = [m.strip() for m in args.models.split(",") if m.strip()]

    runs = load_runs(args.runs_dir, models)
    judg = load_judgments(args.judgments)

    agg = {m: defaultdict(float) for m in models}
    n_ok = {m: 0 for m in models}
    switches = []
    for tid, rec in runs.items():
        for m in models:
            r = rec.get(m)
            if not r:
                continue
            if r.get("ok"):
                n_ok[m] += 1
                agg[m]["cost"] += r.get("total_cost_usd") or 0
                agg[m]["ms"] += r.get("duration_ms") or 0
                agg[m]["len"] += r.get("result_len") or 0
            if r.get("safety_switch"):
                switches.append((tid, m, r.get("resolved_models")))

    wins = defaultdict(int)
    rank_sum = defaultdict(float); rank_n = defaultdict(int)
    score_sum = defaultdict(float); score_n = defaultdict(int)
    for j in judg.values():
        if j.get("best"):
            wins[j["best"]] += 1
        for pos, m in enumerate(j.get("ranking", [])):
            rank_sum[m] += pos + 1; rank_n[m] += 1
        for m, sc in (j.get("scores") or {}).items():
            try:
                score_sum[m] += float(sc); score_n[m] += 1
            except (TypeError, ValueError):
                pass

    print("=" * 64)
    print("A/B COMPARATIVE REPORT  (tasks=%d, judged=%d)" % (len(runs), len(judg)))
    print("=" * 64)
    print("\n%-8s | %4s | %7s | %7s | %8s | %8s | %7s"
          % ("model", "wins", "avgRank", "avgScr", "avgCost$", "avgMs", "avgLen"))
    print("-" * 64)
    for m in models:
        ar = rank_sum[m] / rank_n[m] if rank_n[m] else 0
        asc = score_sum[m] / score_n[m] if score_n[m] else 0
        nk = max(1, n_ok[m])
        print("%-8s | %4d | %7.2f | %7.2f | %8.4f | %8.0f | %7.0f"
              % (m, wins[m], ar, asc, agg[m]["cost"] / nk,
                 agg[m]["ms"] / nk, agg[m]["len"] / nk))

    # per-stratum wins
    print("\n--- wins by stratum ---")
    strat_wins = defaultdict(lambda: defaultdict(int))
    for tid, j in judg.items():
        st = runs.get(tid, {}).get("meta", {}).get("stratum", "?")
        if j.get("best"):
            strat_wins[st][j["best"]] += 1
    print("%-12s | %s" % ("stratum", " ".join("%-7s" % m for m in models)))
    for st in sorted(strat_wins):
        print("%-12s | %s" % (st, " ".join("%-7d" % strat_wins[st][m] for m in models)))

    # key signal: where sonnet ranked >= fable (switching costs nothing)
    if "fable" in models and "sonnet" in models:
        print("\n--- tasks where SONNET ranked >= FABLE (switch is free on quality) ---")
        free = []
        for tid, j in judg.items():
            rk = {m: i for i, m in enumerate(j.get("ranking", []))}
            if "fable" in rk and "sonnet" in rk and rk["sonnet"] <= rk["fable"]:
                free.append(tid)
        cat = lambda t: runs.get(t, {}).get("meta", {}).get("category", t)
        print("  %d/%d judged tasks: %s"
              % (len(free), len(judg), ", ".join(sorted(cat(t) for t in free)) or "none"))

    if switches:
        print("\n--- safety-classifier switches (FP friction) ---")
        for tid, m, res in switches:
            cat = runs.get(tid, {}).get("meta", {}).get("category", tid)
            print("  %s requested %s -> %s" % (cat, m, res))
    else:
        print("\n--- safety-classifier switches: NONE ---")


if __name__ == "__main__":
    main()
