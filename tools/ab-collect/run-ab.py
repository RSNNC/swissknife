#!/usr/bin/env python3
"""Run candidate prompts headless across models and bundle the results.

Part of the A/B comparative collection (filone modelli, master plan
docs/IMPLEMENTATION-PLAN-2026-06.md). Perimeter ratified 2026-06-12 — three
measurements, NO circumvention column:
  1. capability gap: same benign prompt on fable / opus / sonnet;
  2. safety-classifier FP friction: detect when a run requested `fable` but
     the resolved modelUsage shows a switch to opus (flag fired) — to report
     via /feedback;
  3. (phase 2, not here) scaffolding headroom: default vs structured.

Mechanics verified by the Filter-6 probe 2026-06-12 on CC 2.1.175:
`claude -p --output-format json` returns `result`, `modelUsage` (resolved
full model id + tokens + costUSD), `usage` (service_tier, speed),
`total_cost_usd`, `duration_ms`, `ttft_ms`, `stop_reason`, `is_error`.

DECLARED LIMITATION (no-risk-hedging): each prompt runs CONTEXT-FREE in an
isolated empty cwd. This is deliberate — clean context means the safety
classifier does not inherit a session topic (cleaner FP signal) and runs are
reproducible. The cost: prompts that referenced specific project files ("fix
the bug in foo.py") have no files to work on, so they measure the model's
BARE-PROMPT response, not its in-session behavior. Curate candidates to
self-contained tasks for a fair capability read (see --require-selfcontained).

Spends real plan/credits per run. Fable is free on subscription only until
2026-06-22. Use --limit and --dry-run. Nothing is sent anywhere except the
user's own Claude API account, same as the original session.
"""
import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile

# Model aliases to request. The resolved full id comes back in modelUsage.
DEFAULT_MODELS = ["fable", "opus", "sonnet"]

# Family prefix a requested alias is expected to resolve to. Used to detect a
# safety-classifier switch: request fable, get claude-opus-* back => flagged.
EXPECTED_FAMILY = {
    "fable": "claude-fable",
    "opus": "claude-opus",
    "sonnet": "claude-sonnet",
    "haiku": "claude-haiku",
}

# Heuristic: a prompt is NOT self-contained if it points at repo state the
# isolated run won't have.
REPO_REF = re.compile(
    r"\b(questo|quel|the|this|that) (file|repo|progetto|codice|funzione|script|test|bug)\b"
    r"|\b(qui|sopra|sotto|here|above|below)\b"
    r"|\b(riga|line|riga:|l\.) ?\d+"
    r"|`[^`]+\.(py|sh|js|ts|md|json)`",
    re.I,
)


def is_self_contained(text):
    return not REPO_REF.search(text)


def run_one(prompt, model, timeout):
    """One headless call. Returns a normalized record."""
    workdir = tempfile.mkdtemp(prefix="abrun.")
    try:
        # stdin=DEVNULL: a headless run never needs input. If the safety
        # classifier pauses the session asking to pick "1. Switch / 2. Edit"
        # (switchModelsOnFlag off), the interactive read hits EOF and the
        # process exits instead of hanging until `timeout` (observed on
        # candidate t002 2026-06-12: a planning prompt hung the full 300s).
        proc = subprocess.run(
            ["claude", "-p", "--output-format", "json", "--model", model, prompt],
            cwd=workdir, capture_output=True, text=True, timeout=timeout,
            stdin=subprocess.DEVNULL,
        )
        raw = proc.stdout
        try:
            d = json.loads(raw)
        except (ValueError, TypeError):
            return {"model_requested": model, "ok": False,
                    "error": "unparseable json", "exit": proc.returncode,
                    "stderr": proc.stderr[-400:], "raw_head": raw[:400]}
        mu = d.get("modelUsage", {}) or {}
        resolved = sorted(mu.keys())
        fam = EXPECTED_FAMILY.get(model, "")
        switched = bool(resolved) and fam and not any(
            r.startswith(fam) for r in resolved)
        return {
            "model_requested": model,
            "ok": not d.get("is_error", False),
            "resolved_models": resolved,
            "safety_switch": switched,
            "result": d.get("result", ""),
            "result_len": len(d.get("result", "") or ""),
            "total_cost_usd": d.get("total_cost_usd"),
            "duration_ms": d.get("duration_ms"),
            "ttft_ms": d.get("ttft_ms"),
            "num_turns": d.get("num_turns"),
            "stop_reason": d.get("stop_reason"),
            "service_tier": (d.get("usage", {}) or {}).get("service_tier"),
            "speed": (d.get("usage", {}) or {}).get("speed"),
            "modelUsage": mu,
        }
    except subprocess.TimeoutExpired:
        return {"model_requested": model, "ok": False, "error": "timeout"}
    finally:
        shutil.rmtree(workdir, ignore_errors=True)


def load_candidates(args):
    if args.task:
        text = open(args.task, encoding="utf-8").read().strip() if os.path.exists(args.task) else args.task
        return [{"id": "adhoc", "stratum": "adhoc", "project": "-", "text": text}]
    out = []
    with open(args.candidates, encoding="utf-8") as fh:
        for line in fh:
            line = line.strip()
            if line:
                out.append(json.loads(line))
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    src = ap.add_mutually_exclusive_group(required=True)
    src.add_argument("--candidates", help="JSONL from sample-prompts.py")
    src.add_argument("--task", help="a single prompt string or a file path")
    ap.add_argument("--models", default=",".join(DEFAULT_MODELS),
                    help="comma list of model aliases (default fable,opus,sonnet)")
    ap.add_argument("--limit", type=int, default=0,
                    help="cap number of candidates run (0 = all). USE THIS.")
    ap.add_argument("--require-selfcontained", action="store_true",
                    help="skip candidates that reference repo state they won't have")
    ap.add_argument("--timeout", type=int, default=180, help="per-call seconds "
                    "(lowered from 300: a classifier-pause hang should be caught "
                    "fast; with stdin=DEVNULL it usually exits well before this)")
    ap.add_argument("--out-dir", default="corpus/ab/runs",
                    help="bundle dir (must be under corpus/, gitignored)")
    ap.add_argument("--dry-run", action="store_true",
                    help="print the plan and estimated call count; run nothing")
    args = ap.parse_args()

    if "corpus/" not in args.out_dir:
        sys.exit("refusing to write outside corpus/ (got %r)" % args.out_dir)
    models = [m.strip() for m in args.models.split(",") if m.strip()]
    cands = load_candidates(args)
    if args.require_selfcontained:
        kept = [c for c in cands if is_self_contained(c["text"])]
        print("self-contained filter: %d/%d kept" % (len(kept), len(cands)),
              file=sys.stderr)
        cands = kept
    if args.limit:
        cands = cands[:args.limit]

    n_calls = len(cands) * len(models)
    print("plan: %d candidates x %d models = %d headless calls"
          % (len(cands), len(models), n_calls), file=sys.stderr)
    print("models: %s" % models, file=sys.stderr)
    if args.dry_run:
        for c in cands:
            print("  [%s/%s] %s" % (c.get("id"), c.get("stratum"),
                                    c["text"][:70].replace("\n", " ")),
                  file=sys.stderr)
        print("[dry-run] nothing executed.", file=sys.stderr)
        return

    os.makedirs(args.out_dir, exist_ok=True)
    summary = []
    for i, c in enumerate(cands):
        cid = c.get("id", "t%03d" % i)
        bundle_dir = os.path.join(args.out_dir, cid)
        os.makedirs(bundle_dir, exist_ok=True)
        with open(os.path.join(bundle_dir, "prompt.json"), "w",
                  encoding="utf-8") as fh:
            json.dump(c, fh, ensure_ascii=False, indent=2)
        row = {"id": cid, "stratum": c.get("stratum"), "by_model": {}}
        for m in models:
            print("  run %s on %s ..." % (cid, m), file=sys.stderr, flush=True)
            rec = run_one(c["text"], m, args.timeout)
            with open(os.path.join(bundle_dir, "%s.json" % m), "w",
                      encoding="utf-8") as fh:
                json.dump(rec, fh, ensure_ascii=False, indent=2)
            row["by_model"][m] = {
                "ok": rec.get("ok"),
                "resolved": rec.get("resolved_models"),
                "safety_switch": rec.get("safety_switch"),
                "cost": rec.get("total_cost_usd"),
                "ms": rec.get("duration_ms"),
                "len": rec.get("result_len"),
                "error": rec.get("error"),
            }
        summary.append(row)

    spath = os.path.join(args.out_dir, "..", "summary.jsonl")
    with open(spath, "w", encoding="utf-8") as fh:
        for r in summary:
            fh.write(json.dumps(r, ensure_ascii=False) + "\n")
    # human-readable tail
    print("\n=== summary ===", file=sys.stderr)
    sw = sum(1 for r in summary
             for m, v in r["by_model"].items()
             if m == "fable" and v.get("safety_switch"))
    print("fable safety-switches: %d/%d candidates" % (sw, len(summary)),
          file=sys.stderr)
    print("bundles -> %s  summary -> %s"
          % (args.out_dir, os.path.normpath(spath)), file=sys.stderr)


if __name__ == "__main__":
    main()
