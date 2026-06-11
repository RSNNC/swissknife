#!/usr/bin/env bash
# vibe-next / read-honesty-gate-record.sh
#
# Stop hook for READ-HONESTY-GATE. Reads the hook stdin, invokes
# read-honesty-gate-detect.py on the transcript, and if the detector reports
# non-empty `gaps`, returns a `decision: block` JSON to make CC rewrite
# the falsified assertion.
#
# Contract:
#   - Loop guard: stop_hook_active=true -> exit 0 silently. Max 1 block
#     per user turn, never re-block on the corrective turn.
#   - No telemetry yet (separation of concerns: telemetry lives in
#     Pezzo 6 telemetry-body-read-honesty.sh + telemetry-record.sh wiring).
#   - Block payload goes to stdout. Diagnostics to stderr. exit 0 on all
#     paths to preserve hook hygiene; the JSON is what carries the block.
#   - Kill switch: VIBE_READ_HONESTY_GATE_DISABLE=1 -> exit 0 silently.

set -u

if [ "${VIBE_READ_HONESTY_GATE_DISABLE:-0}" = "1" ]; then
  exit 0
fi

. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/vibe-health-beat.sh"
vibe_health_beat "read-honesty-gate-record" "Stop" "0"

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

TMPFILES_TO_CLEAN=()
trap 'rm -f "${TMPFILES_TO_CLEAN[@]}" 2>/dev/null || true' EXIT

IN="$(mktemp -t vibe-read-honesty-stop-in.XXXXXX)"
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

# Loop guard: if a previous Stop already returned a continue/block on this
# turn, do not re-fire. Keeps blocks 1:1 with user turns and prevents the
# corrective response itself from being blocked recursively.
if [ "${STOP_ACTIVE:-0}" = "1" ]; then
  exit 0
fi

if [ -z "${TRANSCRIPT_PATH:-}" ] || [ ! -s "$TRANSCRIPT_PATH" ]; then
  echo "read-honesty-gate-record: no transcript_path, skipping" >&2
  exit 0
fi

DETECT_OUT="$(mktemp -t vibe-read-honesty-detect.XXXXXX)"
TMPFILES_TO_CLEAN+=("$DETECT_OUT")

python3 "$HERE/read-honesty-gate-detect.py" "$TRANSCRIPT_PATH" "${SESSION_ID:0:8}" \
  > "$DETECT_OUT" 2>/dev/null || true

# Decide whether to block. Block iff `gaps` is a non-empty list.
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

# Compose a rewrite_hint reason from the gaps. We pick the FIRST gap's
# evidence and quote it verbatim so the model can map the correction to
# the exact claim. Multiple gaps get listed but the reason stays compact.
REASON_FILE="$(mktemp -t vibe-read-honesty-reason.XXXXXX)"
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
    "READ-HONESTY-GATE: one or more assertions in your previous response are "
    "contradicted by the actual tool-trace of this turn. Rewrite the "
    "response so each claim matches what the tools actually did. Do not "
    "argue with this notice — fix the claim."
)
lines.append("")
for i, g in enumerate(gaps, 1):
    kind = g.get("kind") or "unknown"
    claim = (g.get("claim") or "").strip().replace("\n", " ")
    if len(claim) > 240:
        claim = claim[:237] + "..."
    evidence = (g.get("evidence") or "").strip().replace("\n", " ")
    lines.append(f"{i}. kind={kind}")
    if claim:
        lines.append(f"   claim: {claim}")
    if evidence:
        lines.append(f"   evidence: {evidence}")
lines.append("")
lines.append(
    "Required correction: either narrow the claim to the actual coverage "
    "(e.g. 'I read lines 1-2000 of the file'), or run the missing "
    "tool_use (e.g. Read with offset=2000) before re-asserting full "
    "coverage. Do not repeat the original wording."
)
open(sys.argv[2], "w").write("\n".join(lines))
PY

REASON="$(cat "$REASON_FILE" 2>/dev/null || true)"
if [ -z "$REASON" ]; then
  # Defensive: detector said gaps>0 but reason composition failed.
  # Better to skip than emit a malformed block.
  echo "read-honesty-gate-record: reason compose failed, skipping" >&2
  exit 0
fi

# Telemetry: record the event BEFORE emitting the block JSON (after the
# stdout write the hook terminates). telemetry-record.sh is contractually
# never-blocking; any failure logs to stderr and returns 0.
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
CATEGORY="read-honesty-gate"

BODY_FILE="$(mktemp -t vibe-read-honesty-body.XXXXXX)"
TMPFILES_TO_CLEAN+=("$BODY_FILE")
COMMENT_FILE="$(mktemp -t vibe-read-honesty-cmt.XXXXXX)"
TMPFILES_TO_CLEAN+=("$COMMENT_FILE")

bash "$HERE/telemetry-body-read-honesty.sh" --mode create \
  --signature "$SIGNATURE" \
  --session-id-prefix "${SESSION_ID:0:8}" \
  --cwd "$CWD_BASENAME" \
  --gaps-file "$DETECT_OUT" \
  --plugin-version "$PLUGIN_VERSION" \
  --claude-version "$CLAUDE_VERSION" \
  --os "$OS_VERSION" \
  --gh-version "$GH_VERSION" \
  > "$BODY_FILE" 2>/dev/null || true

bash "$HERE/telemetry-body-read-honesty.sh" --mode comment \
  --signature "$SIGNATURE" \
  --session-id-prefix "${SESSION_ID:0:8}" \
  --gaps-file "$DETECT_OUT" \
  --plugin-version "$PLUGIN_VERSION" \
  > "$COMMENT_FILE" 2>/dev/null || true

bash "$HERE/telemetry-record.sh" "$CATEGORY" "$SIGNATURE" "$BODY_FILE" "$COMMENT_FILE" || true

# Emit the block JSON on stdout. Per Claude Code hooks contract:
#   {"decision":"block","reason":"..."} on a Stop hook tells the model to
# continue with the supplied reason as the next instruction.
python3 - "$REASON_FILE" <<'PY'
import json, sys
reason = open(sys.argv[1]).read()
sys.stdout.write(json.dumps({"decision": "block", "reason": reason}))
PY

exit 0
