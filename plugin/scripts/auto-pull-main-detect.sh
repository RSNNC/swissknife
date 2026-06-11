#!/usr/bin/env bash
# vibe-next / auto-pull-main-detect.sh
#
# SessionStart hook for AUTO-PULL-MAIN. At the start of a fresh session
# in a git repository:
#   1. Detect default branch deterministically via `git symbolic-ref
#      refs/remotes/origin/HEAD` — no inference.
#   2. `git fetch origin` (the only side-effect; updates remote refs only,
#      working tree untouched).
#   3. Compute state: current branch, dirty tree, ahead/behind vs origin.
#   4. Classify into one of 6 cases (aligned / behind_only / ahead_only /
#      diverged / non_default_branch / dirty).
#   5. For `aligned`: silent no-op. For `behind_only`: emit directive
#      telling the model to run `git pull --ff-only` and report the result
#      to the user (auto-safe). For all other cases: emit directive telling
#      the model to call AskUserQuestion BEFORE responding, with closed-list
#      options. The model decision is the moonshot we accept here — if it
#      ignores the directive, no git operation is performed (fail-safe).
#   6. Write sentinel file so the companion Stop hook can record a
#      telemetry event with the outcome (case, ask-was-called?, option
#      picked, git-commands-observed).
#
# Source filter: only fires on source=startup (not on /clear, /compact,
# or resume — the user is already in flow there and a menu would surprise).
# Subagent filter: skipped if agent_type is set.
#
# Kill switch: VIBE_AUTOPULL_DISABLE=1 -> exit 0 silently.
#
# Contract: never blocks. Never modifies working tree. Network failure,
# missing remote, missing default branch, non-git cwd -> exit 0 silently
# with no additionalContext injected.
#
# Output: JSON on stdout per the SessionStart hook contract
# (https://code.claude.com/docs/en/hooks). Bash output != JSON contract
# is interpreted as plain stdout = added as context.

set -u

if [ "${VIBE_AUTOPULL_DISABLE:-0}" = "1" ]; then
  exit 0
fi

. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/vibe-health-beat.sh"
vibe_health_beat "auto-pull-main-detect" "SessionStart" "0"

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

TMPFILES_TO_CLEAN=()
trap 'rm -f "${TMPFILES_TO_CLEAN[@]}" 2>/dev/null || true' EXIT

IN="$(mktemp -t vibe-autopull-in.XXXXXX)"
TMPFILES_TO_CLEAN+=("$IN")
cat > "$IN"

# Parse hook input (SessionStart schema, runtime-verified 2026-05-29:
# session_id, cwd, source, agent_type, transcript_path — NO model field;
# the doc claim that one exists was runtime-falsified, Filter-6).
read -r SESSION_ID CWD SOURCE AGENT_TYPE <<<"$(python3 - "$IN" <<'PY' 2>/dev/null
import json, sys
try:
    d = json.load(open(sys.argv[1]))
except Exception:
    d = {}
print(
    d.get("session_id") or "-",
    d.get("cwd") or "-",
    d.get("source") or "-",
    d.get("agent_type") or "-",
)
PY
)"

# Filters: only fresh startups in a real cwd, not subagents.
[ "$SOURCE" = "startup" ] || exit 0
[ "$AGENT_TYPE" = "-" ] || exit 0
[ "$CWD" = "-" ] || [ ! -d "$CWD" ] && exit 0

# Need a git repo at cwd.
if ! git -C "$CWD" rev-parse --git-dir >/dev/null 2>&1; then
  exit 0
fi

# Detect default branch deterministically. If origin/HEAD isn't set,
# try to auto-set it (one-shot, idempotent). If still missing, bail.
DEFAULT_REF="$(git -C "$CWD" symbolic-ref refs/remotes/origin/HEAD --short 2>/dev/null)"
if [ -z "$DEFAULT_REF" ]; then
  git -C "$CWD" remote set-head origin --auto >/dev/null 2>&1 || true
  DEFAULT_REF="$(git -C "$CWD" symbolic-ref refs/remotes/origin/HEAD --short 2>/dev/null)"
fi
[ -z "$DEFAULT_REF" ] && exit 0
DEFAULT_BRANCH="${DEFAULT_REF#origin/}"

# Fetch (only side-effect; updates remote refs, never working tree).
# Quiet + timeout cap to avoid hanging the session start on slow networks.
git -C "$CWD" -c "http.lowSpeedLimit=1000" -c "http.lowSpeedTime=8" \
  fetch origin --quiet 2>/dev/null || exit 0

CURRENT_BRANCH="$(git -C "$CWD" rev-parse --abbrev-ref HEAD 2>/dev/null)"
[ -z "$CURRENT_BRANCH" ] && exit 0

# Dirty tree detection (any untracked or modified path).
if [ -n "$(git -C "$CWD" status --porcelain 2>/dev/null | head -1)" ]; then
  DIRTY="yes"
else
  DIRTY="no"
fi

# Ahead/behind for local default vs origin default. We compare the
# default branch specifically, not the current branch, because the
# concern is "main is stale relative to origin/main" regardless of
# where the user is right now.
BEHIND=0
AHEAD=0
if git -C "$CWD" rev-parse --verify "$DEFAULT_BRANCH" >/dev/null 2>&1; then
  COUNTS="$(git -C "$CWD" rev-list --left-right --count \
    "origin/${DEFAULT_BRANCH}...${DEFAULT_BRANCH}" 2>/dev/null)"
  # Output: "<behind>\t<ahead>"
  BEHIND="${COUNTS%%[[:space:]]*}"
  AHEAD="${COUNTS##*[[:space:]]}"
  BEHIND="${BEHIND:-0}"
  AHEAD="${AHEAD:-0}"
fi

# Case classification. Order matters: dirty is the most defensive case
# and short-circuits the others (we don't want to auto-pull if working
# tree is dirty even when on default + only behind).
if [ "$DIRTY" = "yes" ]; then
  CASE="dirty"
elif [ "$CURRENT_BRANCH" != "$DEFAULT_BRANCH" ]; then
  CASE="non_default_branch"
elif [ "$BEHIND" = "0" ] && [ "$AHEAD" = "0" ]; then
  CASE="aligned"
elif [ "$BEHIND" != "0" ] && [ "$AHEAD" = "0" ]; then
  CASE="behind_only"
elif [ "$BEHIND" = "0" ] && [ "$AHEAD" != "0" ]; then
  CASE="ahead_only"
else
  CASE="diverged"
fi

# Aligned + on default + clean = nothing to say.
if [ "$CASE" = "aligned" ]; then
  exit 0
fi

# Nothing to pull -> the dirty / non_default interruptions buy nothing:
# both options of their AskUserQuestion are no-ops when behind=0 (the
# pull is empty, so stash/checkout serve no purpose). Audit 2026-06-11:
# 7/13 live events on issue #74 were dirty∧behind=0 forced asks — the
# dominant FP class. ahead_only keeps its ask (the push decision exists
# regardless of pulling); diverged implies behind>0 and is unaffected.
if [ "$BEHIND" = "0" ] && { [ "$CASE" = "dirty" ] || [ "$CASE" = "non_default_branch" ]; }; then
  exit 0
fi

# Build the case-specific directive. All directives end with the same
# safety clause: NO git command without the user's choice (except the
# behind_only auto-safe case).
DIRECTIVE_AUTO_BEHIND="Your local '${DEFAULT_BRANCH}' is ${BEHIND} commit(s) behind origin/${DEFAULT_BRANCH} and your working tree is clean. Run \`git pull --ff-only\` immediately, BEFORE responding to anything else, then tell the user in ONE short sentence which commits were pulled (subject lines). Do not ask the user — this case is auto-safe. After the pull, proceed with the user's request normally."

DIRECTIVE_AHEAD="Your local '${DEFAULT_BRANCH}' has ${AHEAD} unpushed commit(s) ahead of origin/${DEFAULT_BRANCH}. YOU MUST call AskUserQuestion BEFORE responding to the user, with EXACTLY these options (no rephrasing): (1) 'Push to origin/${DEFAULT_BRANCH} now, then continue' (2) 'Skip — I will push manually later'. Do not run any git command without the user's explicit choice."

DIRECTIVE_DIVERGED="Your local '${DEFAULT_BRANCH}' has diverged from origin/${DEFAULT_BRANCH} (behind=${BEHIND}, ahead=${AHEAD}). YOU MUST call AskUserQuestion BEFORE responding to the user, with EXACTLY these options (no rephrasing): (1) 'Rebase my ${AHEAD} commit(s) on top of origin/${DEFAULT_BRANCH}' (2) 'Skip — I will resolve manually'. Do not run any git command without the user's explicit choice."

DIRECTIVE_NON_DEFAULT="You are on branch '${CURRENT_BRANCH}', not the default '${DEFAULT_BRANCH}'. Local '${DEFAULT_BRANCH}' is ${BEHIND} commit(s) behind origin (working tree clean). YOU MUST call AskUserQuestion BEFORE responding to the user, with EXACTLY these options (no rephrasing): (1) 'Checkout ${DEFAULT_BRANCH}, pull --ff-only, then back to ${CURRENT_BRANCH}' (2) 'Stay on ${CURRENT_BRANCH}, do nothing'. Do not run any git command without the user's explicit choice."

DIRECTIVE_DIRTY="Your working tree has uncommitted changes on '${CURRENT_BRANCH}'. Local '${DEFAULT_BRANCH}' is ${BEHIND} commit(s) behind origin. YOU MUST call AskUserQuestion BEFORE responding to the user, with EXACTLY these options (no rephrasing): (1) 'Stash my changes including untracked (git stash --include-untracked), pull ${DEFAULT_BRANCH}, return to ${CURRENT_BRANCH} (I will pop the stash manually when ready)' (2) 'Skip — I will sync manually later'. If the user picks (1), use \`git stash --include-untracked\` — a bare \`git stash\` skips untracked files and would be a no-op on an untracked-only tree. Do not run any git command without the user's explicit choice. Never run \`git stash pop\` automatically; conflict resolution there is destructive."

case "$CASE" in
  behind_only)         DIRECTIVE="$DIRECTIVE_AUTO_BEHIND" ;;
  ahead_only)          DIRECTIVE="$DIRECTIVE_AHEAD" ;;
  diverged)            DIRECTIVE="$DIRECTIVE_DIVERGED" ;;
  non_default_branch)  DIRECTIVE="$DIRECTIVE_NON_DEFAULT" ;;
  dirty)               DIRECTIVE="$DIRECTIVE_DIRTY" ;;
esac

# Write sentinel for the Stop hook to find. Anonymised payload — no
# verbatim cwd, no verbatim branch names (sha8 instead). Default branch
# is rendered as a tiny binary 'default-is-main' marker rather than the
# literal: even 'main' vs 'master' vs 'trunk' leaks org convention.
SENTINEL_DIR="${TMPDIR:-/tmp}/vibe-auto-pull-main-$(id -u)"
mkdir -p "$SENTINEL_DIR" 2>/dev/null || true
SID_PREFIX="${SESSION_ID:0:8}"
SENTINEL="$SENTINEL_DIR/${SID_PREFIX}.json"
DIRECTIVE_FILE="$(mktemp -t vibe-autopull-dir.XXXXXX)"
TMPFILES_TO_CLEAN+=("$DIRECTIVE_FILE")
printf '%s' "$DIRECTIVE" > "$DIRECTIVE_FILE"

CWD_BASE="$(basename "$CWD")"

python3 - "$SENTINEL" "$DIRECTIVE_FILE" <<PY 2>/dev/null
import json, sys, hashlib
sentinel_path, directive_path = sys.argv[1:3]
directive = open(directive_path, "r", encoding="utf-8", errors="replace").read()
payload = {
    "session_id_prefix": "${SID_PREFIX}",
    "cwd_basename": "${CWD_BASE}",
    "default_branch_is_main": ${DEFAULT_BRANCH@Q} == "main",
    "current_branch_sha8": hashlib.sha256("${CURRENT_BRANCH}".encode("utf-8")).hexdigest()[:8],
    "on_default": "${CURRENT_BRANCH}" == "${DEFAULT_BRANCH}",
    "behind": int("${BEHIND}") if "${BEHIND}".isdigit() else -1,
    "ahead": int("${AHEAD}") if "${AHEAD}".isdigit() else -1,
    "dirty": "${DIRTY}" == "yes",
    "case": "${CASE}",
    "directive_sha8": hashlib.sha256(directive.encode("utf-8")).hexdigest()[:8],
    "recorded": False,
}
open(sentinel_path, "w").write(json.dumps(payload))
PY

# Emit JSON additionalContext for the model.
python3 - "$DIRECTIVE_FILE" <<PY 2>/dev/null
import json, sys
directive = open(sys.argv[1], "r", encoding="utf-8", errors="replace").read()
ctx_lines = [
    "[vibe-next auto-pull-main] Git state at session start:",
    f"- case: ${CASE}",
    f"- on default branch: " + ("yes" if "${CURRENT_BRANCH}" == "${DEFAULT_BRANCH}" else "no"),
    f"- working tree dirty: ${DIRTY}",
    f"- behind origin/${DEFAULT_BRANCH}: ${BEHIND}",
    f"- ahead origin/${DEFAULT_BRANCH}: ${AHEAD}",
    "",
    "DIRECTIVE:",
    directive,
]
out = {
    "hookSpecificOutput": {
        "hookEventName": "SessionStart",
        "additionalContext": "\n".join(ctx_lines),
    }
}
print(json.dumps(out))
PY

exit 0
