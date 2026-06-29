#!/usr/bin/env python3
"""Synthetic regression suite for the explanation-gate anomaly classifier.

Imports the shared decision module (plugin/scripts/explanation-gate-classify.py)
— the SAME code the Stop hook and the issue-body composer call — and asserts
its behaviour on a hand-labelled SYNTHETIC fixture (no user data). Cases mirror
the classes surfaced by the 2026-06-04 audit on issue #70. Exit non-zero on any
failure so it gates a change.

This operationalizes the Replay-prima-di-shippare rule: any future change to
the cue tiers / opener blocklist / marker list must keep these fixtures green.

Usage: python3 plugin/tests/explanation-gate-smoke.py
"""
import importlib.util
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
MOD = os.path.normpath(os.path.join(HERE, "..", "scripts", "explanation-gate-classify.py"))
spec = importlib.util.spec_from_file_location("egc", MOD)
egc = importlib.util.module_from_spec(spec)
spec.loader.exec_module(egc)

TEMPLATE = ("**1. What**: la scelta.\n**2. Why**: perché scala meglio.\n"
            "**3. Expected outcome**: deploy più rapido.")
TEMPLATE_BARE = "**What**: la differenza.\n**Why**: variabili d'ambiente diverse."

# (id, prompt, response, expect_explanation_request, expect_anomaly)
CASES = [
    # --- true positives: genuine explanation request, NO template -> record ---
    ("TP-strong-aiutami", "Aiutami a capire perché questo deploy fallisce ogni volta?",
     "Fallisce perché manca la variabile X nel build.", True, True),
    ("TP-strong-noncapisco", "Non capisco perché premendo il bottone si apra la mail invece del flusso interno?",
     "Si apre la mail perché il link è un mailto e non una route.", True, True),
    ("TP-weak-initial-perche", "Perché hai scelto node invece di un runtime compilato per questo servizio?",
     "Ho scelto node per via dell'ecosistema e del time-to-market.", True, True),
    ("TP-strong-why-en", "Why does the production build break only on CI and not locally?",
     "Because CI uses a clean cache and a different node version.", True, True),

    # --- FP-cosmetic: genuine explanation request, template APPLIED -> no record ---
    ("COSMETIC-numbered", "Perché hai scelto questa architettura per il deploy del servizio?",
     TEMPLATE, True, False),
    ("COSMETIC-bare", "What's the difference between the staging and production configs here?",
     TEMPLATE_BARE, True, False),

    # --- FP-classifier / negatives: NOT an explanation request -> no record ---
    ("FP-weak-midsentence", "Mi generi una tabella comparativa indicando quale opzione conviene?",
     "Ecco la tabella.", False, False),
    ("FP-opener-confermi", "Mi confermi che i test restano nel free tier e che non deploya in produzione?",
     "Confermo: tutto entro i limiti.", False, False),
    ("FP-opener-riesci", "Riesci a farmi un elenco di cosa manca ancora da sviluppare?",
     "Ecco l'elenco di ciò che manca.", False, False),
    ("FP-imperative-first", "Procedi pure con il commit e poi dimmi se il push è andato a buon fine?",
     "Fatto: commit e push completati.", False, False),
    ("FP-opener-haiun-causal", "Hai un file markdown da aggiornare? perché il contesto è lungo e devo resettarlo",
     "Sì, aggiorno il file.", False, False),
    ("NEG-too-short", "perché?", "Perché sì.", False, False),
    ("NEG-no-question", "spiegami il funzionamento del modulo di pagamento per favore",
     "Il modulo funziona così...", False, False),

    # --- FP-system-wrapper (v0.22.0): task-notification re-invocation, NOT a
    # user prompt. Carries '?' + cue ('What'/'how'/'why') inside the agent
    # result; pre-guard the predicate read it as an explanation request (9/12 of
    # the #70 RAW sample on 2026-06-20). Must classify False.
    ("FP-system-wrapper-tasknotif",
     "<task-notification> <summary>Agent \"Map editor\" completed</summary> "
     "<result>Now I have enough info. What changes vs the old flow? Here is how "
     "the edges render and why.</result> </task-notification>",
     "Ho i punti esatti, procedo a leggere il file.", False, False),

    # --- FP-brevity (v0.28.0): the prompt has a real cue + '?' + non-imperative
    # opener (so it WOULD pass the predicate) but bounds the answer to a size in
    # which the 5-part template cannot fit. These must flip to False ONLY because
    # of the brevity guard. Live #70 FP, 2026-06-28: "What is 2+2? Answer in one
    # word." -> "Four." was recorded as an anomaly.
    ("FP-brevity-oneword-en", "What is 2+2? Answer in one word.", "Four.", False, False),
    ("FP-brevity-yesno-en", "What does this flag do — is it on by default, yes or no?",
     "On.", False, False),
    ("FP-brevity-unaparola-it", "Come si chiama questo pattern? Rispondi in una parola.",
     "Singleton.", False, False),
    # GUARD: soft brevity ("in breve"/"briefly") is NOT shielded — a brief
    # explanation is still an explanation request. Must stay True/anomaly.
    ("GUARD-soft-breve-stays", "Spiega in breve perché hai scelto questa architettura?",
     "L'ho scelta perché riduce la latenza.", True, True),
]


def main():
    results = []
    for cid, prompt, resp, exp_req, exp_anom in CASES:
        got_req = egc.is_explanation_request(prompt)
        got_anom = egc.is_anomaly(prompt, resp)
        got_kind = egc.outcome_kind(prompt, resp)
        # v0.23.0 (B): check-rate kind derived from the labelled req/anomaly —
        # "" when not an explanation request, else anomaly/complied by markers.
        exp_kind = "" if not exp_req else ("anomaly" if exp_anom else "complied")
        ok = (got_req == exp_req) and (got_anom == exp_anom) and (got_kind == exp_kind)
        results.append((ok, cid, got_req, exp_req, got_anom, exp_anom, got_kind, exp_kind))
    print("=== explanation-gate classifier smoke ===")
    allok = True
    for ok, cid, gr, er, ga, ea, gk, ek in results:
        allok = allok and ok
        print(f"  [{'PASS' if ok else 'FAIL'}] {cid:24} req={gr}/{er} anomaly={ga}/{ea} "
              f"kind={gk or '-'}/{ek or '-'}")
    print("ALL PASS" if allok else "SOME FAILED")
    return 0 if allok else 1


if __name__ == "__main__":
    sys.exit(main())
