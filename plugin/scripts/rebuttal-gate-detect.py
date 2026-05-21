#!/usr/bin/env python3
# vibe-next / rebuttal-gate-detect.py
#
# Deterministic detector for the REBUTTAL-GATE.
# Reads the transcript_path JSONL of the current turn, extracts the
# assistant's tool-trace claims ("ho letto", "I read", ...) and matches
# them against the actual tool_use blocks in the same turn. Emits JSON on
# stdout: {"gaps": [...]}.
#
# Invocation:
#   python3 rebuttal-gate-detect.py <transcript_path> [<session_id_prefix>]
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
# Scaffolded (not implemented yet — wait for live-dogfood signal):
#   - missing_tool_use : claim "I wrote/created X" with no Write/Edit
#     tool_use for that path in the turn.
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
    # Quick filter: any read-claim at all?
    claim_hits: list[tuple[str, str | None]] = []
    for pat in CLAIM_READ_PATTERNS:
        for m in pat.finditer(text):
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
    # Scaffolds (not run yet): detect_missing_tool_use, detect_path_mismatch.
    json.dump({"gaps": gaps}, sys.stdout)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
