#!/usr/bin/env python3
"""vibe-next / model-router-classify.py

SHARED classification module for the model-router trigger (Pezzo 2,
v0.17.0) — single source of truth for the planning-cue tiers, used by
model-router-trigger.sh (live hook), the smoke suite and the corpus
replay. Same pattern as explanation-gate-classify.py (v0.15.2 lesson:
classifier and everything that reasons about it must share one module).

Tiers (mesh widths ratified 2026-06-11 after the 1897-prompt corpus
replay — memory project_hooks_audit_2026-06-11):
  A  explicit cohortative/imperative planning request -> directive +
     Stop-hook enforcement (block once if no planner spawn).
  B  planning noun mentioned (or an A cue inside a question sentence)
     -> soft suggestion only, never enforced.
  None  everything else -> total silence.

Shields (each one is a paid-for lesson):
  - quoted spans stripped before matching (the 2026-06-11 corpus replay
    found this conversation's own «l'utente dice "pianifichiamo"» as a
    raw match — talking ABOUT planning is not requesting it; same FP
    class as read-honesty-gate v0.7.1);
  - continuation-summary prompts skipped entirely (synthetic user
    events, full of 'plan' vocabulary);
  - an A cue inside a sentence ending with '?' demotes to B ("possiamo
    fare un piano?" is a question about planning, not an instruction —
    explanation-gate v0.15.1 weak-cue lesson);
  - an A cue preceded (28-char window) by a subordinating marker
    (quando/se/mentre/when/if/...) demotes to B — calibration replay
    found "quando dalla spec fai/facciamo l'implementation plan" as the
    one residual A-FP: describing a habitual workflow, not requesting a
    plan (read-honesty v0.7.1 prefix-window shield, same family).
"""
import re

SUMMARY_PREFIX = "This session is being continued"

_QUOTED_SPANS = [
    re.compile(r"```.*?```", re.S),
    re.compile(r"`[^`\n]+`"),
    re.compile(r'"[^"\n]+"'),
    re.compile(r"“[^”\n]+”"),   # “...”
    re.compile(r"«[^»\n]+»"),   # «...»
]

# (pattern, cue_label) — closed lists, calibrated on the real corpus.
A_PATTERNS = [
    (re.compile(r"\bpianifichiamo\b", re.I), "pianifichiamo"),
    (re.compile(r"\bpianifica(?:mi)?\b(?!\w)", re.I), "pianifica"),
    (re.compile(r"\b(?:scriviamo|scrivi|facciamo|prepara(?:mi)?|stendiamo|buttiamo\s+gi[uù])\b[^.?!\n]{0,40}?\b(?:un|il|l')\s*piano\b", re.I),
     "verbo+piano"),
    (re.compile(r"\b(?:scriviamo|scrivi|facciamo|prepara(?:mi)?|write|draft|make|let'?s\s+write)\b[^.?!\n]{0,80}?\bimplementation\s+plan\b", re.I),
     "verbo+implementation-plan"),
    (re.compile(r"\blet'?s\s+plan\b", re.I), "let's plan"),
    (re.compile(r"\b(?:write|draft|make)\s+(?:a|the)\s+plan\b", re.I), "write-a-plan"),
]

B_PATTERNS = [
    (re.compile(r"\bpiano\s+d[i']\s*(?:implementazione|lavoro|sviluppo|azione|attacco)\b", re.I),
     "piano-di-implementazione"),
    (re.compile(r"\bimplementation\s+plan\b", re.I), "implementation-plan"),
    (re.compile(r"\bpianific\w+\b", re.I), "pianific-"),
]

_SENTENCE_SPLIT = re.compile(r"(?<=[.?!])\s+|\n+")

_SUBORDINATE_RE = re.compile(
    r"\b(?:quando|se|mentre|dove|ogni\s+volta|when(?:ever)?|if|while)\b", re.I)
_SUBORDINATE_WINDOW = 28


def strip_quoted(text):
    """Replace quoted/code spans with same-length whitespace so offsets
    survive but quoted cues can never match."""
    for rx in _QUOTED_SPANS:
        text = rx.sub(lambda m: " " * len(m.group(0)), text)
    return text


def classify(prompt):
    """Return (tier, cue_label): ('A', cue) | ('B', cue) | (None, None)."""
    if not isinstance(prompt, str) or not prompt.strip():
        return None, None
    if prompt.lstrip().startswith(SUMMARY_PREFIX):
        return None, None
    text = strip_quoted(prompt)

    demoted_cue = None
    for sentence in _SENTENCE_SPLIT.split(text):
        if not sentence.strip():
            continue
        for rx, label in A_PATTERNS:
            m = rx.search(sentence)
            if m:
                prefix = sentence[max(0, m.start() - _SUBORDINATE_WINDOW):m.start()]
                if sentence.rstrip().endswith("?") or _SUBORDINATE_RE.search(prefix):
                    demoted_cue = demoted_cue or label
                else:
                    return "A", label
    if demoted_cue:
        return "B", demoted_cue
    for rx, label in B_PATTERNS:
        if rx.search(text):
            return "B", label
    return None, None
