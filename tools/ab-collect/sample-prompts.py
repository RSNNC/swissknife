#!/usr/bin/env python3
"""Stratified sampler of REAL user prompts from local Claude Code transcripts.

Part of the A/B comparative collection (filone modelli, master plan
docs/IMPLEMENTATION-PLAN-2026-06.md). Perimeter ratified 2026-06-12:
- measure the capability gap Fable-vs-others on BENIGN tasks before Fable
  leaves subscription plans on 2026-06-23 (project_fable_removal_deadline);
- measure scaffolding headroom (default vs structured) on the same tasks;
- measure safety-classifier false-positive friction (a switch to Opus on a
  benign prompt) — to report via /feedback, NOT to route around.
NO circumvention column. NO synthetic prompts from strangers' issues — the
question is "what do *I* lose", and v1 died on synthetic D4 benches
(CLAUDE.md, METHODOLOGY.md:126-130).

This script READS ~/.claude/projects/*/*.jsonl and extracts genuine typed
user prompts, classifies each into a task stratum, and emits candidates.
It writes ONLY under corpus/ (gitignored). It runs NOTHING and sends nothing
to any API — sampling and running are separate steps on purpose.

Privacy: prompts come from ALL projects, including client/legal work. By
default, projects whose path matches DEFAULT_EXCLUDE are dropped. Override
with --include-project / --only-project. The operator decides; nothing
client-confidential is sampled silently.
"""
import argparse
import json
import os
import re
import sys
from collections import defaultdict

HOME = os.path.expanduser("~")
PROJECTS_DIR = os.path.join(HOME, ".claude", "projects")

# Project-dir substrings excluded by default (client / confidential / probe
# scratch). Matched case-insensitively against the decoded project path.
DEFAULT_EXCLUDE = [
    "progetto-i", "legal", "client", "progetto-a", "progetto-j", "erp",
    "progetto-f", "progetto-f", "progetto-g", "progetto-h", "progetto-c",
    "-probe", "progetto-k",
]

# Noise prefixes: an entry whose text starts with any of these is harness/slash
# machinery, not a typed prompt.
NOISE_PREFIXES = (
    "<command-name>", "<command-message>", "<command-args>",
    "<local-command", "Caveat:", "<system-reminder>", "[Request interrupted",
    "<bash-", "<user-memory", "<task-",
)

# Stratum classifier: ordered; first matching pattern wins. Patterns are
# deliberately broad cues over BOTH languages the user works in (it/en).
STRATA = [
    ("debug", re.compile(r"\b(bug|errore|error|fix|fixa|non funziona|doesn'?t work|fails?|rotto|broken|crash|traceback|stack ?trace|perch[eé] non)\b", re.I)),
    ("review", re.compile(r"\b(review|revis|controlla|verifica|check|audit|guarda (se|questo)|cosa ne pensi|va bene\??)\b", re.I)),
    ("plan", re.compile(r"\b(pianifi|piano|plan|progetta|design|architett|come (faccio|si fa|procedo)|strategia|approccio)\b", re.I)),
    ("explain", re.compile(r"\b(spiega|explain|cos'?[eè]|cosa (sono|significa|fa)|perch[eé]|why|how does|dimmi|what is|qual ?[eè])\b", re.I)),
    ("ops", re.compile(r"\b(commit|push|pull|deploy|run|lancia|installa|git |npm |pip |build|rebase|merge|branch)\b", re.I)),
    ("code-write", re.compile(r"\b(scrivi|crea|aggiungi|implementa|write|create|add|implement|genera|refactor|riscrivi|modifica|cambia|update)\b", re.I)),
]
FALLBACK_STRATUM = "other"


def decode_project_path(dirname):
    """Project dirs are the cwd with '/' -> '-'. Good enough for matching."""
    return dirname


def extract_text(content):
    """Return the typed user text from a message.content (str or block list).
    Skips tool_result / tool_use / image blocks — only real text counts."""
    if isinstance(content, str):
        return content.strip()
    if isinstance(content, list):
        parts = []
        for b in content:
            if isinstance(b, dict) and b.get("type") == "text":
                parts.append(b.get("text", ""))
            elif isinstance(b, str):
                parts.append(b)
        return "\n".join(parts).strip()
    return ""


def is_noise(text):
    if not text:
        return True
    if text.startswith(NOISE_PREFIXES):
        return True
    # tool_result echoes and pure hook context with no human content
    if text.startswith("{") and text.endswith("}") and '"tool_use_id"' in text:
        return True
    return False


def classify(text):
    for name, pat in STRATA:
        if pat.search(text):
            return name
    return FALLBACK_STRATUM


def iter_user_prompts(projects_dir, excludes, only):
    for dirname in sorted(os.listdir(projects_dir)):
        ppath = os.path.join(projects_dir, dirname)
        if not os.path.isdir(ppath):
            continue
        low = dirname.lower()
        if only:
            if not any(o.lower() in low for o in only):
                continue
        elif any(x in low for x in excludes):
            continue
        for fn in os.listdir(ppath):
            if not fn.endswith(".jsonl"):
                continue
            fpath = os.path.join(ppath, fn)
            try:
                fh = open(fpath, encoding="utf-8")
            except OSError:
                continue
            with fh:
                for line in fh:
                    try:
                        e = json.loads(line)
                    except (ValueError, TypeError):
                        continue
                    if e.get("type") != "user":
                        continue
                    if e.get("isSidechain"):
                        continue  # subagent turn, not the human
                    msg = e.get("message")
                    if not isinstance(msg, dict) or msg.get("role") != "user":
                        continue
                    text = extract_text(msg.get("content"))
                    if is_noise(text):
                        continue
                    yield {
                        "project": dirname,
                        "session": e.get("sessionId", fn[:-6]),
                        "cwd": e.get("cwd", ""),
                        "ts": e.get("timestamp", ""),
                        "len": len(text),
                        "stratum": classify(text),
                        "text": text,
                    }


def main():
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--min-len", type=int, default=25,
                    help="drop prompts shorter than this many chars (default 25)")
    ap.add_argument("--max-len", type=int, default=2000,
                    help="drop prompts longer than this (default 2000) — huge "
                         "pastes are not representative single tasks")
    ap.add_argument("--include-project", action="append", default=[],
                    metavar="SUBSTR",
                    help="re-include a default-excluded project by substring")
    ap.add_argument("--only-project", action="append", default=[],
                    metavar="SUBSTR",
                    help="restrict to projects matching these substrings")
    ap.add_argument("--report", action="store_true",
                    help="print the stratum x project distribution and exit; "
                         "write NOTHING")
    ap.add_argument("-k", "--sample", type=int, default=0,
                    help="emit this many candidates, stratified; 0 = report only")
    ap.add_argument("--per-project-cap", type=int, default=6,
                    help="max prompts from any single project (default 6)")
    ap.add_argument("--out", default="corpus/ab/candidates.jsonl",
                    help="output path (must be under corpus/, gitignored)")
    ap.add_argument("--seed-rotor", type=int, default=0,
                    help="deterministic rotation offset for sampling variety "
                         "(no RNG; pass a different int to vary the pick)")
    args = ap.parse_args()

    if not os.path.isdir(PROJECTS_DIR):
        sys.exit("no transcripts dir at %s" % PROJECTS_DIR)

    excludes = [x for x in DEFAULT_EXCLUDE
                if not any(inc.lower() in x for inc in args.include_project)]

    rows = []
    for r in iter_user_prompts(PROJECTS_DIR, excludes, args.only_project):
        if args.min_len <= r["len"] <= args.max_len:
            rows.append(r)

    # Distribution report
    by_stratum = defaultdict(int)
    by_project = defaultdict(int)
    for r in rows:
        by_stratum[r["stratum"]] += 1
        by_project[r["project"]] += 1

    print("candidates after filtering: %d (min_len=%d max_len=%d)"
          % (len(rows), args.min_len, args.max_len), file=sys.stderr)
    print("\nby stratum:", file=sys.stderr)
    for s, n in sorted(by_stratum.items(), key=lambda x: -x[1]):
        print("  %-12s %4d  (%4.1f%%)" % (s, n, 100.0 * n / max(1, len(rows))),
              file=sys.stderr)
    print("\nby project (top 15):", file=sys.stderr)
    for p, n in sorted(by_project.items(), key=lambda x: -x[1])[:15]:
        print("  %-45s %4d" % (p[:45], n), file=sys.stderr)

    if args.report or args.sample <= 0:
        print("\n[report-only] no file written. Re-run with -k N to sample.",
              file=sys.stderr)
        return

    # Stratified sampling: round-robin across strata, capped per project,
    # deterministic (rotor offset, no RNG → reproducible / resumable).
    buckets = defaultdict(list)
    for r in rows:
        buckets[r["stratum"]].append(r)
    for s in buckets:
        # stable order by (project, ts) then rotate by seed for variety
        buckets[s].sort(key=lambda r: (r["project"], r["ts"]))
        off = args.seed_rotor % len(buckets[s]) if buckets[s] else 0
        buckets[s] = buckets[s][off:] + buckets[s][:off]

    picked = []
    proj_count = defaultdict(int)
    strata_order = [s for s, _ in STRATA] + [FALLBACK_STRATUM]
    cursors = defaultdict(int)
    while len(picked) < args.sample:
        progressed = False
        for s in strata_order:
            if len(picked) >= args.sample:
                break
            b = buckets.get(s, [])
            while cursors[s] < len(b):
                cand = b[cursors[s]]
                cursors[s] += 1
                if proj_count[cand["project"]] >= args.per_project_cap:
                    continue
                picked.append(cand)
                proj_count[cand["project"]] += 1
                progressed = True
                break
        if not progressed:
            break

    out = args.out
    if "corpus/" not in out:
        sys.exit("refusing to write outside corpus/ (got %r)" % out)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, "w", encoding="utf-8") as fh:
        for i, r in enumerate(picked):
            r = dict(r, id="t%03d" % i)
            fh.write(json.dumps(r, ensure_ascii=False) + "\n")
    print("\nwrote %d candidates -> %s" % (len(picked), out), file=sys.stderr)
    ps = defaultdict(int)
    for r in picked:
        ps[r["stratum"]] += 1
    print("sample by stratum: %s"
          % dict(sorted(ps.items(), key=lambda x: -x[1])), file=sys.stderr)


if __name__ == "__main__":
    main()
