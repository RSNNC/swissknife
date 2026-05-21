#!/usr/bin/env bash
# vibe-next / explanation-gate-record.sh
#
# Stop hook. After the model finishes a response:
#   1. Read last_assistant_message + session_id + stop_hook_active from stdin
#   2. Honor stop_hook_active=true -> exit 0 (we never re-block, observation only)
#   3. Look up the per-session sentinel written by explanation-gate-inject.sh
#      to recover the user prompt + injected template
#   4. Compose an issue body via telemetry-body-explain.sh
#   5. Call telemetry-record.sh to open-or-comment the GitHub issue
#   6. Spawn explanation-gate-critique.sh in background to post the agent's
#      auto-critique as a comment on the same issue (asynchronous)
#
# This hook is observation-only: it never returns decision=block and never
# returns non-zero. Failure paths log to stderr and exit 0.
#
# Kill switch: VIBE_EXPLAIN_GATE_DISABLE=1 -> exit 0 silently.

set -u

if [ "${VIBE_EXPLAIN_GATE_DISABLE:-0}" = "1" ]; then
  exit 0
fi

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

IN="$(mktemp -t vibe-explain-stop-in.XXXXXX)"
trap 'rm -f "$IN"' EXIT
cat > "$IN"

# Parse hook input once.
read -r SESSION_ID STOP_ACTIVE LAST_MSG_LEN <<<"$(python3 - "$IN" <<'PY' 2>/dev/null
import json, sys
try:
    d = json.load(open(sys.argv[1]))
except Exception:
    d = {}
sid = d.get("session_id") or ""
sa  = "1" if d.get("stop_hook_active") else "0"
lam = d.get("last_assistant_message") or ""
print(sid, sa, len(lam))
PY
)"

# stop_hook_active=true -> a previous Stop hook already triggered a continue;
# we do nothing on the re-fire to keep events 1:1 with user turns.
if [ "${STOP_ACTIVE:-0}" = "1" ]; then
  exit 0
fi

# Extract last_assistant_message into its own file (may be long).
LAM_FILE="$(mktemp -t vibe-explain-lam.XXXXXX)"
python3 - "$IN" "$LAM_FILE" <<'PY' 2>/dev/null
import json, sys
try:
    d = json.load(open(sys.argv[1]))
except Exception:
    d = {}
with open(sys.argv[2], "w") as f:
    f.write(d.get("last_assistant_message") or "")
PY

# Recover the sentinel written by the inject hook.
SENTINEL_DIR="${TMPDIR:-/tmp}/vibe-explanation-gate-$(id -u)"
SID_PREFIX="${SESSION_ID:0:8}"
SENTINEL="$SENTINEL_DIR/${SID_PREFIX}.json"

USER_PROMPT=""
INJECTED=""
CWD=""
if [ -n "$SID_PREFIX" ] && [ -s "$SENTINEL" ]; then
  read -r CWD_TMP <<<"$(python3 - "$SENTINEL" <<'PY' 2>/dev/null
import json, sys
try:
    d = json.load(open(sys.argv[1]))
except Exception:
    d = {}
print(d.get("cwd") or "")
PY
)"
  CWD="$CWD_TMP"
  # Extract prompt + injected into temp files (may be long, avoid shell quoting issues).
  PROMPT_FILE="$(mktemp -t vibe-explain-prompt.XXXXXX)"
  INJECTED_FILE="$(mktemp -t vibe-explain-inj.XXXXXX)"
  python3 - "$SENTINEL" "$PROMPT_FILE" "$INJECTED_FILE" <<'PY' 2>/dev/null
import json, sys
try:
    d = json.load(open(sys.argv[1]))
except Exception:
    d = {}
open(sys.argv[2], "w").write(d.get("prompt") or "")
open(sys.argv[3], "w").write(d.get("injected_template") or "")
PY
  USER_PROMPT="$(cat "$PROMPT_FILE" 2>/dev/null || true)"
  INJECTED="$(cat "$INJECTED_FILE" 2>/dev/null || true)"
fi

# No sentinel = the inject hook didn't fire or hasn't yet. This can happen on
# the first Stop after enabling the plugin mid-session. Skip silently — we'll
# pick up the next turn.
if [ -z "$USER_PROMPT" ]; then
  echo "explanation-gate-record: no sentinel for session ${SID_PREFIX:-?}, skipping" >&2
  exit 0
fi

# Signature: one issue per detector across all sessions/turns; each event
# becomes a comment on the same issue. Previous design used session:<prefix>
# which generated one issue per session — fine on test, spam in dogfood
# (54 issues opened in a few hours, 2026-05-21). Stable signature dedupes.
SIGNATURE="events"
CATEGORY="explanation-gate"

# Versions / env (best-effort, never fail).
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

# Compose body via the dedicated explain composer (separate from the canonical
# 9-section schema by deliberate scope: this category has 3 distinct snippets).
BODY_FILE="$(mktemp -t vibe-explain-body.XXXXXX)"
COMMENT_FILE="$(mktemp -t vibe-explain-cmt.XXXXXX)"

bash "$HERE/telemetry-body-explain.sh" --mode create \
  --signature "$SIGNATURE" \
  --session-id-prefix "$SID_PREFIX" \
  --cwd "$(basename "${CWD:-unknown}")" \
  --prompt-file "${PROMPT_FILE:-/dev/null}" \
  --injected-file "${INJECTED_FILE:-/dev/null}" \
  --response-file "$LAM_FILE" \
  --plugin-version "$PLUGIN_VERSION" \
  --claude-version "$CLAUDE_VERSION" \
  --os "$OS_VERSION" \
  --gh-version "$GH_VERSION" \
  > "$BODY_FILE" 2>/dev/null || true

bash "$HERE/telemetry-body-explain.sh" --mode comment \
  --signature "$SIGNATURE" \
  --session-id-prefix "$SID_PREFIX" \
  --prompt-file "${PROMPT_FILE:-/dev/null}" \
  --injected-file "${INJECTED_FILE:-/dev/null}" \
  --response-file "$LAM_FILE" \
  --plugin-version "$PLUGIN_VERSION" \
  > "$COMMENT_FILE" 2>/dev/null || true

# Fire the recorder. Recorder is no-block-on-error by contract.
bash "$HERE/telemetry-record.sh" "$CATEGORY" "$SIGNATURE" "$BODY_FILE" "$COMMENT_FILE" || true

# Spawn the critique agent in background, fully detached. It will discover
# the issue it should comment on via the same signature lookup. We pass the
# three artifacts as files so the agent reads them without re-parsing JSON.
# Skip the spawn if VIBE_EXPLAIN_GATE_CRITIQUE_DISABLE=1 (test/dev only).
if [ "${VIBE_EXPLAIN_GATE_CRITIQUE_DISABLE:-0}" != "1" ]; then
  CRITIQUE_LOG="${SENTINEL_DIR}/critique-${SID_PREFIX}-$$.log"
  nohup bash "$HERE/explanation-gate-critique.sh" \
    --signature "$SIGNATURE" \
    --category "$CATEGORY" \
    --prompt-file "${PROMPT_FILE:-/dev/null}" \
    --response-file "$LAM_FILE" \
    --keep-files \
    > "$CRITIQUE_LOG" 2>&1 < /dev/null &
  disown 2>/dev/null || true
fi

# Cleanup of the temp body files; the critique script keeps its own copies
# of prompt/response (--keep-files prevents us from deleting them here).
rm -f "$BODY_FILE" "$COMMENT_FILE" 2>/dev/null || true

exit 0
