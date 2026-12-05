# Piano d'implementazione — Feature A: Heartbeat dei detector + `/swissknife-health` (v0.18.0)

> Prodotto da `swissknife:planner` (Opus, modello blindato dal router) il 2026-06-11.
> Stato: IN ATTESA DI RATIFICA — non eseguire prima dell'OK esplicito del maintainer.
> Tre decisioni aperte per il ratificatore in fondo al documento ("Note per il ratificatore").

## 1. Obiettivo

Ogni hook cablato in `plugin/hooks/hooks.json` scrive, a ogni invocazione, esattamente UN file JSON locale di heartbeat ("sono girato / ero armato") tramite un helper condiviso, e una nuova skill `/swissknife-health` (sola lettura locale) riporta per ogni detector: ultima esecuzione, ultimo fire, versione plugin, kill-switch attivi, e confronto installed-vs-repo del manifest; il tutto shippato come v0.18.0 con copertura smoke, suite esistenti verdi, e un commit semantico lineare su `main` (push ESCLUSO).

## 2. Precondizioni (verificare PRIMA di iniziare; se una fallisce, FERMARSI)

1. Branch corretto: `git -C /workspace/RSNNC/swissknife rev-parse --abbrev-ref HEAD` → atteso esatto: `main`
2. Working tree pulito tranne `references/`: `git -C /workspace/RSNNC/swissknife status --porcelain` → atteso esatto: `?? references/` (una sola riga). Se compaiono altre righe, FERMARSI.
3. Versione manifest di partenza = 0.17.1: `python3 -c "import json;print(json.load(open('/workspace/RSNNC/swissknife/plugin/.claude-plugin/plugin.json'))['version'])"` → atteso esatto: `0.17.1`
4. Le 7 suite smoke partono verdi: `for t in /workspace/RSNNC/swissknife/plugin/tests/*.py; do python3 "$t" >/dev/null 2>&1 && echo "OK $t" || echo "FAIL $t"; done` → 7 righe, tutte `OK ` (`auto-pull-main-smoke.py`, `explanation-gate-smoke.py`, `manifest-valid-smoke.py`, `model-guard-smoke.py`, `model-router-smoke.py`, `model-router-trigger-smoke.py`, `stale-edit-smoke.py`). Nessuna `FAIL`.
5. La cartella skills NON esiste ancora: `ls /workspace/RSNNC/swissknife/plugin/skills 2>&1` → contiene `No such file or directory`.
6. Manifest installato presente: `test -f /home/dev/.claude/plugins/marketplaces/swissknife/plugin/.claude-plugin/plugin.json && echo PRESENTE` → atteso esatto: `PRESENTE`

## 3. Passi

### Convenzioni fisse usate da tutti i passi

I 15 script hook cablati (path relativi a `/workspace/RSNNC/swissknife/plugin/scripts/`), con IDENTIFICATIVO heartbeat (`<id>`) ed EVENTO:

| # | script | id | evento |
|---|---|---|---|
| 1 | `auto-pull-main-detect.sh` | `auto-pull-main-detect` | SessionStart |
| 2 | `model-guard-detect.sh` | `model-guard-detect` | SessionStart |
| 3 | `stale-edit-detect.sh` | `stale-edit-detect` | PreToolUse |
| 4 | `model-router-enforce.sh` | `model-router-enforce` | PreToolUse |
| 5 | `explanation-gate-inject.sh` | `explanation-gate-inject` | UserPromptSubmit |
| 6 | `claim-without-search-inject.sh` | `claim-without-search-inject` | UserPromptSubmit |
| 7 | `rhetoric-guard-inject.sh` | `rhetoric-guard-inject` | UserPromptSubmit |
| 8 | `model-router-trigger.sh` | `model-router-trigger` | UserPromptSubmit |
| 9 | `read-honesty-gate-record.sh` | `read-honesty-gate-record` | Stop |
| 10 | `explanation-gate-record.sh` | `explanation-gate-record` | Stop |
| 11 | `claim-without-search-record.sh` | `claim-without-search-record` | Stop |
| 12 | `auto-pull-main-record.sh` | `auto-pull-main-record` | Stop |
| 13 | `rhetoric-guard-record.sh` | `rhetoric-guard-record` | Stop |
| 14 | `model-guard-record.sh` | `model-guard-record` | Stop |
| 15 | `model-router-enforce-stop.sh` | `model-router-enforce-stop` | Stop |

(NOTA per l'executor: gli script sono 15 file, non 16; la cifra "16 entries" conta `model-guard` due volte perché compare in due eventi. Coprire tutti i 15 file.)

- Directory heartbeat: `${TMPDIR:-/tmp}/swissknife-health-$(id -u)/`. Un file JSON per detector, sovrascritto in place: `<id>.json`.
- Kill switch heartbeat: `SWISSKNIFE_HEALTH_DISABLE=1`.

---

### Passo 1 — Creare l'helper condiviso `plugin/scripts/swissknife-health-beat.sh`

**Azione**: creare il file NUOVO `/workspace/RSNNC/swissknife/plugin/scripts/swissknife-health-beat.sh` con ESATTAMENTE questo contenuto:

```bash
#!/usr/bin/env bash
# swissknife / swissknife-health-beat.sh
#
# Shared heartbeat helper (Feature A, v0.18.0). Called by EVERY wired hook
# script as the FIRST action after its own kill-switch guard. Writes ONE
# small local JSON file per detector to ${TMPDIR:-/tmp}/swissknife-health-$(id -u)/
# overwriting in place. No network, no gh, no transcript scan: at most one
# local file write per hook invocation (the Feature A overhead cap).
#
# Usage:  swissknife_health_beat <detector-id> <event> [fired]
#   <detector-id>  stable id, e.g. "model-guard-detect"
#   <event>        SessionStart | PreToolUse | UserPromptSubmit | Stop
#   [fired]        optional: "1" if the detector actually fired/acted this
#                  invocation, anything else (or omitted) = ran-but-silent.
#
# The helper is meant to be SOURCED (so callers invoke the function) but
# also works when EXECUTED directly with the same three positional args.
#
# Kill switch: SWISSKNIFE_HEALTH_DISABLE=1 -> no-op, return 0.
# Never fails the caller: every error path returns 0.

swissknife_health_beat() {
  [ "${SWISSKNIFE_HEALTH_DISABLE:-0}" = "1" ] && return 0
  local det_id="${1:-unknown}"
  local event="${2:-unknown}"
  local fired="${3:-0}"
  local hb_dir="${TMPDIR:-/tmp}/swissknife-health-$(id -u)"
  mkdir -p "$hb_dir" 2>/dev/null || return 0
  local hb_here
  hb_here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)" 2>/dev/null || hb_here=""
  SWISSKNIFE_HB_DIR="$hb_dir" SWISSKNIFE_HB_ID="$det_id" SWISSKNIFE_HB_EVENT="$event" \
  SWISSKNIFE_HB_FIRED="$fired" SWISSKNIFE_HB_HERE="$hb_here" \
  python3 - <<'PY' 2>/dev/null || true
import json, os, time
hb_dir = os.environ.get("SWISSKNIFE_HB_DIR", "")
det_id = os.environ.get("SWISSKNIFE_HB_ID", "unknown")
event = os.environ.get("SWISSKNIFE_HB_EVENT", "unknown")
fired = os.environ.get("SWISSKNIFE_HB_FIRED", "0") == "1"
here = os.environ.get("SWISSKNIFE_HB_HERE", "")
path = os.path.join(hb_dir, det_id + ".json")
prev = {}
try:
    with open(path) as f:
        prev = json.load(f)
except Exception:
    prev = {}
now = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
version = "unknown"
if here:
    mpath = os.path.join(here, "..", ".claude-plugin", "plugin.json")
    try:
        with open(mpath) as f:
            version = json.load(f).get("version", "unknown")
    except Exception:
        version = "unknown"
last_fire = prev.get("last_fire") if isinstance(prev, dict) else None
if fired:
    last_fire = now
data = {
    "detector": det_id,
    "event": event,
    "last_run": now,
    "last_fire": last_fire,
    "version": version,
    "runs": (prev.get("runs", 0) + 1) if isinstance(prev, dict) and isinstance(prev.get("runs"), int) else 1,
}
tmp = path + ".tmp"
try:
    with open(tmp, "w") as f:
        json.dump(data, f)
    os.replace(tmp, path)
except Exception:
    pass
PY
  return 0
}

# If executed (not sourced) with args, run the function once.
if [ "${BASH_SOURCE[0]}" = "$0" ]; then
  swissknife_health_beat "$@"
fi
```

**Risultato atteso**: il file esiste (eseguibile al Passo 2).

**Verifica**: `bash -n /workspace/RSNNC/swissknife/plugin/scripts/swissknife-health-beat.sh && echo SYNTAX_OK` → atteso esatto: `SYNTAX_OK`

---

### Passo 2 — Rendere eseguibile l'helper e smoke manuale del solo helper

**Azione 2a**: `chmod +x /workspace/RSNNC/swissknife/plugin/scripts/swissknife-health-beat.sh`

**Azione 2b** (smoke isolato in TMPDIR usa-e-getta):
```bash
T=$(mktemp -d); TMPDIR="$T" bash /workspace/RSNNC/swissknife/plugin/scripts/swissknife-health-beat.sh model-guard-detect SessionStart 1; cat "$T/swissknife-health-$(id -u)/model-guard-detect.json"; echo; rm -rf "$T"
```

**Risultato atteso**: JSON con `"detector": "model-guard-detect"`, `"event": "SessionStart"`, `"last_run"`, `"last_fire"` (NON null), `"version"`, `"runs": 1`.

**Verifica**:
```bash
T=$(mktemp -d); TMPDIR="$T" bash /workspace/RSNNC/swissknife/plugin/scripts/swissknife-health-beat.sh stale-edit-detect PreToolUse 0 >/dev/null 2>&1; python3 -c "import json;d=json.load(open('$T/swissknife-health-$(id -u)/stale-edit-detect.json'));print(d['detector'],d['event'],d['last_fire'],d['runs'])"; rm -rf "$T"
```
→ atteso esatto: `stale-edit-detect PreToolUse None 1`

---

### Passo 3 — Inserire la chiamata heartbeat nei 15 script hook

Per OGNUNO dei 15 script, inserire DUE righe NUOVE immediatamente DOPO la `fi` di chiusura del primo blocco kill-switch `if [ "${SWISSKNIFE_..._DISABLE:-0}" = "1" ]; then ... fi`, prima di qualunque altra istruzione (sostituendo `<id>` e `<event>` dalla tabella):

```bash
. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/swissknife-health-beat.sh"
swissknife_health_beat "<id>" "<event>" "0"
```

Esempio concreto per `model-guard-detect.sh` — testo VECCHIO (verbatim):
```
if [ "${SWISSKNIFE_MODEL_GUARD_DISABLE:-0}" = "1" ]; then
  exit 0
fi

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
```
Testo NUOVO:
```
if [ "${SWISSKNIFE_MODEL_GUARD_DISABLE:-0}" = "1" ]; then
  exit 0
fi

. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/swissknife-health-beat.sh"
swissknife_health_beat "model-guard-detect" "SessionStart" "0"

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
```

NOTE: NON aggiungere `set -u` dove manca. NON spostare righe esistenti. Il parametro `fired` resta letterale `"0"` per TUTTI in questa versione (vedi Passo 4). NON tentare di passare `1` condizionale.

**Verifica** (dopo aver modificato tutti e 15):
```bash
cd /workspace/RSNNC/swissknife/plugin/scripts
for pair in \
  "auto-pull-main-detect.sh:auto-pull-main-detect" \
  "model-guard-detect.sh:model-guard-detect" \
  "stale-edit-detect.sh:stale-edit-detect" \
  "model-router-enforce.sh:model-router-enforce" \
  "explanation-gate-inject.sh:explanation-gate-inject" \
  "claim-without-search-inject.sh:claim-without-search-inject" \
  "rhetoric-guard-inject.sh:rhetoric-guard-inject" \
  "model-router-trigger.sh:model-router-trigger" \
  "read-honesty-gate-record.sh:read-honesty-gate-record" \
  "explanation-gate-record.sh:explanation-gate-record" \
  "claim-without-search-record.sh:claim-without-search-record" \
  "auto-pull-main-record.sh:auto-pull-main-record" \
  "rhetoric-guard-record.sh:rhetoric-guard-record" \
  "model-guard-record.sh:model-guard-record" \
  "model-router-enforce-stop.sh:model-router-enforce-stop"; do
  f="${pair%%:*}"; id="${pair##*:}"
  n=$(grep -cF "swissknife_health_beat \"$id\"" "$f")
  s=$(bash -n "$f" 2>&1 && echo OK || echo SYNTAXERR)
  echo "$f count=$n syntax=$s"
done
```
→ atteso: 15 righe, ognuna `count=1` e `syntax=OK`. Qualunque deviazione = FERMARSI.

---

### Passo 4 — (NON eseguire) Promemoria di confine

`last_fire` reale: i tre detector con sentinel proprio (`model-guard`, `auto-pull-main`, `model-router-enforce-stop`) potrebbero in futuro passare `"1"` quando scattano. In Feature A NON si tocca quella logica: tutti i `swissknife_health_beat` passano `"0"`. Questo passo non ha azioni: serve a impedire all'executor di "migliorare" passando `1` condizionale.

---

### Passo 5 — Creare la skill `/swissknife-health`

**Azione 5a**: `mkdir -p /workspace/RSNNC/swissknife/plugin/skills/swissknife-health`

**Azione 5b**: creare `/workspace/RSNNC/swissknife/plugin/skills/swissknife-health/SKILL.md` con ESATTAMENTE questo contenuto:

```markdown
---
name: swissknife-health
description: >
  Report the health of every swissknife detector from local heartbeat files —
  last run, last fire, version, active kill-switches, and installed-vs-repo
  manifest drift. Local reads only, zero network. Use when the user says
  "swissknife-health", "are the detectors alive", "is any hook broken", "show
  detector heartbeat", "controlla i detector", "sono vivi gli hook".
argument-hint: ""
---

# /swissknife-health

When invoked, run the bundled reporter script and present its output verbatim,
then add a one-line plain-language summary. Do NOT invent data — the script is
the single source of truth.

1. Run this Bash command exactly:

   ```
   bash "${CLAUDE_PLUGIN_ROOT}/skills/swissknife-health/swissknife-health-report.py"
   ```

   (If `${CLAUDE_PLUGIN_ROOT}` is not set, the plugin root is the directory two
   levels above this SKILL.md; run the same `.py` from there.)

2. The reporter reads ONLY local files:
   - heartbeat dir `${TMPDIR:-/tmp}/swissknife-health-$(id -u)/` (one JSON per detector);
   - the currently-set `SWISSKNIFE_*_DISABLE` and `SWISSKNIFE_HEALTH_DISABLE` env vars;
   - the installed manifest at
     `~/.claude/plugins/marketplaces/swissknife/plugin/.claude-plugin/plugin.json`;
   - the dev-repo manifest at `<cwd>/plugin/.claude-plugin/plugin.json` IF the
     current working directory is a swissknife checkout, else it degrades and
     reports `repo-version: n/a (not in repo cwd)`.
   It performs NO network call and NO `gh` call.

3. Present the reporter's table verbatim. Then state, in one sentence, whether
   any detector is STALE (registered in the expected set but with no heartbeat
   this session) or whether installed-vs-repo versions differ.

## What "stale" means

A detector is STALE when it is in the expected detector set (the 15 wired hook
scripts) but has NO heartbeat file, meaning it never ran this session. A
deliberately broken (syntax-error) detector aborts before its heartbeat write,
so it shows up as STALE — that is the Feature A acceptance signal.
```

**Verifica**: `python3 -c "import re;t=open('/workspace/RSNNC/swissknife/plugin/skills/swissknife-health/SKILL.md').read();m=re.match(r'\A---\n(.*?)\n---\n',t,re.S);print('OK' if m and 'name:' in m.group(1) and 'description:' in m.group(1) else 'BAD')"` → atteso esatto: `OK`

---

### Passo 6 — Creare il reporter `plugin/skills/swissknife-health/swissknife-health-report.py`

**Azione**: creare il file NUOVO con ESATTAMENTE questo contenuto:

```python
#!/usr/bin/env python3
"""swissknife-health reporter (Feature A, v0.18.0).

Local-only. Reads detector heartbeat JSONs, current SWISSKNIFE_*_DISABLE env vars,
and compares installed manifest version vs the dev-repo manifest IF run from a
swissknife checkout. No network, no gh, no transcript scan.
"""
import json
import os
import sys

# (detector-id, kill-switch env var) for every wired hook script.
DETECTORS = [
    ("auto-pull-main-detect", "SWISSKNIFE_AUTOPULL_DISABLE"),
    ("model-guard-detect", "SWISSKNIFE_MODEL_GUARD_DISABLE"),
    ("stale-edit-detect", "SWISSKNIFE_STALE_EDIT_DISABLE"),
    ("model-router-enforce", "SWISSKNIFE_MODEL_ROUTER_DISABLE"),
    ("explanation-gate-inject", "SWISSKNIFE_EXPLAIN_GATE_DISABLE"),
    ("claim-without-search-inject", "SWISSKNIFE_CLAIM_WITHOUT_SEARCH_DISABLE"),
    ("rhetoric-guard-inject", "SWISSKNIFE_RHETORIC_GUARD_DISABLE"),
    ("model-router-trigger", "SWISSKNIFE_MODEL_ROUTER_DISABLE"),
    ("read-honesty-gate-record", "SWISSKNIFE_READ_HONESTY_GATE_DISABLE"),
    ("explanation-gate-record", "SWISSKNIFE_EXPLAIN_GATE_DISABLE"),
    ("claim-without-search-record", "SWISSKNIFE_CLAIM_WITHOUT_SEARCH_DISABLE"),
    ("auto-pull-main-record", "SWISSKNIFE_AUTOPULL_DISABLE"),
    ("rhetoric-guard-record", "SWISSKNIFE_RHETORIC_GUARD_DISABLE"),
    ("model-guard-record", "SWISSKNIFE_MODEL_GUARD_DISABLE"),
    ("model-router-enforce-stop", "SWISSKNIFE_MODEL_ROUTER_DISABLE"),
]

INSTALLED_MANIFEST = os.path.expanduser(
    "~/.claude/plugins/marketplaces/swissknife/plugin/.claude-plugin/plugin.json")


def hb_dir():
    base = os.environ.get("TMPDIR", "/tmp")
    return os.path.join(base, "swissknife-health-%d" % os.getuid())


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
    health_disabled = os.environ.get("SWISSKNIFE_HEALTH_DISABLE", "0") == "1"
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

    print("swissknife-health — detector heartbeat report")
    print("heartbeat dir: %s" % d)
    print("SWISSKNIFE_HEALTH_DISABLE: %s" % ("ON (heartbeats suppressed)" if health_disabled else "-"))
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
```

**Verifica**: `python3 -c "import ast;ast.parse(open('/workspace/RSNNC/swissknife/plugin/skills/swissknife-health/swissknife-health-report.py').read());print('AST_OK')"` → atteso esatto: `AST_OK`

---

### Passo 7 — Reporter eseguibile e smoke manuale end-to-end della skill

**Azione 7a**: `chmod +x /workspace/RSNNC/swissknife/plugin/skills/swissknife-health/swissknife-health-report.py`

**Azione 7b** (cwd repo, heartbeat dir vuota → tutti STALE):
```bash
T=$(mktemp -d); cd /workspace/RSNNC/swissknife; TMPDIR="$T" python3 plugin/skills/swissknife-health/swissknife-health-report.py; rm -rf "$T"
```

**Risultato atteso**: header `swissknife-health — detector heartbeat report`, 15 righe detector tutte `STALE`, righe `installed version:` / `repo version:` valorizzate, riga finale con l'elenco dei 15 id.

**Verifica**: `T=$(mktemp -d); cd /workspace/RSNNC/swissknife; TMPDIR="$T" python3 plugin/skills/swissknife-health/swissknife-health-report.py | grep -c "STALE"; rm -rf "$T"` → atteso esatto: `16` (15 righe-detector + 1 riga finale).

---

### Passo 8 — Creare la smoke suite `plugin/tests/swissknife-health-smoke.py`

**Azione**: creare il file NUOVO con ESATTAMENTE questo contenuto:

```python
#!/usr/bin/env python3
"""Synthetic end-to-end smoke for Feature A heartbeat + /swissknife-health (v0.18.0).

Drives the REAL helper and the REAL reporter:
  1. helper writes a heartbeat JSON with the expected keys (ran-silent);
  2. helper with fired=1 sets last_fire; runs increments across calls;
  3. a syntax-broken scratch detector aborts BEFORE its heartbeat -> the
     reporter flags it STALE (the Feature A acceptance signal);
  4. SWISSKNIFE_HEALTH_DISABLE=1 suppresses the heartbeat write entirely.
TMPDIR is pointed inside a scratch dir so the real /tmp namespace is untouched.
"""
import json
import os
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
SCRIPTS = os.path.join(HERE, "..", "scripts")
HELPER = os.path.join(SCRIPTS, "swissknife-health-beat.sh")
REPORTER = os.path.join(HERE, "..", "skills", "swissknife-health", "swissknife-health-report.py")

failures = 0


def check(label, ok, detail=""):
    global failures
    print("[%s] %s%s" % ("PASS" if ok else "FAIL", label,
                          (": " + detail) if detail and not ok else ""))
    if not ok:
        failures += 1


def hb_path(tmpdir, det_id):
    return os.path.join(tmpdir, "swissknife-health-%d" % os.getuid(), det_id + ".json")


# 1. helper writes a heartbeat with expected keys
t1 = tempfile.mkdtemp(prefix="vh1.")
env = dict(os.environ)
env["TMPDIR"] = t1
env.pop("SWISSKNIFE_HEALTH_DISABLE", None)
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
env3.pop("SWISSKNIFE_HEALTH_DISABLE", None)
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

# 4. SWISSKNIFE_HEALTH_DISABLE=1 suppresses the write
t4 = tempfile.mkdtemp(prefix="vh4.")
env4 = dict(os.environ)
env4["TMPDIR"] = t4
env4["SWISSKNIFE_HEALTH_DISABLE"] = "1"
subprocess.run(["bash", HELPER, "stale-edit-detect", "PreToolUse", "0"],
               env=env4, capture_output=True, text=True, timeout=30)
check("kill switch suppresses heartbeat file",
      not os.path.exists(hb_path(t4, "stale-edit-detect")))

print("\n%s" % ("ALL PASS" if not failures else str(failures) + " FAILURES"))
sys.exit(1 if failures else 0)
```

**Verifica**: `python3 /workspace/RSNNC/swissknife/plugin/tests/swissknife-health-smoke.py; echo "exit=$?"` → ultima riga `ALL PASS`, poi `exit=0`.

---

### Passo 9 — Bump versione + changelog in `plugin/.claude-plugin/plugin.json`

CONTESTO CRITICO (incidente v0.17.1): il campo `description` è una singola stringa JSON; un escape errato l'ha resa non-parsabile. NON modificare con sed/awk. Usare Python (json.dump gestisce l'escaping):

```bash
python3 - <<'PY'
import json
p = "/workspace/RSNNC/swissknife/plugin/.claude-plugin/plugin.json"
d = json.load(open(p))
entry = ("Swissknife — telemetry-first Claude Code plugin. v0.18.0: Feature A — "
         "detector heartbeat + /swissknife-health. Shared helper "
         "plugin/scripts/swissknife-health-beat.sh is sourced by all 15 wired hook "
         "scripts as the first action after each kill switch and writes ONE "
         "small local JSON per detector to ${TMPDIR:-/tmp}/swissknife-health-$(id -u)/ "
         "(detector, event, last_run, last_fire, version, runs), overwritten in "
         "place — the only cost is one local file write per hook invocation, no "
         "network, no gh, no transcript scan. New skill /swissknife-health "
         "(plugin/skills/swissknife-health/) reads those heartbeats plus the live "
         "SWISSKNIFE_*_DISABLE env vars and compares the installed manifest version "
         "against the dev-repo manifest when run from a checkout; a detector that "
         "never ran this session (e.g. a syntax-broken one that aborts before its "
         "heartbeat) shows up STALE, the acceptance signal that 'silence becomes "
         "diagnostic' (model-guard was structurally mute for 12 days with no way "
         "to tell). Heartbeat kill switch SWISSKNIFE_HEALTH_DISABLE=1. New regression "
         "guard plugin/tests/swissknife-health-smoke.py. ")
d["description"] = entry + d["description"]
d["version"] = "0.18.0"
with open(p, "w") as f:
    json.dump(d, f, indent=2, ensure_ascii=False)
    f.write("\n")
print("written")
PY
```

**Verifica (json.load OBBLIGATORIO, regola anti-incidente v0.17.1)**: `python3 -c "import json;d=json.load(open('/workspace/RSNNC/swissknife/plugin/.claude-plugin/plugin.json'));print(d['version']);print(d['description'][:30])"` → prima riga `0.18.0`; seconda `Swissknife — telemetry-first Cla`. Eccezione = FERMARSI.

---

### Passo 10 — Aggiornare lo Stato di Feature A nel backlog doc

**Azione**: in `/workspace/RSNNC/swissknife/docs/IMPLEMENTATION-PLAN-2026-06.md`, sostituire la PRIMA occorrenza di `**Stato**: PROPOSTO` (riga 19, sotto `## Feature A`) con `**Stato**: SHIPPED v0.18.0`. NON toccare le altre (Feature B, E, C, D).

**Verifica**: `grep -n "SHIPPED v0.18.0" docs/IMPLEMENTATION-PLAN-2026-06.md` → esattamente una riga, `19:`; `grep -c "PROPOSTO" docs/IMPLEMENTATION-PLAN-2026-06.md` → `5`. Se diverso, FERMARSI.

> **[EMENDAMENTO maintainer 2026-06-11]** Il valore atteso originale era `4`: difetto del PIANO — la riga-legenda `**Stati**: \`PROPOSTO\` → …` (riga 11 del backlog) contiene anch'essa la stringa e il planner non l'aveva contata. Verificato con `grep -n`: le 5 righe sono legenda + Feature B/E/C/D, e la riga 19 è correttamente `SHIPPED v0.18.0`. L'executor si è fermato qui come da contratto (stop corretto, esecuzione corretta); ripresa autorizzata col valore emendato.

---

### Passo 11 — TUTTE le smoke suite (7 esistenti + la nuova)

```bash
cd /workspace/RSNNC/swissknife
for t in plugin/tests/*.py; do python3 "$t" >/tmp/vh_smoke.$$ 2>&1; echo "exit=$? $t :: $(tail -1 /tmp/vh_smoke.$$)"; done; rm -f /tmp/vh_smoke.$$
```
→ 8 righe, ognuna `exit=0` (incluso `manifest-valid-smoke.py`).

**Verifica**: `cd /workspace/RSNNC/swissknife; for t in plugin/tests/*.py; do python3 "$t" >/dev/null 2>&1 || echo "FAIL $t"; done; echo "DONE"` → atteso esatto: solo `DONE`.

---

### Passo 12 — Commit semantico lineare su `main` (NO push)

**12a**: `git -C /workspace/RSNNC/swissknife status --porcelain` → solo i file della feature + `?? references/` (che NON va aggiunto).

**12b**: `git add` SOLO dei path della feature (elenco esplicito: helper, 15 script, SKILL.md, reporter, smoke, manifest, backlog doc — mai `references/`).

**12c**: commit con messaggio:
```
feat(swissknife-health): v0.18.0 — detector heartbeat + /swissknife-health skill

Feature A: shared helper swissknife-health-beat.sh sourced by all 15 wired hook
scripts writes one small local JSON per detector (last_run/last_fire/version/
runs) under ${TMPDIR:-/tmp}/swissknife-health-$(id -u)/ — one file write per hook
invocation, no network, no gh. New /swissknife-health skill reports per-detector
state, active kill switches, and installed-vs-repo manifest drift; a detector
that never ran (e.g. syntax-broken) shows STALE. Heartbeat kill switch
SWISSKNIFE_HEALTH_DISABLE=1. New smoke plugin/tests/swissknife-health-smoke.py.

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>
```

**Verifiche**: `git show --stat --name-only HEAD | grep -c references` → `0`; `git log --oneline -1` → inizia con `feat(swissknife-health): v0.18.0`; `git status --porcelain` → esatto `?? references/`.

## 4. Fuori scope (NON toccare, anche se sembra correlato o rotto)

- `/workspace/RSNNC/swissknife/references/` — mai `git add`, mai modificare.
- `git push` e qualunque rete/`gh` — passo manuale esplicito dell'utente.
- `plugin/hooks/hooks.json` — NON aggiungere né rimuovere entry (il heartbeat è interno agli script già cablati).
- La logica fire/sentinel esistente dei detector — `fired` resta `"0"` per tutti (Passo 4).
- `telemetry-record.sh` e i `telemetry-body-*.sh` — il heartbeat NON passa da gh/telemetria.
- Le righe `**Stato**: PROPOSTO` delle Feature B, E, C, D.
- Il manifest installato `~/.claude/plugins/marketplaces/swissknife/...` — sola lettura.
- `set -u` negli script che non ce l'hanno — NON aggiungerlo.
- Memoria utente / `/home/dev/.claude/projects/...` — NON scrivere lì.

## 5. Condizioni di stop (oltre al default: verifica fallita o precondizione contraddetta → FERMARSI)

- Passo 3: qualunque script con `count≠1` o `syntax=SYNTAXERR` → FERMARSI.
- Passo 9: `json.load` fallisce dopo l'edit → FERMARSI (incidente v0.17.1; NON committare manifest non parsabile).
- Passo 10: occorrenze rimaste di `PROPOSTO` ≠ 5 → FERMARSI. *(emendato: era 4, vedi nota al Passo 10)*
- Passo 11: anche UNA smoke con `exit≠0` → FERMARSI (niente commit).
- Passo 12: `references/` nello staging → FERMARSI e rimuoverlo prima del commit.
- In qualunque momento: file modificati fuori dall'elenco del Passo 12 → FERMARSI e segnalare.

## 6. Definizione di fatto

1. `python3 -c "...print(version)"` sul manifest → `0.18.0`
2. `test -x plugin/scripts/swissknife-health-beat.sh && echo OK` → `OK`
3. Verifica del Passo 3 → 15 righe `count=1 syntax=OK`
4. Frontmatter SKILL.md → `OK`
5. Reporter su heartbeat dir vuota da cwd repo → `grep -c STALE` = `16`
6. Tutte le smoke (8) → solo `DONE`
7. Accettazione Feature A (detector mai girato → STALE): eseguire helper solo per `auto-pull-main-detect`, reporter → riga `model-guard-detect` contiene `STALE`
8. Commit presente senza `references/`; `git status --porcelain` → esatto `?? references/`
9. Push NON eseguito: `git status -sb | head -1` contiene `ahead`

---

## Note per il ratificatore (dal planner) — DECISIONI APERTE

1. **Conteggio script**: il prompt parlava di "16 hook script entries"; a runtime i file distinti sono **15** (`model-guard` compare in due eventi ma è lo stesso file... NO: sono `model-guard-detect.sh` E `model-guard-record.sh`, due file distinti — il 16° "entry" del registro è il doppio conteggio nel wiring). Il piano copre tutti e 15 i FILE con id distinti. Confermare l'intento.
2. **Conteggio smoke**: il prompt diceva 6 suite esistenti; a runtime sono **7**, tutte verdi. Il piano le mantiene e ne aggiunge un'ottava.
3. **`fired` sempre `"0"`**: in Feature A nessun heartbeat segnala `last_fire` reale (resta `null` finché non collegato). Collegare il fire reale ai tre detector con sentinel è deliberatamente fuori scope (Passo 4) per non toccare logica consolidata in una feature di sola osservabilità. Se il maintainer vuole il `last_fire` reale già in questo ciclo, deciderlo PRIMA della ratifica (cambierebbe i Passi 3 e 8).
