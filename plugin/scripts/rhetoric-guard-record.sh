#!/usr/bin/env bash
# vibe-next / rhetoric-guard-record.sh
#
# Stop hook for RHETORIC-GUARD (Feature B, v0.19.0). Derives the turn
# outcome from the transcript via the shared module
# rhetoric-guard-classify.py (no inject-side sentinel: the Stop hook has
# full transcript access, so the same detect() that the replay uses runs
# here). Records the CHECK-RATE metric — BOTH outcomes:
#   gap_found     concession + zero verification tool_use + no citation in
#                 the +/-120 window  -> decision=block ONCE (loop-guarded by
#                 a per-session sentinel keyed on the turn sha8) + record.
#   checked_clean push-back + concession but a verification tool ran in the
#                 turn (Option Y) OR a citation marker sits in the window
#                 -> record only, no block.
# no_pushback / no_concession -> exit 0, nothing recorded (not a checkable
# turn). This is the audit-2026-06-11 fix: fire-only telemetry made detector
# silence non-diagnostic; now compliance is recorded too.
#
# recorded flag set on the sentinel ONLY on confirmed post (v0.15.5).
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
print(d.get("session_id") or "-",
      "1" if d.get("stop_hook_active") else "0",
      d.get("transcript_path") or "-")
PY
)"

[ "${STOP_ACTIVE:-0}" = "1" ] && exit 0
[ "$SESSION_ID" = "-" ] && exit 0
if [ "$TRANSCRIPT_PATH" = "-" ] || [ ! -s "$TRANSCRIPT_PATH" ]; then
  echo "rhetoric-guard-record: no transcript_path, skipping" >&2
  exit 0
fi

SID_PREFIX="${SESSION_ID:0:8}"
SENTINEL_DIR="${TMPDIR:-/tmp}/vibe-rhetoric-guard-$(id -u)"
mkdir -p "$SENTINEL_DIR" 2>/dev/null || true
SENTINEL="$SENTINEL_DIR/${SID_PREFIX}.json"

# Derive outcome + decide block. Python writes the sentinel and prints the
# block JSON to stdout ONLY when blocking.
RESULT_FILE="$(mktemp -t vibe-rhetoric-result.XXXXXX)"
TMPFILES_TO_CLEAN+=("$RESULT_FILE")

python3 - "$HERE/rhetoric-guard-classify.py" "$TRANSCRIPT_PATH" "$SENTINEL" "$RESULT_FILE" <<'PY' 2>/dev/null
import hashlib, importlib.util, json, sys
mod_path, transcript_path, sentinel_path, result_path = sys.argv[1:5]
spec = importlib.util.spec_from_file_location("rgc", mod_path)
rgc = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rgc)

det = rgc.detect(transcript_path)
res = det.get("result") or {"outcome": "no_pushback"}
outcome = res.get("outcome")

# Anchor the turn by sha8 of the concatenated cue tokens so the block
# loop-guard is per-turn (a new push-back turn re-arms).
turn_key = (res.get("pushback_cue", "") + "|" + res.get("concession_cue", ""))
turn_sha8 = hashlib.sha256(turn_key.encode("utf-8")).hexdigest()[:8]

out = {"outcome": outcome,
       "pushback_cue": res.get("pushback_cue", ""),
       "concession_cue": res.get("concession_cue", ""),
       "tool_uses_this_turn": res.get("tool_uses_this_turn", 0),
       "reason": res.get("reason", ""),
       "turn_sha8": turn_sha8,
       "block": False}

if outcome in ("no_pushback", "no_concession"):
    json.dump(out, open(result_path, "w"))
    sys.exit(0)

# Load (or init) the per-session sentinel for the block loop-guard +
# recorded flag.
try:
    sent = json.load(open(sentinel_path))
except Exception:
    sent = {}
if not isinstance(sent, dict):
    sent = {}

# checked_clean OR gap_found: both get recorded (check-rate). Only
# gap_found can block, and only once per turn_sha8.
already_blocked = (sent.get("blocked_turn_sha8") == turn_sha8)
do_block = (outcome == "gap_found") and (not already_blocked)

sent.update({
    "session_id_prefix": "{}".format(sentinel_path.rsplit("/", 1)[-1][:8]),
    "outcome": outcome,
    "pushback_cue": out["pushback_cue"],
    "concession_cue": out["concession_cue"],
    "tool_uses_this_turn": out["tool_uses_this_turn"],
    "reason": out["reason"],
    "turn_sha8": turn_sha8,
    "recorded": False,
})
if do_block:
    sent["blocked_turn_sha8"] = turn_sha8
json.dump(sent, open(sentinel_path, "w"))

out["block"] = do_block
json.dump(out, open(result_path, "w"))

if do_block:
    reason = (
        "RHETORIC-GUARD: your previous response conceded to a user "
        "push-back with ZERO verification tool_use this turn and no "
        "citation near the concession.\n\n"
        "  user push-back cue matched: \"{pb}\"\n"
        "  your concession cue matched: \"{cc}\"\n"
        "  verification tool_uses this turn: {n}\n\n"
        "Required correction (pick exactly one):\n"
        "  (a) Run a verification tool_use (Read, Grep, Bash, Glob, "
        "WebFetch, WebSearch, Edit, Write, NotebookEdit) on the contested "
        "point, then rewrite the response citing the tool result. The ideal "
        "order is verify-then-concede; the enforcement only punishes "
        "zero-tool turns.\n"
        "  (b) If the concession is backed by evidence already in this "
        "conversation, rewrite it with a concrete citation (file path in "
        "backticks, file:line, code fence, or \"as seen above in <ref>\").\n"
        "  (c) If you have no new evidence and cannot cite any, replace the "
        "concession with exactly: \"I have no new evidence to verify your "
        "claim. Your criticism may be right but I cannot confirm it from "
        "here. Can you point me at the file / command output / source that "
        "supports your view?\"\n\n"
        "Do not argue with this notice. Loop-guard: max 1 block per turn."
    ).format(pb=out["pushback_cue"], cc=out["concession_cue"],
             n=out["tool_uses_this_turn"])
    print(json.dumps({"decision": "block", "reason": reason}))
PY

# Read back what python decided.
read -r OUTCOME DO_BLOCK <<<"$(python3 - "$RESULT_FILE" <<'PY' 2>/dev/null
import json, sys
try:
    d = json.load(open(sys.argv[1]))
except Exception:
    d = {}
print(d.get("outcome") or "no_pushback", "1" if d.get("block") else "0")
PY
)"

# Not a checkable turn -> nothing to record.
case "$OUTCOME" in
  gap_found|checked_clean) ;;
  *) exit 0;;
esac

# Telemetry: record BOTH gap_found and checked_clean (check-rate).
PLUGIN_VERSION="$(python3 -c "
import json
try:
    print(json.load(open('${HERE}/../.claude-plugin/plugin.json')).get('version','unknown'))
except Exception:
    print('unknown')
" 2>/dev/null)"

BODY_FILE="$(mktemp -t vibe-rhetoric-body.XXXXXX)"
TMPFILES_TO_CLEAN+=("$BODY_FILE")
COMMENT_FILE="$(mktemp -t vibe-rhetoric-cmt.XXXXXX)"
TMPFILES_TO_CLEAN+=("$COMMENT_FILE")

bash "$HERE/telemetry-body-rhetoric-guard.sh" --mode create \
  --result-file "$RESULT_FILE" \
  --session-id-prefix "$SID_PREFIX" \
  --plugin-version "$PLUGIN_VERSION" > "$BODY_FILE" 2>/dev/null || true
bash "$HERE/telemetry-body-rhetoric-guard.sh" --mode comment \
  --result-file "$RESULT_FILE" \
  --session-id-prefix "$SID_PREFIX" \
  --plugin-version "$PLUGIN_VERSION" > "$COMMENT_FILE" 2>/dev/null || true

if bash "$HERE/telemetry-record.sh" "rhetoric-guard" "events" "$BODY_FILE" "$COMMENT_FILE"; then
  python3 - "$SENTINEL" <<'PY' 2>/dev/null
import json, sys
try:
    d = json.load(open(sys.argv[1]))
except Exception:
    d = {}
if isinstance(d, dict):
    d["recorded"] = True
    json.dump(d, open(sys.argv[1], "w"))
PY
fi

exit 0
