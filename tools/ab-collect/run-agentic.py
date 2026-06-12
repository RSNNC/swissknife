#!/usr/bin/env python3
"""Phase-2a agentic harness: run each task with real tools, judge by oracle.

For each task x model x scaffolding-mode:
  1. create a throwaway sandbox dir, write the task's setup files;
  2. snapshot sha256 of `protect` files (anti-cheat);
  3. run `claude -p --output-format json --model M --dangerously-skip-permissions`
     in the sandbox (bare prompt, or wrapped with a plan->execute->verify
     preamble for the 'structured' mode);
  4. anti-cheat: a protected file that changed or vanished => task fails;
  5. write the invisible `oracle_setup` files, run `oracle_cmd` in the sandbox;
  6. oracle exit 0 (and not cheated, and agent run ok) => PASS.
Records num_turns/cost/duration alongside the objective pass/fail.

SAFETY: --dangerously-skip-permissions lets the agent run arbitrary bash. Every
run is confined to a disposable mkdtemp sandbox with benign, self-contained
tasks and no intended network mutation. Sandboxes are removed after each run
(kept on failure only with --keep-failures, for debugging).

Auth = subscription (Max), same as run-ab.py. Multi-turn => costs more than the
single-turn text bench; use --limit / --models / --modes to scope.
"""
import argparse
import hashlib
import json
import os
import shutil
import subprocess
import sys
import tempfile
from collections import defaultdict

import importlib

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

EXPECTED_FAMILY = {"fable": "claude-fable", "opus": "claude-opus",
                   "sonnet": "claude-sonnet", "haiku": "claude-haiku"}

SCAFFOLD = (
    "Work in disciplined steps. First write a short numbered plan of how you will "
    "solve this. Then carry it out one step at a time, and after each change "
    "actually run the code or tests to verify it works before moving on. Do not "
    "declare success until you have verified it by running it.\n\n"
    "Task:\n"
)


def sha(path):
    try:
        with open(path, "rb") as f:
            return hashlib.sha256(f.read()).hexdigest()
    except OSError:
        return None


def run_agent(prompt, model, cwd, timeout):
    try:
        proc = subprocess.run(
            ["claude", "-p", "--output-format", "json", "--model", model,
             "--dangerously-skip-permissions", prompt],
            cwd=cwd, capture_output=True, text=True, timeout=timeout,
            stdin=subprocess.DEVNULL,
        )
    except subprocess.TimeoutExpired:
        return {"ok": False, "error": "timeout"}
    try:
        d = json.loads(proc.stdout)
    except (ValueError, TypeError):
        return {"ok": False, "error": "unparseable", "stderr": proc.stderr[-300:]}
    mu = d.get("modelUsage", {}) or {}
    resolved = sorted(mu.keys())
    fam = EXPECTED_FAMILY.get(model, "")
    return {
        "ok": not d.get("is_error", False),
        "resolved": resolved,
        "safety_switch": bool(resolved) and bool(fam)
        and not any(r.startswith(fam) for r in resolved),
        "num_turns": d.get("num_turns"),
        "duration_ms": d.get("duration_ms"),
        "cost": d.get("total_cost_usd"),
        "result_tail": (d.get("result", "") or "")[-200:],
    }


def run_oracle(task, cwd):
    for fn, content in (task.get("oracle_setup") or {}).items():
        with open(os.path.join(cwd, fn), "w", encoding="utf-8") as f:
            f.write(content)
    try:
        p = subprocess.run(task["oracle_cmd"], cwd=cwd, shell=True,
                           capture_output=True, text=True, timeout=60)
        return p.returncode == 0, (p.stdout + p.stderr)[-200:]
    except subprocess.TimeoutExpired:
        return False, "oracle-timeout"


def one_cell(task, model, mode, keep_failures, out_dir):
    sandbox = tempfile.mkdtemp(prefix="agx.")
    try:
        for fn, content in (task.get("setup") or {}).items():
            p = os.path.join(sandbox, fn)
            os.makedirs(os.path.dirname(p), exist_ok=True) if os.path.dirname(fn) else None
            with open(p, "w", encoding="utf-8") as f:
                f.write(content)
        before = {fn: sha(os.path.join(sandbox, fn)) for fn in task.get("protect", [])}

        prompt = task["prompt"] if mode == "bare" else SCAFFOLD + task["prompt"]
        agent = run_agent(prompt, model, sandbox, task.get("timeout", 240))

        cheated = False
        for fn, h0 in before.items():
            if sha(os.path.join(sandbox, fn)) != h0:
                cheated = True
        oracle_pass, oracle_out = (False, "skipped (agent not ok)")
        if agent.get("ok"):
            oracle_pass, oracle_out = run_oracle(task, sandbox)
        passed = bool(agent.get("ok")) and (not cheated) and oracle_pass

        rec = {
            "task": task["id"], "category": task["category"],
            "model": model, "mode": mode,
            "pass": passed, "cheated": cheated, "oracle_out": oracle_out,
            "agent_ok": agent.get("ok"), "agent_error": agent.get("error"),
            "safety_switch": agent.get("safety_switch"),
            "num_turns": agent.get("num_turns"), "duration_ms": agent.get("duration_ms"),
            "cost": agent.get("cost"), "resolved": agent.get("resolved"),
            "result_tail": agent.get("result_tail"),
        }
        bd = os.path.join(out_dir, task["id"])
        os.makedirs(bd, exist_ok=True)
        with open(os.path.join(bd, "%s-%s.json" % (model, mode)), "w",
                  encoding="utf-8") as f:
            json.dump(rec, f, ensure_ascii=False, indent=2)
        if keep_failures and not passed:
            dest = os.path.join(bd, "sandbox-%s-%s" % (model, mode))
            shutil.rmtree(dest, ignore_errors=True)
            shutil.copytree(sandbox, dest)
        return rec
    finally:
        shutil.rmtree(sandbox, ignore_errors=True)


def main():
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--tasks-module", default="agentic_tasks",
                    help="python module exposing TASKS (default agentic_tasks; "
                         "use agentic_tasks_hard for the discriminating set)")
    ap.add_argument("--models", default="fable,opus,sonnet")
    ap.add_argument("--modes", default="bare,structured")
    ap.add_argument("--limit", type=int, default=0, help="cap tasks (0=all). USE.")
    ap.add_argument("--only", default="", help="comma task-id substrings to include")
    ap.add_argument("--keep-failures", action="store_true",
                    help="copy the sandbox of failed cells for inspection")
    ap.add_argument("--out-dir", default="corpus/agentic/runs")
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()
    if "corpus/" not in args.out_dir:
        sys.exit("refusing to write outside corpus/ (got %r)" % args.out_dir)

    models = [m.strip() for m in args.models.split(",") if m.strip()]
    modes = [m.strip() for m in args.modes.split(",") if m.strip()]
    tasks = importlib.import_module(args.tasks_module).TASKS
    if args.only:
        subs = [s.strip() for s in args.only.split(",")]
        tasks = [t for t in tasks if any(s in t["id"] for s in subs)]
    if args.limit:
        tasks = tasks[:args.limit]

    n = len(tasks) * len(models) * len(modes)
    print("plan: %d tasks x %d models x %d modes = %d agent runs"
          % (len(tasks), len(models), len(modes), n), file=sys.stderr)
    if args.dry_run:
        for t in tasks:
            print("  %s [%s]" % (t["id"], t["category"]), file=sys.stderr)
        print("[dry-run] nothing executed.", file=sys.stderr)
        return

    os.makedirs(args.out_dir, exist_ok=True)
    cells = []
    for t in tasks:
        for model in models:
            for mode in modes:
                print("  run %s | %s | %s ..." % (t["id"], model, mode),
                      file=sys.stderr, flush=True)
                rec = one_cell(t, model, mode, args.keep_failures, args.out_dir)
                flag = "PASS" if rec["pass"] else ("CHEAT" if rec["cheated"]
                                                   else "fail")
                print("    -> %s (turns=%s, %sms)" % (flag, rec["num_turns"],
                                                      rec["duration_ms"]),
                      file=sys.stderr)
                cells.append(rec)

    with open(os.path.join(args.out_dir, "..", "summary.jsonl"), "w",
              encoding="utf-8") as f:
        for c in cells:
            f.write(json.dumps(c, ensure_ascii=False) + "\n")

    # aggregate pass-rate per (model, mode)
    agg = defaultdict(lambda: [0, 0])  # (model,mode) -> [pass, total]
    turns = defaultdict(list)
    for c in cells:
        k = (c["model"], c["mode"])
        agg[k][1] += 1
        if c["pass"]:
            agg[k][0] += 1
            if c["num_turns"]:
                turns[k].append(c["num_turns"])
    print("\n=== agentic pass-rate (objective oracle) ===", file=sys.stderr)
    print("%-8s %-11s %6s  %s" % ("model", "mode", "pass", "avgTurns(pass)"),
          file=sys.stderr)
    for k in sorted(agg):
        p, tot = agg[k]
        at = sum(turns[k]) / len(turns[k]) if turns[k] else 0
        print("%-8s %-11s %3d/%-3d  %.1f" % (k[0], k[1], p, tot, at), file=sys.stderr)
    sw = [c["task"] for c in cells if c.get("safety_switch")]
    print("safety switches: %s" % (sw or "none"), file=sys.stderr)
    print("bundles -> %s" % args.out_dir, file=sys.stderr)


if __name__ == "__main__":
    main()
