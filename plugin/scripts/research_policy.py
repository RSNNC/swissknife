#!/usr/bin/env python3
"""Mandatory research delegation and scoped model protection. No telemetry."""
import argparse
import json
import os
import sys
from prompt_signals import classify_prompt, design_context, explanation_context, DESIGN_SKILL

CLAUDE_ROLE = "vibe-next:research"
CODEX_ROLE = "vibe_research"


def resolve_runtime(requested):
    """Prefer an explicit launcher choice, then the host's plugin identity."""
    if requested != "auto":
        return requested
    # Codex sets PLUGIN_ROOT AND the CLAUDE_PLUGIN_ROOT compatibility alias.
    # Testing only the latter misidentifies a Codex plugin as Claude Code.
    if os.environ.get("PLUGIN_ROOT"):
        return "codex"
    if os.environ.get("CLAUDE_PLUGIN_ROOT"):
        return "claude"
    # Supports direct invocation from Codex outside a plugin hook. Plugin
    # identity takes precedence over thread variables inherited from a parent.
    if os.environ.get("CODEX_THREAD_ID"):
        return "codex"
    raise ValueError("Cannot identify hook host; pass --runtime claude or --runtime codex.")


def routing_context(runtime):
    role = CLAUDE_ROLE if runtime == "claude" else CODEX_ROLE
    family = "Haiku" if runtime == "claude" else "Luna"
    return (
        "[vibe-next routing] Main conversation: requested information research, "
        f"including research inside a larger task, MUST delegate to '{role}' on latest "
        f"{family}. Broad/worldwide research needs distinct queries across multiple "
        "workers of that same role. Wait for evidence; keep judgment here. If unavailable, "
        "report it; never substitute another model. Recognize requests beyond the local "
        "hook's phrase list. For unmatched clarification requests, use vibe-explain to "
        "teach the previous reply's concepts. Quotes, negations and notifications are "
        f"not requests. Inside '{role}', collect evidence directly; do not spawn agents. "
        "For work on anything people see or touch (UI, UX, layout, components, motion, visual QA, "
        f"design systems) that the local signals miss, use the '{DESIGN_SKILL}' skill."
    )


def prompt_context(data, runtime):
    if not real_prompt(data) or data.get("agent_type"):
        return None
    signals = classify_prompt(data["prompt"])
    parts = []
    if signals["research"]:
        role = CLAUDE_ROLE if runtime == "claude" else CODEX_ROLE
        family = "Haiku" if runtime == "claude" else "Luna"
        parts.append(
            "[vibe-next research: matched] This turn requests information research. "
            f"You MUST delegate source gathering to '{role}' on latest {family}, "
            "including any research step inside a larger task. Every research worker "
            "uses that role/model. Wait for evidence before answering. If the role or "
            "model is unavailable, report it instead of doing the research inline. "
            "Require page extraction and an accounted-for inventory for every unique "
            "search-result URL; summaries and snippet checks alone are insufficient. "
            "Give workers distinct queries and share already-extracted URLs to avoid "
            "duplicate reads without dropping URL coverage. "
            f"If you are already '{role}', gather directly without spawning agents."
        )
        if signals["wide"]:
            parts.append(
                "[vibe-next research scope: broad] Main conversation only: split the topic into at least three "
                "distinct research briefs with different search queries, unless the user "
                "specified another count. Cover the requested geographic scope and "
                "independent sources. Assign each brief to a separate instance of the "
                "research role; parallelize independent work within runtime limits, "
                "queuing remaining briefs if needed. Do not merely repeat one query. "
                "Combine findings, contradictions, gaps and per-URL inventories after all briefs return. "
                "Research workers cover their assigned brief directly and never fan out."
            )
    if signals["explanation"]:
        parts.append(explanation_context())
    if signals["design"]:
        parts.append(design_context(runtime))
    return "\n\n".join(parts) or None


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
    if event == "session":
        if not data.get("agent_type"):
            return output("SessionStart", additionalContext=routing_context(runtime))
        return None
    if event == "prompt":
        context = prompt_context(data, runtime)
        if context:
            return output("UserPromptSubmit", additionalContext=context)
        return None

    if runtime != "claude":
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
    parser.add_argument("--runtime", choices=["auto", "claude", "codex"], default="auto")
    parser.add_argument("--event", choices=["session", "prompt", "tool"], required=True)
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
    try:
        runtime = resolve_runtime(options.runtime)
    except ValueError as error:
        print(f"vibe-next: {error}", file=sys.stderr)
        return 2
    result = handle(data, runtime, options.event)
    if result is not None:
        print(json.dumps(result))
    return 0


if __name__ == "__main__":
    sys.exit(main())
