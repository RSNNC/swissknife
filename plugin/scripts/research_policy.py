#!/usr/bin/env python3
"""Mandatory research delegation and scoped model protection. No telemetry."""
import argparse
import json
import os
import re
import sys
from pathlib import Path
from prompt_signals import classify_prompt, design_context, explanation_context, DESIGN_SKILL

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "skills" / DESIGN_SKILL / "scripts"))
from instradamento import profile

CLAUDE_ROLE = "swissknife:research"
CODEX_ROLE = "swissknife_research"


def research_role(runtime):
    # lumo-cli names plugin agents as Claude Code does: <plugin>:<name>.
    return CODEX_ROLE if runtime == "codex" else CLAUDE_ROLE


def research_model(runtime):
    if runtime == "lumo":
        # No Lumo model is chosen before the benchmarks (brianidavide/lumo-cli#34).
        return "the model lumo-cli maps for it (agentModels)"
    return "latest " + ("Luna" if runtime == "codex" else "Haiku")


def lumo_context(runtime):
    if runtime != "lumo":
        return ""
    return (" [swissknife lumo] Web search runs through Lumo's own web_search and web_extract tools: "
            "outside the research role, do not call them for source gathering. Every worker spends Lumo "
            "messages at every turn: use the fewest research workers that still give distinct queries.")


def fresh_context(runtime):
    if runtime == "codex":
        return (' For new workers pass fork_turns: "none" when spawn_agent exposes it. '
                'Provide a self-contained brief and use the model configured for the role.')
    return ""


def design_routing_context(runtime):
    roles = profile("claude" if runtime == "lumo" else runtime)["roles"]
    assignments = "; ".join(f"{key}: '{roles[key]['agent_type']}' ({roles[key]['model']})"
                            for key in ("visual", "direction", "judge", "build", "review"))
    if runtime == "lumo":
        assignments += " (Claude aliases, mapped to Lumo models by lumo-cli agentModels)"
    return (
        "[swissknife design execution] When design-system-generator applies, source gathering stays "
        "with the research role; delegate visual visits/analysis, the idea, its rendered direction and "
        "the look of the full page in the chosen one, their judgment against the references, "
        "completion/build and scoped escalation "
        f"through the native host roles: {assignments}. Read the skill's references/esecuzione.md "
        "and only this host's table before assigning activities. The judge never judges work it made; "
        "the owner decides on the rendered direction shown with its design-system catalog, and what the owner chose stays the term "
        "of comparison. Review is only for an evidenced "
        "unresolved problem, not a routine stage. Use Chrome MCP or an equivalent interactive browser "
        "first for site visits; a blocked fetch is not a visit. Try the product the same way, with each "
        "device's input (mouse and keyboard at computer sizes, touch at phone sizes); measure every movement "
        "with movimento-visibile.mjs next to the references' measures, since still frames hide the real "
        "speed, and close a new or corrected movement only after the owner has watched its video. "
        "Report unavailable roles/models/tools "
        "without silent substitution. Workers perform their brief directly and never spawn agents."
        + fresh_context(runtime)
    )


def resolve_runtime(requested):
    """Prefer an explicit launcher choice, then the host's plugin identity."""
    if requested != "auto":
        return requested
    # lumo-cli sets LUMO_CLI AND CLAUDE_PLUGIN_ROOT, which its plugins use in paths.
    if os.environ.get("LUMO_CLI"):
        return "lumo"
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
    raise ValueError("Cannot identify hook host; pass --runtime claude, codex or lumo.")


def routing_context(runtime):
    role = research_role(runtime)
    return (
        "[swissknife routing] Main conversation: source gathering for requested information research, "
        f"including research inside a larger task, MUST delegate to '{role}' on "
        f"{research_model(runtime)}. Broad/worldwide research needs distinct queries across multiple "
        "workers of that same role. Wait for evidence; keep judgment here. If unavailable, "
        "report it; never substitute another model. Recognize requests beyond the local "
        "hook's phrase list. For unmatched clarification requests, use swissknife-explain to "
        "teach the previous reply's concepts. Quotes, negations and notifications are "
        f"not requests. Inside '{role}', collect evidence directly; do not spawn agents. "
        "For work on anything people see or touch (UI, UX, layout, components, motion, visual QA, "
        f"design systems) that the local signals miss, use the '{DESIGN_SKILL}' skill. "
        + design_routing_context(runtime) + lumo_context(runtime)
    )


def prompt_context(data, runtime):
    if not real_prompt(data) or data.get("agent_type"):
        return None
    signals = classify_prompt(data["prompt"])
    parts = []
    if signals["research"]:
        role = research_role(runtime)
        parts.append(
            "[swissknife research: matched] This turn requests information research. "
            f"You MUST delegate source gathering to '{role}' on {research_model(runtime)}, "
            "including source gathering inside a larger task. Every source-gathering worker "
            "uses that role/model. Wait for evidence before answering. If the role or "
            "model is unavailable, report it instead of doing the research inline. "
            "Require page extraction and an accounted-for inventory for every unique "
            "search-result URL; summaries and snippet checks alone are insufficient. "
            "Give workers distinct queries and share already-extracted URLs to avoid "
            "duplicate reads without dropping URL coverage. "
            f"If you are already '{role}', gather directly without spawning agents."
            + (fresh_context(runtime) if not signals["design"] else "") + lumo_context(runtime)
        )
        if signals["wide"]:
            parts.append(
                "[swissknife research scope: broad] Main conversation only: split the topic into at least three "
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
        parts.append(design_routing_context(runtime))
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


def provider_overrides(alias):
    """Whether the environment turns a Claude family alias into some other model."""
    return any(os.environ.get(key) for key in (
        f"ANTHROPIC_DEFAULT_{alias.upper()}_MODEL", "CLAUDE_CODE_SUBAGENT_MODEL",
        "CLAUDE_CODE_USE_BEDROCK", "CLAUDE_CODE_USE_VERTEX", "CLAUDE_CODE_USE_FOUNDRY",
        "ANTHROPIC_BASE_URL",
    ))


def codex_session_model(data, args):
    """Writer and editor in Codex: the family of the session's model, in its newest version."""
    family = re.match(r"gpt-[\d.]+-([a-z]+)", str(data.get("model")))
    if args.get("agent_type") not in ("swissknife_writer", "swissknife_editor") or family is None:
        return None
    from codex_roles import cached_catalog, codex_home
    from research_models import latest_model
    try:
        return latest_model(cached_catalog(codex_home()) or [], family[1])
    except RuntimeError:
        return None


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

    tool = data.get("tool_name")
    args = data.get("tool_input")
    # Codex flattens the namespace into the name: collaboration + spawn_agent.
    if runtime == "codex" and str(tool).endswith("spawn_agent") and isinstance(args, dict):
        model = codex_session_model(data, args)
        if model and args.get("model") != model:
            # Codex applies a rewrite only together with an explicit allow.
            return output("PreToolUse", permissionDecision="allow", updatedInput={**args, "model": model})
    if runtime != "claude":
        return None

    if runtime == "claude" and tool in {"WebSearch", "WebFetch"}:
        if data.get("agent_type") != CLAUDE_ROLE:
            return deny(f"Delegate this research to {CLAUDE_ROLE} on latest Haiku.")
        return None
    if tool not in {"Agent", "Task", "spawn_agent"} or not isinstance(args, dict):
        return None
    role = args.get("subagent_type")
    assignment = next((entry for entry in profile("claude")["roles"].values()
                       if entry["agent_type"] == role), None)
    if assignment is None:
        return None
    model = assignment["model"]
    # Family overrides can turn an approved alias into another model.
    # Latest is maintained by launching the current CLI, not a historical ID.
    if provider_overrides(model):
        return deny(f"{role} requires the native {model} alias on Anthropic from the routing table. "
                    "Remove model/provider overrides or configure an explicit integration.")
    updated = {**args, "model": model}
    if assignment["source"] != "research":
        # An alias passed here takes the session's own version when the family is the same. The role's
        # definition says <alias>[1m], which this parameter refuses and which is always the newest.
        del updated["model"]
    if updated == args:
        return None
    # Change only dispatch arguments. Leave normal permission checks to the host.
    return output("PreToolUse", updatedInput=updated)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--runtime", choices=["auto", "claude", "codex", "lumo"], default="auto")
    parser.add_argument("--event", choices=["session", "prompt", "tool"], required=True)
    options = parser.parse_args()
    try:
        data = json.load(sys.stdin)
        if not isinstance(data, dict):
            raise ValueError("Expected an object")
    except (ValueError, TypeError):
        if options.event == "tool":
            print("swissknife: invalid research hook input", file=sys.stderr)
            return 2
        return 0
    try:
        runtime = resolve_runtime(options.runtime)
    except ValueError as error:
        print(f"swissknife: {error}", file=sys.stderr)
        return 2
    result = handle(data, runtime, options.event)
    if options.event == "session" and runtime == "codex" and result is not None and os.environ.get("PLUGIN_ROOT"):
        try:
            from codex_roles import refresh
            report = refresh(data.get("cwd"))
        except Exception as error:  # the routing rules must reach the session anyway
            report = (f"[swissknife roles] Role preparation failed: {error}",
                      f"Swissknife could not prepare its Codex roles: {error}")
        if report:
            result["hookSpecificOutput"]["additionalContext"] += "\n\n" + report[0]
            result["systemMessage"] = report[1]
    if result is not None:
        print(json.dumps(result))
    return 0


if __name__ == "__main__":
    sys.exit(main())
