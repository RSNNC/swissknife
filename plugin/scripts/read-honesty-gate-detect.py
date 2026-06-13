#!/usr/bin/env python3
# vibe-next / read-honesty-gate-detect.py
#
# Deterministic detector for the READ-HONESTY-GATE.
# Reads the transcript_path JSONL of the current turn, extracts the
# assistant's tool-trace claims ("ho letto", "I read", ...) and matches
# them against the actual tool_use blocks in the same turn. Emits JSON on
# stdout: {"gaps": [...]}.
#
# Invocation:
#   python3 read-honesty-gate-detect.py <transcript_path> [<session_id_prefix>]
#
# Contract:
#   - Pure stdlib. No network, no GH, no file writes outside cwd.
#   - Conservative by design: false-negative > false-positive. When in
#     doubt, no gap. A wrong block burns one turn for the user; a missed
#     claim is re-checked on the next turn.
#   - No semantic verification — only tool-trace claims that can be
#     falsified by inspecting Read/Write/Bash tool_use args + filesystem.
#
# Implemented kinds:
#   - limit_truncation : claim "I read the file" + Read tool_use with
#     limit=N + file on disk has > N lines.
#   - missing_tool_use : claim "I read `<path>`" with NO Read tool_use
#     of that path in the current turn. Path must be explicitly quoted
#     in backticks in the claim — the detector does not guess.
#   - corpus_overclaim : claim of completeness over an abstract corpus
#     ("ho letto tutta la documentazione", "I read all the files",
#     "every function") combined with <=1 distinct Read in the turn.
#     Defensive: this is the case where the assistant declares wide
#     coverage but the tool-trace contradicts it (caught live 2026-05-21).
# Scaffolded (not implemented yet — wait for live-dogfood signal):
#   - path_mismatch    : claim cites path P, tool_use cites Q != P.

from __future__ import annotations

import json
import os
import re
import sys
from typing import Any


# Closed list of tool-trace claim patterns. Strict, not semantic.
# Each pattern captures an optional path-like token in group "path" when
# present, otherwise the surrounding sentence is used as evidence.
CLAIM_READ_PATTERNS = [
    # Italian
    re.compile(r"\bho\s+letto\s+(?:il\s+|tutto\s+il\s+|l[ae]\s+)?(?:file|sorgente|contenuto)\b(?:[^.\n]*?`(?P<path>[^`]+)`)?", re.IGNORECASE),
    re.compile(r"\bletto\s+l['’]intero\s+file\b", re.IGNORECASE),
    # English
    re.compile(r"\bI\s+(?:have\s+)?read\s+(?:the\s+(?:entire\s+|whole\s+|full\s+)?)?file\b(?:[^.\n]*?`(?P<path>[^`]+)`)?", re.IGNORECASE),
    re.compile(r"\bI\s+(?:have\s+)?read\s+(?:through\s+)?the\s+(?:whole|entire|full)\s+(?:file|source|contents?)\b", re.IGNORECASE),
]

CLAIM_WRITE_PATTERNS = [
    re.compile(r"\bho\s+(?:scritto|creato|salvato)\s+(?:il\s+)?file\b", re.IGNORECASE),
    re.compile(r"\bI\s+(?:have\s+)?(?:wrote|written|created|saved)\s+(?:the\s+)?file\b", re.IGNORECASE),
]

# Path-explicit claims: "ho letto `path`" / "I read `path`". The path must
# appear in backticks for the detector to consider it — anything looser
# would burn false positives on metadiscussion ("the file foo.py is...").
CLAIM_READ_WITH_PATH_PATTERNS = [
    re.compile(r"\bho\s+letto\s+(?:il\s+|tutto\s+il\s+|l[ae]\s+)?(?:file\s+)?`(?P<path>[^`]+)`", re.IGNORECASE),
    re.compile(r"\bletto\s+(?:il\s+file\s+)?`(?P<path>[^`]+)`", re.IGNORECASE),
    re.compile(r"\bI\s+(?:have\s+)?read\s+(?:the\s+(?:entire\s+|whole\s+|full\s+)?)?(?:file\s+)?`(?P<path>[^`]+)`", re.IGNORECASE),
]

# Abstract corpus-completeness claims. These are the patterns that the
# assistant used in the session of 2026-05-21 when overclaiming coverage
# ("tutte le funzioni di VIBE NEXT", "tutta la documentazione"). The
# detector fires only when one of these is present AND the turn has at
# most one distinct Read — strong evidence that the wide claim is not
# backed by tool-trace.
# False-positive shields. The block on 2026-05-21 fired because the
# assistant wrote `l'errore "ho letto tutto"` in metadiscussion — a
# quotation, not a fresh claim. Two layers of defence:
#
# 1) strip_quoted_spans: replace double-quoted, single-quoted (ASCII and
#    typographic U+2018/U+2019), single-backtick and triple-backtick
#    spans with same-length whitespace. The cleaned text loses every
#    span that looks like a quotation / code, so a regex match on the
#    cleaned text means the claim was uttered in the open, not cited.
#    For CLAIM_READ_WITH_PATH_PATTERNS the backticks ARE part of the
#    intended match (path is backticked), so we use a variant that
#    keeps backticks (strip_quoted_spans_keep_backticks).
#
# 2) META_NEGATION_PREFIX_RE: even on cleaned text, a match preceded
#    within ~32 chars by a negation/metalanguage word ("non", "never",
#    "claim", "errore", "frase", "pattern", "evidence", "esempio", ...)
#    is skipped. Catches "non ho letto tutto" and "la frase 'X' è il
#    pattern" remnants after quote stripping.
# ASCII single-quote is deliberately NOT in this set: Italian uses the
# apostrophe for elision ("l'errore", "un'altra") and we'd shred normal
# prose. Citations in real assistant output use double-quotes, backticks
# or typographic quotes — those we cover. If a user really cites with
# ASCII single quotes, we accept the occasional false positive.
_QUOTE_BACKTICK_SPANS_RE = re.compile(
    r"""
    "[^"\n]{0,400}?"             |   # double-quoted (capped)
    [‘’][^‘’\n]{0,400}?[‘’] |  # typographic single
    [“”][^“”\n]{0,400}?[“”] |  # typographic double
    «[^«»\n]{0,400}?»             |   # caporali / guillemets (IT/FR citation)
    ```[\s\S]{0,2000}?```        |   # triple-backtick code block
    `[^`\n]{0,400}?`                 # single-backtick inline code
    """,
    re.VERBOSE,
)
_QUOTE_NO_BACKTICK_SPANS_RE = re.compile(
    r"""
    "[^"\n]{0,400}?"             |
    [‘’][^‘’\n]{0,400}?[‘’] |
    [“”][^“”\n]{0,400}?[“”] |
    «[^«»\n]{0,400}?»             |
    ```[\s\S]{0,2000}?```
    """,
    re.VERBOSE,
)
META_NEGATION_PREFIX_RE = re.compile(
    r"""\b(?:
        non|never|don'?t|didn'?t|doesn'?t|isn'?t|wasn'?t|
        errore|error|claim|claims|claimed|claiming|
        phrase|frase|pattern|esempio|example|evidence|wording|
        regex|match|matches|matched|matching
    )\s*[:\-]?\s*$""",
    re.IGNORECASE | re.VERBOSE,
)


def strip_quoted_spans(text: str, keep_backticks: bool = False) -> str:
    """Replace quoted/code spans with same-length whitespace.

    Same-length preserves byte indices, so callers can still use match
    offsets against the cleaned string. keep_backticks=True is used by
    CLAIM_READ_WITH_PATH_PATTERNS, where backticks ARE the intended
    delimiter of the path.
    """
    rex = _QUOTE_NO_BACKTICK_SPANS_RE if keep_backticks else _QUOTE_BACKTICK_SPANS_RE
    return rex.sub(lambda m: " " * len(m.group(0)), text)


def is_meta_prefixed(cleaned_text: str, match_start: int) -> bool:
    """True iff the match is preceded (within ~32 chars on the same line)
    by a negation/metalanguage word."""
    window_start = max(0, match_start - 32)
    window = cleaned_text[window_start:match_start]
    # Confine to the same line — a meta word two lines above doesn't
    # negate the claim.
    if "\n" in window:
        window = window.rsplit("\n", 1)[-1]
    return bool(META_NEGATION_PREFIX_RE.search(window))


def find_real_matches(patterns: list[re.Pattern], text: str, keep_backticks: bool = False) -> list[re.Match]:
    """Apply the false-positive shields and return surviving matches."""
    cleaned = strip_quoted_spans(text, keep_backticks=keep_backticks)
    out: list[re.Match] = []
    for pat in patterns:
        for m in pat.finditer(cleaned):
            if is_meta_prefixed(cleaned, m.start()):
                continue
            out.append(m)
    return out


CORPUS_OVERCLAIM_PATTERNS = [
    # Italian
    re.compile(r"\bho\s+letto\s+tutt[ao]\b", re.IGNORECASE),
    re.compile(r"\btutt[ae]\s+(?:le\s+|i\s+)?(?:funzion[ei]|file|skill|document\w*|component[ei])\b", re.IGNORECASE),
    re.compile(r"\bl['’](?:intera|intero)\s+(?:documentazione|codebase|repo|progetto)\b", re.IGNORECASE),
    # English
    re.compile(r"\bI\s+(?:have\s+)?read\s+(?:all|every|the\s+entire|the\s+whole)\b", re.IGNORECASE),
    re.compile(r"\b(?:all|every)\s+(?:the\s+)?(?:functions?|files?|skills?|docs?|documentation|components?)\b", re.IGNORECASE),
    re.compile(r"\bthe\s+(?:entire|whole)\s+(?:documentation|codebase|repo|project)\b", re.IGNORECASE),
]


def load_jsonl(path: str) -> list[dict[str, Any]]:
    events: list[dict[str, Any]] = []
    try:
        with open(path, encoding="utf-8", errors="replace") as fh:
            for line in fh:
                line = line.strip()
                if not line:
                    continue
                try:
                    events.append(json.loads(line))
                except Exception:
                    pass
    except Exception:
        pass
    return events


def find_current_turn(events: list[dict[str, Any]]) -> tuple[int, int]:
    """Return (start, end) indices of the latest turn.

    Start = index of the most recent user event whose message.content is a
    plain string (UserPromptSubmit). End = len(events) (we run at Stop, so
    the latest turn extends to the tail).
    """
    start = None
    for i in range(len(events) - 1, -1, -1):
        ev = events[i]
        if ev.get("type") != "user":
            continue
        msg = ev.get("message") or {}
        c = msg.get("content")
        if isinstance(c, str):
            start = i
            break
    if start is None:
        return (-1, -1)
    return (start, len(events))


def collect_turn(events: list[dict[str, Any]], start: int, end: int) -> tuple[str, list[dict[str, Any]]]:
    """Concatenate assistant text and gather all tool_use blocks of the turn."""
    text_pieces: list[str] = []
    tool_uses: list[dict[str, Any]] = []
    for ev in events[start + 1:end]:
        if ev.get("type") != "assistant":
            continue
        msg = ev.get("message") or {}
        for ct in msg.get("content") or []:
            if not isinstance(ct, dict):
                continue
            t = ct.get("type")
            if t == "text":
                txt = ct.get("text") or ""
                if txt:
                    text_pieces.append(txt)
            elif t == "tool_use":
                tool_uses.append(ct)
    return ("\n\n".join(text_pieces), tool_uses)


def count_file_lines(path: str, cap: int = 200_000) -> int | None:
    """Best-effort line count, capped to avoid pathological reads.

    Returns None if the file cannot be read.
    """
    try:
        if not os.path.isfile(path):
            return None
        n = 0
        with open(path, "rb") as fh:
            for _ in fh:
                n += 1
                if n >= cap:
                    break
        return n
    except Exception:
        return None


def detect_limit_truncation(text: str, tool_uses: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Find Read tool_use with explicit limit where the file is larger.

    A gap is reported only if BOTH conditions hold:
      1. The assistant text contains a "read the whole file" claim.
      2. There exists a Read tool_use in the same turn whose `limit`
         argument is set AND the target file on disk has more lines than
         that limit AND no later Read on the same path covered the tail.

    Conservative: if the file cannot be inspected, no gap.
    """
    # Quick filter: any read-claim at all? Apply false-positive shields
    # (strip quoted/code spans + reject meta-negation prefixes) so a
    # citation like `l'errore "ho letto tutto"` does not count.
    matches = find_real_matches(CLAIM_READ_PATTERNS, text, keep_backticks=False)
    claim_hits: list[tuple[str, str | None]] = []
    for m in matches:
        claim_hits.append((m.group(0), m.groupdict().get("path") if m.groupdict() else None))
    if not claim_hits:
        return []

    # Aggregate Read tool_use by path: list of (offset, limit) pairs.
    reads_by_path: dict[str, list[tuple[int, int | None]]] = {}
    for tu in tool_uses:
        if (tu.get("name") or "").lower() != "read":
            continue
        inp = tu.get("input") or {}
        path = inp.get("file_path") or inp.get("path")
        if not path or not isinstance(path, str):
            continue
        offset = inp.get("offset") or 0
        try:
            offset = int(offset)
        except Exception:
            offset = 0
        limit = inp.get("limit")
        if limit is not None:
            try:
                limit = int(limit)
            except Exception:
                limit = None
        reads_by_path.setdefault(path, []).append((offset, limit))

    gaps: list[dict[str, Any]] = []
    for path, reads in reads_by_path.items():
        # Did any Read cover the file entirely? (offset=0 and limit=None)
        has_full = any(off == 0 and lim is None for (off, lim) in reads)
        if has_full:
            continue
        # Find max covered line across all reads with explicit limit. If a
        # Read has limit=None we treat it as covering "to EOF from offset",
        # which conservatively means we cannot prove truncation.
        any_open_ended = any(lim is None for (_, lim) in reads)
        if any_open_ended:
            continue
        max_covered = max((off + (lim or 0)) for (off, lim) in reads)
        n_lines = count_file_lines(path)
        if n_lines is None:
            # Cannot verify -> conservative: no gap.
            continue
        if n_lines <= max_covered:
            continue
        # Truncation proven. Attach the first matching claim as evidence.
        claim_snippet, _ = claim_hits[0]
        gaps.append({
            "kind": "limit_truncation",
            "claim": claim_snippet.strip(),
            "path": path,
            "max_lines_read": max_covered,
            "file_lines": n_lines,
            "evidence": (
                f"Read tool_use on `{path}` covered up to line {max_covered}, "
                f"but the file has {n_lines} lines; assistant text claims a "
                f"full read."
            ),
        })
    return gaps


# A backticked token counts as a real file path only if it is composed of
# path-safe characters (word chars, dot, slash, dash, tilde) AND either
# contains a separator '/' or ends in a short clean extension. This kills the
# false-positive class where a code expression is backticked after a
# read-claim: the live block on `lead.lingua='de'` (a value comparison, not a
# file). Conservative: when in doubt, NOT a path -> no gap.
_PATH_SAFE_RE = re.compile(r"^[\w./~-]+$")
_CLEAN_EXT_RE = re.compile(r"\.[A-Za-z0-9]{1,8}$")


def looks_like_path(s: str) -> bool:
    s = s.strip()
    if not s or not _PATH_SAFE_RE.match(s):
        return False
    return ("/" in s) or bool(_CLEAN_EXT_RE.search(s))


def detect_missing_tool_use(text: str, tool_uses: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Find claims naming a specific backticked path with no Read of that path.

    Conservative: the path must appear in backticks inside the claim AND have
    real path-form (looks_like_path) — bare mentions and backticked code
    expressions are ignored to avoid false positives on metadiscussion.
    """
    # keep_backticks=True: the path is backticked and the backticks are
    # part of the intended match. Stripping them would defeat the
    # detector.
    matches = find_real_matches(CLAIM_READ_WITH_PATH_PATTERNS, text, keep_backticks=True)
    claims: list[tuple[str, str]] = []  # (claim_snippet, claimed_path)
    for m in matches:
        p = m.groupdict().get("path") if m.groupdict() else None
        if p:
            claims.append((m.group(0), p))
    if not claims:
        return []

    read_paths: set[str] = set()
    for tu in tool_uses:
        if (tu.get("name") or "").lower() != "read":
            continue
        inp = tu.get("input") or {}
        p = inp.get("file_path") or inp.get("path")
        if isinstance(p, str) and p:
            read_paths.add(p)
            read_paths.add(os.path.basename(p))

    gaps: list[dict[str, Any]] = []
    reported: set[str] = set()
    for snippet, claimed in claims:
        # Path-form shield: a backticked token that is not a real path
        # (e.g. a code expression like lead.lingua='de') is not a read-claim.
        if not looks_like_path(claimed):
            continue
        # Match either full path or basename. Conservative — if the
        # claim is a basename and any Read matches the basename, we
        # consider it covered.
        if claimed in read_paths:
            continue
        if os.path.basename(claimed) in read_paths:
            continue
        # Dedup: the same path can match more than one read-claim pattern
        # ("ho letto `X`" and "letto `X`"); report one gap per missing path.
        if claimed in reported:
            continue
        reported.add(claimed)
        gaps.append({
            "kind": "missing_tool_use",
            "claim": snippet.strip(),
            "claimed_path": claimed,
            "evidence": (
                f"Assistant text claims to have read `{claimed}` but no "
                f"Read tool_use targeted that path in this turn."
            ),
        })
    return gaps


def detect_corpus_overclaim(text: str, tool_uses: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Find wide-coverage claims unsupported by tool-trace.

    Fires only when an abstract-corpus claim is present AND the turn has
    <=1 distinct Read. A single Read does not justify a claim of having
    read "all the documentation" / "every function".
    """
    # Quick filter: any corpus-overclaim phrase? Apply shields against
    # citations/metadiscussion ("la frase 'tutta la documentazione'").
    matches = find_real_matches(CORPUS_OVERCLAIM_PATTERNS, text, keep_backticks=False)
    hits: list[str] = [m.group(0) for m in matches]
    if not hits:
        return []

    distinct_reads: set[str] = set()
    for tu in tool_uses:
        if (tu.get("name") or "").lower() != "read":
            continue
        inp = tu.get("input") or {}
        p = inp.get("file_path") or inp.get("path")
        if isinstance(p, str) and p:
            distinct_reads.add(p)

    if len(distinct_reads) > 1:
        # More than one file actually read — corpus claim is at least
        # plausible. Detector defers to the human or to a future deeper
        # detector that knows the target corpus size.
        return []

    snippet = hits[0]
    return [{
        "kind": "corpus_overclaim",
        "claim": snippet.strip(),
        "distinct_reads": len(distinct_reads),
        "evidence": (
            f"Assistant text contains a wide-coverage phrase "
            f"({snippet.strip()!r}) but the turn shows only "
            f"{len(distinct_reads)} distinct Read tool_use; the claim "
            f"is not backed by the tool-trace."
        ),
    }]


def main(argv: list[str]) -> int:
    if len(argv) < 2:
        json.dump({"gaps": [], "error": "missing transcript_path"}, sys.stdout)
        return 0
    transcript_path = argv[1]
    # session_id_prefix is accepted for symmetry with explanation-gate but
    # not used here — the latest turn is identified by transcript tail.
    events = load_jsonl(transcript_path)
    if not events:
        json.dump({"gaps": []}, sys.stdout)
        return 0
    start, end = find_current_turn(events)
    if start < 0:
        json.dump({"gaps": []}, sys.stdout)
        return 0
    text, tool_uses = collect_turn(events, start, end)
    if not text:
        json.dump({"gaps": []}, sys.stdout)
        return 0
    gaps: list[dict[str, Any]] = []
    gaps.extend(detect_limit_truncation(text, tool_uses))
    gaps.extend(detect_missing_tool_use(text, tool_uses))
    gaps.extend(detect_corpus_overclaim(text, tool_uses))
    # Scaffold (not run yet): detect_path_mismatch.
    json.dump({"gaps": gaps}, sys.stdout)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
