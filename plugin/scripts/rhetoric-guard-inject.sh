#!/usr/bin/env bash
# vibe-next / rhetoric-guard-inject.sh
#
# UserPromptSubmit hook for RHETORIC-GUARD. Re-injects a tight,
# operational restatement of the rule on every user turn so it does
# not drift under context compaction (the v0.10.0 CLAUDE.md text
# version had measured zero enforcement — memory entry
# feedback_concession_without_evidence.md).
#
# Why re-inject every turn instead of trusting CLAUDE.md? Because the
# memory cited above states "the user is reporting that the rule is
# not being enforced in practice". Hook injection is fresh every turn.
#
# Kill switch: VIBE_RHETORIC_GUARD_DISABLE=1 -> exit 0 silently.
# Never blocks: any error -> stderr warning, exit 0, no additionalContext.

set -u

if [ "${VIBE_RHETORIC_GUARD_DISABLE:-0}" = "1" ]; then
  exit 0
fi

. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/vibe-health-beat.sh"
vibe_health_beat "rhetoric-guard-inject" "UserPromptSubmit" "0"

IN="$(mktemp -t vibe-rhetoric-in.XXXXXX)"
trap 'rm -f "$IN"' EXIT
cat > "$IN"

# Reviewer-loop guard (mirror of explanation-gate-inject.sh:40). Belt-and-
# braces against any sub-Claude spawn whose own UserPromptSubmit would
# fire this hook recursively.
if grep -qF 'You are an independent reviewer evaluating whether a Claude Code response' "$IN" 2>/dev/null; then
  exit 0
fi

TEMPLATE='RHETORIC-GUARD (enforced by hook, do not skip):

If the user pushes back on a claim you made (cues like "no", "ti sbagli", "non è vero", "you'\''re wrong", "that'\''s wrong", "incorrect"), do NOT concede with phrases like "hai ragione" / "mio errore" / "you'\''re right" / "my mistake" / "good catch" UNLESS at least one of the following is true:

1. You ran a verification tool_use (Read, Grep, Bash, Glob, WebFetch, WebSearch, Edit, Write, NotebookEdit) AFTER the user'\''s push-back AND BEFORE conceding, and the result confirms the user.

2. Your concession text cites a specific anchor (file path in backticks, file:line, code fence, command output, "as seen above in <ref>") that grounds the agreement in evidence already gathered in this conversation.

If neither is true, you MUST instead respond literally:
"I have no new evidence to verify your claim. Your criticism may be right but I cannot confirm it from here. Can you point me at the file / command output / source that supports your view?"

Violation = the rhetoric-guard Stop hook returns decision=block with rewrite instructions. Telemetry is recorded either way.

This rule is symmetric: do NOT defend a claim against the user'\''s push-back either without evidence. Run a tool_use or admit the gap.'

# Emit additionalContext.
python3 - "$TEMPLATE" <<'PY' 2>/dev/null
import json, sys
tmpl = sys.argv[1]
out = {
  "hookSpecificOutput": {
    "hookEventName": "UserPromptSubmit",
    "additionalContext": tmpl
  }
}
print(json.dumps(out))
PY

exit 0
