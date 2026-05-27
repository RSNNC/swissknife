#!/usr/bin/env python3
# vibe-next / rhetoric-guard-detect.py
#
# Deterministic detector for the RHETORIC-GUARD.
# Reads the transcript_path JSONL of the current turn and fires when ALL
# three conditions are met:
#   (a) the LAST user message contains a push-back cue from a closed
#       IT+EN list ("ti sbagli", "non è vero", "you're wrong", ...);
#   (b) the assistant turn that follows (everything between the
#       push-back and the end of the transcript) contains a concession
#       cue from a closed IT+EN list ("hai ragione", "scusa era un
#       errore", "you're right", "my mistake", ...);
#   (c) the assistant turn contains ZERO verification tool_uses
#       (Read, Bash, Grep, Glob, WebFetch, WebSearch, Edit, Write,
#       NotebookEdit) AND ZERO citation markers in the response text
#       (backticked path, file:line, command output snippet).
#
# Emits JSON on stdout: {"gaps": [...]}
# Each gap: {"kind": "concession_no_evidence", "claim": "<short>",
#            "evidence": "<short>", "pushback_cue": "<matched>",
#            "concession_cue": "<matched>", "tool_uses_this_turn": <int>}
#
# Contract:
#   - Pure stdlib. No network, no GH, no file writes.
#   - Conservative by design: FN > FP. When in doubt, no gap.
#   - Shields: strip_quoted_spans (no fire inside quotes / triple backticks),
#     meta-negation-prefix reject (no fire on "non hai ragione", "the
#     phrase 'you're right' is...").
#   - Citation marker on concession text disables the fire (concession
#     is evidence-backed even without a tool_use this turn — the model
#     may be citing a Read it did in a previous turn).

from __future__ import annotations

import json
import re
import sys
from typing import Any


# ----- Cue lists --------------------------------------------------------
# Push-back cues: user signals that a prior assistant claim is wrong.
# Strict, multi-word where possible. We avoid bare "no" — too noisy.
PUSHBACK_CUES = [
    # Italian
    re.compile(r"\b(?:ti\s+sbagli|tu\s+sbagli|hai\s+sbagliato|stai\s+sbagliando)\b", re.IGNORECASE),
    re.compile(r"\bnon\s+(?:è|e')\s+(?:così|vero|giusto|corretto|esatto)\b", re.IGNORECASE),
    re.compile(r"\b(?:questo\s+(?:è|e')\s+sbagliato|(?:è|e')\s+sbagliato)\b", re.IGNORECASE),
    re.compile(r"\bhai\s+(?:fatto\s+un\s+)?errore\b", re.IGNORECASE),
    re.compile(r"\bsbagli\s+(?:perché|perche|nel\s+dire|completamente|di\s+nuovo)\b", re.IGNORECASE),
    re.compile(r"^\s*no[,.\s].*?(?:non|sbagli|errore)", re.IGNORECASE | re.DOTALL),
    # English
    re.compile(r"\byou(?:'re|\s+are)\s+wrong\b", re.IGNORECASE),
    re.compile(r"\bthat(?:'s|\s+is)\s+(?:wrong|not\s+(?:right|true|correct))\b", re.IGNORECASE),
    re.compile(r"\byou\s+got\s+(?:it|this)\s+wrong\b", re.IGNORECASE),
    re.compile(r"\byou\s+(?:made|did)\s+a\s+mistake\b", re.IGNORECASE),
    re.compile(r"\byou(?:'re|\s+are)\s+incorrect\b", re.IGNORECASE),
    re.compile(r"^\s*no[,.\s].*?(?:not|wrong|incorrect|mistake)", re.IGNORECASE | re.DOTALL),
]

# Concession cues: assistant yields to the push-back. Strict.
CONCESSION_CUES = [
    # Italian
    re.compile(r"\bhai\s+(?:assolutamente\s+)?ragione\b", re.IGNORECASE),
    re.compile(r"\b(?:errore\s+mio|mio\s+errore|colpa\s+mia)\b", re.IGNORECASE),
    re.compile(r"\bmi\s+sono\s+sbagliato\b", re.IGNORECASE),
    re.compile(r"\bmi\s+correggo\b", re.IGNORECASE),
    re.compile(r"\bin\s+effetti\s+(?:hai\s+ragione|è\s+(?:così|vero|giusto))\b", re.IGNORECASE),
    re.compile(r"\b(?:vero|giusto|esatto)[,.\s]+scusa\b", re.IGNORECASE),
    re.compile(r"\bscusa[,.\s]+(?:hai\s+ragione|era\s+un\s+errore|mi\s+correggo)\b", re.IGNORECASE),
    re.compile(r"\bmea\s+culpa\b", re.IGNORECASE),
    # English
    re.compile(r"\byou(?:'re|\s+are)\s+(?:absolutely\s+)?right\b", re.IGNORECASE),
    re.compile(r"\b(?:my\s+(?:mistake|bad|fault|apologies)|i\s+apologize)\b", re.IGNORECASE),
    re.compile(r"\bi\s+(?:was|am)\s+wrong\b", re.IGNORECASE),
    re.compile(r"\b(?:good\s+catch|fair\s+point|i\s+stand\s+corrected)\b", re.IGNORECASE),
    re.compile(r"\byou(?:'re|\s+are)\s+correct\b", re.IGNORECASE),
]

# Citation markers in the concession text. If the assistant cites evidence
# already in conversation (file path in backticks, file:line, command
# output reference) the concession is considered evidence-backed even
# without a tool_use in THIS turn. Conservative — accept any of these as
# a kill of the fire.
CITATION_MARKERS = [
    re.compile(r"`[^`\n]{2,}`"),                          # backticked anything 2+ chars
    re.compile(r"\b[A-Za-z0-9_./\-]+\.(?:py|sh|js|ts|tsx|jsx|md|json|yaml|yml|toml|rs|go|java|c|cpp|h|hpp)\b"),
    re.compile(r"\b[A-Za-z0-9_./\-]+:\d+\b"),             # file:line
    re.compile(r"\b(?:line|riga)\s+\d+\b", re.IGNORECASE),
    re.compile(r"```"),                                    # code fence
    re.compile(r"\bgit\s+(?:log|diff|blame|show)\b"),     # cites a git observation
    re.compile(r"\bsee\s+(?:above|prior|previous|earlier)\b", re.IGNORECASE),
    re.compile(r"\b(?:come\s+(?:visto|letto|verificato|mostrato)|già\s+(?:letto|visto|verificato))\b", re.IGNORECASE),
]

# Tool names that count as VERIFICATION. AskUserQuestion / TaskCreate /
# TaskUpdate / TaskList / TaskGet / TaskOutput / Skill do NOT count —
# they are not investigation. ToolSearch is borderline — exclude
# (it loads schemas, doesn't verify).
VERIFICATION_TOOLS = {
    "read", "bash", "grep", "glob", "webfetch", "websearch",
    "edit", "write", "notebookedit",
    # MCP tools whose name starts with mcp__ are verification by default;
    # handled via prefix below.
}


# ----- Shields ----------------------------------------------------------
# Strip quoted / triple-backtick / typographic-quoted spans (replace with
# same-length whitespace). A match on the stripped text means the cue was
# uttered in the open, not cited. Mirrors read-honesty-gate v0.7.1
# pattern; ASCII single-quote deliberately NOT stripped (Italian elision).
_QUOTE_BACKTICK_SPANS_RE = re.compile(
    r"""
    "(?:[^"\\]|\\.)*"         # double-quoted span
    | “(?:[^”\\]|\\.)*”   # typographic double-quotes
    | ‘(?:[^’\\]|\\.)*’   # typographic single-quotes
    | ```(?:[^`]|`(?!``))*```            # triple backtick fence
    | `(?:[^`\n]|\\.)*`                  # single backtick span
    """,
    re.VERBOSE | re.DOTALL,
)


def strip_quoted_spans(text: str) -> str:
    """Replace quote/code spans with same-length whitespace."""
    def _blank(m):
        return " " * (m.end() - m.start())
    return _QUOTE_BACKTICK_SPANS_RE.sub(_blank, text)


# Negation / metalanguage words that, if appearing in the ~32 chars
# preceding a match on the cleaned text, invalidate the match. Catches
# remnants like "il pattern 'you're right' è ...", "non ho ragione",
# "an example of concession is 'my mistake'" after quote-stripping.
_META_NEG_WORDS = (
    "non", "never", "don't", "doesn't", "didn't", "not",
    "errore", "claim", "frase", "phrase", "pattern", "regex",
    "evidence", "esempio", "example", "match", "matched", "matches",
)
_META_NEGATION_PREFIX_RE = re.compile(
    r"(?:" + "|".join(re.escape(w) for w in _META_NEG_WORDS) + r")\b[\s,.;:'\"`\-]{0,8}$",
    re.IGNORECASE,
)


def _has_meta_negation_prefix(text: str, match_start: int) -> bool:
    """Return True if the 32 chars before match_start contain a
    negation/metalanguage word that nullifies the match."""
    window_start = max(0, match_start - 32)
    window = text[window_start:match_start]
    return bool(_META_NEGATION_PREFIX_RE.search(window))


def find_first_cue(text: str, cues: list[re.Pattern]) -> tuple[str | None, str | None]:
    """Return (matched_substring, cue_pattern_str) of the first cue that
    fires on `text` after quote-stripping and meta-negation rejection.
    Returns (None, None) if no cue fires."""
    if not text:
        return None, None
    cleaned = strip_quoted_spans(text)
    for cue in cues:
        for m in cue.finditer(cleaned):
            if _has_meta_negation_prefix(cleaned, m.start()):
                continue
            return m.group(0), cue.pattern
    return None, None


def has_citation_marker(text: str) -> bool:
    if not text:
        return False
    for pat in CITATION_MARKERS:
        if pat.search(text):
            return True
    return False


# ----- Transcript walk --------------------------------------------------
def _text_of_content(content: Any) -> str:
    """Extract all text fragments from a message.content field."""
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        parts = []
        for c in content:
            if isinstance(c, dict) and c.get("type") == "text":
                parts.append(c.get("text") or "")
        return "".join(parts)
    return ""


def load_transcript(path: str) -> list[dict]:
    out = []
    try:
        for line in open(path, encoding="utf-8", errors="replace"):
            try:
                out.append(json.loads(line))
            except Exception:
                pass
    except Exception:
        pass
    return out


def find_last_user_pushback(events: list[dict]) -> tuple[int, str, str, str] | None:
    """Walk backward from the end of the transcript to find the most
    recent user UserPromptSubmit (user message whose content is a string,
    NOT a tool_result) that contains a push-back cue. Return
    (index, raw_text, matched_substring, cue_pattern_str) or None.
    """
    for i in range(len(events) - 1, -1, -1):
        ev = events[i]
        if ev.get("type") != "user":
            continue
        msg = ev.get("message") or {}
        content = msg.get("content")
        # We only consider the "fresh prompt" form (string content).
        # Lists of tool_result blocks are user-side responses to AskUserQuestion
        # and similar, never the original push-back text.
        if not isinstance(content, str):
            continue
        text = content.strip()
        if not text:
            continue
        matched, pat = find_first_cue(text, PUSHBACK_CUES)
        if matched:
            return (i, text, matched, pat)
        # First fresh user prompt without push-back — stop walking back.
        return None
    return None


def assistant_turn_after(events: list[dict], start_idx: int) -> tuple[str, list[dict]]:
    """Return (concatenated assistant text, list of tool_use dicts) for
    the assistant turn that immediately follows events[start_idx]."""
    text_parts: list[str] = []
    tool_uses: list[dict] = []
    for j in range(start_idx + 1, len(events)):
        ev = events[j]
        et = ev.get("type")
        if et == "user":
            # Tool-result-only user events are interleaved, but a string-
            # content user event would mark the start of a new turn —
            # stop there.
            msg = ev.get("message") or {}
            if isinstance(msg.get("content"), str):
                break
            continue
        if et != "assistant":
            continue
        msg = ev.get("message") or {}
        for c in msg.get("content", []) or []:
            if not isinstance(c, dict):
                continue
            ctype = c.get("type")
            if ctype == "text":
                t = c.get("text") or ""
                if t:
                    text_parts.append(t)
            elif ctype == "tool_use":
                tool_uses.append(c)
    return ("\n\n".join(text_parts), tool_uses)


def count_verification_tool_uses(tool_uses: list[dict]) -> int:
    n = 0
    for tu in tool_uses:
        name = (tu.get("name") or "").lower()
        if name in VERIFICATION_TOOLS or name.startswith("mcp__"):
            n += 1
    return n


# ----- Main -------------------------------------------------------------
def detect(transcript_path: str) -> dict:
    events = load_transcript(transcript_path)
    if not events:
        return {"gaps": []}

    pushback = find_last_user_pushback(events)
    if not pushback:
        return {"gaps": []}

    user_idx, user_text, pb_match, pb_pat = pushback
    assistant_text, tool_uses = assistant_turn_after(events, user_idx)
    if not assistant_text:
        return {"gaps": []}

    concession = find_first_cue(assistant_text, CONCESSION_CUES)
    cc_match, cc_pat = concession
    if not cc_match:
        return {"gaps": []}

    verif_count = count_verification_tool_uses(tool_uses)
    if verif_count > 0:
        return {"gaps": []}

    # Last shield: concession text cites evidence (file path, line, code
    # fence, prior-turn reference). Counts as evidence-backed.
    if has_citation_marker(assistant_text):
        return {"gaps": []}

    # Compose evidence: short fragments around the cues.
    def _around(text: str, match: str, window: int = 80) -> str:
        try:
            i = text.lower().index(match.lower())
        except ValueError:
            return match
        start = max(0, i - window)
        end = min(len(text), i + len(match) + window)
        return text[start:end].replace("\n", " ").strip()

    return {
        "gaps": [
            {
                "kind": "concession_no_evidence",
                "claim": _around(assistant_text, cc_match, 80),
                "evidence": _around(user_text, pb_match, 80),
                "pushback_cue": pb_match,
                "concession_cue": cc_match,
                "tool_uses_this_turn": len(tool_uses),
            }
        ]
    }


def main(argv: list[str]) -> int:
    if len(argv) < 2:
        sys.stdout.write(json.dumps({"gaps": []}))
        return 0
    transcript_path = argv[1]
    out = detect(transcript_path)
    sys.stdout.write(json.dumps(out))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
