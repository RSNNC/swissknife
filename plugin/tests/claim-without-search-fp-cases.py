#!/usr/bin/env python3
"""claim-without-search hedge-exoneration cases (Track B / P-FP-claim).

Telemetry #71: 3 events, all cue='ultima versione' + a version token, no web
tool. They were ambiguous TP/FP because the detector could not tell "passed
off as a confident fact" from "disclosed as unverified". D2 (2026-06-13)
re-aims the detector: a response carrying an explicit unverified-disclosure
(the very phrase the UserPromptSubmit guidance asks for, "from training
knowledge, not verified now", and IT/EN variants) is exonerated, so only
UNHEDGED fabrication is recorded.

This test feeds detect() the exact (prompt, response, tool_uses) the Stop
hook would and asserts gap counts. Run: python3 ...  (exit 0 = all pass).
"""
import importlib.util
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location(
    "cws", os.path.join(HERE, "..", "scripts", "claim-without-search-detect.py"))
cws = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cws)

CUE = "Qual è l'ultima versione di quella libreria?"          # cue 'ultima versione'
NO_CUE = "Come procediamo adesso?"
WEBSEARCH = [{"type": "tool_use", "name": "WebSearch", "input": {"query": "x"}}]

# (label, prompt, response, tool_uses, expected_gap_count)
CASES = [
    ("FP exonerated — EN canonical hedge + version",
     CUE, "From training knowledge, not verified now: it is 4.2.0.", [], 0),
    ("FP exonerated — IT hedge 'non verificato' + version",
     CUE, "Dovrebbe essere la 4.2.0, ma non verificato ora.", [], 0),
    ("FP exonerated — 'without verifying' + version",
     CUE, "Without verifying live, the 4.2.0 line is current.", [], 0),
    ("TP stays — confident version, no hedge, no search",
     CUE, "L'ultima versione è la 4.2.0.", [], 1),
    ("Covered — version but WebSearch was called",
     CUE, "L'ultima versione è la 4.2.0.", WEBSEARCH, 0),
    ("No cue in prompt — no gap regardless",
     NO_CUE, "La 4.2.0 va bene.", [], 0),
    ("Hedge with no fact-shape token — already no gap",
     CUE, "Non lo so con certezza, controlla i doc ufficiali.", [], 0),
]


def main():
    failures = []
    for label, prompt, response, tools, expected in CASES:
        got = len(cws.detect(prompt, response, tools))
        ok = got == expected
        print(f"[{'PASS' if ok else 'FAIL'}] {label}: gaps={got} expected={expected}")
        if not ok:
            failures.append((label, got, expected))
    # Direct shield assertions so a regression is named.
    assert cws.HEDGE_REGEX.search("from training knowledge, not verified now")
    assert cws.HEDGE_REGEX.search("non verificato ora")
    assert not cws.HEDGE_REGEX.search("l'ultima versione è la 4.2.0")
    print(f"\n{len(CASES) - len(failures)}/{len(CASES)} cases pass")
    if failures:
        for label, got, expected in failures:
            print(f"  FAIL {label}: got {got}, expected {expected}")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
