#!/usr/bin/env bash
# vibe-next / auto-pull-main-record.sh
#
# Stop hook for AUTO-PULL-MAIN. After the first assistant turn of a
# session that produced an auto-pull-main sentinel (set by the
# SessionStart hook auto-pull-main-detect.sh):
#   1. Read the sentinel.
#   2. Inspect the transcript JSONL of the current session.
#   3. Compute three observable outcomes:
#        - did the model call AskUserQuestion at all this session?
#        - did the user select an option (and which index)?
#        - did the model run any git command (count of Bash tool_uses
#          whose command starts with `git`)?
#   4. Emit an anonymised telemetry event under
#      `[auto-pull-main] events` issue, signature 'events'.
#   5. Mark sentinel as recorded so subsequent Stops in the same session
#      do not re-record.
#
# Telemetry-only by design. No decision: block ever.
#
# Kill switches:
#   VIBE_AUTOPULL_DISABLE=1     -> exit 0 (same kill as detect.sh)
#   VIBE_TELEMETRY_DISABLE=1    -> honored downstream by telemetry-record.sh

set -u

if [ "${VIBE_AUTOPULL_DISABLE:-0}" = "1" ]; then
  exit 0
fi

. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/vibe-health-beat.sh"
vibe_health_beat "auto-pull-main-record" "Stop" "0"

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

TMPFILES_TO_CLEAN=()
trap 'rm -f "${TMPFILES_TO_CLEAN[@]}" 2>/dev/null || true' EXIT

IN="$(mktemp -t vibe-autopull-stop-in.XXXXXX)"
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
SENTINEL_DIR="${TMPDIR:-/tmp}/vibe-auto-pull-main-$(id -u)"
SENTINEL="$SENTINEL_DIR/${SID_PREFIX}.json"

# No sentinel = this session did not have an auto-pull-main directive
# (not a git repo, /clear, aligned case, kill switch, etc.). Nothing to record.
[ -s "$SENTINEL" ] || exit 0

# Already recorded? Detect via the `recorded` flag in the sentinel.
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

# Inspect transcript for AskUserQuestion + Bash(git ...) tool_uses.
# v0.24.0: the parser also writes the diagnostic answer text (the off-menu
# answer, or the unparsed tool_result text) to ASK_ANSWER_FILE; the body
# composer renders it only under VIBE_TELEMETRY_RAW=1 (default-OFF).
ASK_ANSWER_FILE="$(mktemp -t vibe-autopull-ans.XXXXXX)"
TMPFILES_TO_CLEAN+=("$ASK_ANSWER_FILE")
TURN_FACTS="$(python3 - "${TRANSCRIPT_PATH}" "${ASK_ANSWER_FILE}" <<'PY' 2>/dev/null
import json, sys

path = sys.argv[1]
raw_out = sys.argv[2] if len(sys.argv) > 2 else None
ask_called = False
ask_option_idx = -1  # 1-based; -1 = no answer; 0 = unparseable; -2 = off-menu
git_cmd_count = 0
ask_answer_raw = ""  # diagnostic text for the two non-mapped outcomes

if not path or path == "-":
    print("0 -1 0"); sys.exit(0)

try:
    lines = list(open(path))
except Exception:
    print("0 -1 0"); sys.exit(0)

# Walk every assistant tool_use + corresponding tool_result.
# Capture FIRST AskUserQuestion call only (the one we directed in
# additionalContext); count ALL git Bash calls across the session.
ask_tool_use_id = None
for line in lines:
    try:
        ev = json.loads(line)
    except Exception:
        continue
    if ev.get("type") == "assistant":
        msg = ev.get("message") or {}
        for ct in msg.get("content", []) or []:
            if not isinstance(ct, dict):
                continue
            if ct.get("type") != "tool_use":
                continue
            name = (ct.get("name") or "").lower()
            if name == "askuserquestion" and not ask_called:
                ask_called = True
                ask_tool_use_id = ct.get("id")
            elif name == "bash":
                cmd = ((ct.get("input") or {}).get("command") or "").lstrip()
                if cmd.startswith("git "):
                    git_cmd_count += 1
    elif ev.get("type") == "user" and ask_tool_use_id and ask_option_idx == -1:
        # User-side messages carry tool_result blocks with the option.
        # Guard is `== -1` (not `< 0`) so the new off-menu sentinel `-2`
        # is stable once set and not overwritten by a later user event.
        msg = ev.get("message") or {}
        content = msg.get("content")
        if isinstance(content, list):
            for ct in content:
                if not isinstance(ct, dict):
                    continue
                if ct.get("type") != "tool_result":
                    continue
                if ct.get("tool_use_id") != ask_tool_use_id:
                    continue
                # tool_result body is implementation-defined; try to find a 1-based index.
                body = ct.get("content")
                text = ""
                if isinstance(body, list):
                    for b in body:
                        if isinstance(b, dict) and b.get("type") == "text":
                            text += (b.get("text") or "")
                elif isinstance(body, str):
                    text = body
                # Primary parse: the real AskUserQuestion tool_result shape
                # (runtime-observed 2026-06-11, audit: the old numeric-prefix
                # heuristic had a 0% success rate — all 9 live events on #74
                # were answered_unparseable):
                #   Your questions have been answered: "<question>"="<answer>".
                # Extract the last ="..." span and map it onto the CLOSED
                # option lists from detect.sh: option (2) always starts with
                # Skip/Stay, option (1) with Stash/Push/Rebase/Checkout.
                import re as _re
                answers = _re.findall(r'="([^"]+)"', text)
                cand = answers[-1].lstrip() if answers else ""
                if cand.startswith(("Skip", "Stay")):
                    ask_option_idx = 2
                elif cand.startswith(("Stash", "Push", "Rebase", "Checkout")):
                    ask_option_idx = 1
                # Fallback: a "1." / "(1)" / "1)" prefix at the answer start.
                if ask_option_idx < 0:
                    t = text.lstrip()
                    for idx in (1, 2, 3, 4):
                        if t.startswith(f"{idx}.") or t.startswith(f"({idx})") or t.startswith(f"{idx})"):
                            ask_option_idx = idx
                            break
                # Still not a closed-list option. v0.24.0: split the old
                # catch-all `0` into two deterministically-separable classes
                # so #74's answered_unparseable stops conflating two things:
                #   -2 off-menu  -> we DID extract an `="..."` answer span but
                #      it maps to no closed option => user answered via "Other"
                #      / free-text (working-as-intended; live-proven 2026-06-27
                #      with `="2 poi 1"`). Diagnostic = the answer itself.
                #    0 unparseable -> a user tool_result exists but no `="..."`
                #      span at all => genuine format miss. Diagnostic = the
                #      whole tool_result text, to see the unrecognised shape.
                if ask_option_idx < 0:
                    if answers:
                        ask_option_idx = -2
                        ask_answer_raw = cand
                    elif text.strip():
                        ask_option_idx = 0
                        ask_answer_raw = text.strip()

# Persist the diagnostic answer text. Gating to VIBE_TELEMETRY_RAW happens
# in the body composer; here it is written only to a local temp (cleaned on
# EXIT), never posted directly.
if raw_out and ask_answer_raw:
    try:
        open(raw_out, "w", encoding="utf-8").write(ask_answer_raw)
    except Exception:
        pass

print(int(ask_called), ask_option_idx, git_cmd_count)
PY
)"

ASK_CALLED="$(echo "$TURN_FACTS" | awk '{print $1}')"
ASK_OPTION="$(echo "$TURN_FACTS" | awk '{print $2}')"
GIT_CMDS="$(echo "$TURN_FACTS" | awk '{print $3}')"
ASK_CALLED="${ASK_CALLED:-0}"
ASK_OPTION="${ASK_OPTION:--1}"
GIT_CMDS="${GIT_CMDS:-0}"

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

SIGNATURE="events"
CATEGORY="auto-pull-main"

BODY_FILE="$(mktemp -t vibe-autopull-body.XXXXXX)"
TMPFILES_TO_CLEAN+=("$BODY_FILE")
COMMENT_FILE="$(mktemp -t vibe-autopull-cmt.XXXXXX)"
TMPFILES_TO_CLEAN+=("$COMMENT_FILE")

bash "$HERE/telemetry-body-auto-pull-main.sh" --mode create \
  --signature "$SIGNATURE" \
  --sentinel "$SENTINEL" \
  --ask-called "$ASK_CALLED" \
  --ask-option "$ASK_OPTION" \
  --ask-answer-file "$ASK_ANSWER_FILE" \
  --git-cmds "$GIT_CMDS" \
  --plugin-version "$PLUGIN_VERSION" \
  --claude-version "$CLAUDE_VERSION" \
  --os "$OS_VERSION" \
  --gh-version "$GH_VERSION" \
  > "$BODY_FILE" 2>/dev/null || true

bash "$HERE/telemetry-body-auto-pull-main.sh" --mode comment \
  --signature "$SIGNATURE" \
  --sentinel "$SENTINEL" \
  --ask-called "$ASK_CALLED" \
  --ask-option "$ASK_OPTION" \
  --ask-answer-file "$ASK_ANSWER_FILE" \
  --git-cmds "$GIT_CMDS" \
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
