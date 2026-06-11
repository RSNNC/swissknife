#!/usr/bin/env bash
# vibe-next / claim-without-search-inject.sh
#
# UserPromptSubmit hook. Re-injects on EVERY user prompt a short English
# guidance block reminding the model to call WebSearch/WebFetch when the
# answer depends on facts that change over time (library versions,
# prices, current state of external services, recent API changes,
# breaking changes). The injection is unconditional in this first
# version (v0.10.0): always inject, let the model judge applicability,
# let telemetry (claim-without-search-record.sh on Stop) measure when
# the injection was useful vs wasted.
#
# Why a hook and not just CLAUDE.md: CLAUDE.md is loaded once at
# session start, then degrades with compaction and long-session
# attention drift (ratified with Davide 2026-05-26 alongside the same
# argument for the RHETORIC-GUARD Pezzo). UserPromptSubmit injection
# re-fires every turn — the explanation-gate Pezzo proved this loop
# survives a session.
#
# No sentinel needed: the Stop-side detector reads transcript_path
# directly and identifies the latest turn from the JSONL tail. This is
# the same pattern as read-honesty-gate (which also does not write a
# sentinel — see read-honesty-gate-record.sh:53-56).
#
# Kill switch: VIBE_CLAIM_WITHOUT_SEARCH_DISABLE=1 -> exit 0 silently,
# no injection. Telemetry kill switch (VIBE_TELEMETRY_DISABLE) is
# honored by the recorder downstream, not here.
#
# Never block: any error -> stderr warning, exit 0, no additionalContext.

set -u

if [ "${VIBE_CLAIM_WITHOUT_SEARCH_DISABLE:-0}" = "1" ]; then
  exit 0
fi

. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/vibe-health-beat.sh"
vibe_health_beat "claim-without-search-inject" "UserPromptSubmit" "0"

# Reviewer-loop guard (belt-and-braces, mirrors explanation-gate-inject.sh
# lines 33-42). If a sub-Claude is ever spawned by our hooks and inherits
# this hook, the reviewer preamble would re-fire injection recursively.
IN="$(mktemp -t vibe-claim-search-in.XXXXXX)"
trap 'rm -f "$IN"' EXIT
cat > "$IN"
if grep -qF 'You are an independent reviewer evaluating whether a Claude Code response' "$IN" 2>/dev/null; then
  exit 0
fi

TEMPLATE='If your answer depends on facts that change over time — library versions, pricing, current state of an external service, recently-released APIs, breaking changes — call WebSearch or WebFetch first and cite what you found. If you state such a fact from training knowledge without verifying right now, prefix it with "from training knowledge, not verified now" so the user can decide whether to trust it.'

# Emit additionalContext. 10_000 char cap per Claude Code hooks docs;
# this template is <600 chars, well under.
python3 - "$TEMPLATE" <<'PY' 2>/dev/null
import json, sys
tmpl = sys.argv[1]
out = {
  "hookSpecificOutput": {
    "hookEventName": "UserPromptSubmit",
    "additionalContext": tmpl
  }
}
print(json.dumps(out))
PY

exit 0
