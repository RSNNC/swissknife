#!/usr/bin/env python3
"""vibe-next / rhetoric-guard-classify.py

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
/home/dev/.claude/projects/-workspace-vibe-next/ (replayed 2026-06-11).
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
    r"|'(?:[^'\\]|\\.)*'"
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
