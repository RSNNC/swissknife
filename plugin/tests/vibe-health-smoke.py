#!/usr/bin/env python3
"""Synthetic end-to-end smoke for Feature A heartbeat + /vibe-health (v0.18.0).

Drives the REAL helper and the REAL reporter:
  1. helper writes a heartbeat JSON with the expected keys (ran-silent);
  2. helper with fired=1 sets last_fire; runs increments across calls;
  3. a syntax-broken scratch detector aborts BEFORE its heartbeat -> the
     reporter flags it STALE (the Feature A acceptance signal);
  4. VIBE_HEALTH_DISABLE=1 suppresses the heartbeat write entirely.
TMPDIR is pointed inside a scratch dir so the real /tmp namespace is untouched.
"""
import json
import os
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
SCRIPTS = os.path.join(HERE, "..", "scripts")
HELPER = os.path.join(SCRIPTS, "vibe-health-beat.sh")
REPORTER = os.path.join(HERE, "..", "skills", "vibe-health", "vibe-health-report.py")

failures = 0


def check(label, ok, detail=""):
    global failures
    print("[%s] %s%s" % ("PASS" if ok else "FAIL", label,
                          (": " + detail) if detail and not ok else ""))
    if not ok:
        failures += 1


def hb_path(tmpdir, det_id):
    return os.path.join(tmpdir, "vibe-health-%d" % os.getuid(), det_id + ".json")


# 1. helper writes a heartbeat with expected keys
t1 = tempfile.mkdtemp(prefix="vh1.")
env = dict(os.environ)
env["TMPDIR"] = t1
env.pop("VIBE_HEALTH_DISABLE", None)
subprocess.run(["bash", HELPER, "model-guard-detect", "SessionStart", "0"],
               env=env, capture_output=True, text=True, timeout=30)
hb = {}
try:
    hb = json.load(open(hb_path(t1, "model-guard-detect")))
except Exception as e:
    check("helper writes heartbeat json", False, str(e))
check("heartbeat has detector+event+last_run+runs",
      hb.get("detector") == "model-guard-detect" and hb.get("event") == "SessionStart"
      and bool(hb.get("last_run")) and hb.get("runs") == 1)
check("ran-silent leaves last_fire null", hb.get("last_fire") is None)

# 2. fired=1 sets last_fire; second call increments runs
subprocess.run(["bash", HELPER, "model-guard-detect", "SessionStart", "1"],
               env=env, capture_output=True, text=True, timeout=30)
hb2 = json.load(open(hb_path(t1, "model-guard-detect")))
check("fired=1 sets last_fire", bool(hb2.get("last_fire")))
check("runs incremented to 2", hb2.get("runs") == 2)

# 3. broken scratch detector aborts before heartbeat -> reporter flags STALE
t3 = tempfile.mkdtemp(prefix="vh3.")
env3 = dict(os.environ)
env3["TMPDIR"] = t3
env3.pop("VIBE_HEALTH_DISABLE", None)
# Only auto-pull-main-detect runs (writes heartbeat); model-guard-detect is the
# "broken" one that never runs, so it must come back STALE.
subprocess.run(["bash", HELPER, "auto-pull-main-detect", "SessionStart", "0"],
               env=env3, capture_output=True, text=True, timeout=30)
rep = subprocess.run(["python3", REPORTER], env=env3, capture_output=True,
                     text=True, timeout=30, cwd=os.path.join(HERE, "..", ".."))
out = rep.stdout
check("reporter exit 0", rep.returncode == 0, out[-300:])
check("reporter marks the absent detector STALE",
      "model-guard-detect" in out and "STALE" in out)
check("reporter shows the present detector as ran",
      "auto-pull-main-detect" in out)

# 4. VIBE_HEALTH_DISABLE=1 suppresses the write
t4 = tempfile.mkdtemp(prefix="vh4.")
env4 = dict(os.environ)
env4["TMPDIR"] = t4
env4["VIBE_HEALTH_DISABLE"] = "1"
subprocess.run(["bash", HELPER, "stale-edit-detect", "PreToolUse", "0"],
               env=env4, capture_output=True, text=True, timeout=30)
check("kill switch suppresses heartbeat file",
      not os.path.exists(hb_path(t4, "stale-edit-detect")))

# 5. the LITERAL command prescribed by SKILL.md works (v0.19.1 regression:
#    SKILL.md said `bash .../vibe-health-report.py` -> exit 2; smoke groups
#    above call the reporter directly and could never catch it)
SKILL_MD = os.path.join(HERE, "..", "skills", "vibe-health", "SKILL.md")
PLUGIN_ROOT = os.path.abspath(os.path.join(HERE, ".."))
fence_cmd = None
in_fence = False
for line in open(SKILL_MD):
    s = line.strip()
    if s.startswith("```"):
        in_fence = not in_fence
        continue
    if in_fence and s:
        fence_cmd = s
        break
check("SKILL.md has a fenced command", bool(fence_cmd), repr(fence_cmd))
if fence_cmd:
    env5 = dict(os.environ)
    env5["TMPDIR"] = t3  # reuse the populated heartbeat dir from group 3
    env5["CLAUDE_PLUGIN_ROOT"] = PLUGIN_ROOT
    lit = subprocess.run(["bash", "-c", fence_cmd], env=env5, capture_output=True,
                         text=True, timeout=30, cwd=os.path.join(HERE, "..", ".."))
    check("SKILL.md literal command exits 0", lit.returncode == 0,
          (lit.stderr or lit.stdout)[-300:])
    check("SKILL.md literal command prints the report table",
          "installed version" in lit.stdout, lit.stdout[-300:])

print("\n%s" % ("ALL PASS" if not failures else str(failures) + " FAILURES"))
sys.exit(1 if failures else 0)
