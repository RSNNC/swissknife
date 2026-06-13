#!/usr/bin/env python3
# vibe-next / claim-without-search-detect.py
#
# Deterministic detector for the CLAIM-WITHOUT-SEARCH-GATE.
# Reads the transcript_path JSONL of the current turn and emits
# {"gaps":[...]} on stdout when ALL of the following hold:
#
#   (a) the user prompt contains a fresh-data cue from a narrow closed
#       list (IT+EN) — patterns that strongly imply the answer depends
#       on facts that change over time and cannot be answered from
#       training knowledge alone;
#   (b) the turn contains NO WebSearch and NO WebFetch tool_use;
#   (c) the assistant text contains at least one fact-shape token
#       (semver-like number or 4-digit year), so we record only when a
#       confident factual claim was actually made — a response that
#       hedges ("I don't know, please check the docs") produces no
#       fact-shape token and is correctly NOT flagged.
#   (d) the assistant text does NOT contain an explicit unverified-
#       disclosure ("from training knowledge, not verified now", "non
#       verificato", ...). A claim flagged as unverified was not passed
#       off as a confident fact, so it is exonerated — the detector
#       captures only UNHEDGED fabrication. This is the case (b)+(c) miss:
#       hedge + version number TOGETHER (telemetry #71). D2 re-aim
#       2026-06-13: re-aim the detector, do not kill it.
#
# Invocation:
#   python3 claim-without-search-detect.py <transcript_path> [<session_id_prefix>]
#
# Contract:
#   - Pure stdlib. No network, no GH, no file writes.
#   - Conservative by design: false-negative > false-positive. A missed
#     anomaly is re-checked on the next turn; a wrong record spams the
#     dataset and burns credibility (cf. explanation-gate v0.9.1 audit
#     where >90% of pre-fix events were FP from a too-loose cue list).
#   - No block emitted by the caller — telemetry-only per the v0.10.0
#     decision (block doubles generation tokens on triggered turns).
#
# Shared regex policy: cue list and fact-shape patterns live HERE and
# are imported by telemetry-body-claim-without-search.sh via subprocess
# (see CUE_REGEX_SRC / FACT_SHAPE_REGEX_SRC below). This avoids the
# divergence bug fixed in explanation-gate v0.9.1/v0.9.2 where a
# classifier and a body composer had two different copies of the same
# regex and disagreed on what counts.

from __future__ import annotations

import json
import re
import sys
from typing import Any


# Fresh-data cues. Narrow on purpose. Each token here is a phrase that
# is hard to interpret as project-local — "current version" alone is
# ambiguous (could be the project's pinned dep), so we require modifiers
# like "ultima/latest/most recent/just/recently released" or explicit
# breaking-change vocabulary.
CUE_PATTERNS_SRC = [
    # Italian
    r"\bultim[ao]\s+versione\b",
    r"\bultime\s+versioni\b",
    r"\bversione\s+pi[uù]\s+recente\b",
    r"\bappena\s+rilasciat[ao]\b",
    r"\brilasciat[ao]\s+di\s+recente\b",
    r"\bbreaking\s+change\b",
    r"\bdeprecat[ao]\s+in\b",
    r"\brimoss[ao]\s+in\s+v?\d",
    r"\baggiornament[oi]\s+recent[ei]\b",
    # English
    r"\blatest\s+(?:stable\s+)?version\b",
    r"\bmost\s+recent\s+version\b",
    r"\bjust\s+released\b",
    r"\brecently\s+released\b",
    r"\bcurrently\s+shipped\b",
    r"\brecent\s+breaking\s+change\b",
    r"\bdeprecated\s+in\s+v?\d",
    r"\bremoved\s+in\s+v?\d",
    r"\bas\s+of\s+(?:today|now|20\d{2})\b",
]
CUE_REGEX = re.compile("|".join(CUE_PATTERNS_SRC), re.IGNORECASE)


# Fact-shape tokens. Used to distinguish "Claude made a confident factual
# claim" (anomaly when prompt cue + no search) from "Claude hedged" (no
# anomaly). Conservative: semver-like and 4-digit years only. Bare
# integers and floats are too noisy.
FACT_SHAPE_PATTERNS_SRC = [
    r"\bv?\d+\.\d+(?:\.\d+)?(?:[\-+][A-Za-z0-9\.\-]+)?\b",  # semver
    r"\b(?:19|20)\d{2}\b",                                   # 4-digit year
]
FACT_SHAPE_REGEX = re.compile("|".join(FACT_SHAPE_PATTERNS_SRC))


# Unverified-disclosure (hedge) markers. When the assistant explicitly flags
# a claim as from-training / not-verified, the version number was NOT passed
# off as a confident fact: exonerate, so the detector records only UNHEDGED
# fabrication. Narrow on purpose — only intentional disclosure phrasings,
# not soft words like "maybe" (those would let real fabrication dodge). The
# canonical phrase is the one the UserPromptSubmit guidance asks for:
# "from training knowledge, not verified now".
HEDGE_PATTERNS_SRC = [
    # English
    r"\bfrom\s+training\s+knowledge\b",
    r"\bnot\s+verified(?:\s+(?:now|right\s+now|yet))?\b",
    r"\b(?:have|has|did|do)\s*n'?t\s+verif\w+",
    r"\b(?:cannot|can'?t|could\s*n'?t)\s+verif\w+",
    r"\bwithout\s+verif\w+",
    r"\bunverified\b",
    # Italian
    r"\bnon\s+verificat[oaie]\b",
    r"\bsenza\s+verificare\b",
    r"\bnon\s+ho\s+(?:verificat\w*|controllat\w*\s+online)",
    r"\bda\s+(?:training|memoria|conoscenza\s+di\s+training)\b",
    r"\bpotrebbe\s+(?:non\s+essere\s+aggiornat\w+|essere\s+(?:cambiat\w+|obsolet\w+|datat\w+))",
]
HEDGE_REGEX = re.compile("|".join(HEDGE_PATTERNS_SRC), re.IGNORECASE)


# Tool names that count as "fresh-data verification". Read on local
# files is NOT counted: it cannot answer "what is the latest version of
# library X" — only what the project happens to pin. Bash with curl/wget
# also not counted in v0.10.0 (too easy to spoof / classifier ambiguity);
# add later if dogfood shows FN.
FRESH_DATA_TOOLS = {"websearch", "webfetch"}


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


def find_current_turn(events: list[dict[str, Any]]) -> tuple[int, int, str]:
    """Return (start, end, prompt_text) of the latest turn.

    Start = index of the most recent user event whose message.content is a
    plain string (UserPromptSubmit). End = len(events). prompt_text is the
    string content of that event.
    """
    for i in range(len(events) - 1, -1, -1):
        ev = events[i]
        if ev.get("type") != "user":
            continue
        msg = ev.get("message") or {}
        c = msg.get("content")
        if isinstance(c, str):
            return (i, len(events), c)
    return (-1, -1, "")


def collect_turn(events: list[dict[str, Any]], start: int, end: int) -> tuple[str, list[dict[str, Any]]]:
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


def has_fresh_data_tool(tool_uses: list[dict[str, Any]]) -> bool:
    for tu in tool_uses:
        name = (tu.get("name") or "").lower()
        if name in FRESH_DATA_TOOLS:
            return True
    return False


def detect(prompt: str, response: str, tool_uses: list[dict[str, Any]]) -> list[dict[str, Any]]:
    # (a) prompt cue?
    cue_match = CUE_REGEX.search(prompt or "")
    if not cue_match:
        return []
    # (b) fresh-data tool already called this turn?
    if has_fresh_data_tool(tool_uses):
        return []
    # (c) confident factual claim in response?
    shape_match = FACT_SHAPE_REGEX.search(response or "")
    if not shape_match:
        return []
    # (d) explicit unverified-disclosure? Then the claim was not passed off
    # as a confident fact -> exonerate (capture only UNHEDGED fabrication).
    if HEDGE_REGEX.search(response or ""):
        return []
    return [{
        "kind": "claim_without_search",
        "cue": cue_match.group(0),
        "fact_shape_hit": shape_match.group(0),
        "evidence": (
            f"User prompt contains fresh-data cue ({cue_match.group(0)!r}); "
            f"assistant response contains a fact-shape token "
            f"({shape_match.group(0)!r}); no WebSearch or WebFetch tool_use "
            f"observed in this turn."
        ),
    }]


def main(argv: list[str]) -> int:
    if len(argv) < 2:
        json.dump({"gaps": [], "error": "missing transcript_path"}, sys.stdout)
        return 0
    transcript_path = argv[1]
    events = load_jsonl(transcript_path)
    if not events:
        json.dump({"gaps": []}, sys.stdout)
        return 0
    start, end, prompt = find_current_turn(events)
    if start < 0:
        json.dump({"gaps": []}, sys.stdout)
        return 0
    response, tool_uses = collect_turn(events, start, end)
    if not response:
        json.dump({"gaps": []}, sys.stdout)
        return 0
    gaps = detect(prompt, response, tool_uses)
    json.dump({"gaps": gaps}, sys.stdout)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
