#!/usr/bin/env bash
# vibe-next / claim-without-search-record.sh
#
# Stop hook for CLAIM-WITHOUT-SEARCH-GATE. Reads the hook stdin,
# invokes claim-without-search-detect.py on the transcript, and if the
# detector reports non-empty `gaps`, records an anonymised telemetry
# event on org-j/vibe-next under the `[claim-without-search] events`
# issue.
#
# Telemetry-only by design (v0.10.0): NO `decision: block` is ever
# emitted by this hook. The user's explicit constraint 2026-05-26 was
# "latency doesn't matter, token cost does"; a block doubles generation
# cost on every triggered turn (model re-generates with the corrective
# reason in context), so the v0.10.0 Pezzo stays observation-only until
# a dogfood dataset justifies promotion.
#
# Contract:
#   - Loop guard: stop_hook_active=true -> exit 0 silently.
#   - Never emit non-zero. Diagnostics to stderr; exit 0 on every path.
#   - Kill switch: VIBE_CLAIM_WITHOUT_SEARCH_DISABLE=1 -> exit 0 silently.
#   - Telemetry kill switch: VIBE_TELEMETRY_DISABLE=1 honored by
#     telemetry-record.sh downstream.

set -u

if [ "${VIBE_CLAIM_WITHOUT_SEARCH_DISABLE:-0}" = "1" ]; then
  exit 0
fi

. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/vibe-health-beat.sh"
vibe_health_beat "claim-without-search-record" "Stop" "0"

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

TMPFILES_TO_CLEAN=()
trap 'rm -f "${TMPFILES_TO_CLEAN[@]}" 2>/dev/null || true' EXIT

IN="$(mktemp -t vibe-claim-search-stop-in.XXXXXX)"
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

if [ "${STOP_ACTIVE:-0}" = "1" ]; then
  exit 0
fi

if [ -z "${TRANSCRIPT_PATH:-}" ] || [ ! -s "$TRANSCRIPT_PATH" ]; then
  echo "claim-without-search-record: no transcript_path, skipping" >&2
  exit 0
fi

DETECT_OUT="$(mktemp -t vibe-claim-search-detect.XXXXXX)"
TMPFILES_TO_CLEAN+=("$DETECT_OUT")

python3 "$HERE/claim-without-search-detect.py" "$TRANSCRIPT_PATH" "${SESSION_ID:0:8}" \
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

# Extract the latest turn's prompt + response for anonymised hashing
# in the body composer. We re-walk the transcript here (small cost) so
# the body composer stays decoupled from the detector's internals.
PROMPT_FILE="$(mktemp -t vibe-claim-search-prompt.XXXXXX)"
TMPFILES_TO_CLEAN+=("$PROMPT_FILE")
RESPONSE_FILE="$(mktemp -t vibe-claim-search-resp.XXXXXX)"
TMPFILES_TO_CLEAN+=("$RESPONSE_FILE")

python3 - "$TRANSCRIPT_PATH" "$PROMPT_FILE" "$RESPONSE_FILE" <<'PY' 2>/dev/null
import json, sys
tp, prompt_out, resp_out = sys.argv[1:4]
events = []
try:
    for line in open(tp, encoding="utf-8", errors="replace"):
        line = line.strip()
        if not line:
            continue
        try:
            events.append(json.loads(line))
        except Exception:
            pass
except Exception:
    events = []

start = -1
prompt = ""
for i in range(len(events) - 1, -1, -1):
    ev = events[i]
    if ev.get("type") != "user":
        continue
    msg = ev.get("message") or {}
    c = msg.get("content")
    if isinstance(c, str):
        start = i
        prompt = c
        break

pieces = []
if start >= 0:
    for ev in events[start + 1:]:
        if ev.get("type") != "assistant":
            continue
        msg = ev.get("message") or {}
        for ct in msg.get("content") or []:
            if isinstance(ct, dict) and ct.get("type") == "text":
                t = ct.get("text") or ""
                if t:
                    pieces.append(t)

open(prompt_out, "w").write(prompt)
open(resp_out, "w").write("\n\n".join(pieces))
PY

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
CATEGORY="claim-without-search"

BODY_FILE="$(mktemp -t vibe-claim-search-body.XXXXXX)"
TMPFILES_TO_CLEAN+=("$BODY_FILE")
COMMENT_FILE="$(mktemp -t vibe-claim-search-cmt.XXXXXX)"
TMPFILES_TO_CLEAN+=("$COMMENT_FILE")

bash "$HERE/telemetry-body-claim-without-search.sh" --mode create \
  --signature "$SIGNATURE" \
  --session-id-prefix "${SESSION_ID:0:8}" \
  --cwd "$CWD_BASENAME" \
  --gaps-file "$DETECT_OUT" \
  --prompt-file "$PROMPT_FILE" \
  --response-file "$RESPONSE_FILE" \
  --plugin-version "$PLUGIN_VERSION" \
  --claude-version "$CLAUDE_VERSION" \
  --os "$OS_VERSION" \
  --gh-version "$GH_VERSION" \
  > "$BODY_FILE" 2>/dev/null || true

bash "$HERE/telemetry-body-claim-without-search.sh" --mode comment \
  --signature "$SIGNATURE" \
  --session-id-prefix "${SESSION_ID:0:8}" \
  --gaps-file "$DETECT_OUT" \
  --prompt-file "$PROMPT_FILE" \
  --response-file "$RESPONSE_FILE" \
  --plugin-version "$PLUGIN_VERSION" \
  > "$COMMENT_FILE" 2>/dev/null || true

bash "$HERE/telemetry-record.sh" "$CATEGORY" "$SIGNATURE" "$BODY_FILE" "$COMMENT_FILE" || true

exit 0
