#!/usr/bin/env python3
"""Mandatory research delegation and scoped model protection. No telemetry."""
import argparse
import json
import os
import sys

CLAUDE_ROLE = "vibe-next:research"
CODEX_ROLE = "vibe_research"


def routing_context(runtime):
    role = CLAUDE_ROLE if runtime == "claude" else CODEX_ROLE
    family = "Haiku" if runtime == "claude" else "Luna"
    return (
        "[vibe-next research] Coordinator rule, for the main conversation only: "
        f"when the user requests information research anywhere "
        f"in their prompt, including a research step inside a larger task, you MUST "
        f"delegate the information gathering to '{role}' on latest {family}. "
        "Do not perform that research inline or use a different agent/model for it. "
        "Recognize the actual request in any wording or language; quoted examples, "
        "negated requests and task notifications are not new research requests. "
        "For parallel research, give independent questions to separate instances "
        "of that same role; every researcher uses the same model policy. Wait for "
        "their evidence before drawing conclusions. Keep judgment and the final "
        "answer in the main conversation. If more sources are needed, delegate "
        "again. If the role or latest model is unavailable, report that rather "
        "than silently substituting another model. "
        f"If you are already the '{role}' research worker, this delegation is "
        "already satisfied: gather the sources yourself and do not spawn agents."
    )


def output(event, **fields):
    return {"hookSpecificOutput": {"hookEventName": event, **fields}}


def deny(reason):
    return output("PreToolUse", permissionDecision="deny", permissionDecisionReason=reason)


def real_prompt(data):
    if data.get("isMeta") or data.get("isSidechain"):
        return False
    prompt = data.get("prompt")
    if not isinstance(prompt, str) or not prompt.strip():
        return False
    return not prompt.lstrip().startswith((
        "<task-notification", "<task-notifications", "<system-reminder",
        "This session is being continued",
    ))


def handle(data, runtime, event):
    if event == "prompt":
        if real_prompt(data):
            return output("UserPromptSubmit", additionalContext=routing_context(runtime))
        return None

    tool = data.get("tool_name")
    args = data.get("tool_input")
    if runtime == "claude" and tool in {"WebSearch", "WebFetch"}:
        if data.get("agent_type") != CLAUDE_ROLE:
            return deny(f"Delegate this research to {CLAUDE_ROLE} on latest Haiku.")
        return None
    if tool not in {"Agent", "Task", "spawn_agent"} or not isinstance(args, dict):
        return None
    role = args.get("subagent_type") if runtime == "claude" else args.get("agent_type")
    if role != (CLAUDE_ROLE if runtime == "claude" else CODEX_ROLE):
        return None
    # Family overrides can turn an apparent Haiku alias into another model.
    # Latest is maintained by launching the current CLI, not a historical ID.
    if any(os.environ.get(key) for key in (
        "ANTHROPIC_DEFAULT_HAIKU_MODEL", "CLAUDE_CODE_SUBAGENT_MODEL",
        "CLAUDE_CODE_USE_BEDROCK", "CLAUDE_CODE_USE_VERTEX", "CLAUDE_CODE_USE_FOUNDRY",
        "ANTHROPIC_BASE_URL",
    )):
        return deny("Research requires the current native Haiku alias on Anthropic. "
                    "Remove model/provider overrides or configure an explicit latest integration.")
    model = "haiku"
    if args.get("model") == model:
        return None
    updated = dict(args)
    updated["model"] = model
    return output("PreToolUse", permissionDecision="allow", updatedInput=updated)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--runtime", choices=["claude"], required=True)
    parser.add_argument("--event", choices=["prompt", "tool"], required=True)
    options = parser.parse_args()
    try:
        data = json.load(sys.stdin)
        if not isinstance(data, dict):
            raise ValueError("Expected an object")
    except (ValueError, TypeError):
        if options.event == "tool":
            print("vibe-next: invalid research hook input", file=sys.stderr)
            return 2
        return 0
    result = handle(data, options.runtime, options.event)
    if result is not None:
        print(json.dumps(result))
    return 0


if __name__ == "__main__":
    sys.exit(main())
