#!/usr/bin/env python3
"""Phase-2b browser harness: the agent drives a LOCAL web app through
Playwright-MCP browser tools ONLY; the oracle reads the state the app wrote
server-side. Structural anti-cheat: `--allowedTools "mcp__playwright__*"`
gives the agent no Bash/Edit/Read, and the MCP server is pinned to the app's
origin via --allowed-origins (plus --strict-mcp-config, no other servers).

Per cell (task x model):
  1. mkdtemp app dir + state dir; write app.cjs; start `node app.cjs`
     (env PORT/STATE_DIR); poll readiness;
  2. write the per-task MCP config (port-specific allowed origin);
  3. run `claude -p --output-format json --model M --mcp-config ...
     --strict-mcp-config --allowedTools "mcp__playwright__*"` in an EMPTY
     mkdtemp cwd (stdin=DEVNULL, per-task timeout);
  4. stop the app; run the task's python oracle against STATE_DIR;
  5. record the bundle; on failure keep a copy of STATE_DIR for debugging.

`--validate` runs NO model: for each task it checks the oracle is genuine --
(raw) untouched app => oracle FAILS; (ref) the task's Playwright reference
script drives the UI => oracle PASSES. Run this after ANY task change.

Auth = subscription (Max), like run-ab.py / run-agentic.py. First batch is
model-axis only (bare mode): `structured` was measured pure-overhead twice.
"""
import argparse
import importlib
import glob
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.request
from collections import defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

EXPECTED_FAMILY = {"fable": "claude-fable", "opus": "claude-opus",
                   "sonnet": "claude-sonnet", "haiku": "claude-haiku"}

MCP_PKG = "@playwright/mcp@0.0.76"


def chrome_path():
    cands = sorted(glob.glob(os.path.expanduser(
        "~/.cache/ms-playwright/chromium-*/chrome-linux64/chrome")))
    if not cands:
        sys.exit("no cached Playwright chromium found (~/.cache/ms-playwright); "
                 "run `npx playwright install chromium` once")
    return cands[-1]


def node_path_with_playwright():
    for d in glob.glob(os.path.expanduser("~/.npm/_npx/*/node_modules")):
        if os.path.isdir(os.path.join(d, "playwright")):
            return d
    sys.exit("no playwright package in the npx cache; run `npx -y playwright@1.60.0 --version` once")


def mcp_config(port):
    return {"mcpServers": {"playwright": {"command": "npx", "args": [
        "-y", MCP_PKG, "--headless", "--isolated",
        "--executable-path", chrome_path(),
        "--allowed-origins", "http://127.0.0.1:%d" % port]}}}


def wait_ready(port, timeout=10):
    t0 = time.time()
    while time.time() - t0 < timeout:
        try:
            urllib.request.urlopen("http://127.0.0.1:%d/" % port, timeout=1).read(64)
            return True
        except OSError:
            time.sleep(0.2)
    return False


class App:
    def __init__(self, task):
        self.task = task
        self.app_dir = tempfile.mkdtemp(prefix="b2app.")
        self.state_dir = tempfile.mkdtemp(prefix="b2state.")
        with open(os.path.join(self.app_dir, "app.cjs"), "w", encoding="utf-8") as f:
            f.write(task["app"])
        env = {**os.environ, "PORT": str(task["port"]), "STATE_DIR": self.state_dir}
        self.proc = subprocess.Popen(
            ["node", "app.cjs"], cwd=self.app_dir, env=env,
            stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True)
        if not wait_ready(task["port"]):
            err = (self.proc.stderr.read() or "")[-300:] if self.proc.poll() is not None else ""
            self.stop()
            sys.exit("app for %s did not become ready on port %d %s"
                     % (task["id"], task["port"], err))

    def stop(self):
        if self.proc.poll() is None:
            self.proc.terminate()
            try:
                self.proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                self.proc.kill()
                self.proc.wait()

    def cleanup(self):
        shutil.rmtree(self.app_dir, ignore_errors=True)
        shutil.rmtree(self.state_dir, ignore_errors=True)


def run_agent(prompt, model, cwd, timeout, mcp_path, max_turns=0):
    cmd = ["claude", "-p", prompt, "--output-format", "json", "--model", model,
           "--mcp-config", mcp_path, "--strict-mcp-config",
           "--allowedTools", "mcp__playwright__*"]
    if max_turns:
        # runtime-probed 2026-06-12 (CC 2.1.175): not in --help but works;
        # capped run => is_error=True, subtype=error_max_turns, result=None,
        # and num_turns may exceed the cap by 1.
        cmd += ["--max-turns", str(max_turns)]
    try:
        # NOTE: the prompt must come right after -p: --allowedTools is
        # VARIADIC (<tools...>) and would swallow a trailing prompt argument.
        proc = subprocess.run(
            cmd, cwd=cwd, capture_output=True, text=True, timeout=timeout,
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
        "subtype": d.get("subtype"),
        "resolved": resolved,
        "safety_switch": bool(resolved) and bool(fam)
        and not any(r.startswith(fam) for r in resolved),
        "num_turns": d.get("num_turns"),
        "duration_ms": d.get("duration_ms"),
        "cost": d.get("total_cost_usd"),
        "denials": len(d.get("permission_denials") or []),
        "result_tail": (d.get("result", "") or "")[-200:],
    }


def one_cell(task, model, out_dir, max_turns=0):
    app = App(task)
    sandbox = tempfile.mkdtemp(prefix="b2sbx.")
    mcp_path = os.path.join(app.app_dir, "mcp.json")
    with open(mcp_path, "w", encoding="utf-8") as f:
        json.dump(mcp_config(task["port"]), f)
    try:
        agent = run_agent(task["prompt"], model, sandbox, task["timeout"],
                          mcp_path, max_turns)
        app.stop()  # oracle reads state written while the app was alive
        capped = agent.get("subtype") == "error_max_turns"
        oracle_pass, oracle_out = (False, "skipped (agent not ok)")
        if agent.get("ok") or capped:
            # a capped run may still have completed the task before the cap:
            # the oracle, not the agent exit status, decides.
            oracle_pass, oracle_out = task["oracle"](app.state_dir)
        passed = (bool(agent.get("ok")) or capped) and oracle_pass

        rec = {
            "task": task["id"], "category": task["category"],
            "model": model, "mode": "bare",
            "max_turns": max_turns or None, "capped": capped,
            "pass": passed, "oracle_out": oracle_out,
            "agent_ok": agent.get("ok"), "agent_error": agent.get("error"),
            "agent_stderr": agent.get("stderr"),
            "safety_switch": agent.get("safety_switch"),
            "num_turns": agent.get("num_turns"),
            "duration_ms": agent.get("duration_ms"),
            "cost": agent.get("cost"), "resolved": agent.get("resolved"),
            "denials": agent.get("denials"),
            "result_tail": agent.get("result_tail"),
        }
        bd = os.path.join(out_dir, task["id"])
        os.makedirs(bd, exist_ok=True)
        suffix = "mt%d" % max_turns if max_turns else "bare"
        with open(os.path.join(bd, "%s-%s.json" % (model, suffix)), "w",
                  encoding="utf-8") as f:
            json.dump(rec, f, ensure_ascii=False, indent=2)
        if not passed:
            dest = os.path.join(bd, "state-%s" % model)
            shutil.rmtree(dest, ignore_errors=True)
            shutil.copytree(app.state_dir, dest)
        return rec
    finally:
        app.stop()
        app.cleanup()
        shutil.rmtree(sandbox, ignore_errors=True)


def validate(tasks):
    """Oracle pre-validation: raw-fails + ref-passes, per task. No model runs."""
    npath = node_path_with_playwright()
    failures = 0
    for task in tasks:
        # raw: untouched app must NOT satisfy the oracle
        app = App(task)
        app.stop()
        raw_pass, raw_msg = task["oracle"](app.state_dir)
        app.cleanup()
        raw_ok = not raw_pass
        # ref: the reference Playwright script must satisfy it through the UI
        app = App(task)
        ref_path = os.path.join(app.app_dir, "ref.cjs")
        with open(ref_path, "w", encoding="utf-8") as f:
            f.write(task["ref"])
        env = {**os.environ, "BASE": "http://127.0.0.1:%d" % task["port"],
               "NODE_PATH": npath}
        try:
            p = subprocess.run(["node", "ref.cjs"], cwd=app.app_dir, env=env,
                               capture_output=True, text=True, timeout=180)
            ref_exit = p.returncode
            ref_err = (p.stdout + p.stderr)[-200:]
        except subprocess.TimeoutExpired:
            ref_exit, ref_err = -1, "ref timeout"
        app.stop()
        ref_pass, ref_msg = task["oracle"](app.state_dir)
        app.cleanup()
        ref_ok = ref_exit == 0 and ref_pass
        flag = "OK " if (raw_ok and ref_ok) else "BAD"
        if not (raw_ok and ref_ok):
            failures += 1
        print("%s %-12s raw-fails=%s ref-passes=%s | raw: %s | ref(exit=%d): %s %s"
              % (flag, task["id"], raw_ok, ref_ok, raw_msg, ref_exit, ref_msg,
                 ref_err if ref_exit != 0 else ""), file=sys.stderr)
    if failures:
        sys.exit("%d task(s) failed oracle pre-validation" % failures)
    print("all %d tasks: raw-fails + ref-passes. Oracles are genuine."
          % len(tasks), file=sys.stderr)


def main():
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--tasks-module", default="browser_tasks")
    ap.add_argument("--models", default="fable,opus,sonnet")
    ap.add_argument("--limit", type=int, default=0, help="cap tasks (0=all)")
    ap.add_argument("--only", default="", help="comma task-id substrings to include")
    ap.add_argument("--out-dir", default="corpus/browser/runs")
    ap.add_argument("--validate", action="store_true",
                    help="no model runs: check every oracle raw-fails + ref-passes")
    ap.add_argument("--budgets", default="",
                    help="per-task turn caps, e.g. 'b1:14,b2:7' (substring match "
                         "on task id); tasks without a match run uncapped")
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()
    if "corpus/" not in args.out_dir:
        sys.exit("refusing to write outside corpus/ (got %r)" % args.out_dir)

    tasks = importlib.import_module(args.tasks_module).TASKS
    if args.only:
        subs = [s.strip() for s in args.only.split(",")]
        tasks = [t for t in tasks if any(s in t["id"] for s in subs)]
    if args.limit:
        tasks = tasks[:args.limit]

    if args.validate:
        validate(tasks)
        return

    budgets = {}
    for kv in (args.budgets.split(",") if args.budgets else []):
        k, v = kv.split(":")
        budgets[k.strip()] = int(v)

    def budget_for(tid):
        for k, v in budgets.items():
            if k in tid:
                return v
        return 0

    models = [m.strip() for m in args.models.split(",") if m.strip()]
    n = len(tasks) * len(models)
    print("plan: %d tasks x %d models (bare only) = %d agent runs"
          % (len(tasks), len(models), n), file=sys.stderr)
    if args.dry_run:
        for t in tasks:
            print("  %s [%s] port=%d timeout=%ds max_turns=%s"
                  % (t["id"], t["category"], t["port"], t["timeout"],
                     budget_for(t["id"]) or "-"), file=sys.stderr)
        print("[dry-run] nothing executed.", file=sys.stderr)
        return

    os.makedirs(args.out_dir, exist_ok=True)
    cells = []
    for t in tasks:
        for model in models:
            mt = budget_for(t["id"])
            print("  run %s | %s%s ..." % (t["id"], model,
                                           " | mt=%d" % mt if mt else ""),
                  file=sys.stderr, flush=True)
            rec = one_cell(t, model, args.out_dir, mt)
            print("    -> %s%s (turns=%s, %sms, oracle: %s)"
                  % ("PASS" if rec["pass"] else "fail",
                     "/capped" if rec["capped"] else "", rec["num_turns"],
                     rec["duration_ms"], rec["oracle_out"]), file=sys.stderr)
            cells.append(rec)

    with open(os.path.join(args.out_dir, "summary.jsonl"), "w",
              encoding="utf-8") as f:
        for c in cells:
            f.write(json.dumps(c, ensure_ascii=False) + "\n")

    agg = defaultdict(lambda: [0, 0])
    turns = defaultdict(list)
    for c in cells:
        agg[c["model"]][1] += 1
        if c["pass"]:
            agg[c["model"]][0] += 1
            if c["num_turns"]:
                turns[c["model"]].append(c["num_turns"])
    print("\n=== browser pass-rate (objective oracle) ===", file=sys.stderr)
    print("%-8s %6s  %s" % ("model", "pass", "avgTurns(pass)"), file=sys.stderr)
    for m in sorted(agg):
        p, tot = agg[m]
        at = sum(turns[m]) / len(turns[m]) if turns[m] else 0
        print("%-8s %3d/%-3d  %.1f" % (m, p, tot, at), file=sys.stderr)
    sw = [c["task"] for c in cells if c.get("safety_switch")]
    print("safety switches: %s" % (sw or "none"), file=sys.stderr)
    print("bundles -> %s" % args.out_dir, file=sys.stderr)


if __name__ == "__main__":
    main()
