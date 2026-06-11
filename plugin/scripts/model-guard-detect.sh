#!/usr/bin/env bash
# vibe-next / model-guard-detect.sh
#
# SessionStart hook for MODEL-GUARD (seventh detector). Fires ONLY on
# `source=resume`. Purpose: when the user RESUMES an old session, that
# session keeps the model it was saved with, "regardless of the current
# model setting" (verified at https://code.claude.com/docs/en/model-config
# 2026-05-29) — so a resumed session can silently run an OLDER model than
# the user has since moved to. No native CC surface warns about this on
# resume (the startup header only shows the settings-file source for
# settings-driven selection; `/status` requires the user to think to run
# it). This detector flags that gap.
#
# SCOPE (Worth-Analysis 2026-05-29, gate 2): the broad "warn on every
# startup below max" variant was Decision-A'd — dominated by /status +
# startup header, always-on friction risk (FINDINGS-v1 §5 net-friction
# pattern). Only the resume-narrowed variant survived: rare fire, no
# native coverage. THIS script implements only that.
#
# Mechanism (deterministic, no "latest" oracle):
#   1. source != resume  -> exit 0 (the whole scope).
#   2. Read the CURRENT model from the LAST message.model in the resumed
#      transcript_path. Runtime-verified 2026-05-29: on resume, SessionStart
#      delivers source=resume + a transcript_path pointing at the populated
#      resumed JSONL (the SessionStart INPUT itself carries NO `model` field
#      — docs were wrong, Filter-6).
#   3. Parse family + (major,minor) via an OPEN family regex
#      claude-<family>-<maj>[-<min>] — minor optional, defaults to 0, so
#      single-digit families parse too (claude-fable-5 -> (fable,5,0));
#      date/bracket suffixes ignored. The closed alternation
#      (opus|sonnet|haiku) of v0.14.0 silently skipped every other family:
#      audit 2026-06-11 found the detector structurally mute on fable,
#      the family in daily use (memory project_hooks_audit_2026-06-11).
#   4. Scan the user's OTHER transcripts (projects root, cross-project) for
#      the MAX (maj,min) seen for the SAME family. This is the
#      self-referential reference: "have you run a newer version of this
#      family elsewhere?" — local data only, no hardcoded latest table
#      (which would re-introduce the very 4.7->4.8 staleness inside the
#      plugin), no network.
#   5. current < max for that family -> emit a directive (additionalContext)
#      telling the model to inform the user in one sentence + suggest
#      `/model <family-alias>`. Else exit 0 silently.
#
# Channel = additionalContext (model relays to user). Chosen over
# systemMessage because the SessionStart additionalContext->model path is
# already [RUNTIME]-corroborated in this plugin (auto-pull-main), whereas
# systemMessage UI delivery could not be confirmed headless (probe
# 2026-05-29) — [LIVE-TODO]. Accepted moonshot, same class as
# auto-pull-main: if the model ignores the directive, the user simply
# isn't warned (fail-safe, no damage). The detector NEVER switches the
# model (no hook output can — verified contract).
#
# Kill switch: VIBE_MODEL_GUARD_DISABLE=1 -> exit 0 silently.
# Contract: never blocks, no side-effects on disk except the telemetry
# sentinel. Any error / unparseable model / no history -> exit 0 silently.

if [ "${VIBE_MODEL_GUARD_DISABLE:-0}" = "1" ]; then
  exit 0
fi

. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/vibe-health-beat.sh"
vibe_health_beat "model-guard-detect" "SessionStart" "0"

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

TMPFILES_TO_CLEAN=()
trap 'rm -f "${TMPFILES_TO_CLEAN[@]}" 2>/dev/null || true' EXIT

IN="$(mktemp -t vibe-modelguard-in.XXXXXX)"
TMPFILES_TO_CLEAN+=("$IN")
cat > "$IN"

# Parse SessionStart input. Verified key set on resume (2026-05-29):
# session_id, cwd, source, transcript_path, hook_event_name. agent_type
# may be absent -> defaults to "-".
read -r SESSION_ID SOURCE AGENT_TYPE TRANSCRIPT_PATH <<<"$(python3 - "$IN" <<'PY' 2>/dev/null
import json, sys
try:
    d = json.load(open(sys.argv[1]))
except Exception:
    d = {}
print(
    d.get("session_id") or "-",
    d.get("source") or "-",
    d.get("agent_type") or "-",
    d.get("transcript_path") or "-",
)
PY
)"

# The entire scope: only resumes. startup/clear/compact -> nothing.
[ "$SOURCE" = "resume" ] || exit 0
# Never fire for subagents.
[ "$AGENT_TYPE" = "-" ] || exit 0
[ "$TRANSCRIPT_PATH" = "-" ] || [ ! -f "$TRANSCRIPT_PATH" ] && exit 0

PROJECTS_ROOT="$(dirname "$(dirname "$TRANSCRIPT_PATH")")"
[ -d "$PROJECTS_ROOT" ] || exit 0

# Core comparison in Python: current model (last message.model in the
# resumed transcript) vs max (maj,min) for the same family across all
# transcripts under PROJECTS_ROOT. Emits a single line:
#   <fire 0|1> <family> <current_model> <max_model> <files_scanned>
RESULT="$(python3 - "$TRANSCRIPT_PATH" "$PROJECTS_ROOT" <<'PY' 2>/dev/null
import json, sys, re, glob, os

cur_path, root = sys.argv[1], sys.argv[2]
FAM_RE = re.compile(r'^claude-([a-z]+)-(\d+)(?:-(\d+))?')

def parse(model):
    if not isinstance(model, str):
        return None
    m = FAM_RE.match(model)
    if not m:
        return None
    return (m.group(1), int(m.group(2)), int(m.group(3) or 0))

def last_model(path):
    last = None
    try:
        for line in open(path, encoding="utf-8", errors="replace"):
            line = line.strip()
            if not line or '"model"' not in line:
                continue
            try:
                o = json.loads(line)
            except Exception:
                continue
            msg = o.get("message")
            if isinstance(msg, dict) and isinstance(msg.get("model"), str):
                last = msg["model"]
    except Exception:
        return None
    return last

cur_model = last_model(cur_path)
cur = parse(cur_model)
if not cur:
    print("0 - - - 0"); sys.exit(0)
fam, cmaj, cmin = cur

# Max (maj,min) for the same family across all transcripts (cross-project).
best = (cmaj, cmin)
best_model = cur_model
files = 0
for path in glob.glob(os.path.join(root, "*", "*.jsonl")):
    files += 1
    try:
        for line in open(path, encoding="utf-8", errors="replace"):
            if '"model"' not in line:
                continue
            line = line.strip()
            try:
                o = json.loads(line)
            except Exception:
                continue
            msg = o.get("message")
            if not isinstance(msg, dict):
                continue
            p = parse(msg.get("model"))
            if not p:
                continue
            f, mj, mn = p
            if f != fam:
                continue
            if (mj, mn) > best:
                best = (mj, mn)
                best_model = msg["model"]
    except Exception:
        continue

fire = 1 if best > (cmaj, cmin) else 0
print(fire, fam, cur_model, best_model, files)
PY
)"

read -r FIRE FAMILY CUR_MODEL MAX_MODEL FILES_SCANNED <<<"$RESULT"
FIRE="${FIRE:-0}"
[ "$FIRE" = "1" ] || exit 0
[ -n "$FAMILY" ] && [ "$FAMILY" != "-" ] || exit 0

# Build the directive. Family name == the alias that resolves to latest.
DIRECTIVE="This session was RESUMED and is running \`${CUR_MODEL}\`, but you have previously used \`${MAX_MODEL}\` — a newer version of the same '${FAMILY}' family. Resumed sessions keep the model they were saved with, regardless of the current model setting, so this is easy to miss. In ONE short sentence, BEFORE doing anything else, tell the user: this resumed session is on ${CUR_MODEL}, newer ${MAX_MODEL} exists, and they can run \`/model ${FAMILY}\` to switch to the latest. Do NOT switch the model yourself (you cannot); only inform. Then continue with the user's request normally."

# Sentinel for the Stop recorder. Model IDs are PUBLIC identifiers, not
# user content, so they are recorded verbatim; cwd is basename only.
SENTINEL_DIR="${TMPDIR:-/tmp}/vibe-model-guard-$(id -u)"
mkdir -p "$SENTINEL_DIR" 2>/dev/null || true
SID_PREFIX="${SESSION_ID:0:8}"
[ -n "$SID_PREFIX" ] && [ "$SID_PREFIX" != "-" ] || SID_PREFIX="unknown0"
SENTINEL="$SENTINEL_DIR/${SID_PREFIX}.json"

python3 - "$SENTINEL" <<PY 2>/dev/null
import json, sys
payload = {
    "session_id_prefix": "${SID_PREFIX}",
    "family": "${FAMILY}",
    "current_model": "${CUR_MODEL}",
    "max_seen_model": "${MAX_MODEL}",
    "alias_suggested": "${FAMILY}",
    "files_scanned": int("${FILES_SCANNED}") if "${FILES_SCANNED}".isdigit() else -1,
    "recorded": False,
}
open(sys.argv[1], "w").write(json.dumps(payload))
PY

# Emit additionalContext for the model. Directive goes through a temp file
# (not shell interpolation) so backticks/apostrophes in it never corrupt
# the Python source — same pattern as auto-pull-main-detect.sh.
DIRECTIVE_FILE="$(mktemp -t vibe-modelguard-dir.XXXXXX)"
TMPFILES_TO_CLEAN+=("$DIRECTIVE_FILE")
printf '%s' "$DIRECTIVE" > "$DIRECTIVE_FILE"

python3 - "$DIRECTIVE_FILE" "$CUR_MODEL" "$FAMILY" "$MAX_MODEL" <<'PY' 2>/dev/null
import json, sys
directive = open(sys.argv[1], encoding="utf-8", errors="replace").read()
cur, fam, mx = sys.argv[2], sys.argv[3], sys.argv[4]
ctx = "\n".join([
    "[vibe-next model-guard] Resumed session model check:",
    f"- current model (this resumed session): {cur}",
    f"- newest '{fam}' you have used before: {mx}",
    "",
    "DIRECTIVE:",
    directive,
])
print(json.dumps({"hookSpecificOutput": {"hookEventName": "SessionStart", "additionalContext": ctx}}))
PY

exit 0
