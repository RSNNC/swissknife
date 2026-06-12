#!/usr/bin/env python3
"""Direction-B runner: seeded-defect review, objective matcher.

Per cell (task x model x rep): `claude -p` calls (no tools, no MCP,
--max-turns 3 as a guard against tool attempts) with the numbered listing
inline; the final text is parsed as `file:line — description` findings and
scored deterministically against the task's seeded bugs (see
perception_tasks.py). PRIMARY metric: per-bug recall. SECONDARY: unmatched
findings (false-positive proxy), turns, cost.

H2 multi-pass (self-review): with --passes N, pass k>1 re-sends the same
listing plus the findings already emitted (canonical format) and asks for
ADDITIONAL defects only ('none' allowed). Findings accumulate across passes
— a pass-k finding whose (file, line) was already emitted counts as a
repeat, not a new finding — and are re-scored cumulatively after each pass,
giving recall@pass and unmatched@pass. --reps N runs independent
repetitions per cell (run-to-run variance).

`--selftest` exercises the matcher with no model runs: a synthetic perfect
answer must score recall 1.0 on every task, a generic answer 0.0, and a
perfect answer split across 2 passes (with one repeated finding) must merge
to recall 1.0 with the repeat counted and no unmatched.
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


PASS2_SUFFIX = (
    "Do NOT repeat those findings. Report ONLY additional genuine defects "
    "you can verify in the listing, one per line in the same format. "
    "If there are no additional defects, reply exactly: none")


def pass2_prompt(task, prior):
    if prior:
        block = ("A previous review of this same listing reported these "
                 "findings:\n\n%s\n\n"
                 % "\n".join("%s:%d — %s" % (f["file"], f["line"], f["desc"])
                             for f in prior))
    else:
        block = "A previous review of this same listing reported no findings.\n\n"
    return "%s\n\n%s%s" % (task["prompt"], block, PASS2_SUFFIX)


def merge_pass(cum, seen, findings, first_pass):
    """Accumulate one pass's findings into cum. On pass 1 everything enters
    (identical to the original single-pass protocol); on later passes a
    finding whose (file, line) was already emitted is a repeat — dropped and
    counted, so it inflates neither recall nor unmatched. Returns
    (n_new, n_repeats); mutates cum and seen."""
    new = repeats = 0
    for f in findings:
        key = (f["file"], f["line"])
        if not first_pass and key in seen:
            repeats += 1
            continue
        seen.add(key)
        cum.append(f)
        new += 1
    return new, repeats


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
        lines = ["%s:%d — %s" % (b["file"], b["line"], b["desc"])
                 for b in t["seeded"]]
        found, unmatched = score(t, parse_findings("\n".join(lines)))
        ok1 = len(found) == len(t["seeded"]) and unmatched == 0
        found2, _ = score(t, parse_findings(
            "the code looks fine\nno issues found\n%s:1 — nice module docstring"
            % t["file"]))
        ok2 = len(found2) == 0
        # multipass merge: perfect answer split over 2 passes, pass 2 also
        # repeats pass 1's first finding — must merge to full recall, the
        # repeat counted, nothing unmatched.
        cum, seen = [], set()
        half = max(1, len(lines) // 2)
        merge_pass(cum, seen, parse_findings("\n".join(lines[:half])), True)
        _, n_rep = merge_pass(
            cum, seen, parse_findings("\n".join(lines[half:] + lines[:1])), False)
        found3, unm3 = score(t, cum)
        ok3 = len(found3) == len(t["seeded"]) and unm3 == 0 and n_rep == 1
        print("%s %-16s perfect=%d/%d generic=%d merge=%d/%d (rep=%d unm=%d)" % (
            "OK " if (ok1 and ok2 and ok3) else "BAD", t["id"],
            len(found), len(t["seeded"]), len(found2),
            len(found3), len(t["seeded"]), n_rep, unm3), file=sys.stderr)
        bad += not (ok1 and ok2 and ok3)
    if bad:
        sys.exit("%d task(s) failed matcher selftest" % bad)
    print("matcher selftest green on all %d tasks." % len(tasks), file=sys.stderr)


def run_cell(task, model, passes):
    """One (task, model, rep) cell: up to `passes` model calls with
    cumulative re-scoring. Aborts the cell on the first failed call (the
    rep is marked incomplete and excluded from aggregates)."""
    cum, seen, pass_recs = [], set(), []
    for k in range(1, passes + 1):
        prompt = task["prompt"] if k == 1 else pass2_prompt(task, cum)
        agent = run_model(prompt, model)
        pr = {"pass": k, "agent_ok": agent.get("ok"),
              "agent_error": agent.get("error"), "subtype": agent.get("subtype"),
              "safety_switch": agent.get("safety_switch"),
              "resolved": agent.get("resolved"),
              "num_turns": agent.get("num_turns"),
              "duration_ms": agent.get("duration_ms"), "cost": agent.get("cost")}
        if not agent.get("ok"):
            # on is_error the CLI envelope's result holds the error message
            pr["raw_result"] = agent.get("result", "")[-500:]
            pass_recs.append(pr)
            return pass_recs, False
        n_new, n_rep = merge_pass(
            cum, seen, parse_findings(agent.get("result", "")), k == 1)
        found, unmatched = score(task, cum)
        pr.update({
            "n_new_findings": n_new, "n_repeats": n_rep,
            "cum_n_found": len(found), "cum_found": found,
            "cum_missed": [b["key"] for b in task["seeded"]
                           if b["key"] not in found],
            "cum_unmatched": unmatched,
            "raw_result": agent.get("result", "")[-2000:]})
        pass_recs.append(pr)
    return pass_recs, True


def main():
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--tasks-module", default="perception_tasks")
    ap.add_argument("--models", default="fable,opus,sonnet")
    ap.add_argument("--only", default="")
    ap.add_argument("--out-dir", default="corpus/perception/runs")
    ap.add_argument("--passes", type=int, default=1,
                    help="review passes per cell; pass k>1 feeds prior "
                         "findings back and asks for additional defects only")
    ap.add_argument("--reps", type=int, default=1,
                    help="independent repetitions per cell")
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
            for rep in range(1, args.reps + 1):
                print("  run %s | %s | r%d ..." % (t["id"], model, rep),
                      file=sys.stderr, flush=True)
                pass_recs, complete = run_cell(t, model, args.passes)
                rec = {
                    "task": t["id"], "model": model, "rep": rep,
                    "passes_requested": args.passes, "complete": complete,
                    "n_seeded": len(t["seeded"]),
                    "passes": pass_recs,
                }
                if complete:
                    final = pass_recs[-1]
                    rec["n_found"] = final["cum_n_found"]
                    rec["missed"] = final["cum_missed"]
                    rec["unmatched"] = final["cum_unmatched"]
                bd = os.path.join(args.out_dir, t["id"])
                os.makedirs(bd, exist_ok=True)
                fname = ("%s.json" % model
                         if args.passes == 1 and args.reps == 1
                         else "%s-p%d-r%d.json" % (model, args.passes, rep))
                with open(os.path.join(bd, fname), "w", encoding="utf-8") as f:
                    json.dump(rec, f, ensure_ascii=False, indent=2)
                bits = []
                for pr in pass_recs:
                    if not pr.get("agent_ok"):
                        bits.append("p%d ERR:%s" % (pr["pass"],
                                                    pr.get("agent_error")))
                    else:
                        bits.append("p%d %d/%d (+%d new, %d unm, %d rep)" % (
                            pr["pass"], pr["cum_n_found"], rec["n_seeded"],
                            pr["n_new_findings"], pr["cum_unmatched"],
                            pr["n_repeats"]))
                print("    -> %s" % " | ".join(bits), file=sys.stderr)
                cells.append(rec)

    with open(os.path.join(args.out_dir, "summary.jsonl"), "w", encoding="utf-8") as f:
        for c in cells:
            f.write(json.dumps(c, ensure_ascii=False) + "\n")

    agg = defaultdict(lambda: [0, 0, 0, 0])  # found, seeded, unmatched, repeats
    incomplete = []
    for c in cells:
        if not c["complete"]:
            incomplete.append("%s/%s/r%d" % (c["task"], c["model"], c["rep"]))
            continue
        for pr in c["passes"]:
            a = agg[(c["model"], pr["pass"])]
            a[0] += pr["cum_n_found"]; a[1] += c["n_seeded"]
            a[2] += pr["cum_unmatched"]; a[3] += pr["n_repeats"]
    print("\n=== perception recall (objective matcher, cumulative per pass) ===",
          file=sys.stderr)
    print("%-8s %4s %10s %10s %8s" % ("model", "pass", "recall", "unmatched",
                                      "repeats"), file=sys.stderr)
    for m, k in sorted(agg):
        a = agg[(m, k)]
        print("%-8s %4d %6d/%-3d %10d %8d" % (m, k, a[0], a[1], a[2], a[3]),
              file=sys.stderr)
    if incomplete:
        print("INCOMPLETE cells excluded from table: %s"
              % ", ".join(incomplete), file=sys.stderr)
    sw = ["%s/%s/r%d/p%d" % (c["task"], c["model"], c["rep"], pr["pass"])
          for c in cells for pr in c.get("passes", [])
          if pr.get("safety_switch")]
    print("safety switches: %s" % (sw or "none"), file=sys.stderr)


if __name__ == "__main__":
    main()
