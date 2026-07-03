#!/usr/bin/env python3
"""vibe-health reporter (Feature A, v0.18.0).

Local-only. Reads detector heartbeat JSONs, current VIBE_*_DISABLE env vars,
and compares installed manifest version vs the dev-repo manifest IF run from a
vibe-next checkout. No network, no gh, no transcript scan.
"""
import json
import os
import sys

# (detector-id, kill-switch env var) for every wired hook script.
DETECTORS = [
    ("auto-pull-main-detect", "VIBE_AUTOPULL_DISABLE"),
    ("model-guard-detect", "VIBE_MODEL_GUARD_DISABLE"),
    ("stale-edit-detect", "VIBE_STALE_EDIT_DISABLE"),
    ("model-router-enforce", "VIBE_MODEL_ROUTER_DISABLE"),
    ("explanation-gate-inject", "VIBE_EXPLAIN_GATE_DISABLE"),
    ("claim-without-search-inject", "VIBE_CLAIM_WITHOUT_SEARCH_DISABLE"),
    ("rhetoric-guard-inject", "VIBE_RHETORIC_GUARD_DISABLE"),
    ("model-router-trigger", "VIBE_MODEL_ROUTER_DISABLE"),
    ("read-honesty-gate-record", "VIBE_READ_HONESTY_GATE_DISABLE"),
    ("explanation-gate-record", "VIBE_EXPLAIN_GATE_DISABLE"),
    ("claim-without-search-record", "VIBE_CLAIM_WITHOUT_SEARCH_DISABLE"),
    ("auto-pull-main-record", "VIBE_AUTOPULL_DISABLE"),
    ("rhetoric-guard-record", "VIBE_RHETORIC_GUARD_DISABLE"),
    ("model-guard-record", "VIBE_MODEL_GUARD_DISABLE"),
    ("model-router-enforce-stop", "VIBE_MODEL_ROUTER_DISABLE"),
    ("done-gate", "VIBE_DONE_GATE_DISABLE"),
    ("research-sweep-suggest", "VIBE_RESEARCH_SWEEP_DISABLE"),
]

INSTALLED_MANIFEST = os.path.expanduser(
    "~/.claude/plugins/marketplaces/vibe-next/plugin/.claude-plugin/plugin.json")


def hb_dir():
    base = os.environ.get("TMPDIR", "/tmp")
    return os.path.join(base, "vibe-health-%d" % os.getuid())


def read_json(path):
    try:
        with open(path) as f:
            return json.load(f)
    except Exception:
        return None


def manifest_version(path):
    d = read_json(path)
    if isinstance(d, dict):
        return d.get("version", "unknown")
    return None


def repo_manifest_version():
    cwd = os.getcwd()
    cand = os.path.join(cwd, "plugin", ".claude-plugin", "plugin.json")
    if os.path.isfile(cand):
        v = manifest_version(cand)
        if v is not None:
            return v
    return None


def main():
    d = hb_dir()
    health_disabled = os.environ.get("VIBE_HEALTH_DISABLE", "0") == "1"
    stale = []
    rows = []
    for det_id, kill_env in DETECTORS:
        hb = read_json(os.path.join(d, det_id + ".json"))
        ks = "ON" if os.environ.get(kill_env, "0") == "1" else "-"
        if hb is None:
            stale.append(det_id)
            rows.append((det_id, "STALE", "-", "-", "-", ks))
        else:
            rows.append((
                det_id,
                "ran",
                hb.get("last_run", "-"),
                hb.get("last_fire") or "-",
                str(hb.get("runs", "-")),
                ks,
            ))

    installed_v = manifest_version(INSTALLED_MANIFEST) or "n/a"
    repo_v = repo_manifest_version()
    repo_disp = repo_v if repo_v is not None else "n/a (not in repo cwd)"
    drift = (repo_v is not None and repo_v != installed_v)

    print("vibe-health — detector heartbeat report")
    print("heartbeat dir: %s" % d)
    print("VIBE_HEALTH_DISABLE: %s" % ("ON (heartbeats suppressed)" if health_disabled else "-"))
    print("")
    print("%-30s %-6s %-22s %-22s %-5s %-5s" % (
        "detector", "state", "last_run", "last_fire", "runs", "kill"))
    for r in rows:
        print("%-30s %-6s %-22s %-22s %-5s %-5s" % r)
    print("")
    print("installed version: %s" % installed_v)
    print("repo version:      %s" % repo_disp)
    print("installed-vs-repo: %s" % ("DRIFT" if drift else "match" if repo_v is not None else "n/a"))
    print("")
    if stale:
        print("STALE detectors (no heartbeat this session): %s" % ", ".join(stale))
    else:
        print("STALE detectors: none")
    sys.exit(0)


if __name__ == "__main__":
    main()
