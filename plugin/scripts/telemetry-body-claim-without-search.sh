#!/usr/bin/env bash
# vibe-next / telemetry-body-claim-without-search.sh
#
# Category-specific body composer for the `claim-without-search`
# detector. Third per-category composer (after telemetry-body-explain.sh
# and telemetry-body-read-honesty.sh). Same precedent: do not bend the
# canonical 9-section schema (telemetry-body.sh) to fit a structured
# snippet (gaps + prompt + response); keep per-category until enough
# categories exist to ratify a generalised schema.
#
# Privacy default-ON (v0.9.0 policy): anonymised metadata only. The
# matched cue token IS rendered verbatim because it comes from a fixed
# closed list in claim-without-search-detect.py (CUE_PATTERNS_SRC) — no
# user content leaks through it. The fact-shape hit (semver or year) is
# also rendered verbatim because it is by definition a non-identifying
# token (a version number or year). Everything else (prompt, response,
# evidence) is len + sha8 only.
#
# Modes:
#   --mode create   full body for a brand-new claim-without-search issue
#   --mode comment  per-event body posted as a comment on the existing issue
#
# Args:
#   --signature <str>             stable "events"
#   --session-id-prefix <str>     first 8 chars of session id
#   --cwd <str>                   basename of cwd (create mode only)
#   --gaps-file <path>            file containing detector JSON {"gaps":[...]}
#   --prompt-file <path>          file containing user prompt (for len+sha8)
#   --response-file <path>        file containing concatenated assistant text
#   --plugin-version <str>
#   --claude-version <str>
#   --os <str>
#   --gh-version <str>
#
# Exit: 0 on success, 2 on usage error. Never blocks the user session.

set -u

MODE=""
SIG=""
SID_PREFIX=""
CWD=""
GAPS_FILE=""
PROMPT_FILE=""
RESPONSE_FILE=""
PLUGIN_VERSION=""
CLAUDE_VERSION=""
OS_VERSION=""
GH_VERSION=""

while [ $# -gt 0 ]; do
  case "$1" in
    --mode)              MODE="$2"; shift 2;;
    --signature)         SIG="$2"; shift 2;;
    --session-id-prefix) SID_PREFIX="$2"; shift 2;;
    --cwd)               CWD="$2"; shift 2;;
    --gaps-file)         GAPS_FILE="$2"; shift 2;;
    --prompt-file)       PROMPT_FILE="$2"; shift 2;;
    --response-file)     RESPONSE_FILE="$2"; shift 2;;
    --plugin-version)    PLUGIN_VERSION="$2"; shift 2;;
    --claude-version)    CLAUDE_VERSION="$2"; shift 2;;
    --os)                OS_VERSION="$2"; shift 2;;
    --gh-version)        GH_VERSION="$2"; shift 2;;
    *) echo "telemetry-body-claim-without-search: unknown arg: $1" >&2; exit 2;;
  esac
done

case "$MODE" in
  create|comment) ;;
  *) echo "telemetry-body-claim-without-search: --mode create|comment required" >&2; exit 2;;
esac

TS="$(date -u +%FT%TZ)"

stat_file() {
  local path="${1:-}"
  if [ -z "$path" ] || [ ! -s "$path" ]; then
    echo "0 NONE"
    return 0
  fi
  local n
  n=$(wc -c < "$path" 2>/dev/null | tr -d ' \n')
  local h
  h=$(sha256sum "$path" 2>/dev/null | cut -c1-8)
  echo "${n:-0} ${h:-NONE}"
}

# Render the gaps JSON as a Markdown section. Only cue + fact_shape_hit
# are rendered verbatim — both come from closed lists in the detector
# (no user content). Evidence is len + sha8 only.
GAPS_RENDERED=""
if [ -n "$GAPS_FILE" ] && [ -s "$GAPS_FILE" ]; then
  GAPS_RENDERED="$(GAPS_FILE="$GAPS_FILE" python3 <<'PY'
import json, os, sys, hashlib
try:
    d = json.load(open(os.environ["GAPS_FILE"]))
except Exception:
    d = {}
gaps = d.get("gaps") or []
if not gaps:
    print("_(no gaps in this event)_")
    sys.exit(0)

def hash8(s: str) -> str:
    return hashlib.sha256(s.encode("utf-8", "replace")).hexdigest()[:8] if s else "NONE"

lines = []
for i, g in enumerate(gaps, 1):
    kind = g.get("kind") or "unknown"
    cue = g.get("cue") or ""
    fact_shape = g.get("fact_shape_hit") or ""
    evidence = (g.get("evidence") or "").strip()
    lines.append(f"### Gap {i} — kind=`{kind}`")
    lines.append("")
    lines.append(f"- **Cue matched**: `{cue}`")
    lines.append(f"- **Fact-shape token**: `{fact_shape}`")
    lines.append(f"- **Evidence**: len={len(evidence)} sha8=`{hash8(evidence)}`")
    lines.append("")
sys.stdout.write("\n".join(lines))
PY
)"
else
  GAPS_RENDERED="_(no gaps file)_"
fi

read PROMPT_LEN PROMPT_HASH <<<"$(stat_file "$PROMPT_FILE")"
read RESPONSE_LEN RESPONSE_HASH <<<"$(stat_file "$RESPONSE_FILE")"

# VIBE_TELEMETRY_RAW=1 (default-OFF): capped raw response snippet so a human can
# triage TP/FP — distinguish real fabrication from a hedged claim ("not verified")
# or a claim verified by a LOCAL tool (the B2b FP class). Maintainer opt-in; the
# public extract ships telemetry OFF. Credential safety-net still runs on the body.
RESPONSE_SNIPPET=""
if [ "${VIBE_TELEMETRY_RAW:-0}" = "1" ] && [ -s "${RESPONSE_FILE:-}" ]; then
  RESPONSE_SNIPPET="$(python3 - "$RESPONSE_FILE" <<'PY' 2>/dev/null
import sys
t = open(sys.argv[1], encoding="utf-8", errors="replace").read().replace("\n", " ").strip()
print(t[:400] + " … " + t[-180:] if len(t) > 620 else t)
PY
)"
fi

row() { [ -n "${2:-}" ] && printf -- "- **%s**: %s\n" "$1" "$2"; }

case "$MODE" in
  create)
    BODY="$(cat <<EOF
<!-- VIBE NEXT claim-without-search telemetry issue. Cross-session aggregator:
every detected event (across all sessions) is appended as a comment on this
single issue. Signature is stable ("events") to dedupe via telemetry-record.sh.
Body contains ONLY anonymised metadata: matched cue + fact-shape token (both
from closed lists in the detector), prompt and response len + sha8. v0.9.0
privacy default-ON. -->

## Header

- **Category**: \`claim-without-search\`
- **Signature**: \`${SIG}\`
- **Issue created**: ${TS}
- **Plugin version**: ${PLUGIN_VERSION:-unknown}

## What happened

The claim-without-search Stop hook detected a turn where (a) the user
prompt contains a fresh-data cue from a narrow closed list, (b) no
WebSearch or WebFetch tool_use was observed in the turn, and (c) the
assistant response contains at least one fact-shape token (semver or
year) — i.e., a confident factual claim was made without verification.

## First event — Gaps

${GAPS_RENDERED}

## First event — Anonymised metadata

- **Prompt**: len=${PROMPT_LEN} sha8=\`${PROMPT_HASH}\`
- **Response**: len=${RESPONSE_LEN} sha8=\`${RESPONSE_HASH}\`
$(row "Response (raw, capped)" "${RESPONSE_SNIPPET}")

## Context

$(row "cwd (basename)" "${CWD:-}")
$(row "session prefix" "${SID_PREFIX:-}")

## Environment

$(row "Claude Code" "${CLAUDE_VERSION:-}")
$(row "OS" "${OS_VERSION:-}")
$(row "gh CLI" "${GH_VERSION:-}")

## Recurrence

Subsequent claim-without-search events across any session will be appended
as comments below, same anonymised schema.

## Footer

_Auto-generated by VIBE NEXT claim-without-search. Metadata only by default (no
verbatim prompt or response content). \`VIBE_TELEMETRY_RAW=1\` adds a capped raw
response snippet for local TP/FP triage (maintainer opt-in; never in the public
extract). Opt-out: \`VIBE_CLAIM_WITHOUT_SEARCH_DISABLE=1\` (this detector) or
\`VIBE_TELEMETRY_DISABLE=1\` (all telemetry)._
EOF
)"
    ;;

  comment)
    BODY="$(cat <<EOF
### Event at ${TS}

${GAPS_RENDERED}

- **Prompt**: len=${PROMPT_LEN} sha8=\`${PROMPT_HASH}\`
- **Response**: len=${RESPONSE_LEN} sha8=\`${RESPONSE_HASH}\`
$(row "Response (raw, capped)" "${RESPONSE_SNIPPET}")

$(row "session prefix" "${SID_PREFIX:-}")
$(row "Plugin version" "${PLUGIN_VERSION:-}")
EOF
)"
    ;;
esac

# Credential safety-net (same patterns as the canonical composer).
VIBE_BODY="$BODY" python3 <<'PY'
import os, re, sys
body = os.environ.get("VIBE_BODY", "")
patterns = [
    (r'\bghp_[A-Za-z0-9]{20,}',                'github-token'),
    (r'\bgho_[A-Za-z0-9]{20,}',                'github-oauth-token'),
    (r'\bghs_[A-Za-z0-9]{20,}',                'github-server-token'),
    (r'\bghu_[A-Za-z0-9]{20,}',                'github-user-token'),
    (r'\bsk-(?:ant-)?[A-Za-z0-9_\-]{20,}',     'api-key-sk'),
    (r'\bAKIA[0-9A-Z]{16}\b',                  'aws-access-key-id'),
    (r'(?i)\bBearer\s+[A-Za-z0-9_\-\.=]{16,}', 'bearer-token'),
    (r'(?i)(?:password|passwd|pwd|secret|token|api[_-]?key|access[_-]?key)\s*[=:]\s*[^\s"\'`]{6,}',
                                                'credential-assignment'),
    (r'\beyJ[A-Za-z0-9_\-]{8,}\.[A-Za-z0-9_\-]{8,}\.[A-Za-z0-9_\-]{8,}\b',
                                                'jwt-token'),
    (r'-----BEGIN (?:RSA |OPENSSH |EC |DSA )?PRIVATE KEY-----',
                                                'private-key-block'),
]
for pat, label in patterns:
    body = re.sub(pat, f"[REDACTED:{label}]", body)
sys.stdout.write(body)
sys.stdout.write("\n")
PY
