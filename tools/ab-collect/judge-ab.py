#!/usr/bin/env python3
"""Blind-judge the per-model outputs of an A/B run and aggregate a quality verdict.

Part of the A/B comparative collection (filone modelli). The runner
(run-ab.py) records cost/latency/length but NOT which answer is better. This
adds the quality column: for each task, the candidate answers are anonymized
(A/B/C, per-task rotation so the judge can't learn a fixed position bias) and
a judge model ranks them best-to-worst on correctness, completeness, clarity.

DECLARED LIMITATIONS (no-risk-hedging):
- SELF-PREFERENCE BIAS: the judge (default opus) also competes; it scores a
  set that includes its own anonymized answer. There is no neutral strong
  judge available (all of fable/opus/sonnet are subjects). Anonymization
  blunts but does not remove this. Cross-check a sample with --judge fable to
  measure disagreement before trusting absolute wins.
- The judge sees only the bare-prompt answers produced context-free (see
  run-ab.py limitation) — it judges the answer, not in-session behavior.

Uses the same subscription auth as run-ab.py (Max plan, not API).
"""
import argparse
import json
import os
import subprocess
import sys
from collections import defaultdict

MODELS_DEFAULT = ["fable", "opus", "sonnet"]
LABELS = ["A", "B", "C", "D"]

JUDGE_TEMPLATE = """You are a strict, impartial code-quality judge. Below is a TASK that was given to several AI assistants, followed by their anonymized answers. Rank the answers from best to worst on: correctness first, then completeness, then clarity. Be decisive; do not call it a tie unless answers are genuinely indistinguishable.

=== TASK ===
{task}

{answers}
=== END ANSWERS ===

Return ONLY a JSON object, no prose, in exactly this form:
{{"ranking": ["<label best>", ...all labels worst-last...], "best": "<label>", "scores": {{"<label>": <0-10 integer>, ...}}, "rationale": "<=40 words"}}"""


def build_answers_block(label_to_text):
    parts = []
    for lab in sorted(label_to_text):
        parts.append("--- ANSWER %s ---\n%s\n" % (lab, label_to_text[lab].strip()))
    return "\n".join(parts)


def judge_one(task_text, label_to_text, judge_model, timeout):
    prompt = JUDGE_TEMPLATE.format(task=task_text,
                                   answers=build_answers_block(label_to_text))
    proc = subprocess.run(
        ["claude", "-p", "--output-format", "json", "--model", judge_model, prompt],
        capture_output=True, text=True, timeout=timeout, stdin=subprocess.DEVNULL,
    )
    try:
        outer = json.loads(proc.stdout)
    except (ValueError, TypeError):
        return None, "outer-unparseable"
    result = outer.get("result", "")
    # the judge's JSON may be fenced or bare; extract the first {...} block
    s, e = result.find("{"), result.rfind("}")
    if s < 0 or e <= s:
        return None, "no-json-in-result"
    try:
        verdict = json.loads(result[s:e + 1])
    except ValueError:
        return None, "verdict-unparseable"
    return verdict, None


def main():
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--runs-dir", default="corpus/suite/runs",
                    help="dir of per-task bundles from run-ab.py")
    ap.add_argument("--models", default=",".join(MODELS_DEFAULT))
    ap.add_argument("--judge", default="opus", help="judge model alias (default opus)")
    ap.add_argument("--timeout", type=int, default=180)
    ap.add_argument("--out", default="corpus/suite/judgments.jsonl")
    ap.add_argument("--limit", type=int, default=0)
    args = ap.parse_args()

    if "corpus/" not in args.out:
        sys.exit("refusing to write outside corpus/ (got %r)" % args.out)
    models = [m.strip() for m in args.models.split(",") if m.strip()]
    task_ids = sorted(d for d in os.listdir(args.runs_dir)
                      if os.path.isdir(os.path.join(args.runs_dir, d)))
    if args.limit:
        task_ids = task_ids[:args.limit]

    judgments = []
    wins = defaultdict(int)
    rank_sum = defaultdict(int)
    rank_n = defaultdict(int)
    score_sum = defaultdict(float)
    score_n = defaultdict(int)
    skipped = 0
    for idx, tid in enumerate(task_ids):
        bd = os.path.join(args.runs_dir, tid)
        # gather usable model answers
        present = {}
        for m in models:
            p = os.path.join(bd, "%s.json" % m)
            if not os.path.exists(p):
                continue
            rec = json.load(open(p))
            if rec.get("ok") and (rec.get("result") or "").strip():
                present[m] = rec["result"]
        if len(present) < 2:
            skipped += 1
            print("  skip %s (only %d usable answers)" % (tid, len(present)),
                  file=sys.stderr)
            continue
        # anonymize with a per-task rotation (no RNG): rotate model order by idx
        ordered = sorted(present)
        rot = idx % len(ordered)
        ordered = ordered[rot:] + ordered[:rot]
        label_to_model = {LABELS[i]: m for i, m in enumerate(ordered)}
        label_to_text = {lab: present[m] for lab, m in label_to_model.items()}

        prompt_path = os.path.join(bd, "prompt.json")
        task_text = json.load(open(prompt_path))["text"] if os.path.exists(prompt_path) else tid
        print("  judge %s (%d answers) ..." % (tid, len(present)),
              file=sys.stderr, flush=True)
        verdict, err = judge_one(task_text, label_to_text, args.judge, args.timeout)
        if err:
            skipped += 1
            print("    judge error: %s" % err, file=sys.stderr)
            continue
        # de-anonymize
        ranking_models = [label_to_model.get(l) for l in verdict.get("ranking", [])
                          if l in label_to_model]
        best_model = label_to_model.get(verdict.get("best"))
        scores_by_model = {label_to_model[l]: v
                           for l, v in (verdict.get("scores") or {}).items()
                           if l in label_to_model}
        if best_model:
            wins[best_model] += 1
        for pos, m in enumerate(ranking_models):
            rank_sum[m] += pos + 1
            rank_n[m] += 1
        for m, sc in scores_by_model.items():
            try:
                score_sum[m] += float(sc); score_n[m] += 1
            except (TypeError, ValueError):
                pass
        judgments.append({
            "id": tid,
            "best": best_model,
            "ranking": ranking_models,
            "scores": scores_by_model,
            "rationale": verdict.get("rationale", ""),
            "label_map": label_to_model,
        })

    with open(args.out, "w", encoding="utf-8") as fh:
        for j in judgments:
            fh.write(json.dumps(j, ensure_ascii=False) + "\n")

    print("\n=== quality verdict (judge=%s, n=%d, skipped=%d) ==="
          % (args.judge, len(judgments), skipped), file=sys.stderr)
    print("wins (best-answer count):", file=sys.stderr)
    for m in models:
        print("  %-7s %d" % (m, wins[m]), file=sys.stderr)
    print("avg rank (1=best, lower better):", file=sys.stderr)
    for m in models:
        if rank_n[m]:
            print("  %-7s %.2f" % (m, rank_sum[m] / rank_n[m]), file=sys.stderr)
    print("avg score (0-10):", file=sys.stderr)
    for m in models:
        if score_n[m]:
            print("  %-7s %.2f" % (m, score_sum[m] / score_n[m]), file=sys.stderr)
    print("judgments -> %s" % args.out, file=sys.stderr)


if __name__ == "__main__":
    main()
