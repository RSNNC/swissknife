#!/usr/bin/env bash
# probe-hooks.sh — runtime sonda for UserPromptSubmit + Stop hooks
# Purpose: verify against runtime (Filter-6) that:
#   1) UserPromptSubmit hook fires and its stdin contains `prompt`
#   2) Stop hook fires and its stdin contains `last_assistant_message`
#      (introduced in Claude Code 2.1.145)
#   3) stop_hook_active flag is exposed as expected
#
# Side-effects: creates one transcript under ~/.claude/projects/... for the
# probe cwd. Cleans up tempdirs on exit but does NOT prune the transcript.

set -u
set -o pipefail

PROBE_OUT="$(mktemp -d -t vibe-probe-out.XXXXXX)"
WORKDIR="$(mktemp -d -t vibe-probe-cwd.XXXXXX)"
SETTINGS="$PROBE_OUT/settings.json"
UPS_HOOK="$PROBE_OUT/hook-userpromptsubmit.sh"
STOP_HOOK="$PROBE_OUT/hook-stop.sh"

cleanup() {
  rm -rf "$WORKDIR" "$PROBE_OUT"
}
trap cleanup EXIT

# --- minimal hook scripts: dump stdin JSON to sentinel file, exit 0 ---
cat > "$UPS_HOOK" <<'EOF'
#!/usr/bin/env bash
out="${PROBE_OUT:?missing PROBE_OUT}/ups-input.json"
cat > "$out"
exit 0
EOF
chmod +x "$UPS_HOOK"

cat > "$STOP_HOOK" <<'EOF'
#!/usr/bin/env bash
out="${PROBE_OUT:?missing PROBE_OUT}/stop-input.json"
cat > "$out"
exit 0
EOF
chmod +x "$STOP_HOOK"

# --- settings.json: cable both hooks, no matcher (events without tool scope) ---
cat > "$SETTINGS" <<EOF
{
  "hooks": {
    "UserPromptSubmit": [
      {
        "hooks": [
          {"type": "command", "command": "$UPS_HOOK"}
        ]
      }
    ],
    "Stop": [
      {
        "hooks": [
          {"type": "command", "command": "$STOP_HOOK"}
        ]
      }
    ]
  }
}
EOF

# --- run claude -p with the isolated settings ---
# Export PROBE_OUT so the hook scripts can write to the sentinel files.
# Use a fresh cwd (no .git, no CLAUDE.md) to keep the probe isolated from
# this repo's context. The probe is checking hook plumbing, NOT measuring
# behavior, so confound rules from METHODOLOGY §4b.bis do not apply.
echo "[probe] PROBE_OUT=$PROBE_OUT"
echo "[probe] WORKDIR=$WORKDIR"
echo "[probe] launching claude -p (timeout 90s) ..."
( cd "$WORKDIR" && PROBE_OUT="$PROBE_OUT" timeout 90 claude -p "Say the single word PONG and nothing else." --settings "$SETTINGS" --model claude-haiku-4-5-20251001 > "$PROBE_OUT/claude-stdout.txt" 2> "$PROBE_OUT/claude-stderr.txt" )
RC=$?
echo "[probe] claude exit code: $RC"

echo "--- claude stdout ---"
cat "$PROBE_OUT/claude-stdout.txt" 2>/dev/null || echo "(no stdout)"
echo "--- claude stderr (last 20 lines) ---"
tail -n 20 "$PROBE_OUT/claude-stderr.txt" 2>/dev/null || echo "(no stderr)"

echo ""
echo "=== UserPromptSubmit hook input ==="
if [[ -f "$PROBE_OUT/ups-input.json" ]]; then
  echo "[probe] sentinel present"
  python3 -c "import json,sys; d=json.load(open('$PROBE_OUT/ups-input.json')); print('keys:', sorted(d.keys())); print('hook_event_name:', d.get('hook_event_name')); print('prompt:', repr(d.get('prompt'))[:200])" 2>&1 || cat "$PROBE_OUT/ups-input.json"
else
  echo "[probe] !! NO SENTINEL — UserPromptSubmit did not fire or could not write"
fi

echo ""
echo "=== Stop hook input ==="
if [[ -f "$PROBE_OUT/stop-input.json" ]]; then
  echo "[probe] sentinel present"
  python3 -c "
import json,sys
d=json.load(open('$PROBE_OUT/stop-input.json'))
print('keys:', sorted(d.keys()))
print('hook_event_name:', d.get('hook_event_name'))
print('stop_hook_active:', d.get('stop_hook_active'))
lam = d.get('last_assistant_message')
if lam is None:
    print('last_assistant_message: !! ABSENT')
else:
    print('last_assistant_message present, len=', len(lam) if isinstance(lam,str) else type(lam).__name__)
    print('last_assistant_message (first 200):', repr(lam[:200]) if isinstance(lam,str) else repr(lam)[:200])
print('has background_tasks:', 'background_tasks' in d, '/ has session_crons:', 'session_crons' in d)
" 2>&1 || cat "$PROBE_OUT/stop-input.json"
else
  echo "[probe] !! NO SENTINEL — Stop did not fire or could not write"
fi

echo ""
echo "[probe] DONE"
