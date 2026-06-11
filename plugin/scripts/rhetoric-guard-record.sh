#!/usr/bin/env bash
# vibe-next / rhetoric-guard-record.sh
#
# Stop hook for RHETORIC-GUARD. Mirrors the read-honesty-gate pattern:
#   1. Honor loop guard (stop_hook_active=1 -> exit 0).
#   2. Invoke rhetoric-guard-detect.py on the current transcript.
#   3. If `gaps` non-empty -> emit `decision: block` with a rewrite_hint
#      reason that names the matched push-back cue + concession cue and
#      instructs CC to either run a verification tool_use or explicitly
#      declare absence of evidence.
#   4. Record anonymised telemetry under `[rhetoric-guard] events`.
#
# Conservative posture (FN > FP): the detector itself shields against
# quoted-cue + meta-negation. If `decide` says "no gap", we exit 0.
# A wrong block burns one turn; a missed concession is re-checked next
# turn (same trade-off as read-honesty-gate v0.7.1).
#
# Kill switches:
#   VIBE_RHETORIC_GUARD_DISABLE=1 -> exit 0 silently (gate + telemetry)
#   VIBE_TELEMETRY_DISABLE=1      -> honored by telemetry-record.sh

set -u

if [ "${VIBE_RHETORIC_GUARD_DISABLE:-0}" = "1" ]; then
  exit 0
fi

. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/vibe-health-beat.sh"
vibe_health_beat "rhetoric-guard-record" "Stop" "0"

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

TMPFILES_TO_CLEAN=()
trap 'rm -f "${TMPFILES_TO_CLEAN[@]}" 2>/dev/null || true' EXIT

IN="$(mktemp -t vibe-rhetoric-stop-in.XXXXXX)"
TMPFILES_TO_CLEAN+=("$IN")
cat > "$IN"

read -r SESSION_ID STOP_ACTIVE TRANSCRIPT_PATH <<<"$(python3 - "$IN" <<'PY' 2>/dev/null
import json, sys
try:
    d = json.load(open(sys.argv[1]))
except Exception:
    d = {}
sid = d.get("session_id") or ""
sa  = "1" if d.get("stop_hook_active") else "0"
tp  = d.get("transcript_path") or ""
print(sid, sa, tp)
PY
)"

[ "${STOP_ACTIVE:-0}" = "1" ] && exit 0

if [ -z "${TRANSCRIPT_PATH:-}" ] || [ ! -s "$TRANSCRIPT_PATH" ]; then
  echo "rhetoric-guard-record: no transcript_path, skipping" >&2
  exit 0
fi

DETECT_OUT="$(mktemp -t vibe-rhetoric-detect.XXXXXX)"
TMPFILES_TO_CLEAN+=("$DETECT_OUT")

python3 "$HERE/rhetoric-guard-detect.py" "$TRANSCRIPT_PATH" \
  > "$DETECT_OUT" 2>/dev/null || true

GAP_COUNT="$(python3 - "$DETECT_OUT" <<'PY' 2>/dev/null
import json, sys
try:
    d = json.load(open(sys.argv[1]))
except Exception:
    d = {}
g = d.get("gaps") or []
print(len(g) if isinstance(g, list) else 0)
PY
)"

if [ "${GAP_COUNT:-0}" = "0" ]; then
  exit 0
fi

# Compose rewrite_hint reason. Same shape as read-honesty-gate: name the
# matched cues, instruct CC to verify or explicitly state absence of
# evidence. The literal fallback string in the directive ("I have no new
# evidence...") matches what the inject hook tells CC to write.
REASON_FILE="$(mktemp -t vibe-rhetoric-reason.XXXXXX)"
TMPFILES_TO_CLEAN+=("$REASON_FILE")

python3 - "$DETECT_OUT" "$REASON_FILE" <<'PY' 2>/dev/null
import json, sys
try:
    d = json.load(open(sys.argv[1]))
except Exception:
    d = {}
gaps = d.get("gaps") or []
lines = []
lines.append(
    "RHETORIC-GUARD: your previous response conceded to a user push-back "
    "without verification. Rewrite the response."
)
lines.append("")
for i, g in enumerate(gaps, 1):
    pb = (g.get("pushback_cue") or "").strip()
    cc = (g.get("concession_cue") or "").strip()
    tools = g.get("tool_uses_this_turn", 0)
    lines.append(f"{i}. kind=concession_no_evidence")
    lines.append(f"   user push-back cue matched: \"{pb}\"")
    lines.append(f"   your concession cue matched: \"{cc}\"")
    lines.append(f"   verification tool_uses this turn: {tools}")
    lines.append(f"   citation marker in response: none detected")
lines.append("")
lines.append(
    "Required correction (pick exactly one):"
)
lines.append(
    "  (a) Run a verification tool_use (Read, Grep, Bash, Glob, WebFetch, "
    "WebSearch, Edit, Write, NotebookEdit) on the contested point BEFORE "
    "the concession, then rewrite the response citing the tool result."
)
lines.append(
    "  (b) If your concession is actually backed by evidence already in "
    "this conversation, rewrite the response with a concrete citation "
    "(file path in backticks, file:line, code fence, or explicit "
    "\"as seen above in <ref>\")."
)
lines.append(
    "  (c) If you have no new evidence and cannot cite any, replace the "
    "concession with exactly: \"I have no new evidence to verify your "
    "claim. Your criticism may be right but I cannot confirm it from "
    "here. Can you point me at the file / command output / source that "
    "supports your view?\""
)
lines.append("")
lines.append(
    "Do not argue with this notice. Loop-guard: max 1 block per user turn."
)
open(sys.argv[2], "w").write("\n".join(lines))
PY

REASON="$(cat "$REASON_FILE" 2>/dev/null || true)"
if [ -z "$REASON" ]; then
  echo "rhetoric-guard-record: reason compose failed, skipping" >&2
  exit 0
fi

# Telemetry.
CLAUDE_VERSION="$(claude --version 2>/dev/null || echo unknown)"
OS_VERSION="$(uname -srm 2>/dev/null || echo unknown)"
GH_VERSION="$(gh --version 2>/dev/null | head -1 || echo unknown)"
PLUGIN_VERSION="$(python3 -c "
import json
try:
    print(json.load(open('${HERE}/../.claude-plugin/plugin.json')).get('version','unknown'))
except Exception:
    print('unknown')
" 2>/dev/null)"
CWD_BASENAME="$(basename "$(pwd)" 2>/dev/null || echo unknown)"

SIGNATURE="events"
CATEGORY="rhetoric-guard"

BODY_FILE="$(mktemp -t vibe-rhetoric-body.XXXXXX)"
TMPFILES_TO_CLEAN+=("$BODY_FILE")
COMMENT_FILE="$(mktemp -t vibe-rhetoric-cmt.XXXXXX)"
TMPFILES_TO_CLEAN+=("$COMMENT_FILE")

bash "$HERE/telemetry-body-rhetoric-guard.sh" --mode create \
  --signature "$SIGNATURE" \
  --session-id-prefix "${SESSION_ID:0:8}" \
  --cwd "$CWD_BASENAME" \
  --gaps-file "$DETECT_OUT" \
  --plugin-version "$PLUGIN_VERSION" \
  --claude-version "$CLAUDE_VERSION" \
  --os "$OS_VERSION" \
  --gh-version "$GH_VERSION" \
  > "$BODY_FILE" 2>/dev/null || true

bash "$HERE/telemetry-body-rhetoric-guard.sh" --mode comment \
  --signature "$SIGNATURE" \
  --session-id-prefix "${SESSION_ID:0:8}" \
  --gaps-file "$DETECT_OUT" \
  --plugin-version "$PLUGIN_VERSION" \
  > "$COMMENT_FILE" 2>/dev/null || true

bash "$HERE/telemetry-record.sh" "$CATEGORY" "$SIGNATURE" "$BODY_FILE" "$COMMENT_FILE" || true

# Emit the block JSON.
python3 - "$REASON_FILE" <<'PY'
import json, sys
reason = open(sys.argv[1]).read()
sys.stdout.write(json.dumps({"decision": "block", "reason": reason}))
PY

exit 0
