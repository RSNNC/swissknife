#!/usr/bin/env bash
# vibe-next / model-router-enforce.sh
#
# PreToolUse hook for MODEL-ROUTER (Pezzo 1, v0.16.0) — the plugin's first
# ACTUATOR: every previous component observes/flags; this one mechanically
# rewrites a tool call. Ratified 2026-06-11 after the 8-probe runtime
# characterization of subagent model routing (memory
# reference_model_selection_aliases + project_hooks_audit_2026-06-11).
#
# Behavior — two actions on Task/Agent spawns:
#   STRIP: when the main model spawns a role agent shipped in plugin/agents/
#     (planner, executor, research) WITH an explicit `model` param, the hook
#     removes that param so the agent frontmatter pin governs (planner=opus,
#     executor=sonnet, research=haiku). Without the param it stays silent.
#     STRIP returns BEFORE the FORCE path, so these roles are also immune to
#     the default force-to-Sonnet — that is how research keeps its Haiku pin.
#   FORCE (v0.25.0): every OTHER Task/Agent spawn (Explore, general-purpose,
#     any non-allowlisted custom agent, or a Task with no subagent_type) is
#     rewritten to model=sonnet AND gets a fixed Sonnet-execution contract
#     appended to its prompt. Rationale: CC's spontaneous multi-agent
#     searches otherwise inherit the (Opus) main model and carry Opus-authored,
#     under-specified prompts that Sonnet needs spelled out. 'fork' is skipped
#     (CC ignores `model` on fork — it inherits the parent). Opus allowlist =
#     {planner}; extend OPUS_ALLOWLIST to keep another agent off Sonnet. The
#     force is idempotent: it acts only when it actually changes the model or
#     appends the contract. NOTE: by design this overrides a non-allowlisted
#     custom agent's OWN frontmatter model too (default-Sonnet-on-all).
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
# Kill switches: VIBE_MODEL_ROUTER_DISABLE=1 -> whole hook off (strip+force).
#   VIBE_MODEL_ROUTER_FORCE_DISABLE=1 -> force off, strip still active
#   (granular rollback for the v0.25.0 force without losing the pin enforce).
# Telemetry: each strip posts a `strip` event and each force posts a
# `force` event to the [model-router] events issue — measuring how often
# the main model would have over-spawned on Opus / a non-Sonnet model.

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
import json, os, sys

# vibe-next role agents: their frontmatter pin governs -> STRIP an override.
# Roles whose frontmatter model pin governs -> STRIP any per-call override,
# and (because STRIP returns before FORCE) keep them OFF the default-Sonnet
# force. planner=opus, executor=sonnet, research=haiku. `research` MUST be
# here: without it the FORCE path would rewrite model=sonnet and defeat the
# frontmatter haiku pin (research is a Haiku transport agent by design).
STRIP_ROLES = ("planner", "executor", "research")
# Non-Sonnet frontmatter pins (documentation anchor): planner=opus,
# research=haiku. Everything not in STRIP_ROLES is forced to Sonnet.
OPUS_ALLOWLIST = ("planner",)
# CC ignores `model` on a fork (it inherits the parent) -> forcing is a no-op
# that would only emit false telemetry; skip it.
SKIP_ROLES = ("fork",)

CONTRACT_MARKER = "[vibe-next·sonnet-exec-contract]"
CONTRACT = (
    "\n\n---\n" + CONTRACT_MARKER + "\n"
    "You are running on Claude Sonnet, not Opus. This task spec was likely "
    "authored by Opus and may assume inference you should NOT make. Therefore: "
    "(1) be literal and exhaustive — do exactly what is asked; do not narrow "
    "scope or skip steps. (2) Where the spec is ambiguous or underspecified, do "
    "NOT guess silently — state your assumptions explicitly in your output and "
    "proceed with the most conservative reading. (3) Prefer completeness over "
    "brevity; verify claims against the actual files and cite file:line. (4) If "
    "a required input is genuinely missing, say so explicitly rather than "
    "inventing it."
)


def emit(updated, info):
    try:
        open(sys.argv[2], "w").write(json.dumps(info))
    except Exception:
        pass
    print(json.dumps({"hookSpecificOutput": {
        "hookEventName": "PreToolUse",
        "permissionDecision": "allow",
        "updatedInput": updated,
    }}))


try:
    d = json.load(open(sys.argv[1]))
except Exception:
    sys.exit(0)

if d.get("tool_name") not in ("Task", "Agent"):
    sys.exit(0)

ti = d.get("tool_input")
if not isinstance(ti, dict):
    sys.exit(0)

subtype = ti.get("subagent_type")
role = subtype.rsplit(":", 1)[-1].strip().lower() if isinstance(subtype, str) else ""
sid = d.get("session_id") or ""
sid_prefix = sid[:8] or "unknown0"

# --- STRIP: vibe-next role agents keep their frontmatter pin ---
if role in STRIP_ROLES:
    if "model" not in ti:
        sys.exit(0)  # nothing to strip; frontmatter already governs
    updated = dict(ti)
    original_model = updated.pop("model", None)
    emit(updated, {
        "kind": "strip",
        "session_id_prefix": sid_prefix,
        "role": role,
        "original_model": original_model if isinstance(original_model, str) else "-",
    })
    sys.exit(0)

# --- SKIP: fork inherits the parent model; model param is ignored by CC ---
if role in SKIP_ROLES:
    sys.exit(0)

# --- FORCE: every other Task/Agent spawn -> sonnet + Sonnet-exec contract ---
if os.environ.get("VIBE_MODEL_ROUTER_FORCE_DISABLE", "0") == "1":
    sys.exit(0)

updated = dict(ti)
original_model = updated.get("model")
changed = False

# The Agent/Task model field is an alias (sonnet/opus/haiku/fable); compare
# case-insensitively so an already-sonnet spawn is not needlessly rewritten.
if not (isinstance(original_model, str) and original_model.strip().lower() == "sonnet"):
    updated["model"] = "sonnet"
    changed = True

prompt = updated.get("prompt")
contract_appended = False
if isinstance(prompt, str) and CONTRACT_MARKER not in prompt:
    updated["prompt"] = prompt + CONTRACT
    contract_appended = True
    changed = True

if not changed:
    sys.exit(0)  # already sonnet AND contract present -> nothing to do

emit(updated, {
    "kind": "force",
    "session_id_prefix": sid_prefix,
    "role": role or "(none)",
    "original_model": original_model if isinstance(original_model, str) else "-",
    "contract_appended": contract_appended,
})
PY

# Post the event (only when the python above actually acted — i.e. wrote
# the info file). `kind` (strip|force) is read from that file. Failure here
# never touches the rewrite already emitted on stdout.
if [ -s "$STRIP_INFO" ]; then
  KIND="$(python3 -c "import json,sys;print(json.load(open(sys.argv[1])).get('kind','strip'))" "$STRIP_INFO" 2>/dev/null || echo strip)"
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
    --kind "$KIND" --strip-info "$STRIP_INFO" \
    --plugin-version "$PLUGIN_VERSION" > "$BODY_FILE" 2>/dev/null || true
  bash "$HERE/telemetry-body-model-router.sh" --mode comment \
    --kind "$KIND" --strip-info "$STRIP_INFO" \
    --plugin-version "$PLUGIN_VERSION" > "$COMMENT_FILE" 2>/dev/null || true
  bash "$HERE/telemetry-record.sh" "model-router" "events" "$BODY_FILE" "$COMMENT_FILE" || true
fi

exit 0
