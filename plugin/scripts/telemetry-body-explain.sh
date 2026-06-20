#!/usr/bin/env bash
# vibe-next / telemetry-body-explain.sh
#
# Category-specific body composer for the `explanation-gate` detector.
# Lives alongside the canonical 9-section composer (telemetry-body.sh) without
# modifying it: the canonical schema has a single snippet field, but this
# detector has three distinct snippets (user prompt, injected guidance, model
# response). Decided 2026-05-21: do not touch the canonical schema for the
# first detector; if more categories need multi-snippet bodies later, ratify
# whether to extend the canonical or keep category-specific composers.
#
# Modes:
#   --mode create   full body for a brand-new session-issue
#   --mode comment  per-turn body posted as a comment on the same session-issue
#   --kind <anomaly|complied>  check-rate outcome (v0.23.0, B). Default anomaly.
#                   complied = lightweight denominator event: no raw snippet,
#                   even under VIBE_TELEMETRY_RAW=1 (we only need the count).
#
# Snippets are read from files (not args) to keep them out of the shell
# command line — they can be long, multi-line, and contain arbitrary chars.
#
# Args:
#   --signature <str>             session:<prefix>
#   --session-id-prefix <str>     first 8 chars of session id
#   --cwd <str>                   basename of cwd (create mode only, optional)
#   --prompt-file <path>          file containing user prompt
#   --injected-file <path>        file containing injected template (optional)
#   --response-file <path>        file containing last_assistant_message
#   --plugin-version <str>        plugin version string
#   --claude-version <str>        claude --version output
#   --os <str>                    uname -srm
#   --gh-version <str>            gh --version first line
#
# Sanitization safety-net: same credential-shape regex as telemetry-body.sh
# (kept duplicated to avoid coupling — small, stable list).
#
# Exit: 0 on success, 2 on usage error. Never blocks the user session.

set -u

MODE=""
SIG=""
SID_PREFIX=""
CWD=""
PROMPT_FILE=""
INJECTED_FILE=""
RESPONSE_FILE=""
PLUGIN_VERSION=""
CLAUDE_VERSION=""
OS_VERSION=""
GH_VERSION=""
KIND="anomaly"

while [ $# -gt 0 ]; do
  case "$1" in
    --mode)              MODE="$2"; shift 2;;
    --kind)              KIND="$2"; shift 2;;
    --signature)         SIG="$2"; shift 2;;
    --session-id-prefix) SID_PREFIX="$2"; shift 2;;
    --cwd)               CWD="$2"; shift 2;;
    --prompt-file)       PROMPT_FILE="$2"; shift 2;;
    --injected-file)     INJECTED_FILE="$2"; shift 2;;
    --response-file)     RESPONSE_FILE="$2"; shift 2;;
    --plugin-version)    PLUGIN_VERSION="$2"; shift 2;;
    --claude-version)    CLAUDE_VERSION="$2"; shift 2;;
    --os)                OS_VERSION="$2"; shift 2;;
    --gh-version)        GH_VERSION="$2"; shift 2;;
    *) echo "telemetry-body-explain: unknown arg: $1" >&2; exit 2;;
  esac
done

case "$MODE" in
  create|comment) ;;
  *) echo "telemetry-body-explain: --mode create|comment required" >&2; exit 2;;
esac

TS="$(date -u +%FT%TZ)"

# Helper: emit content of a file as a fenced block, with triple-backtick escape.
fence_file() {
  local path="${1:-}"
  local label="${2:-snippet}"
  if [ -z "$path" ] || [ ! -s "$path" ]; then
    printf '_(no %s)_\n' "$label"
    return 0
  fi
  # Replace any literal ``` in content with a safe variant to keep fences clean.
  local content
  content="$(sed 's/```/`​`​`/g' "$path")"
  printf '```\n%s\n```\n' "$content"
}

row() { [ -n "${2:-}" ] && printf -- "- **%s**: %s\n" "$1" "$2"; }

# v0.9.0 privacy default-ON: replace verbatim prompt/response with
# anonymised metadata. The previous design fenced full prompt + full
# response in code blocks on a PUBLIC repo, leaking arbitrary user
# content for every fired turn. Davide 2026-05-22: kill verbatim,
# keep what's needed to diagnose (length, hash for dedup, prompt
# shape, response template-marker count). Hash truncated to 8 hex —
# enough for dedup, not enough to bruteforce content of any
# reasonable prompt. Original content stays on the user's machine
# (transcript_path JSONL) for local debugging.

# fence_file is retained but unused in the new path; left in for
# future composers that may need it.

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

# Shape probe of the user prompt: length bucket + interrogative flag,
# nothing else. No content, no first-N-chars.
prompt_shape() {
  local path="${1:-}"
  if [ -z "$path" ] || [ ! -s "$path" ]; then
    echo "len=0 interrog=no"
    return 0
  fi
  local n
  n=$(wc -c < "$path" 2>/dev/null | tr -d ' \n')
  local bucket
  if   [ "${n:-0}" -lt 30 ];   then bucket="<30 (short/operational)"
  elif [ "${n:-0}" -lt 100 ];  then bucket="30-100"
  elif [ "${n:-0}" -lt 500 ];  then bucket="100-500"
  elif [ "${n:-0}" -lt 2000 ]; then bucket="500-2000"
  else                              bucket=">=2000"
  fi
  # v0.9.2: use Python with same regex as the classifier
  # (explanation-gate-record.sh:243-248) instead of grep. The previous
  # grep call was locale-dependent: under POSIX/C locale + GNU grep,
  # `\bperch[éè]\b` fails to match "perché" because `é` is treated as a
  # non-word byte and the trailing boundary disappears. Python `re` with
  # default Unicode awareness is consistent across hosts.
  local interrog
  interrog=$(PROMPT_PATH="$path" python3 - <<'PY' 2>/dev/null
import os, re
try:
    text = open(os.environ["PROMPT_PATH"], encoding="utf-8", errors="replace").read()
except Exception:
    print("no"); raise SystemExit
# v0.10.1: cue list aligned with the tightened classifier in
# explanation-gate-record.sh. `quanto` dropped (counting questions
# are not explanation requests). The `?` requirement and the
# imperative-prefix negative cue are NOT applied here — this is the
# raw lexical-cue probe used for issue-body diagnostics, while the
# gate itself uses the full conjunctive logic.
m = re.search(
    r"(?:\bcome\b|\bperch[éè]\b|\bcosa\b|\bquale\b|"
    r"\bdimmi\b|\bspiegami\b|\bspiega\b|\bhow\b|\bwhy\b|\bwhat\b|"
    r"\bwhich\b|\btell me\b|\bexplain\b)",
    text, re.IGNORECASE,
)
print("yes" if m else "no")
PY
)
  echo "len=${n} bucket=${bucket} interrog=${interrog:-no}"
}

# Count template markers in the response. Zero markers = anomaly
# (definition matches explanation-gate-record.sh v0.8.0 gate).
response_marker_count() {
  local path="${1:-}"
  if [ -z "$path" ] || [ ! -s "$path" ]; then
    echo "0"
    return 0
  fi
  # v0.15.2: marker count delegated to the shared module
  # explanation-gate-classify.py — single source of truth with the anomaly
  # gate in explanation-gate-record.sh. No local marker list to drift.
  local here
  here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
  python3 "$here/explanation-gate-classify.py" markers "$path" 2>/dev/null || echo "0"
}

read PROMPT_LEN PROMPT_HASH <<<"$(stat_file "$PROMPT_FILE")"
read INJECTED_LEN INJECTED_HASH <<<"$(stat_file "$INJECTED_FILE")"
read RESPONSE_LEN RESPONSE_HASH <<<"$(stat_file "$RESPONSE_FILE")"
PROMPT_SHAPE_STR="$(prompt_shape "$PROMPT_FILE")"
TEMPLATE_MARKERS="$(response_marker_count "$RESPONSE_FILE")"

# VIBE_TELEMETRY_RAW=1 (default-OFF): capped raw snippets of the user prompt and
# the assistant response so a human can triage TP/FP. The dominant FP class for
# this detector is an interrogative prompt that was NOT actually an explanation
# request (e.g. "is telemetry working?") — only visible from the prompt text, so
# the prompt snippet is the load-bearing one. Maintainer opt-in; the public
# extract ships telemetry OFF. Credential safety-net still runs on the body below.
# Same cap as the other triageable composers (400 head + 180 tail, threshold 620).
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
PROMPT_SNIPPET="$(raw_snippet "$PROMPT_FILE")"
RESPONSE_SNIPPET="$(raw_snippet "$RESPONSE_FILE")"

# v0.23.0 (B / check-rate): a complied event is the denominator, not a triage
# target — keep it lightweight (no raw content, even under VIBE_TELEMETRY_RAW=1).
if [ "$KIND" = "complied" ]; then
  PROMPT_SNIPPET=""
  RESPONSE_SNIPPET=""
  WHAT="The explanation-gate Stop hook detected an explanation-request turn where the assistant response DID apply the 5-part template (>=2 markers). Recorded as the check-rate denominator (v0.23.0, B), not an anomaly."
else
  WHAT="The explanation-gate Stop hook detected a turn where the user prompt was plausibly a request for explanation (length + interrogative cue) but the assistant response contained fewer than 2 markers of the 5-part template."
fi

case "$MODE" in
  create)
    BODY="$(cat <<EOF
<!-- VIBE NEXT explanation-gate telemetry issue. Cross-session aggregator:
each anomalous turn (template not applied on an explanation prompt) is
appended as a comment on this single issue. Signature is stable ("events")
to dedupe via telemetry-record.sh. Body contains anonymised metadata by default
(lengths, sha8 hashes, prompt shape, template-marker count) — no verbatim
content unless VIBE_TELEMETRY_RAW=1 (maintainer opt-in) adds capped prompt+
response snippets for local TP/FP triage. v0.9.0 privacy default-ON. -->

## Header

- **Category**: \`explanation-gate\`
- **Signature**: \`${SIG}\`
- **Issue created**: ${TS}
- **Plugin version**: ${PLUGIN_VERSION:-unknown}

## What happened

${WHAT}
Telemetry records anonymised metadata only (v0.23.0: BOTH \`anomaly\` and
\`complied\` outcomes are recorded so the base rate has a denominator).

## First event — Anonymised metadata

- **kind**: \`${KIND}\`
- **Prompt**: $(printf '%s' "$PROMPT_SHAPE_STR")
- **Prompt sha8**: \`${PROMPT_HASH}\`
- **Injected guidance**: len=${INJECTED_LEN} sha8=\`${INJECTED_HASH}\`
- **Response**: len=${RESPONSE_LEN} sha8=\`${RESPONSE_HASH}\` template_markers=${TEMPLATE_MARKERS}
$(row "Prompt (raw, capped)" "${PROMPT_SNIPPET}")
$(row "Response (raw, capped)" "${RESPONSE_SNIPPET}")

## Context

$(row "cwd (basename)" "${CWD:-}")
$(row "session prefix" "${SID_PREFIX:-}")

## Environment

$(row "Claude Code" "${CLAUDE_VERSION:-}")
$(row "OS" "${OS_VERSION:-}")
$(row "gh CLI" "${GH_VERSION:-}")

## Recurrence

Subsequent anomalous turns across any session will be appended as comments
below, same anonymised schema.

## Footer

_Auto-generated by VIBE NEXT explanation-gate. Metadata only by default (no
verbatim content). \`VIBE_TELEMETRY_RAW=1\` adds capped prompt+response snippets
for local TP/FP triage (maintainer opt-in; never in the public extract). Opt-out:
\`VIBE_EXPLAIN_GATE_DISABLE=1\` (this detector) or \`VIBE_TELEMETRY_DISABLE=1\`
(all telemetry)._
EOF
)"
    ;;

  comment)
    BODY="$(cat <<EOF
### Event at ${TS} — ${KIND}

- **kind**: \`${KIND}\`
- **Prompt**: $(printf '%s' "$PROMPT_SHAPE_STR")
- **Prompt sha8**: \`${PROMPT_HASH}\`
- **Response**: len=${RESPONSE_LEN} sha8=\`${RESPONSE_HASH}\` template_markers=${TEMPLATE_MARKERS}
$(row "Prompt (raw, capped)" "${PROMPT_SNIPPET}")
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
