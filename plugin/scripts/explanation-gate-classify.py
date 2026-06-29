#!/usr/bin/env python3
"""Single source of truth for the explanation-gate anomaly decision.

Both the Stop hook (explanation-gate-record.sh) and the issue-body composer
(telemetry-body-explain.sh) call this — and so does the regression test
(plugin/tests/explanation-gate-replay.py). Keeping the cue tiers, the opener
blocklist and the template-marker list in ONE place ends the classifier-vs-
composer divergence that bit v0.9.1 / v0.9.2 / v0.10.x (recommended as a
shared helper in memory project_explanation_gate_audit_2026-05-25 and
_2026-05-27, finally built v0.15.2).

Logic (v0.15.1 core + v0.22.0 system-wrapper guard, see plugin.json changelog):
  is_explanation_request(prompt):
    NOT a system wrapper (e.g. <task-notification>) AND len>=30 AND '?' present
    AND (strong cue anywhere OR weak cue sentence-initial) AND first word not
    imperative AND not a confirmation/ability opener AND not a brevity-bounded
    ask (one word / yes-no, v0.28.0 — a 5-part template cannot fit).
  count_markers(response): number of distinct 5-part-template marker patterns
    present (bold headers incl. number-inside-bold, IT+EN, numbered lists).
  is_anomaly(prompt, response): explanation request AND fewer than 2 markers.
  outcome_kind(prompt, response): '' if not an explanation request, else
    'anomaly' (markers<2) or 'complied' (markers>=2) — the v0.23.0 check-rate
    decision the Stop recorder branches on (records BOTH, skips '').

CLI:
  PROMPT_TEXT=... python3 explanation-gate-classify.py anomaly  <response_file>  -> "1"/"0"
                python3 explanation-gate-classify.py markers  <response_file>  -> "<int>"
  PROMPT_TEXT=... python3 explanation-gate-classify.py kind     <response_file>  -> ""/"anomaly"/"complied"
  PROMPT_TEXT=... python3 explanation-gate-classify.py classify <response_file>  -> JSON
All failure paths print the conservative value ("0" / "0") and never raise.
"""
import os
import re
import sys

# --- cue tiers ---------------------------------------------------------------
# STRONG: explicit question / explanation-seeking verbs -> interrogative
# wherever they appear. The IT explanation-seeking phrases (aiutami a capire /
# non capisco / mi spieghi / fammi capire) are load-bearing: without them the
# 2026-06-04 replay dropped the two clearest genuine no-template misses.
_STRONG = re.compile(
    r"(?:\bdimmi\b|\bspiegami\b|\bspiega\b|\bmi spieghi\b|"
    r"\bfammi capire\b|\baiutami a capire\b|\bvorrei capire\b|"
    r"\bnon (?:ho )?cap|"
    r"\bhow\b|\bwhy\b|\bwhat\b|\bwhich\b|\btell me\b|\bexplain\b)",
    re.IGNORECASE,
)
# WEAK: perché/come/cosa/quale/quali also mean "as"/"because"/relative pronoun,
# so they count ONLY when they open a sentence (start, after .?! or "ma ").
_WEAK = re.compile(
    r"(?:^|[.?!]\s+|\bma\b\s+)\s*(?:perch[éè]|come|cosa|quale|quali)\b",
    re.IGNORECASE,
)
_FIRST_WORD = re.compile(r"\s*[\"'`*_>\-]*\s*([A-Za-zÀ-ÿ']+)")
# Confirmation / ability openers: decision / lookup / task asks, never a
# request for a 5-part explanation.
_OPENER = re.compile(
    r"\s*[\"'`*_>\-]*\s*(?:mi\s+confermi|confermami|puoi|riesci|"
    r"hai\s+un|c'[èe]|ci\s+sono|posso|devo)\b",
    re.IGNORECASE,
)
# Brevity directives (v0.28.0): explicit output-size constraints that make the
# 5-part template structurally IMPOSSIBLE, so the prompt is not an explanation
# request however interrogative its surface. Live FP that motivated this:
# "What is 2+2? Answer in one word." -> "Four." was recorded as a #70 anomaly
# (2026-06-28). HARD-only by design: a soft "briefly"/"in breve" can co-occur
# with a genuine (short) explanation request, so it is deliberately EXCLUDED —
# the shield fires only where a 5-part template cannot fit by construction.
# Closed list, IT+EN, matched anywhere (the constraint usually trails the '?').
_BREVITY = re.compile(
    r"(?:\bin\s+(?:one|a|a\s+single|just\s+one)\s+word\b|\bone[-\s]word\b|"
    r"\bsingle\s+word\b|\bin\s+(?:una|una\s+sola)\s+parola\b|\buna\s+parola\b|"
    r"\byes\s*(?:or|/)\s*no\b|\bs[iì]\s*(?:o|/)\s*no\b|\by/n\b)",
    re.IGNORECASE,
)
_IMPERATIVE_FIRST = {
    # IT imperatives / 2nd-person command forms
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

# --- system wrappers ---------------------------------------------------------
# Re-invocations that arrive through UserPromptSubmit but are NOT user prompts:
# a completed background task posts a <task-notification> whose embedded agent
# result routinely carries '?' + a cue word, so the predicate below would read
# it as an explanation request. 9/12 of the #70 RAW sample (2026-06-20) were
# exactly this misfire. str.startswith accepts a tuple; lowercase entries,
# matched case-insensitively on the lstripped head. Anchored to the one proven
# wrapper — add others only on their own evidence.
_SYSTEM_WRAPPER_PREFIXES = ("<task-notification>",)

# --- template markers --------------------------------------------------------
# Each pattern contributes at most +1 to the count. Number-inside-bold forms
# (**1. What**) added v0.14.x Fix A — the model emits them and the bare-bold
# regex missed them.
_MARKERS = [
    r"\*\*What\.?\*\*", r"\*\*Why\.?\*\*", r"\*\*Expected outcome\.?\*\*",
    r"\*\*User context\.?\*\*", r"\*\*(?:Concrete\s+)?[Uu]se[-\s]?case\.?\*\*",
    r"\*\*Cosa\.?\*\*", r"\*\*Perch[éè]\.?\*\*", r"\*\*Risultato atteso\.?\*\*",
    r"\*\*Contesto utente\.?\*\*",
    r"^\s*1\.\s+\*\*", r"^\s*2\.\s+\*\*", r"^\s*3\.\s+\*\*",
    r"\*\*\s*\d+\.\s*What\b[^*]*\*\*", r"\*\*\s*\d+\.\s*Why\b[^*]*\*\*",
    r"\*\*\s*\d+\.\s*Expected outcome\b[^*]*\*\*",
    r"\*\*\s*\d+\.\s*User context\b[^*]*\*\*",
    r"\*\*\s*\d+\.\s*(?:Concrete\s+)?[Uu]se[-\s]?case\b[^*]*\*\*",
    r"\*\*\s*\d+\.\s*Cosa\b[^*]*\*\*", r"\*\*\s*\d+\.\s*Perch[éè]\b[^*]*\*\*",
    r"\*\*\s*\d+\.\s*Risultato atteso\b[^*]*\*\*",
    r"\*\*\s*\d+\.\s*Contesto utente\b[^*]*\*\*",
]
_MARKERS = [re.compile(p, re.IGNORECASE | re.MULTILINE) for p in _MARKERS]

ANOMALY_MARKER_THRESHOLD = 2


def is_explanation_request(prompt: str) -> bool:
    prompt = prompt or ""
    # System-wrapper guard (v0.22.0): never an explanation request, whatever the
    # wrapped payload contains. A real user prompt never begins with the literal
    # tag, so this only narrows — no false-negative risk.
    if prompt.lstrip()[:32].lower().startswith(_SYSTEM_WRAPPER_PREFIXES):
        return False
    if not (len(prompt) >= 30 and "?" in prompt):
        return False
    interrog = _STRONG.search(prompt) or _WEAK.search(prompt)
    if not interrog:
        return False
    m = _FIRST_WORD.match(prompt)
    first_word = m.group(1).lower() if m else ""
    if first_word in _IMPERATIVE_FIRST:
        return False
    if _OPENER.match(prompt):
        return False
    # Brevity guard (v0.28.0): the user bounded the answer to a size in which a
    # 5-part template cannot fit (one word / yes-no) -> not an explanation
    # request. Purely subtractive; a genuine no-template miss never carries one
    # of these constraints. See _BREVITY.
    if _BREVITY.search(prompt):
        return False
    return True


def count_markers(response: str) -> int:
    response = response or ""
    return sum(1 for pat in _MARKERS if pat.search(response))


def is_anomaly(prompt: str, response: str) -> bool:
    return is_explanation_request(prompt) and count_markers(response) < ANOMALY_MARKER_THRESHOLD


def outcome_kind(prompt: str, response: str) -> str:
    """Check-rate decision (v0.23.0, B). '' when the prompt is not an explanation
    request (not in the gated population -> the Stop recorder stays silent),
    'anomaly' when it is but the template is missing (<2 markers), 'complied' when
    the template was applied (>=2 markers). The recorder records BOTH 'anomaly'
    and 'complied' so #70 carries a denominator, not only failures."""
    if not is_explanation_request(prompt):
        return ""
    return "anomaly" if count_markers(response) < ANOMALY_MARKER_THRESHOLD else "complied"


def _read(path):
    try:
        return open(path, encoding="utf-8", errors="replace").read()
    except Exception:
        return ""


def main(argv):
    mode = argv[1] if len(argv) > 1 else ""
    resp = _read(argv[2]) if len(argv) > 2 else ""
    prompt = os.environ.get("PROMPT_TEXT", "") or ""
    if mode == "markers":
        sys.stdout.write(str(count_markers(resp)))
    elif mode == "anomaly":
        sys.stdout.write("1" if is_anomaly(prompt, resp) else "0")
    elif mode == "kind":
        sys.stdout.write(outcome_kind(prompt, resp))
    elif mode == "classify":
        import json
        sys.stdout.write(json.dumps({
            "explanation_request": is_explanation_request(prompt),
            "markers": count_markers(resp),
            "anomaly": is_anomaly(prompt, resp),
            "kind": outcome_kind(prompt, resp),
        }))
    else:
        sys.stderr.write("usage: explanation-gate-classify.py {anomaly|markers|kind|classify} <response_file>\n")
        return 2
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main(sys.argv))
    except Exception:
        # Conservative: never raise out of the hook path.
        sys.stdout.write("0")
        sys.exit(0)
