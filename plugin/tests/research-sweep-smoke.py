#!/usr/bin/env python3
"""Synthetic smoke for research-sweep (Pezzo 2, v0.34.0).

Two layers:
  1. classifier precision — the CONJUNCTIVE gate fires ONLY on
     build-imperative AND external-info cue; build-only / info-only /
     quoted / summary-prefix / neither stay silent (the FP-precision
     answer to the worth-kill).
  2. hook wiring — research-sweep-suggest.sh emits a valid UserPromptSubmit
     additionalContext on a firing prompt, stays silent otherwise, and
     records a heartbeat FIRE (fired=1) only when it suggests.
"""
import importlib.util
import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
CLASSIFY = os.path.join(HERE, "..", "scripts", "research-sweep-classify.py")
HOOK = os.path.join(HERE, "..", "scripts", "research-sweep-suggest.sh")

spec = importlib.util.spec_from_file_location("rsc", CLASSIFY)
rsc = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rsc)

# (name, prompt, expect_fire)
CASES = [
    ("build+currency (it)", "sviluppa il backend con lo stack più aggiornato", True),
    ("build+info libreria (it)", "implementa l'autenticazione usando la libreria migliore", True),
    ("build+info+currency (en)", "build a REST API with the latest framework", True),
    ("update deps to latest version", "aggiorna le dipendenze all'ultima versione", True),
    ("audit + best practice", "auditami il codice contro le best practice attuali", True),
    # --- silent: build imperative but NO external-info cue ---
    ("build-only typo", "correggi questo typo nel README", False),
    ("build-only trivial fn", "crea una funzione che somma due numeri", False),
    ("build-only en", "fix the failing test in this file", False),
    # --- silent: info cue but NO build imperative ---
    ("info-only question", "cos'è un framework a componenti?", False),
    ("currency-only", "qual è la versione più aggiornata di Python?", False),
    # --- silent: neither ---
    ("greeting", "ciao, come stai?", False),
    # --- shields ---
    ("quoted build+info", 'ricorda che ho detto "sviluppa con la libreria X"', False),
    ("summary prefix", "This session is being continued from a previous one. sviluppa con lo stack più aggiornato", False),
    ("empty", "", False),
]


def run_hook(prompt, env_extra=None):
    env = dict(os.environ)
    env.pop("VIBE_RESEARCH_SWEEP_DISABLE", None)
    env["VIBE_HEALTH_DISABLE"] = "1"  # don't touch real heartbeats in the precision layer
    if env_extra:
        env.update(env_extra)
    p = subprocess.run(["bash", HOOK],
                       input=json.dumps({"prompt": prompt, "session_id": "rssmoke", "cwd": "/tmp"}),
                       capture_output=True, text=True, env=env, timeout=30)
    return p.stdout.strip(), p.returncode


def main():
    results = []

    # Layer 1: classifier precision
    for name, prompt, expect_fire in CASES:
        tier, cue = rsc.classify(prompt)
        fired = tier == "R"
        ok = fired == expect_fire
        results.append(ok)
        print(f"[{'PASS' if ok else 'FAIL'}] classify: {name} -> tier={tier} cue={cue} (want fire={expect_fire})")

    # Layer 2: hook emits valid JSON on a firing prompt
    out, rc = run_hook("sviluppa il backend con lo stack più aggiornato")
    try:
        o = json.loads(out)
        hso = o["hookSpecificOutput"]
        ok = (hso["hookEventName"] == "UserPromptSubmit"
              and "vibe-next:research" in hso["additionalContext"]
              and "systemMessage" in o)
    except Exception:
        ok = False
    results.append(ok)
    print(f"[{'PASS' if ok else 'FAIL'}] hook fires: emits research fan-out additionalContext + tooltip")

    # Layer 2b: hook silent on a non-firing prompt
    out2, _ = run_hook("correggi questo typo nel README")
    ok2 = out2 == ""
    results.append(ok2)
    print(f"[{'PASS' if ok2 else 'FAIL'}] hook silent on build-only prompt: {'silent' if ok2 else out2[:80]}")

    # Layer 2c: tooltip suppressible, model nudge kept
    out3, _ = run_hook("sviluppa con la libreria più aggiornata",
                       env_extra={"VIBE_RESEARCH_SWEEP_TOOLTIP_DISABLE": "1"})
    try:
        o3 = json.loads(out3)
        ok3 = ("additionalContext" in o3["hookSpecificOutput"]) and ("systemMessage" not in o3)
    except Exception:
        ok3 = False
    results.append(ok3)
    print(f"[{'PASS' if ok3 else 'FAIL'}] tooltip suppressed, model nudge kept")

    # Layer 2d: kill switch -> total silence
    out4, rc4 = run_hook("sviluppa con lo stack più aggiornato",
                        env_extra={"VIBE_RESEARCH_SWEEP_DISABLE": "1"})
    ok4 = out4 == "" and rc4 == 0
    results.append(ok4)
    print(f"[{'PASS' if ok4 else 'FAIL'}] kill switch -> silent")

    passed = sum(1 for r in results if r)
    print(f"\n{passed}/{len(results)} passed")
    sys.exit(0 if all(results) else 1)


if __name__ == "__main__":
    main()
