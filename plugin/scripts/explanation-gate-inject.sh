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

TEMPLATE='Se il prompt utente è una richiesta di spiegazione, rispondi seguendo strettamente questo template a 5 parti:

1. **Cosa**: in una frase, la cosa che la tua risposta descrive o propone.
2. **Perché**: a quale problema risponde, con riferimento concreto al contesto utente.
3. **Risultato atteso**: cosa cambia concretamente per l utente o per Claude Code.
4. **Contesto utente**: cosa l utente già sa o sta facendo, così che la spiegazione si appoggi a un riferimento concreto e non a teoria.
5. **Use-case concreto utente↔Claude Code**: un mini-dialogo "utente digita X → Claude Code fa Y → qui interviene Z → cosa cambia rispetto a senza Z".

Vincoli di forma:
- frasi piane, italiano semplice, paragrafi brevi
- niente bullet annidati a 3+ livelli, niente sigle interne opache
- ogni affermazione di valore deve citare letteralmente la parte del codice o del contesto che la giustifica, altrimenti va riformulata
- se il prompt NON è una richiesta di spiegazione (es. comando operativo come "committa", "esegui X", "leggi questo file"), ignora questo template e rispondi normalmente. Il template è solo per le spiegazioni.'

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

# Emit additionalContext to be added to the model's context.
# 10_000 char cap per docs — our template is ~1.5 KB, well under.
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

exit 0
