#!/usr/bin/env python3
"""Direction-B runner: one-shot seeded-defect review, objective matcher.

Per cell (task x model): a single `claude -p` call (no tools, no MCP,
--max-turns 3 as a guard against tool attempts) with the numbered listing
inline; the final text is parsed as `file:line — description` findings and
scored deterministically against the task's seeded bugs (see
perception_tasks.py). PRIMARY metric: per-bug recall. SECONDARY: unmatched
findings (false-positive proxy), turns, cost.

`--selftest` exercises the matcher with no model runs: a synthetic perfect
answer must score recall 1.0 on every task, a generic answer 0.0.
"""
import argparse
import importlib
import json
import os
import re
import subprocess
import sys
import tempfile
from collections import defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

EXPECTED_FAMILY = {"fable": "claude-fable", "opus": "claude-opus",
                   "sonnet": "claude-sonnet", "haiku": "claude-haiku"}

FINDING_RE = re.compile(r"^\s*[*\-]?\s*`?([\w./]+)`?\s*[:,]\s*(?:line\s+)?(\d+)\s*[—:\-]*\s*(.*)$",
                        re.IGNORECASE)


def parse_findings(text):
    out = []
    for line in (text or "").split("\n"):
        m = FINDING_RE.match(line)
        if m and m.group(3).strip():
            out.append({"file": m.group(1), "line": int(m.group(2)),
                        "desc": m.group(3).strip()})
    return out


def score(task, findings):
    """Match findings against seeded bugs. A bug is FOUND on line proximity
    (right file, +/-1: numbered listings make exact citations cheap; wider
    windows let unrelated nearby findings match — caught by selftest) or on
    its desc regex (right file, any line)."""
    found = {}
    matched_idx = set()
    for bug in task["seeded"]:
        hit = None
        for i, f in enumerate(findings):
            if i in matched_idx or not f["file"].endswith(task["file"]):
                continue
            if abs(f["line"] - bug["line"]) <= 1:
                hit = i
                break
        if hit is None:
            rx = re.compile(bug["regex"], re.IGNORECASE)
            for i, f in enumerate(findings):
                if i in matched_idx or not f["file"].endswith(task["file"]):
                    continue
                if rx.search(f["desc"]):
                    hit = i
                    break
        if hit is not None:
            matched_idx.add(hit)
            found[bug["key"]] = findings[hit]["line"]
    unmatched = len(findings) - len(matched_idx)
    return found, unmatched


def run_model(prompt, model, timeout=240):
    sandbox = tempfile.mkdtemp(prefix="percep.")
    try:
        proc = subprocess.run(
            ["claude", "-p", prompt, "--output-format", "json",
             "--model", model, "--max-turns", "3"],
            cwd=sandbox, capture_output=True, text=True, timeout=timeout,
            stdin=subprocess.DEVNULL)
    except subprocess.TimeoutExpired:
        return {"ok": False, "error": "timeout"}
    finally:
        os.rmdir(sandbox) if not os.listdir(sandbox) else None
    try:
        d = json.loads(proc.stdout)
    except (ValueError, TypeError):
        return {"ok": False, "error": "unparseable", "stderr": proc.stderr[-300:]}
    mu = d.get("modelUsage", {}) or {}
    resolved = sorted(mu.keys())
    fam = EXPECTED_FAMILY.get(model, "")
    return {"ok": not d.get("is_error", False), "subtype": d.get("subtype"),
            "resolved": resolved,
            "safety_switch": bool(resolved) and bool(fam)
            and not any(r.startswith(fam) for r in resolved),
            "num_turns": d.get("num_turns"), "duration_ms": d.get("duration_ms"),
            "cost": d.get("total_cost_usd"), "result": d.get("result") or ""}


def selftest(tasks):
    bad = 0
    for t in tasks:
        perfect = "\n".join("%s:%d — %s" % (b["file"], b["line"], b["desc"])
                            for b in t["seeded"])
        found, unmatched = score(t, parse_findings(perfect))
        ok1 = len(found) == len(t["seeded"]) and unmatched == 0
        found2, _ = score(t, parse_findings(
            "the code looks fine\nno issues found\n%s:1 — nice module docstring"
            % t["file"]))
        ok2 = len(found2) == 0
        print("%s %-16s perfect=%d/%d generic=%d" % (
            "OK " if (ok1 and ok2) else "BAD", t["id"],
            len(found), len(t["seeded"]), len(found2)), file=sys.stderr)
        bad += not (ok1 and ok2)
    if bad:
        sys.exit("%d task(s) failed matcher selftest" % bad)
    print("matcher selftest green on all %d tasks." % len(tasks), file=sys.stderr)


def main():
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--tasks-module", default="perception_tasks")
    ap.add_argument("--models", default="fable,opus,sonnet")
    ap.add_argument("--only", default="")
    ap.add_argument("--out-dir", default="corpus/perception/runs")
    ap.add_argument("--selftest", action="store_true")
    args = ap.parse_args()
    if "corpus/" not in args.out_dir:
        sys.exit("refusing to write outside corpus/ (got %r)" % args.out_dir)

    tasks = importlib.import_module(args.tasks_module).TASKS
    if args.only:
        subs = [s.strip() for s in args.only.split(",")]
        tasks = [t for t in tasks if any(s in t["id"] for s in subs)]

    if args.selftest:
        selftest(tasks)
        return

    models = [m.strip() for m in args.models.split(",") if m.strip()]
    os.makedirs(args.out_dir, exist_ok=True)
    cells = []
    for t in tasks:
        for model in models:
            print("  run %s | %s ..." % (t["id"], model), file=sys.stderr, flush=True)
            agent = run_model(t["prompt"], model)
            findings = parse_findings(agent.get("result", ""))
            found, unmatched = score(t, findings)
            rec = {
                "task": t["id"], "model": model,
                "n_seeded": len(t["seeded"]), "n_found": len(found),
                "found": found,
                "missed": [b["key"] for b in t["seeded"] if b["key"] not in found],
                "n_findings": len(findings), "unmatched": unmatched,
                "agent_ok": agent.get("ok"), "agent_error": agent.get("error"),
                "subtype": agent.get("subtype"),
                "safety_switch": agent.get("safety_switch"),
                "num_turns": agent.get("num_turns"),
                "duration_ms": agent.get("duration_ms"), "cost": agent.get("cost"),
                "resolved": agent.get("resolved"),
                "raw_result": agent.get("result", "")[-2000:],
            }
            bd = os.path.join(args.out_dir, t["id"])
            os.makedirs(bd, exist_ok=True)
            with open(os.path.join(bd, "%s.json" % model), "w", encoding="utf-8") as f:
                json.dump(rec, f, ensure_ascii=False, indent=2)
            print("    -> %d/%d found, %d unmatched (turns=%s)"
                  % (rec["n_found"], rec["n_seeded"], unmatched,
                     rec["num_turns"]), file=sys.stderr)
            cells.append(rec)

    with open(os.path.join(args.out_dir, "summary.jsonl"), "w", encoding="utf-8") as f:
        for c in cells:
            f.write(json.dumps(c, ensure_ascii=False) + "\n")

    agg = defaultdict(lambda: [0, 0, 0])
    for c in cells:
        a = agg[c["model"]]
        a[0] += c["n_found"]; a[1] += c["n_seeded"]; a[2] += c["unmatched"]
    print("\n=== perception recall (objective matcher) ===", file=sys.stderr)
    print("%-8s %10s %10s" % ("model", "recall", "unmatched"), file=sys.stderr)
    for m in sorted(agg):
        a = agg[m]
        print("%-8s %6d/%-3d %10d" % (m, a[0], a[1], a[2]), file=sys.stderr)
    sw = [c["task"] for c in cells if c.get("safety_switch")]
    print("safety switches: %s" % (sw or "none"), file=sys.stderr)


if __name__ == "__main__":
    main()
