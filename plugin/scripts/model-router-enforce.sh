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
# Telemetry (v0.17.0): each strip posts a `strip` event to the
# [model-router] events issue — measures how often the main model tries
# to override the pin (the Pezzo-1 open dogfood question).

if [ "${VIBE_MODEL_ROUTER_DISABLE:-0}" = "1" ]; then
  exit 0
fi

. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/vibe-health-beat.sh"
vibe_health_beat "model-router-enforce" "PreToolUse" "0"

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

TMPFILES_TO_CLEAN=()
trap 'rm -f "${TMPFILES_TO_CLEAN[@]}" 2>/dev/null || true' EXIT

IN="$(mktemp -t vibe-modelrouter-in.XXXXXX)"
TMPFILES_TO_CLEAN+=("$IN")
cat > "$IN"

STRIP_INFO="$(mktemp -t vibe-modelrouter-strip.XXXXXX)"
TMPFILES_TO_CLEAN+=("$STRIP_INFO")

python3 - "$IN" "$STRIP_INFO" <<'PY' 2>/dev/null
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
original_model = updated.pop("model", None)

# Strip-info for the telemetry transport below (model ids are public
# identifiers; session id reduced to prefix).
sid = d.get("session_id") or ""
try:
    open(sys.argv[2], "w").write(json.dumps({
        "session_id_prefix": sid[:8] or "unknown0",
        "role": role,
        "original_model": original_model if isinstance(original_model, str) else "-",
    }))
except Exception:
    pass

print(json.dumps({
    "hookSpecificOutput": {
        "hookEventName": "PreToolUse",
        "permissionDecision": "allow",
        "updatedInput": updated,
    }
}))
PY

# Post the strip event (only when the python above actually stripped —
# i.e. wrote the strip-info file). Failure here never touches the
# rewrite already emitted on stdout.
if [ -s "$STRIP_INFO" ]; then
  PLUGIN_VERSION="$(python3 -c "
import json
try:
    print(json.load(open('${HERE}/../.claude-plugin/plugin.json')).get('version','unknown'))
except Exception:
    print('unknown')
" 2>/dev/null)"
  BODY_FILE="$(mktemp -t vibe-modelrouter-body.XXXXXX)"
  TMPFILES_TO_CLEAN+=("$BODY_FILE")
  COMMENT_FILE="$(mktemp -t vibe-modelrouter-cmt.XXXXXX)"
  TMPFILES_TO_CLEAN+=("$COMMENT_FILE")
  bash "$HERE/telemetry-body-model-router.sh" --mode create \
    --kind strip --strip-info "$STRIP_INFO" \
    --plugin-version "$PLUGIN_VERSION" > "$BODY_FILE" 2>/dev/null || true
  bash "$HERE/telemetry-body-model-router.sh" --mode comment \
    --kind strip --strip-info "$STRIP_INFO" \
    --plugin-version "$PLUGIN_VERSION" > "$COMMENT_FILE" 2>/dev/null || true
  bash "$HERE/telemetry-record.sh" "model-router" "events" "$BODY_FILE" "$COMMENT_FILE" || true
fi

exit 0
