#!/usr/bin/env bash
# vibe-next / explanation-gate-inject.sh
#
# UserPromptSubmit hook. For every user prompt, injects an additionalContext
# block that asks the model to follow a 5-part explanation template when the
# prompt is a request for explanation. The injection is unconditional in this
# first version (decided 2026-05-21): always inject, let the model judge by
# itself whether the prompt is an explanation request, and let telemetry
# measure when the injection was useful vs wasted. The trigger heuristic
# (when to inject) is the explicit next refinement, driven by data.
#
# Also persists the current prompt + injected text + session metadata to a
# per-session sentinel file so the Stop hook (which sees last_assistant_message
# but not the prompt) can stitch the full event together.
#
# Kill switch: VIBE_EXPLAIN_GATE_DISABLE=1 -> exit 0 silently, no injection,
# no sentinel. Telemetry kill switch (VIBE_TELEMETRY_DISABLE) is honored by
# the recorder downstream, not here.
#
# Never block: any error -> stderr warning, exit 0, no additionalContext.

set -u

if [ "${VIBE_EXPLAIN_GATE_DISABLE:-0}" = "1" ]; then
  exit 0
fi

. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/vibe-health-beat.sh"
vibe_health_beat "explanation-gate-inject" "UserPromptSubmit" "0"

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Read hook stdin (JSON) into a temp file once; we need session_id and prompt.
IN="$(mktemp -t vibe-explain-in.XXXXXX)"
trap 'rm -f "$IN"' EXIT
cat > "$IN"

# Reviewer-loop guard. The critique-agent (when enabled) spawned a sub-Claude
# whose own UserPromptSubmit fired this hook, overwriting the real-user
# sentinel with the reviewer prompt and producing 3-level recursive payloads
# (issue #64, 2026-05-21). v0.3.0 removes the critique-agent; this guard is
# kept as belt-and-braces against any future sub-Claude spawned by our hooks.
# Match the well-known reviewer preamble verbatim — narrow on purpose to
# avoid false positives on real user prompts that happen to discuss reviewers.
if grep -qF 'You are an independent reviewer evaluating whether a Claude Code response' "$IN" 2>/dev/null; then
  exit 0
fi

# Best-effort cleanup of stale sentinel + temp files older than 7 days.
# Silent; never fails the hook. Runs in background so it does not delay
# additionalContext emission.
(
  find "${TMPDIR:-/tmp}/vibe-explanation-gate-$(id -u)" -maxdepth 1 -type f -mtime +7 -delete 2>/dev/null
  find "${TMPDIR:-/tmp}" -maxdepth 1 -type f -name 'vibe-explain-*' -mtime +7 -delete 2>/dev/null
) >/dev/null 2>&1 &
disown 2>/dev/null || true

SESSION_ID="$(python3 -c "
import json,sys
try:
    d=json.load(open('$IN'))
    print(d.get('session_id') or '', end='')
except Exception:
    pass
" 2>/dev/null)"

PROMPT="$(python3 -c "
import json,sys
try:
    d=json.load(open('$IN'))
    print(d.get('prompt') or '', end='')
except Exception:
    pass
" 2>/dev/null)"

# Cue-gate (B5/P-inject): the 5-part template helps only when the prompt is
# actually an explanation request. Reuse the shared classifier's
# is_explanation_request — the SAME predicate the Stop recorder gates anomaly
# on (explanation-gate-record.sh) — so injection fires exactly on the turns
# telemetry would evaluate. Every other prompt: no additionalContext (no token
# tax), mirroring rhetoric-guard-inject.sh / model-router-trigger.sh. The
# sentinel below is still written every turn (local file, zero token cost) so
# the recorder is unchanged.
IS_EXPL="$(python3 - "$IN" "$HERE/explanation-gate-classify.py" <<'PY' 2>/dev/null
import importlib.util, json, sys
in_path, mod_path = sys.argv[1:3]
try:
    prompt = (json.load(open(in_path)).get("prompt") or "")
except Exception:
    print("0"); sys.exit(0)
try:
    spec = importlib.util.spec_from_file_location("egc", mod_path)
    egc = importlib.util.module_from_spec(spec); spec.loader.exec_module(egc)
    print("1" if egc.is_explanation_request(prompt) else "0")
except Exception:
    print("0")
PY
)"

# Sentinel for cross-hook stitching. One file per session_id prefix.
SENTINEL_DIR="${TMPDIR:-/tmp}/vibe-explanation-gate-$(id -u)"
mkdir -p "$SENTINEL_DIR" 2>/dev/null || true
SID_PREFIX="${SESSION_ID:0:8}"
if [ -n "$SID_PREFIX" ]; then
  SENTINEL="$SENTINEL_DIR/${SID_PREFIX}.json"
else
  # No session id -> per-process fallback. Stop hook will not match this.
  SENTINEL="$SENTINEL_DIR/nosession-$$.json"
fi

TEMPLATE='If the user prompt is a request for explanation, answer strictly following this 5-part template:

1. **What**: in one sentence, what your answer describes or proposes.
2. **Why**: which problem it addresses, with concrete reference to the user context.
3. **Expected outcome**: what concretely changes for the user or for Claude Code.
4. **User context**: what the user already knows or is doing, so that the explanation grounds on a concrete reference and not theory.
5. **Concrete use-case user↔Claude Code**: a short dialogue "user types X → Claude Code does Y → here Z kicks in → what changes vs without Z".

Form constraints:
- plain sentences, simple English, short paragraphs
- no 3+ level nested bullets, no opaque internal acronyms
- every value claim must literally cite the part of code or context that justifies it, otherwise rephrase
- if the prompt is NOT a request for explanation (e.g. operational command like "commit", "run X", "read this file"), ignore this template and answer normally. The template is for explanations only.'

# Persist sentinel for the Stop hook. Best-effort; failure does not block.
python3 - "$IN" "$SENTINEL" "$TEMPLATE" <<'PY' 2>/dev/null || true
import json, sys, os, time
in_path, sentinel_path, tmpl = sys.argv[1], sys.argv[2], sys.argv[3]
try:
    d = json.load(open(in_path))
except Exception:
    d = {}
data = {
    "ts": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
    "session_id": d.get("session_id") or "",
    "cwd": d.get("cwd") or "",
    "transcript_path": d.get("transcript_path") or "",
    "prompt": d.get("prompt") or "",
    "injected_template": tmpl,
}
tmp = sentinel_path + ".tmp"
with open(tmp, "w") as f:
    json.dump(data, f)
os.replace(tmp, sentinel_path)
PY

# Emit additionalContext to the model's context — ONLY when the prompt is an
# explanation request (cue-gate above). 10_000 char cap per docs; template ~1.5KB.
if [ "${IS_EXPL:-0}" = "1" ]; then
python3 - "$TEMPLATE" <<'PY' 2>/dev/null
import json, sys
tmpl = sys.argv[1]
out = {
  "hookSpecificOutput": {
    "hookEventName": "UserPromptSubmit",
    "additionalContext": tmpl
  }
}
print(json.dumps(out))
PY
fi

exit 0
