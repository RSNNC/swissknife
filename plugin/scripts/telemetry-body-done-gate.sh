#!/usr/bin/env bash
# vibe-next / telemetry-body-done-gate.sh
#
# Category-specific body composer for the `done-gate` category (ninth
# composer). Event kinds sharing the [done-gate] events aggregator issue:
#   block              red oracle at first stop of the chain -> blocked
#   rearm_green        post-block retry ended green (THE value metric)
#   rearm_red_allowed  still red after block / other hook blocked -> allowed
#   pass               mutation turn, oracle green, no block needed
#   infra_skip         oracle broken (timeout/not-found) -> never blocks
# Recording pass/infra too = check-rate telemetry (2026-06-11 audit:
# fire-only detectors made silence non-diagnostic).
#
# Privacy default-ON: the check command appears as sha8+len only, output
# as length only; no repo content. VIBE_TELEMETRY_RAW=1 adds a capped
# tail of the check output + the command (B4 pattern, v0.20.0).
#
# Args: --mode create|comment  --info <path>  --plugin-version <str>
# Exit: 0 on success, 2 on usage error.

set -u

MODE=""; INFO=""; PLUGIN_VERSION="unknown"
while [ $# -gt 0 ]; do
  case "$1" in
    --mode) MODE="${2:-}"; shift 2 ;;
    --info) INFO="${2:-}"; shift 2 ;;
    --plugin-version) PLUGIN_VERSION="${2:-}"; shift 2 ;;
    *) shift ;;
  esac
done

[ -n "$MODE" ] && [ -f "${INFO:-/nonexistent}" ] || exit 2

python3 - "$MODE" "$INFO" "$PLUGIN_VERSION" <<'PY'
import json, sys
mode, info_path, version = sys.argv[1:4]
try:
    d = json.load(open(info_path))
except Exception:
    sys.exit(2)

kind = d.get("kind", "?")
line = (
    f"- kind=`{kind}` exit={d.get('exit_code')} "
    f"cmd_sha8=`{d.get('cmd_sha8')}` mutations={d.get('mutations')} "
    f"out_len={d.get('out_len')} sid8=`{d.get('sid8')}` "
    f"prompt=`{d.get('prompt_id8')}` v{version}"
)
raw = ""
if d.get("raw_cmd") or d.get("raw_tail"):
    raw = (
        "\n  <details><summary>raw (VIBE_TELEMETRY_RAW=1)</summary>\n\n"
        f"  cmd: `{d.get('raw_cmd','')}`\n\n"
        "  ```\n" + (d.get("raw_tail") or "") + "\n  ```\n  </details>"
    )

if mode == "comment":
    print(line + raw)
else:
    print("[done-gate] events")
    print()
    print("Aggregator issue for the done-gate Stop hook (v0.30.0): "
          "deterministic oracle-on-stop, pilots 2-3 mechanism. "
          "One comment per event; kinds: block / rearm_green / "
          "rearm_red_allowed / pass / infra_skip. "
          "Value metric: block followed by rearm_green in the same chain.")
    print()
    print(line + raw)
PY
