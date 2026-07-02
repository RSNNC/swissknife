#!/usr/bin/env python3
"""Pilot 3 Fase 0 Step 3 — trajectory metrics over native Claude Code session jsonl.

Usage: mine-trajectories.py <group>=<file> [<group>=<file> ...]
Emits one JSON object per session on stdout (jsonl).

Metrics target the Fase-0 questions: verification cadence, error recovery,
stop discipline, replanning, context re-anchoring, thinking cadence.
"""
import json
import re
import sys

OBSERVE = {"Read", "Grep", "Glob", "LS", "WebFetch", "WebSearch", "NotebookRead", "ToolSearch"}
MUTATE = {"Edit", "Write", "MultiEdit", "NotebookEdit"}
PLAN = {"TodoWrite", "Task", "Agent", "EnterPlanMode", "ExitPlanMode", "exit_plan_mode"}

VERIFY_RE = re.compile(
    r"\b(test|tests|vitest|jest|pytest|tsc|typecheck|type-check|lint|eslint|ruff|mypy|"
    r"cargo (?:test|check|clippy)|go (?:test|vet)|pnpm check|npm run check|build)\b"
)


def bash_category(cmd: str) -> str:
    return "bash_verify" if VERIFY_RE.search(cmd or "") else "bash_other"


def parse_session(path: str):
    events = []
    with open(path, encoding="utf-8") as fh:
        for line in fh:
            line = line.strip()
            if not line:
                continue
            try:
                events.append(json.loads(line))
            except json.JSONDecodeError:
                continue

    actions = []  # per tool_use: dict(name, cat, detail, turn, thinking_len, error)
    results = {}  # tool_use_id -> is_error
    read_targets = []  # (action_idx, path) for re-read detection
    n_asst = 0
    n_think_turns = 0
    last_evt_was_thinking = False  # CC writes ~one block per assistant event
    models = set()

    for ev in events:
        etype = ev.get("type")
        if etype == "assistant":
            msg = ev.get("message") or {}
            model = msg.get("model")
            if model:
                models.add(model)
            content = msg.get("content") or []
            if not isinstance(content, list):
                continue
            n_asst += 1
            # NOTE: on-disk transcripts keep thinking blocks with EMPTY content
            # (signature only) — verified 2026-07-02 on both live and HF traces.
            # Only PRESENCE is measurable, never content.
            has_think = any(isinstance(b, dict) and b.get("type") == "thinking" for b in content)
            if has_think:
                n_think_turns += 1
            for b in content:
                if not isinstance(b, dict) or b.get("type") != "tool_use":
                    continue
                name = b.get("name", "?")
                inp = b.get("input") or {}
                if name == "Bash":
                    cat = bash_category(inp.get("command", ""))
                    detail = (inp.get("command") or "")[:120]
                elif name in OBSERVE:
                    cat = "observe"
                    detail = inp.get("file_path") or inp.get("pattern") or ""
                elif name in MUTATE:
                    cat = "mutate"
                    detail = inp.get("file_path") or ""
                elif name in PLAN:
                    cat = "plan"
                    detail = ""
                else:
                    cat = "other"
                    detail = name
                actions.append({
                    "id": b.get("id"), "name": name, "cat": cat, "detail": detail,
                    "turn": n_asst, "preceded_by_thinking": last_evt_was_thinking, "error": False,
                })
                if name == "Read" and inp.get("file_path"):
                    read_targets.append((len(actions) - 1, inp["file_path"]))
            last_evt_was_thinking = has_think
        elif etype == "user":
            msg = ev.get("message") or {}
            content = msg.get("content")
            if isinstance(content, list):
                for b in content:
                    if isinstance(b, dict) and b.get("type") == "tool_result":
                        results[b.get("tool_use_id")] = bool(b.get("is_error"))

    for a in actions:
        a["error"] = results.get(a["id"], False)

    if not actions:
        return {"path": path, "n_actions": 0, "n_asst_turns": n_asst, "models": sorted(models)}

    n = len(actions)
    cats = [a["cat"] for a in actions]
    verify_idx = [i for i, c in enumerate(cats) if c == "bash_verify"]
    mutate_idx = [i for i, c in enumerate(cats) if c == "mutate"]

    # unverified-mutation streaks: count mutations between consecutive verifies
    streaks, cur = [], 0
    for c in cats:
        if c == "mutate":
            cur += 1
        elif c == "bash_verify":
            streaks.append(cur)
            cur = 0
    trailing_mutations = cur  # mutations after the last verify

    # error recovery: category of next action after each errored action
    err_next, err_reread = [], 0
    seen_reads = set()
    read_by_idx = dict(read_targets)
    for i, a in enumerate(actions):
        if a["name"] == "Read" and i in read_by_idx:
            if read_by_idx[i] in seen_reads and i > 0 and actions[i - 1]["error"]:
                err_reread += 1
            seen_reads.add(read_by_idx[i])
        if a["error"] and i + 1 < n:
            nxt = actions[i + 1]
            if nxt["name"] == a["name"] and nxt["detail"][:60] == a["detail"][:60]:
                err_next.append("retry_same")
            elif nxt["cat"] == "observe":
                err_next.append("observe")
            elif nxt["cat"] == "mutate":
                err_next.append("mutate")
            else:
                err_next.append(nxt["cat"])

    n_err = sum(1 for a in actions if a["error"])
    last3 = cats[-3:]

    return {
        "path": path,
        "models": sorted(models),
        "n_asst_turns": n_asst,
        "n_actions": n,
        "cat_counts": {c: cats.count(c) for c in sorted(set(cats))},
        "n_verify": len(verify_idx),
        "verify_per_10_actions": round(10 * len(verify_idx) / n, 2),
        "first_verify_pos": round(verify_idx[0] / n, 3) if verify_idx else None,
        "mutations_total": len(mutate_idx),
        "mutation_streaks_between_verifies": streaks,
        "max_unverified_mutation_streak": max(streaks + [trailing_mutations]) if (streaks or trailing_mutations) else 0,
        "trailing_mutations_after_last_verify": trailing_mutations if verify_idx else len(mutate_idx),
        "ends_with_verify_in_last3": "bash_verify" in last3,
        "last3_cats": last3,
        "n_errors": n_err,
        "error_rate": round(n_err / n, 3),
        "error_next_action": {c: err_next.count(c) for c in sorted(set(err_next))},
        "reread_after_error": err_reread,
        "think_turn_frac": round(n_think_turns / n_asst, 3) if n_asst else None,
        "think_before_action_frac": round(
            sum(1 for a in actions if a["preceded_by_thinking"]) / n, 3),
        "n_plan_actions": cats.count("plan"),
    }


def main():
    for arg in sys.argv[1:]:
        group, _, path = arg.partition("=")
        rec = parse_session(path)
        rec["group"] = group
        print(json.dumps(rec))


if __name__ == "__main__":
    main()
