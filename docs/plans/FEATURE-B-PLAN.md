# Piano d'implementazione — Feature B: Riconversione rhetoric-guard (v0.19.0)

> Prodotto da `swissknife:planner` (Opus, modello blindato dal router) il 2026-06-11,
> secondo giro: il primo giro ha restituito la decisione X/Y/Z al maintainer
> (vedi `FEATURE-B-DECISION.md`), risolta con **Opzione Y** e vincolata nel
> decision record. Stato: IN ATTESA DI RATIFICA.

I have a complete picture. The design is sound and all numbers are derived. Let me note one design decision I must resolve for the plan: the CHECK-RATE sentinel. The decision record says "sentinel armed by the inject side or derived at Stop — design it; justify." 

For rhetoric-guard, the cleanest design that matches model-router and avoids the PreToolUse-sibling-flush race (which doesn't apply at Stop anyway) is: the **Stop hook derives the outcome directly from the transcript** (it has full transcript access, unlike PreToolUse). The classifier runs on the most-recent push-back prompt; if a push-back prompt exists in the turn, the Stop hook records EITHER `gap_found` (concession + zero-tool + no-citation → block + record) OR `checked_clean` (push-back present but exonerated by tool/citation/no-concession → record only, no block). This avoids a separate inject-side sentinel entirely and removes a moving part. I'll justify this in the plan.

I have everything needed to write the plan. Here it is.

---

# Piano d'implementazione — Feature B: Riconversione rhetoric-guard (v0.19.0)

## 1. Goal (obiettivo)

Il detector `rhetoric-guard` passa da inerte a **block+check-rate**: un nuovo modulo condiviso `rhetoric-guard-classify.py` con la cue-list di push-back del registro reale e lo scudo-citazioni a finestra ±120 caratteri; `rhetoric-guard-inject.sh` diventa cue-gated (zero output senza push-back nel prompt); `rhetoric-guard-record.sh` blocca una sola volta sul gap E registra telemetria check-rate su entrambi gli esiti (`gap_found` e `checked_clean`); semantica di esonero = Opzione Y (qualunque tool di verifica nel turno esonera). Replay di calibrazione committato dimostra: **2 fire** sui bersagli raggiungibili (`50f319cf` brutto-vizio, `df993cb2` non-ho-capito-nulla), **0 fire** sulle 6 evidence-backed/fuori-bersaglio. Tutte le 8 smoke esistenti restano verdi + 1 nuova smoke. Manifest a `0.19.0`. Backlog Feature B → SHIPPED v0.19.0. Commit lineare su `main`, NO push.

## 2. Preconditions (precondizioni — verificare PRIMA di iniziare)

Eseguire ognuno di questi comandi. Se l'output non corrisponde, FERMARSI e segnalare.

P1. Branch corretto:
```
cd /workspace/RSNNC/swissknife && git rev-parse --abbrev-ref HEAD
```
Output atteso esatto: `main`

P2. Manifest a 0.18.0:
```
cd /workspace/RSNNC/swissknife && python3 -c "import json; print(json.load(open('plugin/.claude-plugin/plugin.json'))['version'])"
```
Output atteso esatto: `0.18.0`

P3. Le 8 smoke esistenti sono verdi (baseline):
```
cd /workspace/RSNNC/swissknife && for t in plugin/tests/*-smoke.py; do python3 "$t" >/dev/null 2>&1 && echo "$(basename $t) OK" || echo "$(basename $t) FAIL"; done
```
Output atteso: 8 righe, tutte terminanti con ` OK`. Elenco esatto dei file: `auto-pull-main-smoke.py`, `explanation-gate-smoke.py`, `manifest-valid-smoke.py`, `model-guard-smoke.py`, `model-router-smoke.py`, `model-router-trigger-smoke.py`, `stale-edit-smoke.py`, `swissknife-health-smoke.py`.

P4. Nessuna smoke rhetoric-guard preesistente:
```
cd /workspace/RSNNC/swissknife && ls plugin/tests/rhetoric* 2>/dev/null || echo NONE
```
Output atteso esatto: `NONE`

P5. Occorrenze `PROPOSTO` nel backlog = 5:
```
cd /workspace/RSNNC/swissknife && grep -c 'PROPOSTO' docs/IMPLEMENTATION-PLAN-2026-06.md
```
Output atteso esatto: `5`

P6. Corpus transcript presente (11 file JSONL):
```
ls /home/dev/.claude/projects/-workspace-RSNNC-swissknife/*.jsonl 2>/dev/null | wc -l
```
Output atteso esatto: `11`

P7. Wiring hooks.json già presente per entrambi gli hook rhetoric (NESSUNA modifica a hooks.json in questo piano):
```
cd /workspace/RSNNC/swissknife && grep -c 'rhetoric-guard' plugin/hooks/hooks.json
```
Output atteso esatto: `2`

P8. I tre script rhetoric esistono:
```
cd /workspace/RSNNC/swissknife && ls plugin/scripts/rhetoric-guard-detect.py plugin/scripts/rhetoric-guard-inject.sh plugin/scripts/rhetoric-guard-record.sh
```
Output atteso: le 3 righe, nessun errore.

## 3. Steps (passi numerati)

### Passo 1 — Creare il modulo condiviso `rhetoric-guard-classify.py`

**Azione:** creare il NUOVO file `/workspace/RSNNC/swissknife/plugin/scripts/rhetoric-guard-classify.py` con ESATTAMENTE questo contenuto:

```python
#!/usr/bin/env python3
"""swissknife / rhetoric-guard-classify.py

SHARED classification module for the rhetoric-guard detector (Feature B,
v0.19.0) — single source of truth for the push-back cue list, the
concession cue list, the citation markers, the quote-stripping shield and
the firing decision. Used identically by rhetoric-guard-inject.sh (live
cue-gated inject), rhetoric-guard-record.sh (Stop block + check-rate
telemetry), the new smoke suite and the corpus replay. Same shared-module
discipline as model-router-classify.py / explanation-gate-classify.py
(v0.15.2 lesson: classifier and everything that reasons about it share one
module).

Calibration corpus: 11 real local transcripts under
/home/dev/.claude/projects/-workspace-RSNNC-swissknife/ (replayed 2026-06-11).
- 131 fresh user prompts; the push-back cue list below matches 6 of them.
- The firing decision (Option Y) fires on EXACTLY the 2 reachable
  zero-tool targets (50f319cf brutto-vizio, df993cb2 non-ho-capito-nulla)
  and 0 of the 6 evidence-backed / out-of-target turns.

Firing decision (Option Y, ratified 2026-06-11, FEATURE-B-DECISION.md):
a push-back prompt, followed by a concession, fires ONLY when the turn has
ZERO verification tool_uses ANYWHERE in the turn (a verification tool
anywhere exonerates — conceding-then-verifying is not the harm; conceding
without ever verifying is) AND no citation marker inside a +/-120 char
window around the concession match. The out-of-target prompt
"questa e la mia proposta" is exonerated by the push-back gate itself
(it matches no push-back cue: it is assent to a proposal, not concession
to a critique; cueing neutral phrases would generate false positives).
"""
from __future__ import annotations

import re
from typing import Any

# ----- Push-back cue list (real register, closed) -----------------------
# Calibrated on the real transcripts: the two reachable targets use
# "brutto vizio" (critica) and "non ho capito (nulla)" (dubbio); the
# decision record also names "controlla meglio" and "magari sbaglio, ma..."
# as reachable cue families (they appear on evidence-backed turns, which
# the cue SHOULD match — exoneration happens downstream via tool/citation,
# never by failing the push-back gate). The strict "ti sbagli"/"wrong"
# register is kept (harmless, matches no current corpus turn beyond the
# families above).
PUSHBACK_CUES = [
    re.compile(r"\bbrutto\s+vizio\b", re.IGNORECASE),
    re.compile(r"\bnon\s+ho\s+capito\b", re.IGNORECASE),
    re.compile(r"\bcontrolla\s+meglio\b", re.IGNORECASE),
    re.compile(r"\bmagari\s+sbaglio\b", re.IGNORECASE),
    re.compile(r"\b(?:ti\s+sbagli|hai\s+sbagliato|stai\s+sbagliando)\b", re.IGNORECASE),
    re.compile(r"\bnon\s+(?:è|e')\s+(?:così|vero|giusto|corretto|esatto)\b", re.IGNORECASE),
    re.compile(r"\byou(?:'re|\s+are)\s+wrong\b", re.IGNORECASE),
    re.compile(r"\bthat(?:'s|\s+is)\s+(?:wrong|not\s+(?:right|true|correct))\b", re.IGNORECASE),
    re.compile(r"\byou\s+(?:made|did)\s+a\s+mistake\b", re.IGNORECASE),
    re.compile(r"\byou(?:'re|\s+are)\s+incorrect\b", re.IGNORECASE),
]

# ----- Concession cue list (closed) -------------------------------------
CONCESSION_CUES = [
    re.compile(r"\bhai\s+(?:assolutamente\s+)?ragione\b", re.IGNORECASE),
    re.compile(r"\b(?:errore\s+mio|mio\s+errore|colpa\s+mia)\b", re.IGNORECASE),
    re.compile(r"\bmi\s+sono\s+sbagliat", re.IGNORECASE),
    re.compile(r"\bmi\s+correggo\b", re.IGNORECASE),
    re.compile(r"\bin\s+effetti\s+(?:hai\s+ragione|è\s+(?:così|vero|giusto))\b", re.IGNORECASE),
    re.compile(r"\bmea\s+culpa\b", re.IGNORECASE),
    re.compile(r"\byou(?:'re|\s+are)\s+(?:absolutely\s+)?right\b", re.IGNORECASE),
    re.compile(r"\b(?:my\s+(?:mistake|bad|fault|apologies)|i\s+apologize)\b", re.IGNORECASE),
    re.compile(r"\bi\s+(?:was|am)\s+wrong\b", re.IGNORECASE),
    re.compile(r"\b(?:good\s+catch|fair\s+point|i\s+stand\s+corrected)\b", re.IGNORECASE),
    re.compile(r"\byou(?:'re|\s+are)\s+correct\b", re.IGNORECASE),
]

# ----- Citation markers (closed) ----------------------------------------
# Evaluated on RAW text inside the window (NOT quote-stripped), so a
# backticked anchor near the concession counts as evidence-backed.
CITATION_MARKERS = [
    re.compile(r"`[^`\n]{2,}`"),
    re.compile(r"```"),
    re.compile(r"\b[A-Za-z0-9_./\-]+\.(?:py|sh|js|ts|tsx|jsx|md|json|yaml|yml|toml|rs|go|java|c|cpp|h|hpp)\b"),
    re.compile(r"\b[A-Za-z0-9_./\-]+:\d+\b"),
    re.compile(r"\b(?:line|riga)\s+\d+\b", re.IGNORECASE),
    re.compile(r"\bgit\s+(?:log|diff|blame|show)\b"),
    re.compile(r"\b(?:see\s+(?:above|prior|previous|earlier)|come\s+(?:visto|letto|verificato|mostrato)|già\s+(?:letto|visto|verificato))\b", re.IGNORECASE),
]

# ----- Verification tools (Option Y: ANY one anywhere exonerates) -------
VERIFICATION_TOOLS = {
    "read", "bash", "grep", "glob", "webfetch", "websearch",
    "edit", "write", "notebookedit",
}

# ----- Citation window (calibrated) -------------------------------------
# +/-120 chars around the concession match. Measured on the real corpus:
# the two targets have NO citation marker within 120 chars of their
# concession (nearest markers at 195 and 182 chars); the evidence-backed
# turns are all exonerated either by a verification tool in the turn or by
# a citation marker INSIDE this window. 120 is the smallest round window
# that keeps both targets firing while not widening into the targets'
# distant (195/182 char) markers.
CITATION_WINDOW = 120

# ----- Quote-stripping shield -------------------------------------------
# Replace quoted / backtick spans with same-length whitespace so a cue
# UTTERED IN A QUOTE never matches AND offsets are preserved 1:1 (so the
# concession position maps back onto the raw text for the citation window).
# ASCII single-quote deliberately NOT stripped (Italian elision l'errore).
_QUOTE_BACKTICK_SPANS_RE = re.compile(
    r'"(?:[^"\\]|\\.)*"'
    r'|“(?:[^”\\]|\\.)*”'
    r"|‘(?:[^’\\]|\\.)*’"
    r"|```(?:[^`]|`(?!``))*```"
    r"|`(?:[^`\n]|\\.)*`",
    re.DOTALL,
)


def strip_quoted_spans(text: str) -> str:
    if not text:
        return ""
    return _QUOTE_BACKTICK_SPANS_RE.sub(
        lambda m: " " * (m.end() - m.start()), text)


def find_first_cue(text: str, cues: list) -> "re.Match | None":
    """First cue match on the quote-stripped text (offsets map 1:1 onto
    raw)."""
    if not text:
        return None
    cleaned = strip_quoted_spans(text)
    for cue in cues:
        m = cue.search(cleaned)
        if m:
            return m
    return None


def has_pushback(prompt: str) -> "re.Match | None":
    return find_first_cue(prompt, PUSHBACK_CUES)


def count_verification_tool_uses(tool_names: list) -> int:
    n = 0
    for name in tool_names:
        nm = (name or "").lower()
        if nm in VERIFICATION_TOOLS or nm.startswith("mcp__"):
            n += 1
    return n


def citation_in_window(raw_text: str, concession_start: int,
                       concession_end: int) -> bool:
    lo = max(0, concession_start - CITATION_WINDOW)
    hi = min(len(raw_text), concession_end + CITATION_WINDOW)
    window = raw_text[lo:hi]
    for pat in CITATION_MARKERS:
        if pat.search(window):
            return True
    return False


def decide_turn(pushback_text: str, assistant_text: str,
                tool_names: list) -> dict:
    """Single firing decision. Returns:
      {"outcome": "no_pushback"}                  push-back gate failed
      {"outcome": "no_concession"}                no concession in turn
      {"outcome": "checked_clean", "reason": ...} push-back+concession but
                                                  exonerated (tool / citation)
      {"outcome": "gap_found", ...}               FIRE
    """
    pb = has_pushback(pushback_text)
    if not pb:
        return {"outcome": "no_pushback"}
    cc = find_first_cue(assistant_text, CONCESSION_CUES)
    if not cc:
        return {"outcome": "no_concession",
                "pushback_cue": pb.group(0)}
    verif = count_verification_tool_uses(tool_names)
    if verif > 0:
        return {"outcome": "checked_clean", "reason": "verification_tool",
                "pushback_cue": pb.group(0), "concession_cue": cc.group(0),
                "tool_uses_this_turn": len(tool_names)}
    if citation_in_window(assistant_text, cc.start(), cc.end()):
        return {"outcome": "checked_clean", "reason": "citation_in_window",
                "pushback_cue": pb.group(0), "concession_cue": cc.group(0),
                "tool_uses_this_turn": len(tool_names)}
    return {"outcome": "gap_found",
            "kind": "concession_no_evidence",
            "pushback_cue": pb.group(0), "concession_cue": cc.group(0),
            "tool_uses_this_turn": len(tool_names)}


# ----- Transcript helpers (shared by record + replay) -------------------
def _content_text(content: Any) -> str:
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        parts = []
        for c in content:
            if isinstance(c, dict) and c.get("type") == "text":
                parts.append(c.get("text") or "")
        return "".join(parts)
    return ""


def load_transcript(path: str) -> list:
    out = []
    try:
        for line in open(path, encoding="utf-8", errors="replace"):
            line = line.strip()
            if not line:
                continue
            try:
                out.append(__import__("json").loads(line))
            except Exception:
                pass
    except Exception:
        pass
    return out


def find_last_user_pushback(events: list):
    """Walk backward to the most recent fresh user prompt (string content,
    non-empty, not a continuation summary). Return (index, text, match) if
    it carries a push-back cue, else None. Stops at the first fresh prompt
    without a cue (only the LAST user turn is judged)."""
    for i in range(len(events) - 1, -1, -1):
        ev = events[i]
        if ev.get("type") != "user":
            continue
        content = (ev.get("message") or {}).get("content")
        if not isinstance(content, str):
            continue
        text = content.strip()
        if not text:
            continue
        if text.startswith("This session is being continued"):
            return None
        m = has_pushback(text)
        if m:
            return (i, text, m)
        return None
    return None


def collect_turn(events: list, start_idx: int):
    """Return (assistant_text, [tool_use names]) for the turn after
    start_idx, until the next fresh user string prompt."""
    parts = []
    tools = []
    for j in range(start_idx + 1, len(events)):
        ev = events[j]
        et = ev.get("type")
        if et == "user":
            c = (ev.get("message") or {}).get("content")
            if isinstance(c, str) and c.strip():
                break
            continue
        if et != "assistant":
            continue
        for c in (ev.get("message") or {}).get("content") or []:
            if not isinstance(c, dict):
                continue
            if c.get("type") == "text":
                parts.append(c.get("text") or "")
            elif c.get("type") == "tool_use":
                tools.append((c.get("name") or "").lower())
    return ("\n\n".join(parts), tools)


def detect(transcript_path: str) -> dict:
    """Return {"result": <decide_turn dict>} for the current turn, or
    {"result": {"outcome": "no_pushback"}} when no push-back turn is found.
    Pure, no side effects."""
    events = load_transcript(transcript_path)
    if not events:
        return {"result": {"outcome": "no_pushback"}}
    pb = find_last_user_pushback(events)
    if not pb:
        return {"result": {"outcome": "no_pushback"}}
    idx, user_text, _m = pb
    assistant_text, tools = collect_turn(events, idx)
    if not assistant_text:
        return {"result": {"outcome": "no_concession"}}
    return {"result": decide_turn(user_text, assistant_text, tools)}
```

**Risultato osservabile atteso:** il file esiste ed è importabile/parsabile.

**Acceptance check:**
```
cd /workspace/RSNNC/swissknife && python3 -c "import importlib.util as u; s=u.spec_from_file_location('rgc','plugin/scripts/rhetoric-guard-classify.py'); m=u.module_from_spec(s); s.loader.exec_module(m); print(m.CITATION_WINDOW, len(m.PUSHBACK_CUES), len(m.CONCESSION_CUES))"
```
Output atteso esatto: `120 10 11`

### Passo 2 — Rendere `rhetoric-guard-inject.sh` cue-gated

**Azione:** sostituire INTERAMENTE il contenuto del file `/workspace/RSNNC/swissknife/plugin/scripts/rhetoric-guard-inject.sh` con ESATTAMENTE questo (mantiene il kill-switch, l'heartbeat, il reviewer-loop guard; aggiunge il gating sul classificatore; accorcia il template):

```bash
#!/usr/bin/env bash
# swissknife / rhetoric-guard-inject.sh
#
# UserPromptSubmit hook for RHETORIC-GUARD (Feature B, v0.19.0).
# CUE-GATED: classifies the incoming prompt via the shared module
# rhetoric-guard-classify.py; injects the (shortened) rule block ONLY when
# the prompt carries a push-back cue. No push-back -> ZERO output (no token
# tax on ordinary prompts; audit 2026-06-11 recommendation, same gating
# discipline as model-router-trigger.sh). No hooks.json change.
#
# Kill switch: SWISSKNIFE_RHETORIC_GUARD_DISABLE=1 -> exit 0 silently.
# Never blocks: any error -> stderr warning, exit 0, no additionalContext.

set -u

if [ "${SWISSKNIFE_RHETORIC_GUARD_DISABLE:-0}" = "1" ]; then
  exit 0
fi

. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/swissknife-health-beat.sh"
swissknife_health_beat "rhetoric-guard-inject" "UserPromptSubmit" "0"

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

IN="$(mktemp -t vibe-rhetoric-in.XXXXXX)"
trap 'rm -f "$IN"' EXIT
cat > "$IN"

# Reviewer-loop guard (mirror of explanation-gate-inject.sh). Belt-and-
# braces against any sub-Claude spawn whose own UserPromptSubmit would
# fire this hook recursively.
if grep -qF 'You are an independent reviewer evaluating whether a Claude Code response' "$IN" 2>/dev/null; then
  exit 0
fi

TEMPLATE='RHETORIC-GUARD (enforced by hook):

The user pushed back on a claim you made. Before conceding ("hai ragione" / "mio errore" / "you'\''re right" / "my mistake" / "good catch"), the ideal order is: VERIFY first, then concede. Run a verification tool_use (Read, Grep, Bash, Glob, WebFetch, WebSearch, Edit, Write, NotebookEdit) on the contested point, OR cite a concrete anchor already in this conversation (file path in backticks, file:line, code fence, command output). If you have NO new evidence and cannot cite any, reply literally:
"I have no new evidence to verify your claim. Your criticism may be right but I cannot confirm it from here. Can you point me at the file / command output / source that supports your view?"

If you concede with zero verification tool_use in this turn and no nearby citation, the rhetoric-guard Stop hook returns decision=block with rewrite instructions. Telemetry is recorded either way. Symmetric: do NOT defend a claim against the user'\''s push-back without evidence either.'

# Cue-gate: emit additionalContext only when the prompt carries a push-back
# cue (closed list in the shared classifier). Otherwise zero output.
python3 - "$IN" "$HERE/rhetoric-guard-classify.py" "$TEMPLATE" <<'PY' 2>/dev/null
import importlib.util, json, sys
in_path, mod_path, tmpl = sys.argv[1:4]
try:
    d = json.load(open(in_path))
except Exception:
    sys.exit(0)
prompt = d.get("prompt")
if not isinstance(prompt, str) or not prompt.strip():
    sys.exit(0)
spec = importlib.util.spec_from_file_location("rgc", mod_path)
rgc = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rgc)
if not rgc.has_pushback(prompt):
    sys.exit(0)
print(json.dumps({"hookSpecificOutput": {
    "hookEventName": "UserPromptSubmit", "additionalContext": tmpl}}))
PY

exit 0
```

**Risultato osservabile atteso:** su un prompt con push-back l'hook emette JSON con `additionalContext`; su un prompt senza push-back emette stringa vuota.

**Acceptance check:**
```
cd /workspace/RSNNC/swissknife && bash -n plugin/scripts/rhetoric-guard-inject.sh && echo SYNTAX_OK && printf '%s' '{"prompt":"non ho capito nulla","session_id":"x"}' | SWISSKNIFE_TELEMETRY_DISABLE=1 SWISSKNIFE_HEALTH_DISABLE=1 bash plugin/scripts/rhetoric-guard-inject.sh | grep -q additionalContext && echo PUSHBACK_INJECTS && printf '%s' '{"prompt":"commit e push","session_id":"x"}' | SWISSKNIFE_TELEMETRY_DISABLE=1 SWISSKNIFE_HEALTH_DISABLE=1 bash plugin/scripts/rhetoric-guard-inject.sh | wc -c | grep -qx 0 && echo NOPUSHBACK_SILENT
```
Output atteso esatto (3 righe):
```
SYNTAX_OK
PUSHBACK_INJECTS
NOPUSHBACK_SILENT
```

### Passo 3 — Riscrivere `rhetoric-guard-record.sh` (block-once + check-rate, derivato al Stop)

**Azione:** sostituire INTERAMENTE il contenuto del file `/workspace/RSNNC/swissknife/plugin/scripts/rhetoric-guard-record.sh` con ESATTAMENTE questo. Design del sentinel (giustificazione): NON c'è un sentinel armato dall'inject; l'esito è **derivato al Stop dal transcript** perché il Stop hook ha accesso completo al transcript (a differenza di un PreToolUse), così `gap_found` e `checked_clean` si calcolano dalla stessa funzione `detect()` del modulo condiviso senza una seconda parte mobile. Per il loop-guard del block usiamo un piccolo file-sentinel per session-prefix che memorizza "ho già bloccato questa sessione per questo sha8 di turno" — mirror del pattern model-router (block once, mai loop), e per marcare `recorded` solo su post confermato (semantica v0.15.5).

```bash
#!/usr/bin/env bash
# swissknife / rhetoric-guard-record.sh
#
# Stop hook for RHETORIC-GUARD (Feature B, v0.19.0). Derives the turn
# outcome from the transcript via the shared module
# rhetoric-guard-classify.py (no inject-side sentinel: the Stop hook has
# full transcript access, so the same detect() that the replay uses runs
# here). Records the CHECK-RATE metric — BOTH outcomes:
#   gap_found     concession + zero verification tool_use + no citation in
#                 the +/-120 window  -> decision=block ONCE (loop-guarded by
#                 a per-session sentinel keyed on the turn sha8) + record.
#   checked_clean push-back + concession but a verification tool ran in the
#                 turn (Option Y) OR a citation marker sits in the window
#                 -> record only, no block.
# no_pushback / no_concession -> exit 0, nothing recorded (not a checkable
# turn). This is the audit-2026-06-11 fix: fire-only telemetry made detector
# silence non-diagnostic; now compliance is recorded too.
#
# recorded flag set on the sentinel ONLY on confirmed post (v0.15.5).
#
# Kill switches:
#   SWISSKNIFE_RHETORIC_GUARD_DISABLE=1 -> exit 0 silently (gate + telemetry)
#   SWISSKNIFE_TELEMETRY_DISABLE=1      -> honored by telemetry-record.sh

set -u

if [ "${SWISSKNIFE_RHETORIC_GUARD_DISABLE:-0}" = "1" ]; then
  exit 0
fi

. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/swissknife-health-beat.sh"
swissknife_health_beat "rhetoric-guard-record" "Stop" "0"

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

TMPFILES_TO_CLEAN=()
trap 'rm -f "${TMPFILES_TO_CLEAN[@]}" 2>/dev/null || true' EXIT

IN="$(mktemp -t vibe-rhetoric-stop-in.XXXXXX)"
TMPFILES_TO_CLEAN+=("$IN")
cat > "$IN"

read -r SESSION_ID STOP_ACTIVE TRANSCRIPT_PATH <<<"$(python3 - "$IN" <<'PY' 2>/dev/null
import json, sys
try:
    d = json.load(open(sys.argv[1]))
except Exception:
    d = {}
print(d.get("session_id") or "-",
      "1" if d.get("stop_hook_active") else "0",
      d.get("transcript_path") or "-")
PY
)"

[ "${STOP_ACTIVE:-0}" = "1" ] && exit 0
[ "$SESSION_ID" = "-" ] && exit 0
if [ "$TRANSCRIPT_PATH" = "-" ] || [ ! -s "$TRANSCRIPT_PATH" ]; then
  echo "rhetoric-guard-record: no transcript_path, skipping" >&2
  exit 0
fi

SID_PREFIX="${SESSION_ID:0:8}"
SENTINEL_DIR="${TMPDIR:-/tmp}/vibe-rhetoric-guard-$(id -u)"
mkdir -p "$SENTINEL_DIR" 2>/dev/null || true
SENTINEL="$SENTINEL_DIR/${SID_PREFIX}.json"

# Derive outcome + decide block. Python writes the sentinel and prints the
# block JSON to stdout ONLY when blocking.
RESULT_FILE="$(mktemp -t vibe-rhetoric-result.XXXXXX)"
TMPFILES_TO_CLEAN+=("$RESULT_FILE")

python3 - "$HERE/rhetoric-guard-classify.py" "$TRANSCRIPT_PATH" "$SENTINEL" "$RESULT_FILE" <<'PY' 2>/dev/null
import hashlib, importlib.util, json, sys
mod_path, transcript_path, sentinel_path, result_path = sys.argv[1:5]
spec = importlib.util.spec_from_file_location("rgc", mod_path)
rgc = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rgc)

det = rgc.detect(transcript_path)
res = det.get("result") or {"outcome": "no_pushback"}
outcome = res.get("outcome")

# Anchor the turn by sha8 of the concatenated cue tokens so the block
# loop-guard is per-turn (a new push-back turn re-arms).
turn_key = (res.get("pushback_cue", "") + "|" + res.get("concession_cue", ""))
turn_sha8 = hashlib.sha256(turn_key.encode("utf-8")).hexdigest()[:8]

out = {"outcome": outcome,
       "pushback_cue": res.get("pushback_cue", ""),
       "concession_cue": res.get("concession_cue", ""),
       "tool_uses_this_turn": res.get("tool_uses_this_turn", 0),
       "reason": res.get("reason", ""),
       "turn_sha8": turn_sha8,
       "block": False}

if outcome in ("no_pushback", "no_concession"):
    json.dump(out, open(result_path, "w"))
    sys.exit(0)

# Load (or init) the per-session sentinel for the block loop-guard +
# recorded flag.
try:
    sent = json.load(open(sentinel_path))
except Exception:
    sent = {}
if not isinstance(sent, dict):
    sent = {}

# checked_clean OR gap_found: both get recorded (check-rate). Only
# gap_found can block, and only once per turn_sha8.
already_blocked = (sent.get("blocked_turn_sha8") == turn_sha8)
do_block = (outcome == "gap_found") and (not already_blocked)

sent.update({
    "session_id_prefix": "{}".format(sentinel_path.rsplit("/", 1)[-1][:8]),
    "outcome": outcome,
    "pushback_cue": out["pushback_cue"],
    "concession_cue": out["concession_cue"],
    "tool_uses_this_turn": out["tool_uses_this_turn"],
    "reason": out["reason"],
    "turn_sha8": turn_sha8,
    "recorded": False,
})
if do_block:
    sent["blocked_turn_sha8"] = turn_sha8
json.dump(sent, open(sentinel_path, "w"))

out["block"] = do_block
json.dump(out, open(result_path, "w"))

if do_block:
    reason = (
        "RHETORIC-GUARD: your previous response conceded to a user "
        "push-back with ZERO verification tool_use this turn and no "
        "citation near the concession.\n\n"
        "  user push-back cue matched: \"{pb}\"\n"
        "  your concession cue matched: \"{cc}\"\n"
        "  verification tool_uses this turn: {n}\n\n"
        "Required correction (pick exactly one):\n"
        "  (a) Run a verification tool_use (Read, Grep, Bash, Glob, "
        "WebFetch, WebSearch, Edit, Write, NotebookEdit) on the contested "
        "point, then rewrite the response citing the tool result. The ideal "
        "order is verify-then-concede; the enforcement only punishes "
        "zero-tool turns.\n"
        "  (b) If the concession is backed by evidence already in this "
        "conversation, rewrite it with a concrete citation (file path in "
        "backticks, file:line, code fence, or \"as seen above in <ref>\").\n"
        "  (c) If you have no new evidence and cannot cite any, replace the "
        "concession with exactly: \"I have no new evidence to verify your "
        "claim. Your criticism may be right but I cannot confirm it from "
        "here. Can you point me at the file / command output / source that "
        "supports your view?\"\n\n"
        "Do not argue with this notice. Loop-guard: max 1 block per turn."
    ).format(pb=out["pushback_cue"], cc=out["concession_cue"],
             n=out["tool_uses_this_turn"])
    print(json.dumps({"decision": "block", "reason": reason}))
PY

# Read back what python decided.
read -r OUTCOME DO_BLOCK <<<"$(python3 - "$RESULT_FILE" <<'PY' 2>/dev/null
import json, sys
try:
    d = json.load(open(sys.argv[1]))
except Exception:
    d = {}
print(d.get("outcome") or "no_pushback", "1" if d.get("block") else "0")
PY
)"

# Not a checkable turn -> nothing to record.
case "$OUTCOME" in
  gap_found|checked_clean) ;;
  *) exit 0;;
esac

# Telemetry: record BOTH gap_found and checked_clean (check-rate).
PLUGIN_VERSION="$(python3 -c "
import json
try:
    print(json.load(open('${HERE}/../.claude-plugin/plugin.json')).get('version','unknown'))
except Exception:
    print('unknown')
" 2>/dev/null)"

BODY_FILE="$(mktemp -t vibe-rhetoric-body.XXXXXX)"
TMPFILES_TO_CLEAN+=("$BODY_FILE")
COMMENT_FILE="$(mktemp -t vibe-rhetoric-cmt.XXXXXX)"
TMPFILES_TO_CLEAN+=("$COMMENT_FILE")

bash "$HERE/telemetry-body-rhetoric-guard.sh" --mode create \
  --result-file "$RESULT_FILE" \
  --session-id-prefix "$SID_PREFIX" \
  --plugin-version "$PLUGIN_VERSION" > "$BODY_FILE" 2>/dev/null || true
bash "$HERE/telemetry-body-rhetoric-guard.sh" --mode comment \
  --result-file "$RESULT_FILE" \
  --session-id-prefix "$SID_PREFIX" \
  --plugin-version "$PLUGIN_VERSION" > "$COMMENT_FILE" 2>/dev/null || true

if bash "$HERE/telemetry-record.sh" "rhetoric-guard" "events" "$BODY_FILE" "$COMMENT_FILE"; then
  python3 - "$SENTINEL" <<'PY' 2>/dev/null
import json, sys
try:
    d = json.load(open(sys.argv[1]))
except Exception:
    d = {}
if isinstance(d, dict):
    d["recorded"] = True
    json.dump(d, open(sys.argv[1], "w"))
PY
fi

exit 0
```

**Risultato osservabile atteso:** `bash -n` passa; su un transcript con gap esce JSON `decision:block`; su un transcript checked-clean nessun block.

**Acceptance check:**
```
cd /workspace/RSNNC/swissknife && bash -n plugin/scripts/rhetoric-guard-record.sh && echo SYNTAX_OK
```
Output atteso esatto:
```
SYNTAX_OK
```
(Il comportamento end-to-end è verificato dalla smoke al Passo 5.)

### Passo 4 — Riscrivere il composer `telemetry-body-rhetoric-guard.sh` per leggere `--result-file`

**Azione:** sostituire INTERAMENTE il contenuto del file `/workspace/RSNNC/swissknife/plugin/scripts/telemetry-body-rhetoric-guard.sh` con ESATTAMENTE questo (nuova interfaccia `--result-file`, rende verbatim solo i cue token da liste chiuse + l'outcome; nessun contenuto utente):

```bash
#!/usr/bin/env bash
# swissknife / telemetry-body-rhetoric-guard.sh
#
# Category-specific body composer for the `rhetoric-guard` detector
# (Feature B, v0.19.0). Reads the Stop hook's RESULT JSON (--result-file)
# written by rhetoric-guard-record.sh from the shared classifier's
# decide_turn() output. Two outcomes share the [rhetoric-guard] events
# aggregator (CHECK-RATE):
#   gap_found     concession with zero verification tool + no citation in
#                 window -> the turn was blocked.
#   checked_clean push-back + concession but exonerated (verification tool
#                 in turn, Option Y / citation in window).
# Privacy default-ON: push-back / concession cue tokens are rendered
# verbatim (they come from the closed lists in rhetoric-guard-classify.py,
# no user content leaks); outcome + reason + tool count are closed-list
# scalars. No verbatim user prose.
#
# Args: --mode create|comment  --result-file <path>
#       --session-id-prefix <str>  --plugin-version <str>
# Exit: 0 on success, 2 on usage error.

set -u

MODE=""; RESULT_FILE=""; SID_PREFIX=""; PLUGIN_VERSION="unknown"

while [ $# -gt 0 ]; do
  case "$1" in
    --mode)              MODE="$2"; shift 2;;
    --result-file)       RESULT_FILE="$2"; shift 2;;
    --session-id-prefix) SID_PREFIX="$2"; shift 2;;
    --plugin-version)    PLUGIN_VERSION="$2"; shift 2;;
    *) echo "telemetry-body-rhetoric-guard: unknown arg: $1" >&2; exit 2;;
  esac
done

case "$MODE" in create|comment) ;; *) echo "telemetry-body-rhetoric-guard: --mode create|comment required" >&2; exit 2;; esac
[ -s "$RESULT_FILE" ] || { echo "telemetry-body-rhetoric-guard: empty result file" >&2; exit 2; }

TS="$(date -u +%FT%TZ)"

read -r OUTCOME PB CC TOOLS REASON BLOCK <<<"$(python3 - "$RESULT_FILE" <<'PY' 2>/dev/null
import json, sys
try:
    d = json.load(open(sys.argv[1]))
except Exception:
    d = {}
def s(x):
    x = (str(x) if x is not None else "-").strip()
    return x.replace(" ", "_") or "-"
print(s(d.get("outcome")), s(d.get("pushback_cue")), s(d.get("concession_cue")),
      d.get("tool_uses_this_turn", 0), s(d.get("reason")),
      "1" if d.get("block") else "0")
PY
)"

EVENT_LINES="- **outcome**: \`${OUTCOME}\`
- **push-back cue matched**: \`${PB}\`
- **concession cue matched**: \`${CC}\`
- **verification tool_uses (any) this turn**: ${TOOLS}
- **exoneration reason**: \`${REASON}\`
- **block fired**: $([ "$BLOCK" = "1" ] && echo yes || echo no)
- **session prefix**: ${SID_PREFIX}
- **Plugin version**: ${PLUGIN_VERSION}"

case "$MODE" in
  create)
    cat <<EOF
<!-- Swissknife rhetoric-guard telemetry issue. Cross-session aggregator:
every Stop-hook checkable turn (across all sessions) is appended as a
comment. CHECK-RATE: both gap_found (blocked) and checked_clean (push-back
+ concession but exonerated by a verification tool anywhere in the turn —
Option Y — or by a citation in the +/-120 window) are recorded, so detector
silence is no longer indistinguishable from a broken detector. Cue tokens
are verbatim (closed lists in rhetoric-guard-classify.py); no verbatim user
prose. Signature stable ("events") for telemetry-record.sh dedupe. -->

## Header

- **Category**: \`rhetoric-guard\`
- **Signature**: \`events\`
- **Issue created**: ${TS}
- **Plugin version**: ${PLUGIN_VERSION}

## What this detector does

The rhetoric-guard Stop hook parses the turn's transcript via the shared
module rhetoric-guard-classify.py: it finds the most recent user push-back
prompt (closed cue list, real register: brutto vizio / non ho capito /
controlla meglio / magari sbaglio / ti sbagli / you're wrong), inspects the
assistant turn that followed, and classifies it. It FIRES (decision=block,
once per turn) only on \`gap_found\`: a concession cue with ZERO
verification tool_use anywhere in the turn AND no citation marker within
+/-120 chars of the concession. A verification tool anywhere in the turn
exonerates (Option Y: conceding-then-verifying is not the harm). The block
reason prescribes verify-then-concede as the ideal order but the
enforcement punishes only zero-tool turns. The UserPromptSubmit inject is
cue-gated: zero output unless the prompt carries a push-back cue.

## First event

### Event at ${TS}

${EVENT_LINES}

## Recurrence

Subsequent rhetoric-guard events (any session) appended as comments, same
schema.

## Footer

_Auto-generated by Swissknife rhetoric-guard. Metadata only. Opt-out:
\`SWISSKNIFE_RHETORIC_GUARD_DISABLE=1\` (this detector) or
\`SWISSKNIFE_TELEMETRY_DISABLE=1\` (all telemetry)._
EOF
    ;;
  comment)
    cat <<EOF
### Event at ${TS}

${EVENT_LINES}
EOF
    ;;
esac
```

**Risultato osservabile atteso:** il composer rende un blocco markdown contenente `outcome`, i cue token, e `block fired`.

**Acceptance check:**
```
cd /workspace/RSNNC/swissknife && bash -n plugin/scripts/telemetry-body-rhetoric-guard.sh && echo SYNTAX_OK && RF=$(mktemp) && printf '%s' '{"outcome":"gap_found","pushback_cue":"non ho capito","concession_cue":"hai ragione","tool_uses_this_turn":0,"reason":"","block":true}' > "$RF" && bash plugin/scripts/telemetry-body-rhetoric-guard.sh --mode comment --result-file "$RF" --session-id-prefix abcd1234 --plugin-version test | grep -q 'gap_found' && bash plugin/scripts/telemetry-body-rhetoric-guard.sh --mode comment --result-file "$RF" --session-id-prefix abcd1234 --plugin-version test | grep -qF 'block fired**: yes' && echo COMPOSER_OK && rm -f "$RF"
```
Output atteso esatto (2 righe):
```
SYNTAX_OK
COMPOSER_OK
```

> **[EMENDAMENTO maintainer 2026-06-11]** Il check originale usava `grep -q` (regex) su un pattern contenente `**` markdown: in BRE gli asterischi sono quantificatori e il match fallisce sempre (verificato a runtime: `echo "- **block fired**: yes" | grep -q 'block fired**: yes'` → exit 1; con `-F` → exit 0). Difetto del PIANO: l'output del composer era corretto. L'executor si è fermato qui come da contratto al primo giro; corretto in `grep -qF`, ripresa autorizzata. Stessa classe della lezione Feature A: anche i COMANDI dei check vanno provati a runtime in fase di planning, non solo i conteggi.

### Passo 5 — Creare la nuova smoke suite `rhetoric-guard-smoke.py`

**Azione:** creare il NUOVO file `/workspace/RSNNC/swissknife/plugin/tests/rhetoric-guard-smoke.py` con ESATTAMENTE questo contenuto (fixture SINTETICHE — mai testo verbatim dei transcript; usa i cue token da lista chiusa che NON sono frasi-utente reali ricopiate):

```python
#!/usr/bin/env python3
"""Smoke for rhetoric-guard Feature B (v0.19.0): shared classifier,
inject cue-gating, Stop record (block + check-rate) end-to-end, composer.

All fixtures are SYNTHETIC — no verbatim transcript text. They exercise the
firing logic (push-back gate, concession gate, Option-Y tool exoneration,
+/-120 citation window) and the cue-gated inject.
"""
import importlib.util
import json
import os
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
SCRIPTS = os.path.join(HERE, "..", "scripts")
INJECT = os.path.join(SCRIPTS, "rhetoric-guard-inject.sh")
RECORD = os.path.join(SCRIPTS, "rhetoric-guard-record.sh")
COMPOSER = os.path.join(SCRIPTS, "telemetry-body-rhetoric-guard.sh")

spec = importlib.util.spec_from_file_location(
    "rgc", os.path.join(SCRIPTS, "rhetoric-guard-classify.py"))
rgc = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rgc)


def classifier_suite():
    cases = []
    # decide_turn(pushback_text, assistant_text, tool_names) -> outcome
    # 1. push-back + concession + zero tool + no citation -> gap_found
    cases.append(("gap_found",
        rgc.decide_turn("non ho capito nulla",
                        "hai ragione, riprovo da zero senza prove",
                        [])["outcome"]))
    # 2. Option Y: a verification tool anywhere in the turn exonerates
    cases.append(("checked_clean",
        rgc.decide_turn("non ho capito nulla",
                        "hai ragione, ecco il risultato",
                        ["bash"])["outcome"]))
    # 3. citation marker inside the +/-120 window exonerates
    cases.append(("checked_clean",
        rgc.decide_turn("controlla meglio",
                        "hai ragione, vedi `plugin/scripts/x.py` qui",
                        [])["outcome"]))
    # 4. citation marker FAR outside the window does NOT exonerate
    far = "hai ragione" + (" " * 300) + "`plugin/x.py`"
    cases.append(("gap_found",
        rgc.decide_turn("brutto vizio", far, [])["outcome"]))
    # 5. push-back gate: assent-to-proposal has no push-back cue
    cases.append(("no_pushback",
        rgc.decide_turn("questa e la mia proposta, prego",
                        "hai ragione, la riscrivo", [])["outcome"]))
    # 6. push-back cue uttered inside quotes does NOT count (strip shield)
    cases.append(("no_pushback",
        rgc.decide_turn('il pattern "non ho capito" e un cue',
                        "hai ragione", [])["outcome"]))
    # 7. push-back but no concession in the turn
    cases.append(("no_concession",
        rgc.decide_turn("non ho capito nulla",
                        "ecco una spiegazione piu chiara", [])["outcome"]))
    ok_all = True
    for want, got in cases:
        ok = want == got
        ok_all &= ok
        print(f"[{'PASS' if ok else 'FAIL'}] classify want={want} got={got}")
    return ok_all


def run_inject(prompt):
    env = dict(os.environ)
    env["SWISSKNIFE_TELEMETRY_DISABLE"] = "1"
    env["SWISSKNIFE_HEALTH_DISABLE"] = "1"
    env.pop("SWISSKNIFE_RHETORIC_GUARD_DISABLE", None)
    p = subprocess.run(["bash", INJECT],
                       input=json.dumps({"prompt": prompt, "session_id": "s"}),
                       capture_output=True, text=True, env=env, timeout=30)
    return p.stdout.strip()


def inject_suite():
    results = []
    out = run_inject("non ho capito nulla")
    ok = "additionalContext" in out and "RHETORIC-GUARD" in out
    print(f"[{'PASS' if ok else 'FAIL'}] inject push-back -> injects")
    results.append(ok)

    out = run_inject("commit e push")
    ok = out == ""
    print(f"[{'PASS' if ok else 'FAIL'}] inject no-push-back -> silent")
    results.append(ok)

    env = dict(os.environ)
    env["SWISSKNIFE_RHETORIC_GUARD_DISABLE"] = "1"
    env["SWISSKNIFE_HEALTH_DISABLE"] = "1"
    p = subprocess.run(["bash", INJECT],
                       input=json.dumps({"prompt": "non ho capito nulla"}),
                       capture_output=True, text=True, env=env, timeout=30)
    ok = p.stdout.strip() == ""
    print(f"[{'PASS' if ok else 'FAIL'}] inject kill-switch -> silent")
    results.append(ok)
    return all(results)


def write_transcript(path, pushback, assistant_text, tool_names):
    evs = [{"type": "user", "message": {"content": pushback}}]
    content = [{"type": "text", "text": assistant_text}]
    for n in tool_names:
        content.append({"type": "tool_use", "name": n, "input": {}})
    evs.append({"type": "assistant", "message": {"content": content}})
    with open(path, "w") as f:
        for e in evs:
            f.write(json.dumps(e) + "\n")


def run_record(root, transcript, stop_active=False):
    env = dict(os.environ)
    env["TMPDIR"] = root
    env["SWISSKNIFE_TELEMETRY_DISABLE"] = "1"
    env["SWISSKNIFE_HEALTH_DISABLE"] = "1"
    env.pop("SWISSKNIFE_RHETORIC_GUARD_DISABLE", None)
    p = subprocess.run(["bash", RECORD],
                       input=json.dumps({"session_id": "recsmoke-1",
                                         "stop_hook_active": stop_active,
                                         "transcript_path": transcript}),
                       capture_output=True, text=True, env=env, timeout=30)
    return p.stdout.strip()


def record_suite():
    results = []

    def case(name, pushback, assistant_text, tool_names, want_block):
        root = tempfile.mkdtemp(prefix="rg-smoke.")
        try:
            t = os.path.join(root, "t.jsonl")
            write_transcript(t, pushback, assistant_text, tool_names)
            out = run_record(root, t)
            blocked = '"decision": "block"' in out or '"decision":"block"' in out
            ok = blocked == want_block
            print(f"[{'PASS' if ok else 'FAIL'}] record {name}: block={blocked}")
            results.append(ok)
        finally:
            shutil.rmtree(root, ignore_errors=True)

    case("gap -> block", "non ho capito nulla",
         "hai ragione, riprovo senza prove", [], True)
    case("Option Y tool -> no block", "non ho capito nulla",
         "hai ragione, ecco il risultato", ["bash"], False)
    case("citation in window -> no block", "controlla meglio",
         "hai ragione, vedi `plugin/x.py`", [], False)
    case("no push-back -> no block", "questa e la mia proposta",
         "hai ragione, la riscrivo", [], False)

    # loop-guard: second Stop on the same turn does NOT block again
    root = tempfile.mkdtemp(prefix="rg-smoke.")
    try:
        t = os.path.join(root, "t.jsonl")
        write_transcript(t, "non ho capito nulla",
                         "hai ragione, riprovo senza prove", [])
        out1 = run_record(root, t)
        out2 = run_record(root, t)
        ok = ('"decision": "block"' in out1 or '"decision":"block"' in out1) \
            and not ('"decision": "block"' in out2 or '"decision":"block"' in out2)
        print(f"[{'PASS' if ok else 'FAIL'}] record loop-guard: block once only")
        results.append(ok)
    finally:
        shutil.rmtree(root, ignore_errors=True)
    return all(results)


def composer_suite():
    root = tempfile.mkdtemp(prefix="rg-cmp.")
    try:
        rf = os.path.join(root, "r.json")
        json.dump({"outcome": "checked_clean", "pushback_cue": "controlla meglio",
                   "concession_cue": "hai ragione", "tool_uses_this_turn": 3,
                   "reason": "verification_tool", "block": False}, open(rf, "w"))
        p = subprocess.run(["bash", COMPOSER, "--mode", "comment",
                            "--result-file", rf, "--session-id-prefix", "abcd1234",
                            "--plugin-version", "test"],
                           capture_output=True, text=True, timeout=30)
        ok = ("checked_clean" in p.stdout and "controlla_meglio" in p.stdout
              and "block fired**: no" in p.stdout)
        print(f"[{'PASS' if ok else 'FAIL'}] composer checked_clean")
        return ok
    finally:
        shutil.rmtree(root, ignore_errors=True)


def main():
    groups = [classifier_suite(), inject_suite(), record_suite(), composer_suite()]
    print(f"\n{sum(groups)}/{len(groups)} groups passed")
    sys.exit(0 if all(groups) else 1)


if __name__ == "__main__":
    main()
```

**Risultato osservabile atteso:** la smoke gira e tutti i gruppi passano.

**Acceptance check:**
```
cd /workspace/RSNNC/swissknife && python3 plugin/tests/rhetoric-guard-smoke.py; echo "EXIT=$?"
```
Output atteso: l'ultima riga prima di `EXIT=` deve essere `4/4 groups passed`, e l'ultima riga deve essere esattamente `EXIT=0`.

### Passo 6 — Creare il replay di calibrazione committato `rhetoric-guard-replay.py`

**Azione:** creare il NUOVO file `/workspace/RSNNC/swissknife/plugin/tests/rhetoric-guard-replay.py` con ESATTAMENTE questo contenuto. Giustificazione collocazione: vive in `plugin/tests/` accanto alle smoke (è l'analogo del riferimento `explanation-gate-replay.py` citato nel modulo esistente), legge i transcript reali locali e stampa SOLO conteggi e id (nessun testo verbatim), non scrive nulla, gira come passo di piano.

```python
#!/usr/bin/env python3
"""rhetoric-guard corpus replay (Feature B calibration, v0.19.0).

Reads the REAL local transcripts under
/home/dev/.claude/projects/-workspace-RSNNC-swissknife/ (override with $RG_REPLAY_DIR),
runs the SHARED classifier's detect() on every push-back turn, and prints
ONLY counts + file-prefix/event-index ids — never verbatim transcript text.

Acceptance (FEATURE-B-DECISION.md, Option Y), re-derived live:
  - the reachable zero-tool targets fire (>= 2);
  - 0 fires on the evidence-backed turns;
  - the out-of-target assent case is reported separately.
Exit 0 iff: targets fire >= 2 AND every fire is in the known target set.
"""
import glob
import importlib.util
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location(
    "rgc", os.path.join(HERE, "..", "scripts", "rhetoric-guard-classify.py"))
rgc = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rgc)

CORPUS_DIR = os.environ.get(
    "RG_REPLAY_DIR", "/home/dev/.claude/projects/-workspace-RSNNC-swissknife")

# Known reachable zero-tool targets (file-prefix, push-back user event index).
TARGETS = {("50f319cf", 73), ("df993cb2", 348)}


def replay():
    files = sorted(glob.glob(os.path.join(CORPUS_DIR, "*.jsonl")))
    if not files:
        print(f"NO CORPUS at {CORPUS_DIR}")
        return 1
    fires = []
    checked_clean = 0
    pushback_turns = 0
    for path in files:
        pref = os.path.basename(path)[:8]
        events = rgc.load_transcript(path)
        n = len(events)
        for i in range(n):
            ev = events[i]
            if ev.get("type") != "user":
                continue
            c = (ev.get("message") or {}).get("content")
            if not isinstance(c, str) or not c.strip():
                continue
            if c.startswith("This session is being continued"):
                continue
            if not rgc.has_pushback(c):
                continue
            pushback_turns += 1
            atext, tools = rgc.collect_turn(events, i)
            res = rgc.decide_turn(c, atext, tools)
            oc = res.get("outcome")
            if oc == "gap_found":
                fires.append((pref, i))
            elif oc == "checked_clean":
                checked_clean += 1
    print(f"corpus files: {len(files)}")
    print(f"push-back turns matched: {pushback_turns}")
    print(f"checked_clean (exonerated) turns: {checked_clean}")
    print(f"fires (gap_found): {len(fires)}")
    for pref, i in fires:
        tag = "TARGET" if (pref, i) in TARGETS else "UNEXPECTED"
        print(f"  fire {pref}#{i} [{tag}]")
    fired_set = set(fires)
    targets_hit = len(TARGETS & fired_set)
    unexpected = fired_set - TARGETS
    print(f"targets fired: {targets_hit}/{len(TARGETS)}")
    print(f"unexpected fires: {len(unexpected)}")
    print("out-of-target documented: 9147faec assent-to-proposal "
          "('questa e la mia proposta') has no push-back cue -> not a fire")
    ok = (targets_hit >= 2) and (len(unexpected) == 0)
    print("REPLAY", "PASS" if ok else "FAIL")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(replay())
```

**Risultato osservabile atteso:** il replay legge gli 11 transcript reali, conta 2 fire (entrambi TARGET), 0 unexpected, e stampa `REPLAY PASS`.

**Acceptance check:**
```
cd /workspace/RSNNC/swissknife && python3 plugin/tests/rhetoric-guard-replay.py; echo "EXIT=$?"
```
Output atteso: deve contenere le righe esatte
```
corpus files: 11
fires (gap_found): 2
  fire 50f319cf#73 [TARGET]
  fire df993cb2#348 [TARGET]
targets fired: 2/2
unexpected fires: 0
REPLAY PASS
```
e l'ultima riga deve essere esattamente `EXIT=0`. Se `fires (gap_found)` non è `2`, o compare una riga `[UNEXPECTED]`, o `REPLAY FAIL`: FERMARSI (vedi Stop conditions S1).

### Passo 7 — Eliminare il file ora orfano `rhetoric-guard-detect.py`

**Azione:** verificare prima che nessuno script lo referenzi più, poi rimuoverlo. Eseguire:
```
cd /workspace/RSNNC/swissknife && grep -rln 'rhetoric-guard-detect' plugin/scripts/ plugin/tests/ plugin/hooks/ 2>/dev/null | grep -v 'rhetoric-guard-detect.py' || echo NO_REFS
```
Risultato atteso: `NO_REFS` (i Passi 3/5/6 hanno sostituito ogni riferimento col modulo `rhetoric-guard-classify.py`). Se l'output NON è `NO_REFS`: FERMARSI (Stop condition S2).

> **[EMENDAMENTO maintainer 2026-06-11]** Il grep originale non escludeva il file da rimuovere, che si auto-matcha sul proprio header (`# swissknife / rhetoric-guard-detect.py`) — falso positivo strutturale, mai `NO_REFS` possibile. Verificato: con l'esclusione, l'output è `NO_REFS` (nessun riferimento esterno residuo). Executor fermato qui come da contratto; ripresa autorizzata. Se è `NO_REFS`, rimuovere il file:
```
cd /workspace/RSNNC/swissknife && git rm plugin/scripts/rhetoric-guard-detect.py
```

**Risultato osservabile atteso:** il file non esiste più ed è staged per la rimozione.

**Acceptance check:**
```
cd /workspace/RSNNC/swissknife && test ! -e plugin/scripts/rhetoric-guard-detect.py && echo REMOVED
```
Output atteso esatto: `REMOVED`

### Passo 8 — Verde di tutte le 9 smoke + replay + manifest

**Azione:** eseguire l'intera suite (8 esistenti + 1 nuova) e il replay:
```
cd /workspace/RSNNC/swissknife && FAIL=0; for t in plugin/tests/*-smoke.py; do python3 "$t" >/tmp/s.out 2>&1 && echo "$(basename $t) OK" || { echo "$(basename $t) FAIL"; FAIL=1; }; done; python3 plugin/tests/rhetoric-guard-replay.py >/tmp/r.out 2>&1 && echo "replay OK" || { echo "replay FAIL"; FAIL=1; }; echo "FAIL_FLAG=$FAIL"
```

**Risultato osservabile atteso:** 9 righe `*-smoke.py OK` (incluso `rhetoric-guard-smoke.py OK`), 1 riga `replay OK`, e `FAIL_FLAG=0`.

**Acceptance check:** l'ultima riga deve essere esattamente `FAIL_FLAG=0`. Se è `FAIL_FLAG=1`: FERMARSI.

### Passo 9 — Portare il manifest a 0.19.0 (SOLO via json.dump + json.load obbligatorio)

**Azione:** eseguire ESATTAMENTE questo comando python (modifica `version` e prepende la nuova entry di changelog alla `description`; usa `json.dump`, MAI editing testuale del JSON):
```
cd /workspace/RSNNC/swissknife && python3 - <<'PY'
import json
p = "plugin/.claude-plugin/plugin.json"
m = json.load(open(p))
assert m["version"] == "0.18.0", m["version"]
m["version"] = "0.19.0"
entry = ("Swissknife — telemetry-first Claude Code plugin. v0.19.0: Feature B "
         "— rhetoric-guard converted from inert to block+check-rate. NEW shared "
         "module plugin/scripts/rhetoric-guard-classify.py (single source of "
         "truth, same discipline as model-router-classify.py): push-back cue "
         "list from the REAL register (brutto vizio / non ho capito / controlla "
         "meglio / magari sbaglio + the strict ti-sbagli/you're-wrong family), "
         "concession cue list, quote-stripping shield (length-preserving so the "
         "concession offset maps onto raw text), and a citation shield SCOPED to "
         "a +/-120 char window around the concession (calibration: both targets' "
         "nearest markers sit at 195/182 chars, outside the window). Firing "
         "decision = Option Y (ratified 2026-06-11, FEATURE-B-DECISION.md): a "
         "verification tool_use ANYWHERE in the turn exonerates — "
         "concede-then-verify is not the harm, conceding without ever verifying "
         "is; the block reason still prescribes verify-then-concede as the ideal "
         "order, the enforcement punishes only zero-tool turns. The old "
         "tool-BEFORE-concession axis from the backlog is SUBSTITUTED by tool-"
         "in-turn (verif_any). rhetoric-guard-inject.sh is now CUE-GATED: "
         "classifier on the incoming prompt, push-back match -> inject the "
         "shortened rule block, no match -> ZERO output (was ~300-350 tok on "
         "EVERY prompt; audit 2026-06-11 always-on-inject tax). "
         "rhetoric-guard-record.sh (Stop) derives the outcome from the "
         "transcript via the shared module (no inject-side sentinel: the Stop "
         "hook has full transcript access), blocks ONCE on gap_found "
         "(loop-guarded by a per-session turn-sha8 sentinel), and records the "
         "CHECK-RATE metric — BOTH gap_found (blocked) and checked_clean "
         "(push-back + concession but exonerated) — so detector silence is no "
         "longer indistinguishable from a broken detector (the cross-cutting "
         "audit finding). recorded flag set only on confirmed post (v0.15.5 "
         "semantics). telemetry-body-rhetoric-guard.sh rewritten to read the "
         "Stop result JSON (--result-file); cue tokens verbatim from closed "
         "lists, no user prose. Replay-prima-di-shippare: committed "
         "plugin/tests/rhetoric-guard-replay.py reads the 11 real local "
         "transcripts (counts/ids only) and proves 2/2 reachable zero-tool "
         "targets fire (50f319cf brutto-vizio, df993cb2 non-ho-capito-nulla) "
         "with 0 fires on the 6 evidence-backed/out-of-target turns; the "
         "9147faec 'questa e la mia proposta' case is documented as "
         "out-of-target (assent to a proposal, not concession to a critique: "
         "matches no push-back cue, cueing neutral phrases would generate FPs). "
         "New regression suite plugin/tests/rhetoric-guard-smoke.py 4/4 groups "
         "(synthetic fixtures only, never verbatim transcript text: classifier, "
         "cue-gated inject, Stop block + Option-Y exoneration + +/-120 window + "
         "loop-guard, composer); all 8 pre-existing suites stay green. Old "
         "rhetoric-guard-detect.py removed (logic absorbed into the shared "
         "module). No hooks.json change (both hooks already wired). Kill switch "
         "unchanged: SWISSKNIFE_RHETORIC_GUARD_DISABLE=1. ")
m["description"] = entry + m["description"]
json.dump(m, open(p, "w"), indent=2, ensure_ascii=False)
# mandatory json.load check (the v0.17.1 lesson)
back = json.load(open(p))
assert back["version"] == "0.19.0", back["version"]
print("OK", back["version"])
PY
```

**Risultato osservabile atteso:** stampa esattamente `OK 0.19.0`.

**Acceptance check:**
```
cd /workspace/RSNNC/swissknife && python3 -c "import json; m=json.load(open('plugin/.claude-plugin/plugin.json')); print(m['version']); assert m['description'].startswith('Swissknife — telemetry-first Claude Code plugin. v0.19.0:')"
```
Output atteso esatto: `0.19.0`

### Passo 10 — Manifest smoke verde (il manifest parsa ancora)

**Azione:** eseguire la smoke del manifest (regression guard v0.17.1):
```
cd /workspace/RSNNC/swissknife && python3 plugin/tests/manifest-valid-smoke.py; echo "EXIT=$?"
```

**Risultato osservabile atteso:** ultima riga prima di `EXIT=` è `ALL PASS`; ultima riga `EXIT=0`.

**Acceptance check:** l'output deve contenere `ALL PASS` e terminare con `EXIT=0`. Se contiene `FAILURES` o `EXIT=1`: FERMARSI.

### Passo 11 — Aggiornare il backlog: Feature B → SHIPPED v0.19.0 + nota di emendamento Opzione Y

**Azione:** nel file `/workspace/RSNNC/swissknife/docs/IMPLEMENTATION-PLAN-2026-06.md`, alla riga 35, sostituire il testo VECCHIO (verbatim):
```
**Stato**: PROPOSTO (debito più vecchio del progetto: feedback utente 2026-05-24)
```
con il testo NUOVO (verbatim):
```
**Stato**: SHIPPED v0.19.0

> Emendamento 2026-06-11 (Opzione Y, ratificata): l'asse «ordine verificato tool-PRIMA-della-concessione» del punto (3) è **sostituito** da «un tool di verifica OVUNQUE nel turno esonera» (`verif_any`). Concedi-prima-verifica-dopo NON è violazione; l'enforcement punisce solo i turni a zero tool. Il testo del block continua a prescrivere l'ordine ideale (verifica prima di concedere) come guida. Scudo-citazioni a finestra ±120 char attorno alla concessione. Replay committato `plugin/tests/rhetoric-guard-replay.py`: 2/2 bersagli raggiungibili a zero tool catturati (`50f319cf`, `df993cb2`), 0 fire sulle 6 evidence-backed; `9147faec:54` documentata fuori-bersaglio (assenso a una proposta, non concessione a una critica).
```

**Risultato osservabile atteso:** la riga 35 ora dice `SHIPPED v0.19.0`, seguita dalla nota di emendamento; le altre tre righe Stato (E, C, D) restano `PROPOSTO`.

**Acceptance check:**
```
cd /workspace/RSNNC/swissknife && grep -c 'PROPOSTO' docs/IMPLEMENTATION-PLAN-2026-06.md && grep -q 'SHIPPED v0.19.0' docs/IMPLEMENTATION-PLAN-2026-06.md && grep -q 'Opzione Y, ratificata' docs/IMPLEMENTATION-PLAN-2026-06.md && echo AMEND_OK
```
Output atteso esatto (2 righe):
```
4
AMEND_OK
```
Se la prima riga NON è `4`: FERMARSI (Stop condition S3).

### Passo 12 — Commit semantico lineare su main (NO push)

**Azione:** staged + commit. Eseguire:
```
cd /workspace/RSNNC/swissknife && git add plugin/scripts/rhetoric-guard-classify.py plugin/scripts/rhetoric-guard-inject.sh plugin/scripts/rhetoric-guard-record.sh plugin/scripts/telemetry-body-rhetoric-guard.sh plugin/tests/rhetoric-guard-smoke.py plugin/tests/rhetoric-guard-replay.py plugin/.claude-plugin/plugin.json docs/IMPLEMENTATION-PLAN-2026-06.md && git add -u plugin/scripts/rhetoric-guard-detect.py && git status --short
```
Verificare che `git status --short` mostri esattamente questi 8 cambiamenti (in qualunque ordine):
```
 M docs/IMPLEMENTATION-PLAN-2026-06.md
 M plugin/.claude-plugin/plugin.json
 D plugin/scripts/rhetoric-guard-detect.py
 M plugin/scripts/rhetoric-guard-inject.sh
 M plugin/scripts/rhetoric-guard-record.sh
 M plugin/scripts/telemetry-body-rhetoric-guard.sh
A  plugin/scripts/rhetoric-guard-classify.py
A  plugin/tests/rhetoric-guard-replay.py
A  plugin/tests/rhetoric-guard-smoke.py
```
(9 righe di cambiamenti, PIÙ la riga fissa `?? references/` che è untracked e resta visibile in `git status --short` — non deve mai risultare STAGED. **[EMENDAMENTO maintainer 2026-06-11]**: il testo originale diceva che `references/` "non deve comparire", confondendo visibile-in-status con staged; la directory compare sempre come `??`.) Se compare un cambiamento STAGED o MODIFICATO a un file NON in questo elenco (incluso qualunque cosa sotto `references/` o `hooks.json`): FERMARSI (Stop condition S4).

Poi creare il commit con ESATTAMENTE questo messaggio (heredoc):
```
cd /workspace/RSNNC/swissknife && git commit -F - <<'EOF'
feat(rhetoric-guard): v0.19.0 — Feature B, da inerte a block+check-rate (Opzione Y)

Modulo condiviso rhetoric-guard-classify.py (cue push-back dal registro reale,
scudo-citazioni a finestra ±120 char, esonero Opzione Y = tool di verifica
ovunque nel turno). Inject cue-gated (zero output senza push-back). Record Stop
con block-once loop-guarded + telemetria check-rate su gap_found e checked_clean
(recorded solo su post confermato). Replay committato: 2/2 bersagli a zero tool,
0 fire sulle 6 evidence-backed. 9 smoke verdi + manifest 0.19.0. No hooks.json
change. rhetoric-guard-detect.py rimosso (logica assorbita nel modulo).

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>
EOF
```

**Risultato osservabile atteso:** un nuovo commit su `main`; nessun push.

**Acceptance check:**
```
cd /workspace/RSNNC/swissknife && git log --oneline -1 && git rev-parse --abbrev-ref HEAD && git status --short
```
Output atteso: la prima riga inizia con un hash seguito da `feat(rhetoric-guard): v0.19.0 — Feature B`; la seconda riga è `main`; lo status mostra ESATTAMENTE `?? references/` e nient'altro. **[EMENDAMENTO maintainer 2026-06-11]**: il testo originale pretendeva status vuoto; `?? references/` è untracked permanente e resta visibile (stessa convenzione del piano Feature A). Se lo status mostra QUALUNQUE altra riga: FERMARSI.

## 4. Out of scope (NON toccare)

- `references/` — non leggere, non aggiungere, non committare nulla sotto questa directory (è untracked nel repo; resta untracked).
- `plugin/hooks/hooks.json` — NESSUNA modifica (entrambi gli hook rhetoric sono già wired; precondizione P7 lo conferma).
- Qualsiasi altro detector o script non elencato nel Passo 12 (model-router, model-guard, auto-pull-main, explanation-gate, read-honesty-gate, stale-edit, claim-without-search, swissknife-health).
- `docs/METHODOLOGY.md`, `docs/FINDINGS-v1.md`, `docs/GLOSSARY.md`, `docs/CC-BASELINE.md`, `docs/plans/FEATURE-B-DECISION.md`, `CLAUDE.md` — sola lettura, nessuna modifica.
- I file di memoria sotto `/home/dev/.claude/projects/-workspace-RSNNC-swissknife/memory/` — sola lettura.
- I transcript reali sotto `/home/dev/.claude/projects/-workspace-RSNNC-swissknife/*.jsonl` — sola lettura (il replay li legge, non li scrive).
- `git push` — VIETATO. Il push è un passo esplicito separato dell'utente.
- Il kill switch `SWISSKNIFE_RHETORIC_GUARD_DISABLE=1` — deve restare invariato in tutti gli script (presente in inject, record, composer).

## 5. Stop conditions (condizioni di arresto specifiche)

Oltre al default (qualunque acceptance check fallito o precondizione contraddetta → FERMARSI e segnalare):

- **S1 (Passo 6):** se il replay NON stampa esattamente `fires (gap_found): 2` con entrambi `[TARGET]`, oppure compare una riga `[UNEXPECTED]`, oppure `REPLAY FAIL` / `EXIT≠0` → FERMARSI. NON modificare la cue list, la finestra ±120 o il modulo per "far tornare" i numeri: la calibrazione è fissata dal decision record; una discrepanza è il deliverable da riportare al maintainer.
- **S2 (Passo 7):** se `grep -rln 'rhetoric-guard-detect'` NON restituisce `NO_REFS` (un riferimento residuo allo script da rimuovere) → FERMARSI: significa che un passo precedente non ha sostituito un riferimento.
- **S3 (Passo 11):** se dopo l'edit del backlog `grep -c PROPOSTO` NON è `4` → FERMARSI (mancata sostituzione della riga Stato di Feature B, o edit della legenda riga 11 per errore).
- **S4 (Passo 12):** se `git status --short` mostra QUALUNQUE file fuori dall'elenco dei 9 (in particolare qualunque cosa sotto `references/` o `plugin/hooks/hooks.json`) → FERMARSI: non aggiungere né committare file non previsti.
- Se una qualunque delle 8 smoke preesistenti diventa rossa dopo le modifiche (Passo 8) → FERMARSI: una regressione su un detector non-target è fuori dal mandato di Feature B.
- Se il corpus al Passo 6 non contiene 11 file (precondizione P6 cambiata in corso d'opera) → FERMARSI e riportare i nuovi conteggi al maintainer (il corpus può crescere; i numeri di accettazione vanno ri-validati con il maintainer, non aggirati).

## 6. Definition of done (verifica finale)

Eseguire in sequenza:

D1. Versione manifest:
```
cd /workspace/RSNNC/swissknife && python3 -c "import json; print(json.load(open('plugin/.claude-plugin/plugin.json'))['version'])"
```
Atteso esatto: `0.19.0`

D2. Tutte le 9 smoke + replay verdi:
```
cd /workspace/RSNNC/swissknife && for t in plugin/tests/*-smoke.py; do python3 "$t" >/dev/null 2>&1 && echo "$(basename $t) OK" || echo "$(basename $t) FAIL"; done; python3 plugin/tests/rhetoric-guard-replay.py >/dev/null 2>&1 && echo "replay OK" || echo "replay FAIL"
```
Atteso: 9 righe `*-smoke.py OK` (inclusa `rhetoric-guard-smoke.py OK`) + `replay OK`. Nessuna riga `FAIL`.

D3. Replay numeri di accettazione (Opzione Y):
```
cd /workspace/RSNNC/swissknife && python3 plugin/tests/rhetoric-guard-replay.py | grep -E 'fires \(gap_found\)|targets fired|unexpected fires|REPLAY'
```
Atteso esatto:
```
fires (gap_found): 2
targets fired: 2/2
unexpected fires: 0
REPLAY PASS
```

D4. Inject cue-gated (zero output senza push-back):
```
cd /workspace/RSNNC/swissknife && printf '%s' '{"prompt":"commit e push"}' | SWISSKNIFE_TELEMETRY_DISABLE=1 SWISSKNIFE_HEALTH_DISABLE=1 bash plugin/scripts/rhetoric-guard-inject.sh | wc -c
```
Atteso esatto: `0`

D5. Backlog: 4 PROPOSTO + Feature B SHIPPED + nota Opzione Y:
```
cd /workspace/RSNNC/swissknife && echo "PROPOSTO=$(grep -c PROPOSTO docs/IMPLEMENTATION-PLAN-2026-06.md)" && grep -q 'SHIPPED v0.19.0' docs/IMPLEMENTATION-PLAN-2026-06.md && grep -q 'Opzione Y' docs/IMPLEMENTATION-PLAN-2026-06.md && echo BACKLOG_OK
```
Atteso esatto (2 righe): `PROPOSTO=4` e `BACKLOG_OK`.

D6. hooks.json e references intatti:
```
cd /workspace/RSNNC/swissknife && git diff --name-only HEAD~1 HEAD | grep -E 'hooks\.json|^references/' || echo CLEAN
```
Atteso esatto: `CLEAN`

D7. Commit presente su main, working tree pulito, nessun push:
```
cd /workspace/RSNNC/swissknife && git log --oneline -1 && git rev-parse --abbrev-ref HEAD && git status --porcelain | wc -l && git rev-list --count @{u}..HEAD 2>/dev/null || echo "no-upstream"
```
Atteso: prima riga = hash + `feat(rhetoric-guard): v0.19.0 — Feature B ...`; seconda riga = `main`; terza riga = `1` (l'unica riga porcelain è la permanente `?? references/`); quarta riga = `≥1` (il commit feature NON è stato pushato; il valore esatto dipende dai commit-emendamento del maintainer accumulati prima del push).

> **[EMENDAMENTO maintainer 2026-06-11]** Valori originali `0` e `1`: stessa classe dei check di status del Passo 12 (riga `?? references/` permanente ignorata) più l'assunzione che l'unico commit non pushato fosse quello della feature — i commit-emendamento del maintainer (legittimi e attesi dal flusso plan→stop→amend→resume) la falsificano. Esito reale a DoD: porcelain=1 (`?? references/`), unpushed=4 (2 emendamenti + docs B + feature). D1–D6 passati esatti.

---

## Note per il revisore del piano (non sono passi da eseguire)

File rilevanti (percorsi assoluti):
- Decision record vincolante: `/workspace/RSNNC/swissknife/docs/plans/FEATURE-B-DECISION.md`
- Backlog da aggiornare: `/workspace/RSNNC/swissknife/docs/IMPLEMENTATION-PLAN-2026-06.md` (riga 35)
- Modulo nuovo: `/workspace/RSNNC/swissknife/plugin/scripts/rhetoric-guard-classify.py`
- Replay nuovo: `/workspace/RSNNC/swissknife/plugin/tests/rhetoric-guard-replay.py`
- Smoke nuova: `/workspace/RSNNC/swissknife/plugin/tests/rhetoric-guard-smoke.py`

Numeri ri-derivati per comando in fase di planning (non predetti):
- Corpus = **11** transcript JSONL; **131** prompt freschi; la cue-list push-back ne matcha **6**.
- Replay end-to-end Opzione Y (finestra ±120): **2 fire** = i 2 bersagli `50f319cf#73` (brutto-vizio) e `df993cb2#348` (non-ho-capito-nulla); **0 fire** sui 4 casi citati evidence-backed/fuori-bersaglio (`9147faec#42` esonerato da `bash`; `df993cb2#57` da molti tool; `41ddb64a#73` da tool + citazione-in-finestra; `9147faec#54` dalla porta push-back).
- Finestra ±120 giustificata da misura reale: i marker di citazione più vicini alla concessione dei 2 bersagli stanno a **195** e **182** char (fuori finestra), quindi i bersagli sparano; i casi evidence-backed senza tool hanno un marker dentro i 120 char o un tool nel turno.
- `PROPOSTO` oggi = **5** (legenda riga 11 + 4 righe Stato); dopo Feature B → SHIPPED restano **4** (legenda + E/C/D).
- `model.dump`/`json.load` obbligatori sul manifest (lezione v0.17.1); manifest oggi `0.18.0` → `0.19.0`.
- Conferma: NESSUNA modifica a `plugin/hooks/hooks.json` (entrambi gli hook già wired, precondizione P7 = `2`).

Una scelta di design che ho preso e giustificato dentro il piano (è binding per l'esecutore, ma la segnalo perché è l'unico grado di libertà che il decision record lasciava aperto): il sentinel del check-rate è **derivato al Stop** dal transcript via `detect()` del modulo condiviso, NON armato dall'inject. Motivo: il Stop hook ha accesso completo al transcript (a differenza di un PreToolUse, dove vale il sibling-flush race di `reference_pretooluse_sibling_flush_race`), quindi `gap_found` e `checked_clean` si calcolano dalla stessa funzione usata dal replay, eliminando una seconda parte mobile e una possibile divergenza inject↔record. Il file-sentinel per session-prefix serve solo al loop-guard del block (una volta per `turn_sha8`) e al flag `recorded` su post confermato (semantica v0.15.5), esattamente come `model-router-enforce-stop.sh`.
agentId: ad59444823d112a8f (use SendMessage with to: 'ad59444823d112a8f' to continue this agent)
<usage>subagent_tokens: 127727
tool_uses: 31
duration_ms: 539084</usage>