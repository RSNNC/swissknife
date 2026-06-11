#!/usr/bin/env bash
# vibe-next / model-guard-record.sh
#
# Stop hook for MODEL-GUARD (seventh detector, telemetry side). After the
# first assistant turn of a resumed session that produced a model-guard
# sentinel (set by model-guard-detect.sh on SessionStart):
#   1. Read the sentinel.
#   2. Inspect the session transcript for whether the model actually
#      RELAYED the notice to the user (heuristic dogfood signal: assistant
#      text mentions `/model` OR the current/max model id). This is the
#      live-dogfood metric that validates the additionalContext-relay
#      moonshot — does the model pass the warning on?
#   3. Emit an anonymised telemetry event under `[model-guard] events`,
#      signature 'events'.
#   4. Mark the sentinel recorded so later Stops in the session no-op.
#
# Telemetry-only. No decision: block ever.
#
# Kill switches:
#   VIBE_MODEL_GUARD_DISABLE=1   -> exit 0 (same kill as detect.sh)
#   VIBE_TELEMETRY_DISABLE=1     -> honored downstream by telemetry-record.sh

if [ "${VIBE_MODEL_GUARD_DISABLE:-0}" = "1" ]; then
  exit 0
fi

. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/vibe-health-beat.sh"
vibe_health_beat "model-guard-record" "Stop" "0"

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

TMPFILES_TO_CLEAN=()
trap 'rm -f "${TMPFILES_TO_CLEAN[@]}" 2>/dev/null || true' EXIT

IN="$(mktemp -t vibe-modelguard-stop-in.XXXXXX)"
TMPFILES_TO_CLEAN+=("$IN")
cat > "$IN"

read -r SESSION_ID STOP_ACTIVE TRANSCRIPT_PATH <<<"$(python3 - "$IN" <<'PY' 2>/dev/null
import json, sys
try:
    d = json.load(open(sys.argv[1]))
except Exception:
    d = {}
print(
    d.get("session_id") or "-",
    "1" if d.get("stop_hook_active") else "0",
    d.get("transcript_path") or "-",
)
PY
)"

[ "${STOP_ACTIVE:-0}" = "1" ] && exit 0
[ "$SESSION_ID" = "-" ] && exit 0

SID_PREFIX="${SESSION_ID:0:8}"
SENTINEL_DIR="${TMPDIR:-/tmp}/vibe-model-guard-$(id -u)"
SENTINEL="$SENTINEL_DIR/${SID_PREFIX}.json"

# No sentinel = this session was not a resume-with-stale-model. Nothing.
[ -s "$SENTINEL" ] || exit 0

ALREADY="$(python3 - "$SENTINEL" <<'PY' 2>/dev/null
import json, sys
try:
    d = json.load(open(sys.argv[1]))
except Exception:
    d = {}
print("1" if d.get("recorded") else "0")
PY
)"
[ "${ALREADY:-0}" = "1" ] && exit 0

# Did the model relay the notice? Heuristic over assistant text: mentions
# `/model` or one of the two model ids from the sentinel.
RELAYED="$(python3 - "$SENTINEL" "$TRANSCRIPT_PATH" <<'PY' 2>/dev/null
import json, sys
try:
    s = json.load(open(sys.argv[1]))
except Exception:
    s = {}
cur = s.get("current_model") or ""
mx = s.get("max_seen_model") or ""
path = sys.argv[2]
relayed = 0
if path and path != "-":
    try:
        for line in open(path, encoding="utf-8", errors="replace"):
            if '"assistant"' not in line:
                continue
            try:
                ev = json.loads(line)
            except Exception:
                continue
            if ev.get("type") != "assistant":
                continue
            msg = ev.get("message") or {}
            text = ""
            for ct in msg.get("content", []) or []:
                if isinstance(ct, dict) and ct.get("type") == "text":
                    text += ct.get("text") or ""
            if "/model" in text or (cur and cur in text) or (mx and mx in text):
                relayed = 1
                break
    except Exception:
        pass
print(relayed)
PY
)"
RELAYED="${RELAYED:-0}"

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

SIGNATURE="events"
CATEGORY="model-guard"

BODY_FILE="$(mktemp -t vibe-modelguard-body.XXXXXX)"
TMPFILES_TO_CLEAN+=("$BODY_FILE")
COMMENT_FILE="$(mktemp -t vibe-modelguard-cmt.XXXXXX)"
TMPFILES_TO_CLEAN+=("$COMMENT_FILE")

bash "$HERE/telemetry-body-model-guard.sh" --mode create \
  --signature "$SIGNATURE" \
  --sentinel "$SENTINEL" \
  --relayed "$RELAYED" \
  --plugin-version "$PLUGIN_VERSION" \
  --claude-version "$CLAUDE_VERSION" \
  --os "$OS_VERSION" \
  --gh-version "$GH_VERSION" \
  > "$BODY_FILE" 2>/dev/null || true

bash "$HERE/telemetry-body-model-guard.sh" --mode comment \
  --signature "$SIGNATURE" \
  --sentinel "$SENTINEL" \
  --relayed "$RELAYED" \
  --plugin-version "$PLUGIN_VERSION" \
  > "$COMMENT_FILE" 2>/dev/null || true

# Mark sentinel as recorded ONLY when the post is confirmed (exit 0 from
# telemetry-record.sh; 0 also covers the explicit kill switch = opt-out).
# Audit 2026-06-11: unconditional marking turned any transient gh failure
# at first Stop into a permanently lost event; now the next Stop retries.
if bash "$HERE/telemetry-record.sh" "$CATEGORY" "$SIGNATURE" "$BODY_FILE" "$COMMENT_FILE"; then
  python3 - "$SENTINEL" <<'PY' 2>/dev/null
import json, sys
try:
    d = json.load(open(sys.argv[1]))
except Exception:
    d = {}
d["recorded"] = True
open(sys.argv[1], "w").write(json.dumps(d))
PY
fi

exit 0
