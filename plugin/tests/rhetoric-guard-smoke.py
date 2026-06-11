#!/usr/bin/env python3
"""Smoke for rhetoric-guard Feature B (v0.19.0): shared classifier,
inject cue-gating, Stop record (block + check-rate) end-to-end, composer.

All fixtures are SYNTHETIC — no verbatim transcript text. They exercise the
firing logic (push-back gate, concession gate, Option-Y tool exoneration,
+/-120 citation window) and the cue-gated inject.
"""
import importlib.util
import json
import os
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
SCRIPTS = os.path.join(HERE, "..", "scripts")
INJECT = os.path.join(SCRIPTS, "rhetoric-guard-inject.sh")
RECORD = os.path.join(SCRIPTS, "rhetoric-guard-record.sh")
COMPOSER = os.path.join(SCRIPTS, "telemetry-body-rhetoric-guard.sh")

spec = importlib.util.spec_from_file_location(
    "rgc", os.path.join(SCRIPTS, "rhetoric-guard-classify.py"))
rgc = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rgc)


def classifier_suite():
    cases = []
    # decide_turn(pushback_text, assistant_text, tool_names) -> outcome
    # 1. push-back + concession + zero tool + no citation -> gap_found
    cases.append(("gap_found",
        rgc.decide_turn("non ho capito nulla",
                        "hai ragione, riprovo da zero senza prove",
                        [])["outcome"]))
    # 2. Option Y: a verification tool anywhere in the turn exonerates
    cases.append(("checked_clean",
        rgc.decide_turn("non ho capito nulla",
                        "hai ragione, ecco il risultato",
                        ["bash"])["outcome"]))
    # 3. citation marker inside the +/-120 window exonerates
    cases.append(("checked_clean",
        rgc.decide_turn("controlla meglio",
                        "hai ragione, vedi `plugin/scripts/x.py` qui",
                        [])["outcome"]))
    # 4. citation marker FAR outside the window does NOT exonerate
    far = "hai ragione" + (" " * 300) + "`plugin/x.py`"
    cases.append(("gap_found",
        rgc.decide_turn("brutto vizio", far, [])["outcome"]))
    # 5. push-back gate: assent-to-proposal has no push-back cue
    cases.append(("no_pushback",
        rgc.decide_turn("questa e la mia proposta, prego",
                        "hai ragione, la riscrivo", [])["outcome"]))
    # 6. push-back cue uttered inside quotes does NOT count (strip shield)
    cases.append(("no_pushback",
        rgc.decide_turn('il pattern "non ho capito" e un cue',
                        "hai ragione", [])["outcome"]))
    # 7. push-back but no concession in the turn
    cases.append(("no_concession",
        rgc.decide_turn("non ho capito nulla",
                        "ecco una spiegazione piu chiara", [])["outcome"]))
    ok_all = True
    for want, got in cases:
        ok = want == got
        ok_all &= ok
        print(f"[{'PASS' if ok else 'FAIL'}] classify want={want} got={got}")
    return ok_all


def run_inject(prompt):
    env = dict(os.environ)
    env["VIBE_TELEMETRY_DISABLE"] = "1"
    env["VIBE_HEALTH_DISABLE"] = "1"
    env.pop("VIBE_RHETORIC_GUARD_DISABLE", None)
    p = subprocess.run(["bash", INJECT],
                       input=json.dumps({"prompt": prompt, "session_id": "s"}),
                       capture_output=True, text=True, env=env, timeout=30)
    return p.stdout.strip()


def inject_suite():
    results = []
    out = run_inject("non ho capito nulla")
    ok = "additionalContext" in out and "RHETORIC-GUARD" in out
    print(f"[{'PASS' if ok else 'FAIL'}] inject push-back -> injects")
    results.append(ok)

    out = run_inject("commit e push")
    ok = out == ""
    print(f"[{'PASS' if ok else 'FAIL'}] inject no-push-back -> silent")
    results.append(ok)

    env = dict(os.environ)
    env["VIBE_RHETORIC_GUARD_DISABLE"] = "1"
    env["VIBE_HEALTH_DISABLE"] = "1"
    p = subprocess.run(["bash", INJECT],
                       input=json.dumps({"prompt": "non ho capito nulla"}),
                       capture_output=True, text=True, env=env, timeout=30)
    ok = p.stdout.strip() == ""
    print(f"[{'PASS' if ok else 'FAIL'}] inject kill-switch -> silent")
    results.append(ok)
    return all(results)


def write_transcript(path, pushback, assistant_text, tool_names):
    evs = [{"type": "user", "message": {"content": pushback}}]
    content = [{"type": "text", "text": assistant_text}]
    for n in tool_names:
        content.append({"type": "tool_use", "name": n, "input": {}})
    evs.append({"type": "assistant", "message": {"content": content}})
    with open(path, "w") as f:
        for e in evs:
            f.write(json.dumps(e) + "\n")


def run_record(root, transcript, stop_active=False):
    env = dict(os.environ)
    env["TMPDIR"] = root
    env["VIBE_TELEMETRY_DISABLE"] = "1"
    env["VIBE_HEALTH_DISABLE"] = "1"
    env.pop("VIBE_RHETORIC_GUARD_DISABLE", None)
    p = subprocess.run(["bash", RECORD],
                       input=json.dumps({"session_id": "recsmoke-1",
                                         "stop_hook_active": stop_active,
                                         "transcript_path": transcript}),
                       capture_output=True, text=True, env=env, timeout=30)
    return p.stdout.strip()


def record_suite():
    results = []

    def case(name, pushback, assistant_text, tool_names, want_block):
        root = tempfile.mkdtemp(prefix="rg-smoke.")
        try:
            t = os.path.join(root, "t.jsonl")
            write_transcript(t, pushback, assistant_text, tool_names)
            out = run_record(root, t)
            blocked = '"decision": "block"' in out or '"decision":"block"' in out
            ok = blocked == want_block
            print(f"[{'PASS' if ok else 'FAIL'}] record {name}: block={blocked}")
            results.append(ok)
        finally:
            shutil.rmtree(root, ignore_errors=True)

    case("gap -> block", "non ho capito nulla",
         "hai ragione, riprovo senza prove", [], True)
    case("Option Y tool -> no block", "non ho capito nulla",
         "hai ragione, ecco il risultato", ["bash"], False)
    case("citation in window -> no block", "controlla meglio",
         "hai ragione, vedi `plugin/x.py`", [], False)
    case("no push-back -> no block", "questa e la mia proposta",
         "hai ragione, la riscrivo", [], False)

    # loop-guard: second Stop on the same turn does NOT block again
    root = tempfile.mkdtemp(prefix="rg-smoke.")
    try:
        t = os.path.join(root, "t.jsonl")
        write_transcript(t, "non ho capito nulla",
                         "hai ragione, riprovo senza prove", [])
        out1 = run_record(root, t)
        out2 = run_record(root, t)
        ok = ('"decision": "block"' in out1 or '"decision":"block"' in out1) \
            and not ('"decision": "block"' in out2 or '"decision":"block"' in out2)
        print(f"[{'PASS' if ok else 'FAIL'}] record loop-guard: block once only")
        results.append(ok)
    finally:
        shutil.rmtree(root, ignore_errors=True)
    return all(results)


def composer_suite():
    root = tempfile.mkdtemp(prefix="rg-cmp.")
    try:
        rf = os.path.join(root, "r.json")
        json.dump({"outcome": "checked_clean", "pushback_cue": "controlla meglio",
                   "concession_cue": "hai ragione", "tool_uses_this_turn": 3,
                   "reason": "verification_tool", "block": False}, open(rf, "w"))
        p = subprocess.run(["bash", COMPOSER, "--mode", "comment",
                            "--result-file", rf, "--session-id-prefix", "abcd1234",
                            "--plugin-version", "test"],
                           capture_output=True, text=True, timeout=30)
        ok = ("checked_clean" in p.stdout and "controlla_meglio" in p.stdout
              and "block fired**: no" in p.stdout)
        print(f"[{'PASS' if ok else 'FAIL'}] composer checked_clean")
        return ok
    finally:
        shutil.rmtree(root, ignore_errors=True)


def main():
    groups = [classifier_suite(), inject_suite(), record_suite(), composer_suite()]
    print(f"\n{sum(groups)}/{len(groups)} groups passed")
    sys.exit(0 if all(groups) else 1)


if __name__ == "__main__":
    main()
