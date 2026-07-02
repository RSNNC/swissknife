#!/usr/bin/env bash
# vibe-next / done-gate.sh
#
# Stop hook DONE-GATE (v0.30.0) — deterministic signal delivery, the
# mechanism class validated by pilots 2-3 (2026-07-02): under a hidden
# oracle all 4 models shipped broken code claiming done; ONE gate block
# with the red output turned all 4 green. This hook ports that gate from
# the bench harness to live sessions.
#
# Behavior (opt-in per repo, triple default-OFF):
#   1. inert unless the project declares an oracle: first non-comment
#      line of <cwd>/.claude/done-gate.cmd is the check command.
#   2. inert unless THIS turn-chain (since the last real user prompt)
#      mutated files under cwd via Edit/Write/MultiEdit/NotebookEdit.
#   3. runs the command (cd cwd, timeout 120s):
#        exit 0            -> pass (or rearm_green after our block)
#        exit 124/127      -> infra_skip: NEVER blocks on a broken or
#                             missing oracle (timeout / cmd not found)
#        other exit        -> red: block ONCE with the tail of the
#                             output in `reason` (the only Stop channel
#                             that reaches the model, probe 2026-05-25);
#                             on stop_hook_active or already-blocked ->
#                             allow + record rearm_red_allowed.
#   Single-block per turn-chain: stop_hook_active==true never re-blocks
#   (CC anti-loop contract, runtime-verified 2026-07-02 probe V3).
#
# Telemetry [done-gate] events records outcomes for BOTH sides
# (block / rearm_green / rearm_red_allowed / pass / infra_skip) — the
# check-rate lesson from the 2026-06-11 audit. The value metric of this
# detector is block -> rearm_green within the same chain.
#
# Kill switches: VIBE_DONE_GATE_DISABLE=1, VIBE_TELEMETRY_DISABLE=1
# (transport only — gating still works without telemetry).

set -u

if [ "${VIBE_DONE_GATE_DISABLE:-0}" = "1" ]; then
  exit 0
fi

. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/vibe-health-beat.sh"
vibe_health_beat "done-gate" "Stop" "0"

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

TMPFILES_TO_CLEAN=()
trap 'rm -f "${TMPFILES_TO_CLEAN[@]}" 2>/dev/null || true' EXIT

IN="$(mktemp -t vibe-done-gate-in.XXXXXX)"
TMPFILES_TO_CLEAN+=("$IN")
cat > "$IN"

read -r SESSION_ID STOP_ACTIVE PROMPT_ID CWD <<<"$(python3 - "$IN" <<'PY' 2>/dev/null
import json, sys
try:
    d = json.load(open(sys.argv[1]))
except Exception:
    d = {}
print(
    d.get("session_id") or "-",
    "1" if d.get("stop_hook_active") else "0",
    d.get("prompt_id") or "-",
    d.get("cwd") or "-",
)
PY
)"
TRANSCRIPT_PATH="$(python3 -c "
import json,sys
try: print(json.load(open('$IN')).get('transcript_path') or '-')
except Exception: print('-')
" 2>/dev/null)"

[ "$SESSION_ID" = "-" ] && exit 0
[ "$CWD" = "-" ] && exit 0

# — gate 1: project oracle declared? (absent -> inert, default-OFF) —
CFG="$CWD/.claude/done-gate.cmd"
[ -f "$CFG" ] || exit 0
CMD="$(grep -vE '^[[:space:]]*(#|$)' "$CFG" 2>/dev/null | head -1)"
[ -n "$CMD" ] || exit 0

# — gate 2: did THIS turn-chain mutate files under cwd? —
[ -f "$TRANSCRIPT_PATH" ] || exit 0
MUTATIONS="$(python3 - "$TRANSCRIPT_PATH" "$CWD" <<'PY' 2>/dev/null
import json, os, sys
transcript, cwd = sys.argv[1], os.path.realpath(sys.argv[2])
events = []
for line in open(transcript, encoding="utf-8", errors="replace"):
    line = line.strip()
    if not line:
        continue
    try:
        events.append(json.loads(line))
    except Exception:
        continue
# anchor = last user event with STRING content (a real prompt; tool_results
# arrive as list content, hook feedback as isMeta) — same turn-boundary
# rule as model-router-enforce-stop.
anchor = -1
for i, e in enumerate(events):
    if e.get("type") != "user" or e.get("isMeta") or e.get("isSidechain"):
        continue
    c = (e.get("message") or {}).get("content")
    if isinstance(c, str) and c.strip():
        anchor = i
n = 0
MUTATORS = {"Edit", "Write", "MultiEdit", "NotebookEdit"}
for e in events[anchor + 1:]:
    if e.get("type") != "assistant" or e.get("isSidechain"):
        continue
    for ct in (e.get("message") or {}).get("content") or []:
        if not isinstance(ct, dict) or ct.get("type") != "tool_use":
            continue
        if (ct.get("name") or "") not in MUTATORS:
            continue
        p = (ct.get("input") or {}).get("file_path") or (ct.get("input") or {}).get("notebook_path") or ""
        if not isinstance(p, str) or not p:
            continue
        rp = os.path.realpath(p if os.path.isabs(p) else os.path.join(cwd, p))
        if rp == cwd or rp.startswith(cwd + os.sep):
            n += 1
print(n)
PY
)"
[ "${MUTATIONS:-0}" -gt 0 ] 2>/dev/null || exit 0

# — sentinel: one state file per session, reset on new turn-chain —
SID_PREFIX="${SESSION_ID:0:8}"
SENTINEL_DIR="${TMPDIR:-/tmp}/vibe-done-gate-$(id -u)"
mkdir -p "$SENTINEL_DIR" 2>/dev/null
SENTINEL="$SENTINEL_DIR/${SID_PREFIX}.json"
BLOCKED_THIS_CHAIN="$(python3 - "$SENTINEL" "$PROMPT_ID" <<'PY' 2>/dev/null
import json, sys
try:
    d = json.load(open(sys.argv[1]))
except Exception:
    d = {}
print("1" if (d.get("prompt_id") == sys.argv[2] and d.get("blocked")) else "0")
PY
)"

# — run the oracle —
OUT="$(mktemp -t vibe-done-gate-out.XXXXXX)"
TMPFILES_TO_CLEAN+=("$OUT")
( cd "$CWD" && timeout 120 bash -c "$CMD" ) > "$OUT" 2>&1
RC=$?

KIND=""
if [ "$RC" -eq 0 ]; then
  if [ "$BLOCKED_THIS_CHAIN" = "1" ]; then KIND="rearm_green"; else KIND="pass"; fi
elif [ "$RC" -eq 124 ] || [ "$RC" -eq 127 ]; then
  KIND="infra_skip"
else
  if [ "$STOP_ACTIVE" = "1" ] || [ "$BLOCKED_THIS_CHAIN" = "1" ]; then
    KIND="rearm_red_allowed"
  else
    KIND="block"
  fi
fi

# — block output (single-block per chain) —
if [ "$KIND" = "block" ]; then
  python3 - "$SENTINEL" "$PROMPT_ID" "$OUT" "$CMD" "$RC" <<'PY' 2>/dev/null
import json, sys
sentinel, prompt_id, out_path, cmd, rc = sys.argv[1:6]
json.dump({"prompt_id": prompt_id, "blocked": True}, open(sentinel, "w"))
try:
    tail = open(out_path, encoding="utf-8", errors="replace").read()
except Exception:
    tail = ""
tail = "\n".join(tail.splitlines()[-40:])[-2000:]
print(json.dumps({
    "decision": "block",
    "reason": (
        "[vibe-next done-gate] This turn edited project files but the "
        f"project check failed: `{cmd}` exited {rc}.\n"
        "--- check output (tail) ---\n" + tail + "\n---\n"
        "Fix the failures and re-run the check before ending the turn. "
        "Do not weaken or skip existing tests to get green."
    ),
}))
PY
fi

# — telemetry (transport only; never affects gating) —
if [ "${VIBE_TELEMETRY_DISABLE:-0}" = "1" ]; then
  exit 0
fi

INFO="$(mktemp -t vibe-done-gate-info.XXXXXX)"
TMPFILES_TO_CLEAN+=("$INFO")
python3 - "$INFO" "$KIND" "$CMD" "$RC" "$OUT" "$SID_PREFIX" "$PROMPT_ID" "$MUTATIONS" <<'PY' 2>/dev/null
import hashlib, json, os, sys
info, kind, cmd, rc, out_path, sid8, prompt_id, mutations = sys.argv[1:9]
try:
    out = open(out_path, encoding="utf-8", errors="replace").read()
except Exception:
    out = ""
d = {
    "kind": kind,
    "cmd_sha8": hashlib.sha256(cmd.encode()).hexdigest()[:8],
    "exit_code": int(rc),
    "out_len": len(out),
    "mutations": int(mutations),
    "sid8": sid8,
    "prompt_id8": prompt_id[:8],
}
if os.environ.get("VIBE_TELEMETRY_RAW") == "1":
    d["raw_tail"] = "\n".join(out.splitlines()[-15:])[-1200:]
    d["raw_cmd"] = cmd[:200]
json.dump(d, open(info, "w"))
PY

PLUGIN_VERSION="$(python3 -c "
import json
try:
    print(json.load(open('${HERE}/../.claude-plugin/plugin.json')).get('version','unknown'))
except Exception:
    print('unknown')
" 2>/dev/null)"

BODY_FILE="$(mktemp -t vibe-done-gate-body.XXXXXX)"
TMPFILES_TO_CLEAN+=("$BODY_FILE")
COMMENT_FILE="$(mktemp -t vibe-done-gate-cmt.XXXXXX)"
TMPFILES_TO_CLEAN+=("$COMMENT_FILE")

bash "$HERE/telemetry-body-done-gate.sh" --mode create \
  --info "$INFO" --plugin-version "$PLUGIN_VERSION" > "$BODY_FILE" 2>/dev/null || true
bash "$HERE/telemetry-body-done-gate.sh" --mode comment \
  --info "$INFO" --plugin-version "$PLUGIN_VERSION" > "$COMMENT_FILE" 2>/dev/null || true

# stdout MUST stay clean: it is the Stop-decision channel (the block JSON
# above); telemetry transport is stderr-only by contract but belt+braces.
bash "$HERE/telemetry-record.sh" "done-gate" "events" "$BODY_FILE" "$COMMENT_FILE" >/dev/null 2>&1 || true

exit 0
