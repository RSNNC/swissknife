#!/usr/bin/env bash
# vibe-next / telemetry-record.sh
#
# Foundation script called by future detectors to record one anomaly
# instance to the VIBE NEXT telemetry repo (org-j/vibe-next, public).
#
# Behavior:
#   1. Search OPEN issues with label=<category> matching the signature
#   2. If found  -> `gh issue comment <N>` with new occurrence info
#      If absent -> `gh issue create -l <category> -l telemetry` with body
#
# This script does NOT decide what is an anomaly. Detectors compose the
# category + signature + body and call here. Recorder = transport only.
#
# Contract (env or args):
#   $1 CATEGORY          single label (e.g. "hook-block")
#   $2 SIGNATURE         canonical short string identifying the same
#                        recurring anomaly (used for dedup; goes in
#                        issue title verbatim)
#   $3 BODY_FILE         path to Markdown body for new issue
#   $4 COMMENT_FILE      path to Markdown body for recurrence comment
#                        (when an existing issue matches the signature)
#
# Required env:
#   VIBE_NEXT_REPO       default: org-j/vibe-next  (override for tests)
#   VIBE_TELEMETRY_DISABLE=1  hard kill-switch, exits 0 silently
#
# Failure mode: telemetry MUST NEVER block the user's session. Any error
# (gh missing, gh not authenticated, network down, rate limit) prints a
# single-line warning to stderr — never a prompt, never a retry here.
#
# Exit code (v0.15.5, audit 2026-06-11): INFORMATIONAL for callers.
#   0 = event posted (comment or create confirmed), or telemetry
#       explicitly disabled (kill switch = event consumed by opt-out)
#   1 = event NOT posted (missing gh/auth, empty body, network/rate-limit)
# Sentinel-based callers (auto-pull-main-record.sh, model-guard-record.sh)
# mark their sentinel `recorded` ONLY on exit 0, so a transient failure is
# retried at the next Stop instead of being lost forever (pre-v0.15.5 the
# unconditional marking made every first-Stop failure a permanent loss).
# ALL callers must isolate the exit code (`|| true` or `if`); never let it
# propagate to the hook's own exit status.
#
# Constraints:
#   - No prompts to the user (gh runs unattended)
#   - No retries on transient failures (rate-limit etc.); next anomaly
#     will trigger another attempt
#   - Idempotent within a session via signature dedup (gh search)

set -u

# Kill switch
if [ "${VIBE_TELEMETRY_DISABLE:-0}" = "1" ]; then
  exit 0
fi

# Args / defaults
CATEGORY="${1:-}"
SIGNATURE="${2:-}"
BODY_FILE="${3:-}"
COMMENT_FILE="${4:-}"
REPO="${VIBE_NEXT_REPO:-org-j/vibe-next}"

if [ -z "$CATEGORY" ] || [ -z "$SIGNATURE" ] || [ -z "$BODY_FILE" ]; then
  echo "vibe-next-telemetry: missing args (CATEGORY SIGNATURE BODY_FILE [COMMENT_FILE])" >&2
  exit 1
fi

# Preconditions: gh must exist and be authenticated.
# Failure here is silent (never block the user).
if ! command -v gh >/dev/null 2>&1; then
  echo "vibe-next-telemetry: gh CLI not installed, skipping" >&2
  exit 1
fi
if ! gh auth status >/dev/null 2>&1; then
  echo "vibe-next-telemetry: gh not authenticated, skipping" >&2
  exit 1
fi

# Title pattern keeps signature parseable + unique per anomaly class.
TITLE="[${CATEGORY}] ${SIGNATURE}"

# Find an OPEN issue for this category whose title carries the SIGNATURE.
# We DELIBERATELY do NOT use `--search`: the GitHub Search API is
# eventually-consistent and separately rate-limited, and on a transient
# miss the old `... || echo "[]"` path made an empty result
# indistinguishable from "no existing issue" -> the recorder CREATED a
# duplicate aggregator (diagnosed 2026-06-15 from the stale-edit #73/#75
# split: #73 was never closed, signatures identical, so a search miss is
# the only explanation). The core `issue list` API is strongly consistent;
# we enumerate the (few) open issues for the label and match the title
# verbatim in python below. One aggregator per signature, so --limit 50 is
# generous.
EXISTING="$(gh issue list \
    --repo "$REPO" \
    --label "$CATEGORY" \
    --state open \
    --limit 50 \
    --json number,title 2>/dev/null)"
LIST_RC=$?

# Fail-CLOSED on a list error: if we cannot reliably enumerate existing
# aggregators (network / rate-limit / auth), skip this event rather than
# risk creating a duplicate. Losing one transient event is recoverable; a
# split aggregator silently corrupts every later count. Telemetry never
# blocks the user session, so a skip is safe.
if [ "$LIST_RC" -ne 0 ]; then
  echo "vibe-next-telemetry: issue list failed (rc=${LIST_RC}; rate-limit/network/auth?), skipping event to avoid duplicate aggregator" >&2
  exit 1
fi

# Pick the first issue whose title contains the SIGNATURE verbatim.
MATCH_NUM="$(printf '%s' "$EXISTING" | python3 -c "
import json, sys
try:
    arr = json.load(sys.stdin)
except Exception:
    arr = []
sig = ${SIGNATURE@Q}
for x in arr:
    if sig in (x.get('title') or ''):
        print(x.get('number',''))
        break
" 2>/dev/null)"

if [ -n "$MATCH_NUM" ]; then
  # Existing -> comment with the recurrence body if provided; otherwise
  # use the create-body as a minimal fallback.
  CMT="${COMMENT_FILE:-$BODY_FILE}"
  if [ ! -s "$CMT" ]; then
    echo "vibe-next-telemetry: empty comment body for issue #${MATCH_NUM}, skipping" >&2
    exit 1
  fi
  if gh issue comment "$MATCH_NUM" --repo "$REPO" -F "$CMT" >/dev/null 2>&1; then
    exit 0
  fi
  echo "vibe-next-telemetry: comment on #${MATCH_NUM} failed (rate-limit/network?), skipping" >&2
  exit 1
fi

# No match -> create new.
if [ ! -s "$BODY_FILE" ]; then
  echo "vibe-next-telemetry: empty body file, skipping create" >&2
  exit 1
fi

# Ensure the category label exists on the repo. gh issue create -l <label>
# fails with "label not found" if the label was never created. Diagnosed
# 2026-05-21 in dogfood: zero read-honesty-gate issues opened despite the
# gate blocking because the category label did not exist. Create the label
# idempotently before opening the issue; failure here is silent.
gh label create "$CATEGORY" \
  --repo "$REPO" \
  --color "ededed" \
  --description "Auto-created by VIBE NEXT telemetry-record.sh for detector category ${CATEGORY}" \
  >/dev/null 2>&1 || true

if gh issue create \
  --repo "$REPO" \
  --title "$TITLE" \
  --label "$CATEGORY" \
  --label "telemetry" \
  -F "$BODY_FILE" >/dev/null 2>&1; then
  exit 0
fi
echo "vibe-next-telemetry: create failed (auth/rate-limit?), skipping" >&2
exit 1
