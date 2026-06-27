#!/usr/bin/env bash
# vibe-next / telemetry-body-model-router.sh
#
# Category-specific body composer for the `model-router` category
# (eighth composer). Two event kinds share the [model-router] events
# aggregator issue:
#   trigger_outcome  resolution of a Tier-A planning trigger (fields
#                    from the router sentinel): complied /
#                    complied_after_block / ignored_after_block /
#                    ignored_no_block. This is a CHECK-RATE metric —
#                    compliance is recorded too, not only failures
#                    (audit 2026-06-11: fire-only telemetry made
#                    detector silence non-diagnostic).
#   strip            the PreToolUse enforce hook removed an explicit
#                    `model` param from a planner/executor spawn.
#
# Privacy default-ON: cue labels and outcomes come from closed lists in
# the shared classifier; model ids are public identifiers; the prompt
# appears as sha8+length only; no verbatim user content.
#
# Args: --mode create|comment  --kind trigger_outcome|strip|force
#       --sentinel <path>      (trigger_outcome: router sentinel JSON)
#       --strip-info <path>    (strip/force: JSON written by enforce hook)
#       --plugin-version <str>
# Exit: 0 on success, 2 on usage error.

set -u

MODE=""; KIND=""; SENTINEL=""; STRIP_INFO=""; PLUGIN_VERSION="unknown"

while [ $# -gt 0 ]; do
  case "$1" in
    --mode)           MODE="$2"; shift 2;;
    --kind)           KIND="$2"; shift 2;;
    --sentinel)       SENTINEL="$2"; shift 2;;
    --strip-info)     STRIP_INFO="$2"; shift 2;;
    --plugin-version) PLUGIN_VERSION="$2"; shift 2;;
    *) echo "telemetry-body-model-router: unknown arg: $1" >&2; exit 2;;
  esac
done

case "$MODE" in create|comment) ;; *) echo "telemetry-body-model-router: --mode create|comment required" >&2; exit 2;; esac
case "$KIND" in trigger_outcome|strip|force) ;; *) echo "telemetry-body-model-router: --kind trigger_outcome|strip|force required" >&2; exit 2;; esac

TS="$(date -u +%FT%TZ)"

if [ "$KIND" = "trigger_outcome" ]; then
  [ -s "$SENTINEL" ] || { echo "telemetry-body-model-router: empty sentinel" >&2; exit 2; }
  read -r SID_PREFIX TIER CUE OUTCOME BLOCKED PROMPT_SHA8 PROMPT_LEN <<<"$(python3 - "$SENTINEL" <<'PY' 2>/dev/null
import json, sys
try:
    d = json.load(open(sys.argv[1]))
except Exception:
    d = {}
print(
    d.get("session_id_prefix") or "-",
    d.get("tier") or "-",
    d.get("cue") or "-",
    d.get("outcome") or "-",
    "1" if d.get("blocked") else "0",
    d.get("prompt_sha8") or "-",
    d.get("prompt_len", -1),
)
PY
)"
  EVENT_LINES="- **kind**: \`trigger_outcome\`
- **tier**: \`${TIER}\`, **cue**: \`${CUE}\`
- **outcome**: \`${OUTCOME}\`, **block fired**: $([ "$BLOCKED" = "1" ] && echo yes || echo no)
- **prompt**: sha8 \`${PROMPT_SHA8}\`, len ${PROMPT_LEN}
- **session prefix**: ${SID_PREFIX}
- **Plugin version**: ${PLUGIN_VERSION}"
else
  [ -s "$STRIP_INFO" ] || { echo "telemetry-body-model-router: empty strip-info" >&2; exit 2; }
  read -r SID_PREFIX ROLE ORIGINAL_MODEL CONTRACT_APPENDED <<<"$(python3 - "$STRIP_INFO" <<'PY' 2>/dev/null
import json, sys
try:
    d = json.load(open(sys.argv[1]))
except Exception:
    d = {}
print(
    d.get("session_id_prefix") or "-",
    d.get("role") or "-",
    d.get("original_model") or "-",
    "1" if d.get("contract_appended") else "0",
)
PY
)"
  if [ "$KIND" = "force" ]; then
    EVENT_LINES="- **kind**: \`force\`
- **subagent_type**: \`${ROLE}\`
- **forced model**: \`sonnet\` (was \`${ORIGINAL_MODEL}\`)
- **Sonnet-exec contract appended**: $([ "$CONTRACT_APPENDED" = "1" ] && echo yes || echo no)
- **session prefix**: ${SID_PREFIX}
- **Plugin version**: ${PLUGIN_VERSION}"
  else
    EVENT_LINES="- **kind**: \`strip\`
- **role**: \`${ROLE}\`
- **stripped model param**: \`${ORIGINAL_MODEL}\` (frontmatter pin governs)
- **session prefix**: ${SID_PREFIX}
- **Plugin version**: ${PLUGIN_VERSION}"
  fi
fi

case "$MODE" in
  create)
    cat <<EOF
<!-- VIBE NEXT model-router telemetry issue. Cross-session aggregator:
trigger_outcome events (Tier-A planning trigger resolutions, compliance
AND non-compliance — check-rate, not fire-only) and strip events (the
PreToolUse hook removed an explicit model param from a planner/executor
spawn). Signature stable ("events"). Anonymised metadata only: closed-
list cue/outcome labels, public model ids, prompt sha8+len. -->

## Header

- **Category**: \`model-router\`
- **Signature**: \`events\`
- **Issue created**: ${TS}
- **Plugin version**: ${PLUGIN_VERSION}

## What this detector does

The model-router routes role agents to pinned models. Pezzo 1: agents
planner (opus) / executor (sonnet) + a PreToolUse hook stripping
explicit model overrides on their spawns. Pezzo 2: a UserPromptSubmit
trigger classifies planning requests (shared module
model-router-classify.py, corpus-calibrated closed cue lists, Tier A
directive+enforcement / Tier B suggestion) and a Stop hook blocks the
turn once when a Tier-A request produced no planner spawn, then records
the resolution either way.

## First event

### Event at ${TS}

${EVENT_LINES}

## Footer

_Auto-generated by VIBE NEXT model-router. Opt-out:
\`VIBE_MODEL_ROUTER_DISABLE=1\` (router family) or
\`VIBE_TELEMETRY_DISABLE=1\` (all telemetry)._
EOF
    ;;
  comment)
    cat <<EOF
### Event at ${TS}

${EVENT_LINES}
EOF
    ;;
esac
