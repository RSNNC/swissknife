#!/usr/bin/env python3
"""Read the shared design routing table; dispatch remains with the native host."""
import argparse
import json
from pathlib import Path

SOURCE = Path(__file__).resolve().parents[1] / "routing.json"


def load_routing():
    data = json.loads(SOURCE.read_text(encoding="utf-8"))
    if data.get("version") != 1:
        raise ValueError("Unsupported design routing version")
    return data


def profile(runtime):
    try:
        return load_routing()["profiles"][runtime]
    except KeyError:
        raise ValueError(f"Unknown design runtime: {runtime}") from None


def route(runtime, activity, *, escalation_reason=None):
    data = load_routing()
    host = profile(runtime)
    task = next((item for item in data["activities"] if item["id"] == activity), None)
    if task is None:
        raise ValueError(f"Unknown design activity: {activity}")
    if task.get("escalation") and not (escalation_reason or "").strip():
        raise ValueError("Escalation requires the unresolved problem and its evidence")
    result = {"runtime": runtime, "activity": task["id"], "tool": host["tool"],
              "scripts": task.get("scripts", False),
              "delegations": [{"role": role, **host["roles"][role]} for role in task["roles"]]}
    if runtime == "codex":
        for delegation in result["delegations"]:
            delegation["fork_turns"] = "none"
    if task.get("escalation"):
        result["escalation_reason"] = escalation_reason.strip()
    return result


def markdown(runtime):
    host = profile(runtime)
    rows = ["| Attività | Ruolo nativo → modello | Misure e controlli |",
            "|---|---|---|"]
    for task in load_routing()["activities"]:
        delegates = "; ".join(f"`{host['roles'][key]['agent_type']}` → `{host['roles'][key]['model']}`"
                              + (f" (`{host['roles'][key]['effort']}`)" if host["roles"][key].get("effort") else "")
                              for key in task["roles"])
        label = task["label"] + (" (solo escalation motivata)" if task.get("escalation") else "")
        rows.append(f"| {label} | {delegates} | {'Script + giudizio' if task.get('scripts') else 'Giudizio'} |")
    return "\n".join(rows)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--runtime", choices=("codex", "claude"), required=True)
    parser.add_argument("--activity")
    parser.add_argument("--escalation-reason")
    parser.add_argument("--format", choices=("json", "markdown"), default="json")
    args = parser.parse_args()
    try:
        if args.activity:
            print(json.dumps(route(args.runtime, args.activity, escalation_reason=args.escalation_reason),
                             ensure_ascii=False, indent=2))
        elif args.format == "markdown":
            print(markdown(args.runtime))
        else:
            print(json.dumps({"runtime": args.runtime, **profile(args.runtime),
                              "activities": load_routing()["activities"]}, ensure_ascii=False, indent=2))
    except ValueError as error:
        parser.error(str(error))


if __name__ == "__main__":
    main()
