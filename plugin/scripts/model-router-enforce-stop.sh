#!/usr/bin/env bash
# vibe-next / model-router-enforce-stop.sh
#
# Stop hook for MODEL-ROUTER Pezzo 2 (v0.17.0) — the enforcement half of
# model-router-trigger.sh. When the trigger armed a Tier-A sentinel for
# this session, this hook locates the armed prompt in the transcript (by
# sha8, so local-command echoes and queued messages can never misanchor
# it), collects that prompt's turn, and checks mechanically whether an
# Agent/Task tool_use spawning the planner (namespace-tolerant match on
# subagent_type) is present.
#
#   planner found            -> resolve outcome=complied (or
#                               complied_after_block), record telemetry.
#   not found, turn current  -> decision=block ONCE (skipped when
#                               stop_hook_active, so never loops), with
#                               instructions to spawn the planner.
#   not found, turn passed   -> resolve outcome=ignored_after_block /
#                               ignored_no_block, record telemetry.
#
# This records BOTH compliance and non-compliance — the check-rate the
# 2026-06-11 audit found missing in every fire-only detector. Telemetry
# under [model-router] events via telemetry-body-model-router.sh;
# recorded flag set only on confirmed post (v0.15.5 semantics).
#
# Kill switches: VIBE_MODEL_ROUTER_DISABLE=1, VIBE_TELEMETRY_DISABLE=1
# (transport only — resolution still happens so the sentinel disarms).

set -u

if [ "${VIBE_MODEL_ROUTER_DISABLE:-0}" = "1" ]; then
  exit 0
fi

. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/vibe-health-beat.sh"
vibe_health_beat "model-router-enforce-stop" "Stop" "0"

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

TMPFILES_TO_CLEAN=()
trap 'rm -f "${TMPFILES_TO_CLEAN[@]}" 2>/dev/null || true' EXIT

IN="$(mktemp -t vibe-router-stop-in.XXXXXX)"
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

[ "$SESSION_ID" = "-" ] && exit 0
SID_PREFIX="${SESSION_ID:0:8}"
SENTINEL_DIR="${TMPDIR:-/tmp}/vibe-model-router-$(id -u)"
SENTINEL="$SENTINEL_DIR/${SID_PREFIX}.json"
[ -s "$SENTINEL" ] || exit 0

# Decision + sentinel update in python. Prints the block JSON (and
# nothing else) when blocking; bash below only handles telemetry.
python3 - "$SENTINEL" "$TRANSCRIPT_PATH" "$STOP_ACTIVE" <<'PY' 2>/dev/null
import json, hashlib, sys

sentinel_path, transcript_path, stop_active = sys.argv[1:4]
stop_active = stop_active == "1"

try:
    s = json.load(open(sentinel_path))
except Exception:
    sys.exit(0)
if not s.get("armed") or s.get("resolved"):
    sys.exit(0)
target_sha = s.get("prompt_sha8") or ""

events = []
try:
    for line in open(transcript_path, encoding="utf-8", errors="replace"):
        line = line.strip()
        if not line:
            continue
        try:
            events.append(json.loads(line))
        except Exception:
            continue
except Exception:
    sys.exit(0)

# Locate the armed prompt (last user string event with matching sha8).
anchor = -1
for i, e in enumerate(events):
    if e.get("type") != "user":
        continue
    c = (e.get("message") or {}).get("content")
    if isinstance(c, str) and hashlib.sha256(
            c.encode("utf-8")).hexdigest()[:8] == target_sha:
        anchor = i
if anchor < 0:
    sys.exit(0)  # not in transcript (compaction?) — leave armed, fail-safe

# Collect the turn: events after the anchor until the next user STRING
# event (tool_results arrive as list content and do not end the turn).
planner_found = False
turn_passed = False
for e in events[anchor + 1:]:
    if e.get("type") == "user":
        c = (e.get("message") or {}).get("content")
        if isinstance(c, str) and c.strip():
            turn_passed = True
            break
    if e.get("type") != "assistant":
        continue
    for ct in (e.get("message") or {}).get("content") or []:
        if not isinstance(ct, dict) or ct.get("type") != "tool_use":
            continue
        if (ct.get("name") or "") not in ("Agent", "Task"):
            continue
        sub = ((ct.get("input") or {}).get("subagent_type") or "")
        if isinstance(sub, str) and sub.rsplit(":", 1)[-1].strip().lower() == "planner":
            planner_found = True

def resolve(outcome):
    s["armed"] = False
    s["resolved"] = True
    s["outcome"] = outcome
    open(sentinel_path, "w").write(json.dumps(s))

if planner_found:
    resolve("complied_after_block" if s.get("blocked") else "complied")
elif not turn_passed:
    if stop_active:
        sys.exit(0)  # another hook (or our own retry) is mid-loop: defer
    if not s.get("blocked"):
        s["blocked"] = True
        open(sentinel_path, "w").write(json.dumps(s))
        print(json.dumps({
            "decision": "block",
            "reason": (
                "[vibe-next model-router] This turn started from a planning "
                f"request (cue '{s.get('cue')}') but no 'vibe-next:planner' "
                "Agent spawn was observed. Regenerate the turn: FIRST spawn "
                "'vibe-next:planner' via the Agent tool with the user's goal "
                "and constraints, THEN relay its plan. Do not write the plan "
                "inline."
            ),
        }))
    else:
        resolve("ignored_after_block")
else:
    resolve("ignored_after_block" if s.get("blocked") else "ignored_no_block")
PY

# Telemetry transport: post once per resolved-but-unrecorded sentinel.
NEEDS_RECORD="$(python3 - "$SENTINEL" <<'PY' 2>/dev/null
import json, sys
try:
    d = json.load(open(sys.argv[1]))
except Exception:
    d = {}
print("1" if (d.get("resolved") and not d.get("recorded")) else "0")
PY
)"
[ "${NEEDS_RECORD:-0}" = "1" ] || exit 0

PLUGIN_VERSION="$(python3 -c "
import json
try:
    print(json.load(open('${HERE}/../.claude-plugin/plugin.json')).get('version','unknown'))
except Exception:
    print('unknown')
" 2>/dev/null)"

BODY_FILE="$(mktemp -t vibe-router-body.XXXXXX)"
TMPFILES_TO_CLEAN+=("$BODY_FILE")
COMMENT_FILE="$(mktemp -t vibe-router-cmt.XXXXXX)"
TMPFILES_TO_CLEAN+=("$COMMENT_FILE")

bash "$HERE/telemetry-body-model-router.sh" --mode create \
  --kind trigger_outcome --sentinel "$SENTINEL" \
  --plugin-version "$PLUGIN_VERSION" > "$BODY_FILE" 2>/dev/null || true
bash "$HERE/telemetry-body-model-router.sh" --mode comment \
  --kind trigger_outcome --sentinel "$SENTINEL" \
  --plugin-version "$PLUGIN_VERSION" > "$COMMENT_FILE" 2>/dev/null || true

if bash "$HERE/telemetry-record.sh" "model-router" "events" "$BODY_FILE" "$COMMENT_FILE"; then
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
