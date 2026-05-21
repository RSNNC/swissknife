#!/usr/bin/env bash
# probe-explanation-gate.sh — end-to-end smoke for the explanation-gate
# detector. Verifies:
#   1. UserPromptSubmit hook fires, writes sentinel, injects template
#   2. Stop hook fires, reads sentinel, calls the body composer + recorder
#   3. Critique spawn is correctly suppressed when CRITIQUE_DISABLE=1
#   4. Recorder honors VIBE_TELEMETRY_DISABLE=1 (no gh calls)
#
# No GitHub issues are opened. No claude -p subagent is spawned for critique.

set -u
set -o pipefail

WORKDIR="$(mktemp -d -t probe-eg-cwd.XXXXXX)"
LOGDIR="$(mktemp -d -t probe-eg-log.XXXXXX)"
SETTINGS="$LOGDIR/settings.json"

cleanup() {
  rm -rf "$WORKDIR" "$LOGDIR"
}
trap cleanup EXIT

VIBE_NEXT="/workspace/vibe-next"
INJECT="$VIBE_NEXT/plugin/scripts/explanation-gate-inject.sh"
RECORD="$VIBE_NEXT/plugin/scripts/explanation-gate-record.sh"

# Wrap the real hooks with tee so we capture their stdout/stderr.
INJ_WRAP="$LOGDIR/inject-wrap.sh"
REC_WRAP="$LOGDIR/record-wrap.sh"
cat > "$INJ_WRAP" <<EOF
#!/usr/bin/env bash
exec env \\
  VIBE_TELEMETRY_DISABLE=1 \\
  VIBE_EXPLAIN_GATE_CRITIQUE_DISABLE=1 \\
  bash "$INJECT" 2>>"$LOGDIR/inject.stderr"
EOF
cat > "$REC_WRAP" <<EOF
#!/usr/bin/env bash
exec env \\
  VIBE_TELEMETRY_DISABLE=1 \\
  VIBE_EXPLAIN_GATE_CRITIQUE_DISABLE=1 \\
  bash "$RECORD" 2>>"$LOGDIR/record.stderr"
EOF
chmod +x "$INJ_WRAP" "$REC_WRAP"

cat > "$SETTINGS" <<EOF
{
  "hooks": {
    "UserPromptSubmit": [
      { "hooks": [ { "type": "command", "command": "$INJ_WRAP" } ] }
    ],
    "Stop": [
      { "hooks": [ { "type": "command", "command": "$REC_WRAP" } ] }
    ]
  }
}
EOF

echo "[probe] WORKDIR=$WORKDIR  LOGDIR=$LOGDIR"
echo "[probe] launching claude -p (telemetry+critique disabled)..."

( cd "$WORKDIR" && timeout 90 claude -p "Spiegami brevemente cosa fa la funzione print() in Python." --settings "$SETTINGS" --model claude-haiku-4-5-20251001 > "$LOGDIR/claude.stdout" 2> "$LOGDIR/claude.stderr" )
RC=$?
echo "[probe] claude exit code: $RC"

echo ""
echo "=== claude stdout (first 30 lines) ==="
head -n 30 "$LOGDIR/claude.stdout" 2>/dev/null || echo "(no stdout)"

echo ""
echo "=== inject hook stderr ==="
cat "$LOGDIR/inject.stderr" 2>/dev/null || echo "(empty)"

echo ""
echo "=== record hook stderr ==="
cat "$LOGDIR/record.stderr" 2>/dev/null || echo "(empty)"

echo ""
echo "=== sentinel files written by inject hook ==="
SENTINEL_DIR="${TMPDIR:-/tmp}/vibe-explanation-gate-$(id -u)"
if [ -d "$SENTINEL_DIR" ]; then
  ls -la "$SENTINEL_DIR" 2>/dev/null
  echo "--- newest sentinel content (truncated) ---"
  newest="$(ls -t "$SENTINEL_DIR"/*.json 2>/dev/null | head -1)"
  if [ -n "${newest:-}" ] && [ -f "$newest" ]; then
    python3 -c "
import json
d=json.load(open('$newest'))
print('keys:', sorted(d.keys()))
print('session_id:', d.get('session_id','?')[:24])
print('prompt:', repr((d.get('prompt') or '')[:120]))
print('injected[:80]:', repr((d.get('injected_template') or '')[:80]))
"
  else
    echo "(no sentinel json found)"
  fi
else
  echo "!! sentinel dir $SENTINEL_DIR does not exist — inject hook may not have run"
fi

echo ""
echo "[probe] DONE"
