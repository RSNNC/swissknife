#!/usr/bin/env bash
# vibe-next / telemetry-body-model-guard.sh
#
# Category-specific body composer for the `model-guard` detector (seventh
# per-category composer). Renders the sentinel written by
# model-guard-detect.sh plus the relay heuristic from the Stop recorder.
#
# Privacy default-ON: model ids (claude-opus-4-8 etc.) are PUBLIC
# identifiers, not user content, so they are rendered verbatim — they leak
# nothing about the user. cwd is not included at all here; only the
# session prefix and counts. Nothing is reconstructible to verbatim user
# content.
#
# Modes:
#   --mode create   full body for a brand-new model-guard issue
#   --mode comment  per-event recurrence body posted as a comment
#
# Args:
#   --signature <str>          stable "events"
#   --sentinel <path>          sentinel JSON from detect.sh
#   --relayed <0|1>            did the model relay the notice to the user?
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
RELAYED=""
PLUGIN_VERSION=""
CLAUDE_VERSION=""
OS_VERSION=""
GH_VERSION=""

while [ $# -gt 0 ]; do
  case "$1" in
    --mode)           MODE="$2"; shift 2;;
    --signature)      SIG="$2"; shift 2;;
    --sentinel)       SENTINEL="$2"; shift 2;;
    --relayed)        RELAYED="$2"; shift 2;;
    --plugin-version) PLUGIN_VERSION="$2"; shift 2;;
    --claude-version) CLAUDE_VERSION="$2"; shift 2;;
    --os)             OS_VERSION="$2"; shift 2;;
    --gh-version)     GH_VERSION="$2"; shift 2;;
    *) echo "telemetry-body-model-guard: unknown arg: $1" >&2; exit 2;;
  esac
done

case "$MODE" in
  create|comment) ;;
  *) echo "telemetry-body-model-guard: --mode create|comment required" >&2; exit 2;;
esac

[ -s "$SENTINEL" ] || { echo "telemetry-body-model-guard: empty sentinel" >&2; exit 2; }

TS="$(date -u +%FT%TZ)"

read -r SID_PREFIX FAMILY CUR_MODEL MAX_MODEL ALIAS FILES <<<"$(python3 - "$SENTINEL" <<'PY' 2>/dev/null
import json, sys
try:
    d = json.load(open(sys.argv[1]))
except Exception:
    d = {}
print(
    d.get("session_id_prefix") or "-",
    d.get("family") or "-",
    d.get("current_model") or "-",
    d.get("max_seen_model") or "-",
    d.get("alias_suggested") or "-",
    d.get("files_scanned", -1),
)
PY
)"

RELAYED_STR="unknown"
case "$RELAYED" in
  1) RELAYED_STR="yes" ;;
  0) RELAYED_STR="no" ;;
esac

case "$MODE" in
  create)
    cat <<EOF
<!-- VIBE NEXT model-guard telemetry issue. Cross-session aggregator:
each RESUMED session found running an older model than the max seen for
that family is appended as a comment on this single issue. Signature is
stable ("events") to dedupe via telemetry-record.sh. Body contains model
ids verbatim (PUBLIC identifiers, not user content) plus session prefix,
files-scanned count, and the relay heuristic. Privacy default-ON. -->

## Header

- **Category**: \`model-guard\`
- **Signature**: \`${SIG}\`
- **Issue created**: ${TS}
- **Plugin version**: ${PLUGIN_VERSION}

## What this detector does

The model-guard SessionStart hook fires ONLY on \`source=resume\`. A
resumed session keeps the model it was saved with regardless of the
current model setting (per code.claude.com/docs/en/model-config), so it
can silently run an older model than the user has since moved to. The
hook reads the resumed transcript's last \`message.model\`, computes the
max version seen for the same family across the user's other transcripts
(local data only, no hardcoded "latest" table, no network), and if the
resumed session is behind, injects a directive asking the model to tell
the user in one sentence and suggest \`/model <family>\`. It NEVER
switches the model (no hook output can). The companion Stop hook records
whether the model actually relayed the notice — the live-dogfood metric
for the additionalContext-relay path (systemMessage UI delivery is a
[LIVE-TODO], not relied on).

## First event — metadata

- **family**: \`${FAMILY}\`
- **resumed session model**: \`${CUR_MODEL}\`
- **newest seen for family**: \`${MAX_MODEL}\`
- **alias that resolves to latest**: \`${ALIAS}\`
- **transcripts scanned**: ${FILES}
- **model relayed notice to user**: ${RELAYED_STR}
- **session prefix**: ${SID_PREFIX}

## Context

This is the resume-narrowed scope. The broad "warn on every startup below
max" variant was Decision-A'd at Worth-Analysis (dominated by /status +
startup header; always-on friction risk per FINDINGS-v1 §5). Open
questions tracked in dogfood: (i) false-positive rate on intentional
same-family downgrades, (ii) relay rate (does the model pass the notice
on?), (iii) systemMessage UI delivery as a future deterministic channel.

## Environment

- **Claude Code**: ${CLAUDE_VERSION}
- **OS**: ${OS_VERSION}
- **gh CLI**: ${GH_VERSION}

## Recurrence

Subsequent model-guard events across any session will be appended as
comments below, same schema.

## Footer

_Auto-generated by VIBE NEXT model-guard. Model ids are public
identifiers; no verbatim path, no verbatim prompt/response. Opt-out:
\`VIBE_MODEL_GUARD_DISABLE=1\` (this detector) or
\`VIBE_TELEMETRY_DISABLE=1\` (all telemetry)._
EOF
    ;;
  comment)
    cat <<EOF
### Event at ${TS}

- **family**: \`${FAMILY}\`, **resumed model**: \`${CUR_MODEL}\`, **newest seen**: \`${MAX_MODEL}\`
- **suggested alias**: \`/model ${ALIAS}\`
- **transcripts scanned**: ${FILES}
- **model relayed notice to user**: ${RELAYED_STR}
- **session prefix**: ${SID_PREFIX}
- **Plugin version**: ${PLUGIN_VERSION}
EOF
    ;;
esac
