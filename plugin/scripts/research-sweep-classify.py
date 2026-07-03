#!/usr/bin/env python3
"""vibe-next / research-sweep-classify.py

SHARED classifier for the research-sweep suggester (Pezzo 2, v0.34.0) —
single source of truth used by research-sweep-suggest.sh (live hook) and
the smoke suite. Same shared-module discipline as
model-router-classify.py / explanation-gate-classify.py.

Purpose: detect the ONE situation where the always-search-before-building
rule genuinely applies — a request to BUILD/develop/audit something whose
answer depends on CURRENT EXTERNAL INFO (tech, library, version, best
practice) — and suggest fanning the recon out to parallel per-source-class
`vibe-next:research` subagents instead of researching inline.

Design = CONJUNCTIVE gate (the FP-precision lesson from explanation-gate
v0.10.1): fire ONLY when BOTH a build-imperative AND an external-info cue
are present. This is the deliberate answer to the worth-kill: a bare build
imperative ("correggi questo typo", "crea una funzione che somma due
numeri") has a huge FP surface and does NOT need web recon; requiring the
info cue narrows it to exactly the always-search case ("sviluppa X con lo
stack piu aggiornato", "aggiorna la libreria all'ultima versione").

One SOFT tier only:
  R    build-imperative AND info cue  -> soft suggestion (never enforced,
       no sentinel, no block). The suggester emits it as additionalContext.
  None everything else -> total silence, zero token cost.

Shields (each a paid-for lesson from the sibling classifiers):
  - quoted / code spans stripped before matching (talking ABOUT building X
    is not requesting it — model-router v0.17 quote shield);
  - continuation-summary prompts skipped entirely (synthetic user events).
"""
import re

SUMMARY_PREFIX = "This session is being continued"

_QUOTED_SPANS = [
    re.compile(r"```.*?```", re.S),
    re.compile(r"`[^`\n]+`"),
    re.compile(r'"[^"\n]+"'),
    re.compile(r"“[^”\n]+”"),
    re.compile(r"«[^»\n]+»"),
]

# Build / develop / audit cues as EXPLICIT verb forms (imperative /
# cohortative / infinitive), NOT greedy stems. The smoke caught the greedy
# bug: `aggiorn\w+` matched the ADJECTIVE "aggiornata" ("most up-to-date")
# inside a currency phrase, firing on a pure question. Listing the verb
# moods and anchoring with \b excludes the -ato/-ata past participles
# (aggiornato, sviluppato, ottimizzata) that are adjectives, not requests.
# Closed-list precision, same discipline as the sibling classifiers.
_BUILD = re.compile(
    r"\b(?:"
    r"svilupp(?:a|ami|iamo|are)|"
    r"cre(?:a|ami|iamo|are)|"
    r"implement(?:a|ami|iamo|are)|"
    r"costru(?:isci|iamo|ire)|"
    r"realizz(?:a|ami|iamo|are)|"
    r"aggiorn(?:a|ami|iamo|are)|"
    r"corregg(?:i|iamo|ere)|"
    r"refattorizz(?:a|iamo|are)|refactor(?:a|iamo)?|"
    r"audit(?:a|ami)|"
    r"ottimizz(?:a|iamo|are)|"
    r"integr(?:a|iamo|are)|"
    r"migr(?:a|iamo|are)|"
    r"develop|build|create|implement|audit|optimi[sz]e|"
    r"integrate|migrate|upgrade"
    r")\b",
    re.I,
)

# External-info cue: the answer depends on current tech/library/version/
# best-practice knowledge. This is what makes web recon worthwhile.
_INFO = re.compile(
    r"\b(?:librer\w+|framework\w*|stack|API|SDK|tool(?:ing)?|"
    r"dipendenz\w+|dependenc\w+|package\w*|libr\w+|"
    r"versione|versioni|version|"
    r"tecnolog\w+|technolog\w+|"
    r"best\s+practice\w*|state[-\s]of[-\s]the[-\s]art|"
    r"standard\s+attual\w+|approcc\w+\s+modern\w+|modern\s+approach\w*)\b",
    re.I,
)
# Currency phrases (Italian + English) — "latest / most up-to-date / current"
_CURRENCY = re.compile(
    r"(?:pi[uù]\s+aggiornat\w+|ultim\w+\s+versione|ultima\s+release|"
    r"stato\s+dell['\s]arte|"
    r"latest|most\s+(?:recent|up[-\s]to[-\s]date|current)|"
    r"up[-\s]to[-\s]date|current\s+(?:version|state|best))",
    re.I,
)


def strip_quoted(text):
    for rx in _QUOTED_SPANS:
        text = rx.sub(lambda m: " " * len(m.group(0)), text)
    return text


def classify(prompt):
    """Return (tier, cue): ('R', cue) | (None, None)."""
    if not isinstance(prompt, str) or not prompt.strip():
        return None, None
    if prompt.lstrip().startswith(SUMMARY_PREFIX):
        return None, None
    text = strip_quoted(prompt)

    if not _BUILD.search(text):
        return None, None

    info = _INFO.search(text)
    currency = _CURRENCY.search(text)
    if info or currency:
        cue = "build+" + ("currency" if currency else "info")
        return "R", cue
    return None, None
