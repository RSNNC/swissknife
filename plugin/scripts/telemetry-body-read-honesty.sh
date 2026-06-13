#!/usr/bin/env bash
# vibe-next / telemetry-body-read-honesty.sh
#
# Category-specific body composer for the `read-honesty-gate` detector.
# Second per-category composer (after telemetry-body-explain.sh).
# Follows the same decision as the first: do not bend the canonical 9-section
# schema (telemetry-body.sh) to fit a structured snippet (the gaps JSON);
# keep per-category until enough categories exist to ratify a generalised
# schema. See telemetry-body-explain.sh header for the precedent.
#
# Modes:
#   --mode create   full body for a brand-new read-honesty-gate issue
#   --mode comment  per-event body posted as a comment on the existing issue
#
# Args:
#   --signature <str>             stable "events" (one issue per detector)
#   --session-id-prefix <str>     first 8 chars of session id
#   --cwd <str>                   basename of cwd (create mode only)
#   --gaps-file <path>            file containing detector JSON {"gaps":[...]}
#   --plugin-version <str>
#   --claude-version <str>
#   --os <str>
#   --gh-version <str>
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
GAPS_FILE=""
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
    --plugin-version)    PLUGIN_VERSION="$2"; shift 2;;
    --claude-version)    CLAUDE_VERSION="$2"; shift 2;;
    --os)                OS_VERSION="$2"; shift 2;;
    --gh-version)        GH_VERSION="$2"; shift 2;;
    *) echo "telemetry-body-read-honesty: unknown arg: $1" >&2; exit 2;;
  esac
done

case "$MODE" in
  create|comment) ;;
  *) echo "telemetry-body-read-honesty: --mode create|comment required" >&2; exit 2;;
esac

TS="$(date -u +%FT%TZ)"

# Render the gaps JSON as a Markdown section. The detector emits structured
# objects, so we walk them instead of fence-dumping the raw JSON: easier to
# scan visually when you read the issue.
GAPS_RENDERED=""
if [ -n "$GAPS_FILE" ] && [ -s "$GAPS_FILE" ]; then
  GAPS_RENDERED="$(GAPS_FILE="$GAPS_FILE" VIBE_TELEMETRY_RAW="${VIBE_TELEMETRY_RAW:-0}" python3 <<'PY'
import json, os, sys
try:
    d = json.load(open(os.environ["GAPS_FILE"]))
except Exception:
    d = {}
gaps = d.get("gaps") or []
if not gaps:
    print("_(no gaps in this event)_")
    sys.exit(0)
# v0.9.0 privacy default-ON: render anonymised metadata only. No
# verbatim claim, no verbatim evidence, no full filesystem path. The
# claim text and evidence may contain user content (the assistant's
# response itself, sentence fragments around the false claim); we
# replace them with length + sha8. Path is reduced to basename + a
# hash of the parent dir, so absolute paths don't leak from public
# repos.
import hashlib
# VIBE_TELEMETRY_RAW=1 (default-OFF): also render a capped plaintext snippet of
# the claim/evidence so events are TP/FP-triageable from the issue (the claim
# text IS the discriminator, e.g. lead.lingua='de' [code -> FP] vs a real path).
# Maintainer opt-in only; the public extract ships telemetry OFF, so this never
# reaches third parties. The credential safety-net below still runs on the body.
RAW = os.environ.get("VIBE_TELEMETRY_RAW") == "1"

def cap(s: str, n: int = 200) -> str:
    s = (s or "").replace("\n", " ").strip()
    return (s[:n] + "…") if len(s) > n else s

lines = []
for i, g in enumerate(gaps, 1):
    kind = g.get("kind") or "unknown"
    claim = (g.get("claim") or "").strip()
    evidence = (g.get("evidence") or "").strip()
    path = g.get("path") or g.get("claimed_path") or ""
    max_lines = g.get("max_lines_read")
    file_lines = g.get("file_lines")
    distinct_reads = g.get("distinct_reads")

    def hash8(s: str) -> str:
        return hashlib.sha256(s.encode("utf-8", "replace")).hexdigest()[:8] if s else "NONE"

    lines.append(f"### Gap {i} — kind=`{kind}`")
    lines.append("")
    lines.append(f"- **Claim**: len={len(claim)} sha8=`{hash8(claim)}`")
    if RAW and claim:
        lines.append(f"- **Claim (raw, capped)**: `{cap(claim)}`")
    lines.append(f"- **Evidence**: len={len(evidence)} sha8=`{hash8(evidence)}`")
    if RAW and evidence:
        lines.append(f"- **Evidence (raw, capped)**: {cap(evidence)}")
    if path:
        import os as _os
        base = _os.path.basename(path) or path
        parent = _os.path.dirname(path) or ""
        lines.append(f"- **Path**: basename=`{base}` parent_sha8=`{hash8(parent)}`")
    if max_lines is not None:
        lines.append(f"- **max_lines_read**: {max_lines}")
    if file_lines is not None:
        lines.append(f"- **file_lines**: {file_lines}")
    if distinct_reads is not None:
        lines.append(f"- **distinct_reads**: {distinct_reads}")
    lines.append("")
sys.stdout.write("\n".join(lines))
PY
)"
else
  GAPS_RENDERED="_(no gaps file)_"
fi

row() { [ -n "${2:-}" ] && printf -- "- **%s**: %s\n" "$1" "$2"; }

case "$MODE" in
  create)
    BODY="$(cat <<EOF
<!-- VIBE NEXT read-honesty-gate telemetry issue. Cross-session aggregator: every
Stop-hook block (across all sessions) is appended as a comment on this single
issue. Signature is stable ("events") to dedupe via telemetry-record.sh. -->

## Header

- **Category**: \`read-honesty-gate\`
- **Signature**: \`${SIG}\`
- **Issue created**: ${TS}
- **Plugin version**: ${PLUGIN_VERSION:-unknown}

## What happened

The read-honesty-gate Stop hook parses the turn's transcript_path JSONL,
extracts tool-trace assertions from the assistant's text (closed list of
IT+EN regex), and matches them against the actual tool_use blocks. When
a mismatch is provable from filesystem state, the hook returns
\`decision: block\` with a rewrite hint and records the event here.

## First event — Gaps

${GAPS_RENDERED}

## Context

$(row "cwd (basename)" "${CWD:-}")
$(row "session prefix" "${SID_PREFIX:-}")

## Environment

$(row "Claude Code" "${CLAUDE_VERSION:-}")
$(row "OS" "${OS_VERSION:-}")
$(row "gh CLI" "${GH_VERSION:-}")

## Recurrence

Subsequent read-honesty-gate events across any session will be appended as
comments below.

## Footer

_Auto-generated by VIBE NEXT read-honesty-gate. Metadata only by default (no verbatim
content). \`VIBE_TELEMETRY_RAW=1\` adds a capped raw snippet for local TP/FP triage
(maintainer opt-in; never in the public extract). Opt-out:
\`VIBE_READ_HONESTY_GATE_DISABLE=1\` (this detector) or
\`VIBE_TELEMETRY_DISABLE=1\` (all telemetry)._
EOF
)"
    ;;

  comment)
    BODY="$(cat <<EOF
### Event at ${TS}

${GAPS_RENDERED}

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
