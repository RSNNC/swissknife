#!/usr/bin/env bash
# vibe-next / rhetoric-guard-inject.sh
#
# UserPromptSubmit hook for RHETORIC-GUARD (Feature B, v0.19.0).
# CUE-GATED: classifies the incoming prompt via the shared module
# rhetoric-guard-classify.py; injects the (shortened) rule block ONLY when
# the prompt carries a push-back cue. No push-back -> ZERO output (no token
# tax on ordinary prompts; audit 2026-06-11 recommendation, same gating
# discipline as model-router-trigger.sh). No hooks.json change.
#
# Kill switch: VIBE_RHETORIC_GUARD_DISABLE=1 -> exit 0 silently.
# Never blocks: any error -> stderr warning, exit 0, no additionalContext.

set -u

if [ "${VIBE_RHETORIC_GUARD_DISABLE:-0}" = "1" ]; then
  exit 0
fi

. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/vibe-health-beat.sh"
vibe_health_beat "rhetoric-guard-inject" "UserPromptSubmit" "0"

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

IN="$(mktemp -t vibe-rhetoric-in.XXXXXX)"
trap 'rm -f "$IN"' EXIT
cat > "$IN"

# Reviewer-loop guard (mirror of explanation-gate-inject.sh). Belt-and-
# braces against any sub-Claude spawn whose own UserPromptSubmit would
# fire this hook recursively.
if grep -qF 'You are an independent reviewer evaluating whether a Claude Code response' "$IN" 2>/dev/null; then
  exit 0
fi

TEMPLATE='RHETORIC-GUARD (enforced by hook):

The user pushed back on a claim you made. Before conceding ("hai ragione" / "mio errore" / "you'\''re right" / "my mistake" / "good catch"), the ideal order is: VERIFY first, then concede. Run a verification tool_use (Read, Grep, Bash, Glob, WebFetch, WebSearch, Edit, Write, NotebookEdit) on the contested point, OR cite a concrete anchor already in this conversation (file path in backticks, file:line, code fence, command output). If you have NO new evidence and cannot cite any, reply literally:
"I have no new evidence to verify your claim. Your criticism may be right but I cannot confirm it from here. Can you point me at the file / command output / source that supports your view?"

If you concede with zero verification tool_use in this turn and no nearby citation, the rhetoric-guard Stop hook returns decision=block with rewrite instructions. Telemetry is recorded either way. Symmetric: do NOT defend a claim against the user'\''s push-back without evidence either.'

# Cue-gate: emit additionalContext only when the prompt carries a push-back
# cue (closed list in the shared classifier). Otherwise zero output.
python3 - "$IN" "$HERE/rhetoric-guard-classify.py" "$TEMPLATE" <<'PY' 2>/dev/null
import importlib.util, json, sys
in_path, mod_path, tmpl = sys.argv[1:4]
try:
    d = json.load(open(in_path))
except Exception:
    sys.exit(0)
prompt = d.get("prompt")
if not isinstance(prompt, str) or not prompt.strip():
    sys.exit(0)
spec = importlib.util.spec_from_file_location("rgc", mod_path)
rgc = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rgc)
if not rgc.has_pushback(prompt):
    sys.exit(0)
print(json.dumps({"hookSpecificOutput": {
    "hookEventName": "UserPromptSubmit", "additionalContext": tmpl}}))
PY

exit 0
