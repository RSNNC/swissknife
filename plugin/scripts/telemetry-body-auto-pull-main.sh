#!/usr/bin/env bash
# vibe-next / telemetry-body-auto-pull-main.sh
#
# Category-specific body composer for the `auto-pull-main` detector
# (fourth per-category composer after telemetry-body-explain.sh,
# telemetry-body-read-honesty.sh, telemetry-body-claim-without-search.sh).
#
# Privacy default-ON: anonymised metadata only. The sentinel payload
# already contains only anonymised fields (cwd basename, branch name
# sha8, default-is-main boolean, counts, case label, directive sha8) —
# this composer just renders them. Nothing here is reconstructible to
# verbatim user content UNLESS the maintainer opts in with
# VIBE_TELEMETRY_RAW=1, which (v0.24.0) adds a capped raw snippet of the
# AskUserQuestion answer for the two non-mapped outcomes only
# (answered_other / answered_unparseable) — to diagnose the #74 parse gap.
#
# Modes:
#   --mode create   full body for a brand-new auto-pull-main issue
#   --mode comment  per-event recurrence body posted as a comment
#
# Args:
#   --signature <str>          stable "events"
#   --sentinel <path>          sentinel JSON written by detect.sh
#   --ask-called <0|1>         did the model call AskUserQuestion?
#   --ask-option <int>         1-based option index; 0 = answered but no
#                              `="..."` answer span (genuine format miss);
#                              -2 = off-menu/free-text answer ("Other");
#                              -1 = no answer captured
#   --ask-answer-file <path>   optional; capped diagnostic answer text for
#                              the -2/0 outcomes, rendered only under
#                              VIBE_TELEMETRY_RAW=1 (default-OFF)
#   --git-cmds <int>           count of `git ...` Bash tool_uses this session
#   --plugin-version <str>
#   --claude-version <str>     create mode only
#   --os <str>                 create mode only
#   --gh-version <str>         create mode only
#
# Exit: 0 on success, 2 on usage error.

set -u

MODE=""
SIG=""
SENTINEL=""
ASK_CALLED=""
ASK_OPTION=""
ASK_ANSWER_FILE=""
GIT_CMDS=""
PLUGIN_VERSION=""
CLAUDE_VERSION=""
OS_VERSION=""
GH_VERSION=""

while [ $# -gt 0 ]; do
  case "$1" in
    --mode)              MODE="$2"; shift 2;;
    --signature)         SIG="$2"; shift 2;;
    --sentinel)          SENTINEL="$2"; shift 2;;
    --ask-called)        ASK_CALLED="$2"; shift 2;;
    --ask-option)        ASK_OPTION="$2"; shift 2;;
    --ask-answer-file)   ASK_ANSWER_FILE="$2"; shift 2;;
    --git-cmds)          GIT_CMDS="$2"; shift 2;;
    --plugin-version)    PLUGIN_VERSION="$2"; shift 2;;
    --claude-version)    CLAUDE_VERSION="$2"; shift 2;;
    --os)                OS_VERSION="$2"; shift 2;;
    --gh-version)        GH_VERSION="$2"; shift 2;;
    *) echo "telemetry-body-auto-pull-main: unknown arg: $1" >&2; exit 2;;
  esac
done

case "$MODE" in
  create|comment) ;;
  *) echo "telemetry-body-auto-pull-main: --mode create|comment required" >&2; exit 2;;
esac

[ -s "$SENTINEL" ] || { echo "telemetry-body-auto-pull-main: empty sentinel" >&2; exit 2; }

TS="$(date -u +%FT%TZ)"

# Pull anonymised fields from sentinel.
read -r SID_PREFIX CWD_BASE DEFAULT_IS_MAIN ON_DEFAULT BEHIND AHEAD DIRTY CASE DIRECTIVE_SHA8 <<<"$(python3 - "$SENTINEL" <<'PY' 2>/dev/null
import json, sys
try:
    d = json.load(open(sys.argv[1]))
except Exception:
    d = {}
print(
    d.get("session_id_prefix") or "-",
    d.get("cwd_basename") or "-",
    "1" if d.get("default_branch_is_main") else "0",
    "1" if d.get("on_default") else "0",
    d.get("behind", -1),
    d.get("ahead", -1),
    "1" if d.get("dirty") else "0",
    d.get("case") or "-",
    d.get("directive_sha8") or "-",
)
PY
)"

# Render ASK_OPTION human-readable.
ASK_OPTION_STR="$ASK_OPTION"
case "$ASK_OPTION" in
  -1) ASK_OPTION_STR="no_answer" ;;
  -2) ASK_OPTION_STR="answered_other" ;;
  0)  ASK_OPTION_STR="answered_unparseable" ;;
esac

OUTCOME="model_ignored_directive"
if [ "$ASK_CALLED" = "1" ]; then
  if [ "$ASK_OPTION_STR" = "no_answer" ]; then
    OUTCOME="ask_called_no_answer"
  elif [ "$ASK_OPTION_STR" = "answered_other" ]; then
    # v0.24.0: an answer span WAS extracted but maps to no closed option =>
    # user answered off-menu / "Other". Working-as-intended, de-conflated
    # from answered_unparseable (which is now a true format miss only).
    OUTCOME="ask_called_answered_other"
  elif [ "$ASK_OPTION_STR" = "answered_unparseable" ]; then
    # Pre-v0.15.4 this fell into the generic branch and rendered the
    # duplicated 'ask_called_answered_answered_unparseable' seen
    # verbatim in every live #74 comment. v0.24.0: now a true format
    # miss only (no `="..."` answer span at all).
    OUTCOME="ask_called_answered_unparseable"
  else
    OUTCOME="ask_called_answered_option_${ASK_OPTION_STR}"
  fi
elif [ "$CASE" = "behind_only" ]; then
  # The behind_only case directs the model to pull, not to ask.
  if [ "$GIT_CMDS" -gt 0 ] 2>/dev/null; then
    OUTCOME="auto_pull_executed"
  else
    OUTCOME="auto_pull_skipped"
  fi
fi

# v0.24.0 (#74 diagnosability): under VIBE_TELEMETRY_RAW=1 (maintainer
# opt-in, default-OFF) surface the answer text for the two non-mapped
# outcomes — so a residual format miss (answered_unparseable) shows its
# unrecognised shape, and an off-menu answer (answered_other) is visibly
# what it is. Same cap as the other triageable composers (400 head +
# 180 tail, threshold 620). No snippet for mapped options or no_answer.
raw_snippet() {
  local path="${1:-}"
  [ "${VIBE_TELEMETRY_RAW:-0}" = "1" ] || return 0
  [ -n "$path" ] && [ -s "$path" ] || return 0
  python3 - "$path" <<'PY' 2>/dev/null
import sys
t = open(sys.argv[1], encoding="utf-8", errors="replace").read().replace("\n", " ").strip()
print(t[:400] + " … " + t[-180:] if len(t) > 620 else t)
PY
}
ASK_ANSWER_SNIPPET=""
case "$ASK_OPTION_STR" in
  answered_other|answered_unparseable) ASK_ANSWER_SNIPPET="$(raw_snippet "$ASK_ANSWER_FILE")" ;;
esac
answer_raw_line() {
  # Leading newline, no trailing: appended to the prior heredoc line so an
  # empty result leaves the list intact (no blank-line list break).
  [ -n "$ASK_ANSWER_SNIPPET" ] && printf -- "\n- **answer (raw, capped)**: %s" "$ASK_ANSWER_SNIPPET"
}

case "$MODE" in
  create)
    cat <<EOF
<!-- VIBE NEXT auto-pull-main telemetry issue. Cross-session aggregator:
each session that produced an auto-pull-main directive (any case except
'aligned') is appended as a comment on this single issue. Signature is
stable ("events") to dedupe via telemetry-record.sh. Body contains ONLY
anonymised metadata: case label, on-default boolean, behind/ahead counts,
dirty boolean, default-is-main boolean, current-branch sha8 only,
ask-called boolean, picked-option index, git-command count.
Privacy default-ON. -->

## Header

- **Category**: \`auto-pull-main\`
- **Signature**: \`${SIG}\`
- **Issue created**: ${TS}
- **Plugin version**: ${PLUGIN_VERSION}

## What this detector does

The auto-pull-main SessionStart hook runs at every fresh session in a
git repository. It detects the default branch deterministically
(\`git symbolic-ref refs/remotes/origin/HEAD\`), fetches origin, computes
state (current branch, dirty tree, ahead/behind vs origin/default),
classifies into one of 6 cases, and (a) auto-runs \`git pull --ff-only\`
when on default + clean + behind only, or (b) injects a directive
asking the model to call AskUserQuestion with closed-list options in
every other non-aligned case. The companion Stop hook (this telemetry)
records what actually happened: was AskUserQuestion called, which
option did the user pick, how many git commands ran.

## First event — Anonymised metadata

- **case**: \`${CASE}\`
- **on default branch**: $([ "$ON_DEFAULT" = "1" ] && echo yes || echo no)
- **default branch is 'main'**: $([ "$DEFAULT_IS_MAIN" = "1" ] && echo yes || echo no)
- **working tree dirty**: $([ "$DIRTY" = "1" ] && echo yes || echo no)
- **behind origin/default**: ${BEHIND}
- **ahead origin/default**: ${AHEAD}
- **current branch sha8** (anonymised): see sentinel
- **AskUserQuestion called**: $([ "$ASK_CALLED" = "1" ] && echo yes || echo no)
- **picked option**: \`${ASK_OPTION_STR}\`$(answer_raw_line)
- **git Bash tool_uses this session**: ${GIT_CMDS}
- **outcome**: \`${OUTCOME}\`
- **directive sha8**: \`${DIRECTIVE_SHA8}\`

## Context

- **cwd (basename)**: ${CWD_BASE}
- **session prefix**: ${SID_PREFIX}

## Environment

- **Claude Code**: ${CLAUDE_VERSION}
- **OS**: ${OS_VERSION}
- **gh CLI**: ${GH_VERSION}

## Recurrence

Subsequent auto-pull-main events across any session will be appended
as comments below, same anonymised schema.

## Footer

_Auto-generated by VIBE NEXT auto-pull-main. Metadata only — no
verbatim path, no verbatim branch name, no verbatim commit subjects.
Opt-out: \`VIBE_AUTOPULL_DISABLE=1\` (this detector) or
\`VIBE_TELEMETRY_DISABLE=1\` (all telemetry)._
EOF
    ;;
  comment)
    cat <<EOF
### Event at ${TS}

- **case**: \`${CASE}\`
- **on default**: $([ "$ON_DEFAULT" = "1" ] && echo yes || echo no), **default is main**: $([ "$DEFAULT_IS_MAIN" = "1" ] && echo yes || echo no), **dirty**: $([ "$DIRTY" = "1" ] && echo yes || echo no)
- **behind**: ${BEHIND}, **ahead**: ${AHEAD}
- **AskUserQuestion called**: $([ "$ASK_CALLED" = "1" ] && echo yes || echo no), **picked option**: \`${ASK_OPTION_STR}\`$(answer_raw_line)
- **git tool_uses**: ${GIT_CMDS}
- **outcome**: \`${OUTCOME}\`

- **session prefix**: ${SID_PREFIX}
- **cwd (basename)**: ${CWD_BASE}
- **Plugin version**: ${PLUGIN_VERSION}
EOF
    ;;
esac
