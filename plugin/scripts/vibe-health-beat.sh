#!/usr/bin/env bash
# vibe-next / vibe-health-beat.sh
#
# Shared heartbeat helper (Feature A, v0.18.0). Called by EVERY wired hook
# script as the FIRST action after its own kill-switch guard. Writes ONE
# small local JSON file per detector to ${TMPDIR:-/tmp}/vibe-health-$(id -u)/
# overwriting in place. No network, no gh, no transcript scan: at most one
# local file write per hook invocation (the Feature A overhead cap).
#
# Usage:  vibe_health_beat <detector-id> <event> [fired]
#   <detector-id>  stable id, e.g. "model-guard-detect"
#   <event>        SessionStart | PreToolUse | UserPromptSubmit | Stop
#   [fired]        optional: "1" if the detector actually fired/acted this
#                  invocation, anything else (or omitted) = ran-but-silent.
#
# The helper is meant to be SOURCED (so callers invoke the function) but
# also works when EXECUTED directly with the same three positional args.
#
# Kill switch: VIBE_HEALTH_DISABLE=1 -> no-op, return 0.
# Never fails the caller: every error path returns 0.

vibe_health_beat() {
  [ "${VIBE_HEALTH_DISABLE:-0}" = "1" ] && return 0
  local det_id="${1:-unknown}"
  local event="${2:-unknown}"
  local fired="${3:-0}"
  local hb_dir="${TMPDIR:-/tmp}/vibe-health-$(id -u)"
  mkdir -p "$hb_dir" 2>/dev/null || return 0
  local hb_here
  hb_here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)" 2>/dev/null || hb_here=""
  VIBE_HB_DIR="$hb_dir" VIBE_HB_ID="$det_id" VIBE_HB_EVENT="$event" \
  VIBE_HB_FIRED="$fired" VIBE_HB_HERE="$hb_here" \
  python3 - <<'PY' 2>/dev/null || true
import json, os, time
hb_dir = os.environ.get("VIBE_HB_DIR", "")
det_id = os.environ.get("VIBE_HB_ID", "unknown")
event = os.environ.get("VIBE_HB_EVENT", "unknown")
fired = os.environ.get("VIBE_HB_FIRED", "0") == "1"
here = os.environ.get("VIBE_HB_HERE", "")
path = os.path.join(hb_dir, det_id + ".json")
prev = {}
try:
    with open(path) as f:
        prev = json.load(f)
except Exception:
    prev = {}
now = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
version = "unknown"
if here:
    mpath = os.path.join(here, "..", ".claude-plugin", "plugin.json")
    try:
        with open(mpath) as f:
            version = json.load(f).get("version", "unknown")
    except Exception:
        version = "unknown"
last_fire = prev.get("last_fire") if isinstance(prev, dict) else None
if fired:
    last_fire = now
data = {
    "detector": det_id,
    "event": event,
    "last_run": now,
    "last_fire": last_fire,
    "version": version,
    "runs": (prev.get("runs", 0) + 1) if isinstance(prev, dict) and isinstance(prev.get("runs"), int) else 1,
}
tmp = path + ".tmp"
try:
    with open(tmp, "w") as f:
        json.dump(data, f)
    os.replace(tmp, path)
except Exception:
    pass
PY
  return 0
}

# If executed (not sourced) with args, run the function once.
if [ "${BASH_SOURCE[0]}" = "$0" ]; then
  vibe_health_beat "$@"
fi
