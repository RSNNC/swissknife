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

# All tempfiles created by this script are registered here so the EXIT trap
# can clean them even on early-exit / subprocess crash / SIGTERM. The pre-v0.4.2
# script had a single-file trap on $IN and an explicit `rm -f` at the end
# (line ~164) that did not run on every termination path; 783 leaked files
# observed in /tmp 2026-05-21 (261 record runs × 3 prefixes lam/prompt/inj).
# SIGKILL is unhandleable; the `find +7 days` background cleanup in inject.sh
# stays as the safety net.
TMPFILES_TO_CLEAN=()
trap 'rm -f "${TMPFILES_TO_CLEAN[@]}" 2>/dev/null || true' EXIT

IN="$(mktemp -t vibe-explain-stop-in.XXXXXX)"
TMPFILES_TO_CLEAN+=("$IN")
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

# Recover the sentinel written by the inject hook.
SENTINEL_DIR="${TMPDIR:-/tmp}/vibe-explanation-gate-$(id -u)"
SID_PREFIX="${SESSION_ID:0:8}"
SENTINEL="$SENTINEL_DIR/${SID_PREFIX}.json"

USER_PROMPT=""
INJECTED=""
CWD=""
TRANSCRIPT_PATH=""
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
  # Extract prompt + injected + transcript_path into temp files (may be long).
  PROMPT_FILE="$(mktemp -t vibe-explain-prompt.XXXXXX)"
  TMPFILES_TO_CLEAN+=("$PROMPT_FILE")
  INJECTED_FILE="$(mktemp -t vibe-explain-inj.XXXXXX)"
  TMPFILES_TO_CLEAN+=("$INJECTED_FILE")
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
  TRANSCRIPT_PATH="$(python3 - "$SENTINEL" <<'PY' 2>/dev/null
import json, sys
try:
    d = json.load(open(sys.argv[1]))
except Exception:
    d = {}
print(d.get("transcript_path") or "")
PY
)"
fi

# Compose full-turn response. Preferred path: read transcript_path JSONL,
# locate the user event matching the sentinel prompt, concatenate every
# assistant text after it (covers multi-AskUserQuestion turns where
# last_assistant_message is only the final segment — see issue capture
# truncation analysed 2026-05-21 on turn #6 of issue #64).
# Fallback: hook-stdin last_assistant_message (legacy v0.3.0 behavior).
LAM_FILE="$(mktemp -t vibe-explain-lam.XXXXXX)"
TMPFILES_TO_CLEAN+=("$LAM_FILE")
if [ -n "$TRANSCRIPT_PATH" ] && [ -s "$TRANSCRIPT_PATH" ] && [ -n "$USER_PROMPT" ]; then
  python3 - "$IN" "$SENTINEL" "$TRANSCRIPT_PATH" "$LAM_FILE" <<'PY' 2>/dev/null
import json, sys
in_path, sentinel_path, transcript_path, out_path = sys.argv[1:5]
try:
    sentinel = json.load(open(sentinel_path))
except Exception:
    sentinel = {}
target = (sentinel.get("prompt") or "").strip()

events = []
try:
    for line in open(transcript_path):
        try:
            events.append(json.loads(line))
        except Exception:
            pass
except Exception:
    events = []

# Find the most recent user event whose content equals the sentinel prompt.
start = None
if target:
    for i in range(len(events) - 1, -1, -1):
        ev = events[i]
        if ev.get("type") != "user":
            continue
        msg = ev.get("message") or {}
        c = msg.get("content")
        if isinstance(c, str) and c.strip() == target:
            start = i
            break

if start is None:
    # Couldn't anchor the turn: fall back to last_assistant_message.
    try:
        hi = json.load(open(in_path))
    except Exception:
        hi = {}
    open(out_path, "w").write(hi.get("last_assistant_message") or "")
else:
    # Find the NEXT UserPromptSubmit (user event with string content) after start.
    # That marks the end of the current turn. If none found, we are at the latest
    # turn -> read to end of file.
    end = len(events)
    for j in range(start + 1, len(events)):
        ev = events[j]
        if ev.get("type") != "user":
            continue
        msg = ev.get("message") or {}
        c = msg.get("content")
        if isinstance(c, str):
            end = j
            break
    pieces = []
    for ev in events[start + 1:end]:
        if ev.get("type") != "assistant":
            continue
        msg = ev.get("message") or {}
        for ct in msg.get("content", []) or []:
            if isinstance(ct, dict) and ct.get("type") == "text":
                t = ct.get("text") or ""
                if t:
                    pieces.append(t)
    open(out_path, "w").write("\n\n".join(pieces))
PY
else
  # No transcript path or no sentinel prompt: legacy fallback.
  python3 - "$IN" "$LAM_FILE" <<'PY' 2>/dev/null
import json, sys
try:
    d = json.load(open(sys.argv[1]))
except Exception:
    d = {}
open(sys.argv[2], "w").write(d.get("last_assistant_message") or "")
PY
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

# v0.8.0 anomaly-only telemetry gate. Davide 2026-05-22: telemetry should
# fire only on anomalies, not on every Stop. Pre-v0.8.0 explanation-gate
# commented issue #65 every single turn, producing 22 comments in ~11h of
# real session work (progetto-g dogfood). Signal-to-noise was near
# zero. We now gate by a deterministic anomaly heuristic before recording:
# fire ONLY when (a) the user prompt is plausibly a request for
# explanation (long enough + contains an interrogative cue) AND (b) the
# assistant response contains NO recognisable trace of the 5-part
# template (zero markers from a small closed set). Operational
# commands and short prompts never fire. Conservative posture: false
# negatives preferred over false positives (a missed weak-template turn
# costs nothing; a recorded clean turn is what we're killing).
ANOMALY=0
if [ -n "$USER_PROMPT" ] && [ -s "$LAM_FILE" ]; then
  ANOMALY="$(PROMPT_TEXT="$USER_PROMPT" python3 - "$LAM_FILE" <<'PY' 2>/dev/null
import os, re, sys
prompt = (os.environ.get("PROMPT_TEXT") or "").strip()
response = open(sys.argv[1], encoding="utf-8", errors="replace").read()

# (a) prompt likely an explanation request?
# v0.10.1: classifier tightened after the 2026-05-27 audit on the
# 11-event v0.10.0 sample (project memory): 8-9 of 11 firings were FP
# because lexical cues like `perché` / `come` / `cosa` matched as
# causal conjunctions, relative pronouns or manner adverbs inside
# operational task requests. Three conjunctive conditions now:
#   (i)   len(prompt) >= 30 AND `?` somewhere in prompt
#   (ii)  at least one lexical interrogative cue from closed IT+EN list
#         (NB: `quanto` removed — counting question, not explanation)
#   (iii) first word of the prompt is NOT in the closed imperative-verb
#         list (operational task verbs like fai/estrai/analizza/scarica
#         that anchored the FPs #5/#8/#9 of the 2026-05-27 sample)
plausibly_explain = False
if len(prompt) >= 30 and "?" in prompt:
    # v0.14.x Fix B (audit 2026-06-04 on issue #70: 11/14 FPs were cue
    # words used NON-interrogatively). Two cue tiers:
    #   strong = explicit question / explanation-seeking verbs ->
    #            interrogative wherever they appear. The IT explanation-
    #            seeking phrases (aiutami a capire / non capisco / mi spieghi /
    #            fammi capire) were ADDED after the 2026-06-04 replay showed
    #            the sentence-initial-only weak rule dropped the two clearest
    #            genuine "explanation request, no template" turns (events
    #            b4cc2cf7 "aiutami a capire", 46d8f882 "non capisco perché").
    strong = re.search(
        r"(?:\bdimmi\b|\bspiegami\b|\bspiega\b|\bmi spieghi\b|"
        r"\bfammi capire\b|\baiutami a capire\b|\bvorrei capire\b|"
        r"\bnon (?:ho )?cap|"
        r"\bhow\b|\bwhy\b|\bwhat\b|\bwhich\b|\btell me\b|\bexplain\b)",
        prompt, re.IGNORECASE,
    )
    #   weak = come/perché/cosa/quale/quali. These also mean "as" /
    #          "because" / relative pronoun, so they count ONLY when they
    #          OPEN a sentence (prompt start, after . ? ! or "ma ").
    weak = re.search(
        r"(?:^|[.?!]\s+|\bma\b\s+)\s*(?:perch[éè]|come|cosa|quale|quali)\b",
        prompt, re.IGNORECASE,
    )
    interrog = strong or weak
    first_word_m = re.match(r"\s*[\"'`*_>\-]*\s*([A-Za-zÀ-ÿ']+)", prompt)
    first_word = first_word_m.group(1).lower() if first_word_m else ""
    imperative_first = first_word in {
        # IT imperatives / 2nd-person forms used as commands
        "fai", "fa", "procedi", "prosegui", "continua", "estrai",
        "scarica", "analizza", "crea", "genera", "scrivi", "leggi",
        "esegui", "avvia", "lancia", "mostra", "mostrami", "elenca",
        "rimuovi", "cancella", "elimina", "sposta", "copia", "aggiorna",
        "modifica", "cambia", "riscrivi", "aggiungi", "installa",
        "testa", "verifica", "controlla", "inizializza", "apri",
        "chiudi", "vai", "salva", "sistema", "aggiusta", "fixa",
        "prepara", "imposta", "usa", "chiama", "conta", "trova",
        "cerca", "carica",
        # EN imperatives commonly used as task verbs
        "do", "fix", "update", "write", "read", "create", "delete",
        "remove", "start", "stop", "list", "show", "count", "test",
        "open", "close", "refactor", "rename", "move", "copy",
        "install", "deploy", "save", "load",
        # Git/CLI verbs used imperatively
        "switch", "commit", "push", "pull", "build", "run", "init",
        "merge", "rebase", "clone",
    }
    # Confirmation / ability openers (mi confermi / riesci a / puoi / posso /
    # hai un / c'è) are decision, lookup or task asks — never a request for a
    # 5-part explanation (audit 2026-06-04 on issue #70).
    opener_block = re.match(
        r"\s*[\"'`*_>\-]*\s*(?:mi\s+confermi|confermami|puoi|riesci|"
        r"hai\s+un|c'[èe]|ci\s+sono|posso|devo)\b",
        prompt, re.IGNORECASE,
    )
    if interrog and not imperative_first and not opener_block:
        plausibly_explain = True

if not plausibly_explain:
    print(0); sys.exit(0)

# (b) response contains template markers? Small closed list.
# v0.10.2: accept optional trailing period INSIDE the bold (e.g.
# `**What.**` instead of `**What**:`). The 2026-05-27 audit on issue
# #70 found one cosmetic FP (#1, `tutto ok ... Perché?`) where the
# response actually applied the 5-part template with periods inside
# the bold pairs and the strict marker regex missed all 5 markers,
# recording template_markers=0 as if no template was applied.
markers = [
    r"\*\*What\.?\*\*", r"\*\*Why\.?\*\*", r"\*\*Expected outcome\.?\*\*",
    r"\*\*User context\.?\*\*", r"\*\*(?:Concrete\s+)?[Uu]se[-\s]?case\.?\*\*",
    r"\*\*Cosa\.?\*\*", r"\*\*Perch[éè]\.?\*\*", r"\*\*Risultato atteso\.?\*\*",
    r"\*\*Contesto utente\.?\*\*",
    r"^\s*1\.\s+\*\*", r"^\s*2\.\s+\*\*", r"^\s*3\.\s+\*\*",
    # v0.14.x Fix A (audit 2026-06-04): the model often emits the number
    # INSIDE the bold — `**1. What**`, `**4. User context — ...:**`. The
    # `[^*]*` tail absorbs any trailing parenthetical before the closing **.
    r"\*\*\s*\d+\.\s*What\b[^*]*\*\*", r"\*\*\s*\d+\.\s*Why\b[^*]*\*\*",
    r"\*\*\s*\d+\.\s*Expected outcome\b[^*]*\*\*",
    r"\*\*\s*\d+\.\s*User context\b[^*]*\*\*",
    r"\*\*\s*\d+\.\s*(?:Concrete\s+)?[Uu]se[-\s]?case\b[^*]*\*\*",
    r"\*\*\s*\d+\.\s*Cosa\b[^*]*\*\*", r"\*\*\s*\d+\.\s*Perch[éè]\b[^*]*\*\*",
    r"\*\*\s*\d+\.\s*Risultato atteso\b[^*]*\*\*",
    r"\*\*\s*\d+\.\s*Contesto utente\b[^*]*\*\*",
]
hits = 0
for pat in markers:
    if re.search(pat, response, re.IGNORECASE | re.MULTILINE):
        hits += 1
        if hits >= 2:
            break

# Anomaly = explanation prompt + < 2 markers found in response.
print(1 if hits < 2 else 0)
PY
)"
fi

if [ "${ANOMALY:-0}" != "1" ]; then
  # Normal turn (operational command, short prompt, or template visibly
  # applied) — no telemetry recorded. EXIT trap still cleans tempfiles.
  exit 0
fi

# Compose body via the dedicated explain composer (separate from the canonical
# 9-section schema by deliberate scope: this category has 3 distinct snippets).
BODY_FILE="$(mktemp -t vibe-explain-body.XXXXXX)"
TMPFILES_TO_CLEAN+=("$BODY_FILE")
COMMENT_FILE="$(mktemp -t vibe-explain-cmt.XXXXXX)"
TMPFILES_TO_CLEAN+=("$COMMENT_FILE")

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

# v0.3.0: critique-agent removed. Rationale (issue #64, 2026-05-21):
# spawning a sub-Claude on every Stop produced ~13 telemetry events per
# real user turn (cascading hooks via inherited sentinel), 116 KB recursive
# comments, and a dishonest "independent reviewer" disclaimer (the reviewer
# received both prompt and response so was not blind). Telemetry now logs
# raw turn data only; any future auto-critique should be in-line (no
# subprocess) and cheap.

# Cleanup is handled by the EXIT trap registered at the top of the script
# (TMPFILES_TO_CLEAN). No explicit rm needed here — keeping the trap as the
# single point of truth avoids the divergence that produced the v0.3.0 leak.

exit 0
