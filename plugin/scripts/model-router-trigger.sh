#!/usr/bin/env bash
# vibe-next / model-router-trigger.sh
#
# UserPromptSubmit hook for MODEL-ROUTER Pezzo 2 (v0.17.0). Classifies
# the incoming USER PROMPT via the shared module model-router-classify.py
# (closed cue lists, corpus-calibrated on 1897 real prompts 2026-06-11):
#
#   Tier A (explicit planning request, e.g. "pianifichiamo X",
#   "scriviamo un piano", "scrivi ... implementation plan"):
#     -> inject a DIRECTIVE to spawn the 'vibe-next:planner' agent
#        BEFORE answering, and write an armed sentinel so the companion
#        Stop hook (model-router-enforce-stop.sh) can BLOCK the turn
#        once if no planner spawn is observed. This converts the
#        directive from remind to force (audit 2026-06-11 conclusion:
#        forzare ≠ ricordare).
#   Tier B (planning noun mentioned, or an A cue inside a question):
#     -> inject a soft SUGGESTION, no sentinel, never enforced.
#   None -> exit 0 with no output. ZERO token cost on non-planning
#     prompts — unlike the three always-on injects this is cue-gated
#     by design (audit recommendation).
#
# Accepted moonshot (ratified 2026-06-11, "maglie" decision): the model
# following the Tier-A directive is inference, but the mesh is narrow
# (corpus: 10/1897 raw matches, shields kill the known FP classes) and
# the Stop hook closes the loop with a mechanical block + telemetry, so
# non-compliance is bounded (one retry) and measured, never silent.
#
# Kill switch: VIBE_MODEL_ROUTER_DISABLE=1 (whole router family).

if [ "${VIBE_MODEL_ROUTER_DISABLE:-0}" = "1" ]; then
  exit 0
fi

. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/vibe-health-beat.sh"
vibe_health_beat "model-router-trigger" "UserPromptSubmit" "0"

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

TMPFILES_TO_CLEAN=()
trap 'rm -f "${TMPFILES_TO_CLEAN[@]}" 2>/dev/null || true' EXIT

IN="$(mktemp -t vibe-router-trigger-in.XXXXXX)"
TMPFILES_TO_CLEAN+=("$IN")
cat > "$IN"

SENTINEL_DIR="${TMPDIR:-/tmp}/vibe-model-router-$(id -u)"
mkdir -p "$SENTINEL_DIR" 2>/dev/null || true

python3 - "$IN" "$HERE/model-router-classify.py" "$SENTINEL_DIR" <<'PY' 2>/dev/null
import hashlib, importlib.util, json, sys

in_path, mod_path, sentinel_dir = sys.argv[1:4]

try:
    d = json.load(open(in_path))
except Exception:
    sys.exit(0)

prompt = d.get("prompt")
if not isinstance(prompt, str) or not prompt.strip():
    sys.exit(0)

spec = importlib.util.spec_from_file_location("mrc", mod_path)
mrc = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mrc)

tier, cue = mrc.classify(prompt)
if tier is None:
    sys.exit(0)

if tier == "B":
    ctx = (
        "[vibe-next model-router] The prompt mentions an implementation "
        "plan. If the user wants one produced, spawn the "
        "'vibe-next:planner' agent via the Agent tool (its model is "
        "pinned to the planning tier) instead of writing the plan "
        "inline. This is a suggestion, not an obligation."
    )
    print(json.dumps({"hookSpecificOutput": {
        "hookEventName": "UserPromptSubmit", "additionalContext": ctx}}))
    sys.exit(0)

# Tier A: directive + armed sentinel for the Stop enforcer.
sid = d.get("session_id") or ""
sha8 = hashlib.sha256(prompt.encode("utf-8")).hexdigest()[:8]
sentinel = {
    "session_id_prefix": (sid[:8] or "unknown0"),
    "prompt_sha8": sha8,
    "prompt_len": len(prompt),
    "tier": "A",
    "cue": cue,
    "armed": True,
    "blocked": False,
    "resolved": False,
    "outcome": "",
    "recorded": False,
}
try:
    open(f"{sentinel_dir}/{sentinel['session_id_prefix']}.json", "w").write(
        json.dumps(sentinel))
except Exception:
    pass  # fail-safe: directive still goes out, enforcement just won't arm

ctx = (
    f"[vibe-next model-router] Planning request detected (cue: '{cue}'). "
    "DIRECTIVE: BEFORE answering, spawn the 'vibe-next:planner' agent "
    "via the Agent tool, passing the user's goal and every constraint "
    "from the conversation in the prompt. Do NOT write the plan "
    "yourself — the planner runs on the model pinned for planning. "
    "After it returns, relay its plan to the user. The Stop hook will "
    "block this turn once if no planner spawn is observed."
)
print(json.dumps({"hookSpecificOutput": {
    "hookEventName": "UserPromptSubmit", "additionalContext": ctx}}))
PY

exit 0
