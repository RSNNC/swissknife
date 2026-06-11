#!/usr/bin/env bash
# vibe-next / model-router-enforce.sh
#
# PreToolUse hook for MODEL-ROUTER (Pezzo 1, v0.16.0) — the plugin's first
# ACTUATOR: every previous component observes/flags; this one mechanically
# rewrites a tool call. Ratified 2026-06-11 after the 8-probe runtime
# characterization of subagent model routing (memory
# reference_model_selection_aliases + project_hooks_audit_2026-06-11).
#
# Behavior: when the main model spawns the 'planner' or 'executor' role
# agent (shipped in plugin/agents/) WITH an explicit `model` param, the
# hook STRIPS that param so the model pinned in the agent frontmatter
# (planner=opus, executor=sonnet) always governs. Without an explicit
# param the hook stays silent — the frontmatter already governs.
#
# Why STRIP instead of FORCE: the model choice lives in exactly one place
# (the agent .md frontmatter). Runtime-verified semantics this relies on
# (probes 2026-06-10/11, CC 2.1.172):
#   - updatedInput REPLACES tool_input wholesale, no per-field merge ->
#     the hook copies the FULL input and deletes only `model`;
#   - an omitted optional falls to its default, and for a custom agent
#     that default is the frontmatter `model:` (fm-probe run 3: param
#     sonnet + strip hook + frontmatter haiku -> served by haiku);
#   - an explicit param outranks frontmatter (fm-probe run 2) — exactly
#     the escape hatch this hook closes.
#
# Determinism: trigger = field equality on the hook INPUT (no transcript
# scan — see reference_pretooluse_sibling_flush_race — no inference).
# subagent_type may arrive namespaced ('vibe-next:planner'); comparison
# uses the segment after the last ':'.
#
# Fail-safe: any parse error / unexpected shape -> exit 0 with no output
# (= no opinion, the call proceeds untouched). This hook never denies.
#
# Kill switch: VIBE_MODEL_ROUTER_DISABLE=1 -> exit 0 silently.
# Telemetry: none in Pezzo 1. Open dogfood question: strip frequency
# (how often the main model tries to override) — revisit with its own
# gate if live use shows the need.

if [ "${VIBE_MODEL_ROUTER_DISABLE:-0}" = "1" ]; then
  exit 0
fi

TMPFILES_TO_CLEAN=()
trap 'rm -f "${TMPFILES_TO_CLEAN[@]}" 2>/dev/null || true' EXIT

IN="$(mktemp -t vibe-modelrouter-in.XXXXXX)"
TMPFILES_TO_CLEAN+=("$IN")
cat > "$IN"

python3 - "$IN" <<'PY' 2>/dev/null
import json, sys

try:
    d = json.load(open(sys.argv[1]))
except Exception:
    sys.exit(0)

if d.get("tool_name") not in ("Task", "Agent"):
    sys.exit(0)

ti = d.get("tool_input")
if not isinstance(ti, dict) or "model" not in ti:
    sys.exit(0)

subtype = ti.get("subagent_type")
if not isinstance(subtype, str):
    sys.exit(0)
role = subtype.rsplit(":", 1)[-1].strip().lower()
if role not in ("planner", "executor"):
    sys.exit(0)

updated = dict(ti)
updated.pop("model", None)
print(json.dumps({
    "hookSpecificOutput": {
        "hookEventName": "PreToolUse",
        "permissionDecision": "allow",
        "updatedInput": updated,
    }
}))
PY

exit 0
