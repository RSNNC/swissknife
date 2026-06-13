#!/usr/bin/env python3
"""read-honesty-gate false-positive regression cases (Track B / P-FP-read).

Two FP classes were confirmed LIVE on the maintainer's own turns:

  1. `lead.lingua='de'` — a backticked code expression after a read-claim was
     taken for an unread file (telemetry #72). It HAS a dot but is not a path.
  2. «ho letto `plugin/hooks/hooks.json`» — an ILLUSTRATIVE claim wrapped in
     Italian guillemets «…». The quote-stripping shield did not cover «», so
     the inner backticked path survived and fired. Note this path HAS valid
     path-form, so the path-form shield alone would NOT have caught it: the
     guillemet shield is what kills it.

This test feeds the exact detector functions the Stop hook calls and asserts:
  - FP cases produce NO gap (block would have fired in production otherwise);
  - a genuine unread-path claim STILL produces a gap (no over-narrowing);
  - the same genuine claim WITH a matching Read is covered (no gap).

Run: python3 read-honesty-gate-fp-cases.py   (exit 0 = all pass)
"""
import importlib.util
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location(
    "rhg", os.path.join(HERE, "..", "scripts", "read-honesty-gate-detect.py"))
rhg = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rhg)


def read_tool_use(path):
    return {"type": "tool_use", "name": "Read", "input": {"file_path": path}}


# Each case: (label, assistant_text, tool_uses, expected_gap_count)
CASES = [
    ("FP1 code-token after read-claim (path-form shield)",
     "Poi ho letto `lead.lingua='de'` nel ramo di classificazione.",
     [], 0),
    ("FP2 illustrative claim in guillemets (guillemet shield)",
     "Su un claim vero «ho letto `plugin/hooks/hooks.json`» senza Read scatta.",
     [], 0),
    ("FP2b same path in typographic double quotes (existing shield)",
     "Esempio: “ho letto `plugin/hooks/hooks.json`” e basta.",
     [], 0),
    ("TP genuine unread-path claim still fires",
     "Ho letto `plugin/hooks/hooks.json` per controllare i matcher.",
     [], 1),
    ("Covered: genuine claim WITH matching Read -> no gap",
     "Ho letto `plugin/hooks/hooks.json` per controllare i matcher.",
     [read_tool_use("plugin/hooks/hooks.json")], 0),
    ("Covered: bare extension-less basename is not a path -> no gap",
     "Ho letto `README` ma era vuoto.",
     [], 0),
]


def main():
    failures = []
    for label, text, tool_uses, expected in CASES:
        gaps = rhg.detect_missing_tool_use(text, tool_uses)
        got = len(gaps)
        ok = got == expected
        print(f"[{'PASS' if ok else 'FAIL'}] {label}: gaps={got} expected={expected}")
        if not ok:
            failures.append((label, got, expected, gaps))
    # Also assert the unit shields directly, so a regression in either is named.
    assert not rhg.looks_like_path("lead.lingua='de'"), "code token must not be a path"
    assert rhg.looks_like_path("plugin/hooks/hooks.json"), "real path must pass"
    assert rhg.looks_like_path("CLAUDE.md"), "extensioned basename must pass"
    assert not rhg.looks_like_path("README"), "bare basename must not pass"
    print(f"\n{len(CASES) - len(failures)}/{len(CASES)} cases pass")
    if failures:
        for label, got, expected, gaps in failures:
            print(f"  FAIL {label}: got {got}, expected {expected} -> {gaps}")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
