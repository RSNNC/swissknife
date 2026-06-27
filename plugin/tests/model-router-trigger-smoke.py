#!/usr/bin/env python3
"""Smoke for model-router Pezzo 2 (v0.17.0): shared classifier, trigger
hook end-to-end, Stop enforcer end-to-end, body composer.

Classifier fixtures include the real FP/TP examples from the 2026-06-11
corpus replay (1897 prompts): the historical explicit request must be
Tier A; this conversation's two talking-about-planning prompts must NOT
be Tier A; continuation summaries must be silent.
"""
import hashlib
import importlib.util
import json
import os
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
SCRIPTS = os.path.join(HERE, "..", "scripts")
TRIGGER = os.path.join(SCRIPTS, "model-router-trigger.sh")
ENFORCER = os.path.join(SCRIPTS, "model-router-enforce-stop.sh")
COMPOSER = os.path.join(SCRIPTS, "telemetry-body-model-router.sh")

spec = importlib.util.spec_from_file_location(
    "mrc", os.path.join(SCRIPTS, "model-router-classify.py"))
mrc = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mrc)

CLASSIFY_CASES = [
    ("pianifichiamo il refactor del recorder", "A"),
    ("scriviamo un piano per la migrazione", "A"),
    ("scrivi documento di prodotto e implementation plan, entrambi a prova di deficiente", "A"),
    ("let's plan the migration", "A"),
    ("facciamo un piano?", "B"),  # question -> demoted
    ("imporre che gli implementation plan vengano fatti da OPUS", "B"),
    ("serve un piano di implementazione per il retry", "B"),
    ('Non c\'è modo che il plugin si attivi quando l\'utente dice "pianifichiamo" oppure "scriviamo un piano".', None),
    ("This session is being continued from a previous conversation. The user said: facciamo un piano per il retry.", None),
    ("fatto, aggiornato il plugin. Ora come ci muoviamo?", None),
    ("commit e push", None),
]


def classifier_suite():
    ok_all = True
    for prompt, want in CLASSIFY_CASES:
        tier, cue = mrc.classify(prompt)
        ok = tier == want
        ok_all &= ok
        print(f"[{'PASS' if ok else 'FAIL'}] classify {want}: {prompt[:60]!r} -> {tier} ({cue})")
    return ok_all


def run_trigger(prompt, root, disable=False, tooltip_disable=False):
    env = dict(os.environ)
    env["TMPDIR"] = root
    env["VIBE_TELEMETRY_DISABLE"] = "1"
    env.pop("VIBE_MODEL_ROUTER_DISABLE", None)
    # Hermetic: don't let an inherited tooltip kill switch flip expectations.
    env.pop("VIBE_MODEL_ROUTER_TOOLTIP_DISABLE", None)
    if disable:
        env["VIBE_MODEL_ROUTER_DISABLE"] = "1"
    if tooltip_disable:
        env["VIBE_MODEL_ROUTER_TOOLTIP_DISABLE"] = "1"
    p = subprocess.run(["bash", TRIGGER],
                       input=json.dumps({"session_id": "trgsmoke-1234",
                                         "prompt": prompt, "cwd": root}),
                       capture_output=True, text=True, env=env, timeout=30)
    sentinel = os.path.join(root, f"vibe-model-router-{os.getuid()}", "trgsmoke.json")
    return p.stdout.strip(), (json.load(open(sentinel)) if os.path.exists(sentinel) else None)


def has_tooltip(out):
    """True iff the hook emitted a top-level user-facing systemMessage."""
    try:
        return isinstance(json.loads(out).get("systemMessage"), str)
    except Exception:
        return False


def trigger_suite():
    results = []
    root = tempfile.mkdtemp(prefix="rt-smoke.")
    try:
        out, sent = run_trigger("pianifichiamo il refactor del recorder", root)
        ok = ("DIRECTIVE" in out and "vibe-next:planner" in out
              and has_tooltip(out)  # v0.26.0: Tier A also emits a user tooltip
              and sent and sent["armed"] and sent["tier"] == "A"
              and sent["prompt_sha8"] == hashlib.sha256(
                  "pianifichiamo il refactor del recorder".encode()).hexdigest()[:8])
        print(f"[{'PASS' if ok else 'FAIL'}] trigger A: directive + tooltip + armed sentinel")
        results.append(ok)
    finally:
        shutil.rmtree(root, ignore_errors=True)

    root = tempfile.mkdtemp(prefix="rt-smoke.")
    try:
        out, sent = run_trigger("serve un piano di implementazione per il retry", root)
        ok = "suggestion" in out and has_tooltip(out) and sent is None
        print(f"[{'PASS' if ok else 'FAIL'}] trigger B: suggestion + tooltip, no sentinel")
        results.append(ok)

        # v0.26.0 granular kill switch: tooltip dropped, model nudge kept.
        out_nt, _ = run_trigger("serve un piano di implementazione per il retry",
                                root, tooltip_disable=True)
        ok = "suggestion" in out_nt and not has_tooltip(out_nt)
        print(f"[{'PASS' if ok else 'FAIL'}] trigger B + TOOLTIP_DISABLE: nudge kept, no tooltip")
        results.append(ok)

        out2, _ = run_trigger("commit e push", root)
        ok = out2 == ""
        print(f"[{'PASS' if ok else 'FAIL'}] trigger none: silent")
        results.append(ok)

        out3, _ = run_trigger("pianifichiamo tutto", root, disable=True)
        ok = out3 == ""
        print(f"[{'PASS' if ok else 'FAIL'}] trigger kill switch: silent")
        results.append(ok)
    finally:
        shutil.rmtree(root, ignore_errors=True)
    return all(results)


PROMPT = "pianifichiamo il refactor del recorder"
SHA8 = hashlib.sha256(PROMPT.encode()).hexdigest()[:8]


def write_transcript(path, with_planner, turn_passed=False, planner_name="vibe-next:planner"):
    evs = [{"type": "user", "message": {"content": PROMPT}}]
    evs.append({"type": "assistant", "message": {"content": [
        {"type": "text", "text": "ok"}]}})
    if with_planner:
        evs.append({"type": "assistant", "message": {"content": [
            {"type": "tool_use", "id": "t1", "name": "Agent",
             "input": {"subagent_type": planner_name, "prompt": "x", "description": "y"}}]}})
    if turn_passed:
        evs.append({"type": "user", "message": {"content": "altro prompt"}})
    with open(path, "w") as f:
        for e in evs:
            f.write(json.dumps(e) + "\n")


def run_enforcer(root, transcript, stop_active=False):
    env = dict(os.environ)
    env["TMPDIR"] = root
    env["VIBE_TELEMETRY_DISABLE"] = "1"
    env.pop("VIBE_MODEL_ROUTER_DISABLE", None)
    p = subprocess.run(["bash", ENFORCER],
                       input=json.dumps({"session_id": "enfsmoke-99",
                                         "stop_hook_active": stop_active,
                                         "transcript_path": transcript}),
                       capture_output=True, text=True, env=env, timeout=30)
    return p.stdout.strip()


def make_sentinel(root, blocked=False):
    d = os.path.join(root, f"vibe-model-router-{os.getuid()}")
    os.makedirs(d, exist_ok=True)
    path = os.path.join(d, "enfsmoke.json")
    json.dump({"session_id_prefix": "enfsmoke", "prompt_sha8": SHA8,
               "prompt_len": len(PROMPT), "tier": "A", "cue": "pianifichiamo",
               "armed": True, "blocked": blocked, "resolved": False,
               "outcome": "", "recorded": False}, open(path, "w"))
    return path


def enforcer_suite():
    results = []

    def case(name, with_planner, turn_passed, stop_active, blocked,
             want_block, want_outcome, planner_name="vibe-next:planner"):
        root = tempfile.mkdtemp(prefix="enf-smoke.")
        try:
            t = os.path.join(root, "t.jsonl")
            write_transcript(t, with_planner, turn_passed, planner_name)
            sent_path = make_sentinel(root, blocked=blocked)
            out = run_enforcer(root, t, stop_active)
            sent = json.load(open(sent_path))
            blocked_out = '"decision": "block"' in out or '"decision":"block"' in out
            ok = (blocked_out == want_block
                  and (sent.get("outcome") or None) == want_outcome)
            if want_outcome and ok:
                ok = sent["resolved"] and sent["recorded"]  # disable=consume
            print(f"[{'PASS' if ok else 'FAIL'}] enforcer {name}: "
                  f"block={blocked_out} outcome={sent.get('outcome')!r}")
            results.append(ok)
        finally:
            shutil.rmtree(root, ignore_errors=True)

    case("complied", True, False, False, False, False, "complied")
    case("complied bare 'planner' name", True, False, False, False, False,
         "complied", planner_name="planner")
    case("no planner, turn current -> block", False, False, False, False, True, None)
    case("no planner, stop_hook_active -> defer", False, False, True, False, False, None)
    case("planner on retry (stop_active) -> complied_after_block",
         True, False, True, True, False, "complied_after_block")
    case("turn passed, never blocked -> ignored_no_block",
         False, True, False, False, False, "ignored_no_block")
    case("turn passed, was blocked -> ignored_after_block",
         False, True, False, True, False, "ignored_after_block")
    return all(results)


def composer_suite():
    root = tempfile.mkdtemp(prefix="cmp-smoke.")
    try:
        sent = os.path.join(root, "s.json")
        json.dump({"session_id_prefix": "cmpsmoke", "prompt_sha8": SHA8,
                   "prompt_len": 10, "tier": "A", "cue": "pianifichiamo",
                   "armed": False, "blocked": True, "resolved": True,
                   "outcome": "complied_after_block", "recorded": False},
                  open(sent, "w"))
        p1 = subprocess.run(["bash", COMPOSER, "--mode", "comment",
                             "--kind", "trigger_outcome", "--sentinel", sent,
                             "--plugin-version", "test"],
                            capture_output=True, text=True, timeout=30)
        ok1 = "complied_after_block" in p1.stdout and "pianifichiamo" in p1.stdout
        si = os.path.join(root, "strip.json")
        json.dump({"session_id_prefix": "cmpsmoke", "role": "planner",
                   "original_model": "haiku"}, open(si, "w"))
        p2 = subprocess.run(["bash", COMPOSER, "--mode", "comment",
                             "--kind", "strip", "--strip-info", si,
                             "--plugin-version", "test"],
                            capture_output=True, text=True, timeout=30)
        ok2 = "`strip`" in p2.stdout and "planner" in p2.stdout and "haiku" in p2.stdout
        print(f"[{'PASS' if ok1 else 'FAIL'}] composer trigger_outcome")
        print(f"[{'PASS' if ok2 else 'FAIL'}] composer strip")
        return ok1 and ok2
    finally:
        shutil.rmtree(root, ignore_errors=True)


def main():
    groups = [classifier_suite(), trigger_suite(), enforcer_suite(), composer_suite()]
    print(f"\n{sum(groups)}/{len(groups)} groups passed")
    sys.exit(0 if all(groups) else 1)


if __name__ == "__main__":
    main()
