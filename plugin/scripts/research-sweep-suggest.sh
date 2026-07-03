#!/usr/bin/env bash
# vibe-next / research-sweep-suggest.sh
#
# UserPromptSubmit hook for RESEARCH-SWEEP (Pezzo 2, v0.34.0). Classifies
# the incoming USER PROMPT via the shared module research-sweep-classify.py
# (CONJUNCTIVE gate: build-imperative AND external-info cue). On a hit it
# injects a SOFT suggestion to fan the web recon out to parallel per-source-
# class `vibe-next:research` subagents instead of researching inline.
#
# SOFT only: suggestion via additionalContext (model channel) + optional
# systemMessage tooltip (user channel). Never a directive, no sentinel, no
# Stop enforcement, never blocks. This is deliberate: Pezzo 2 was worth-
# killed on FP-surface grounds, then built anyway (user override) in the
# least-bad form — soft + measurable — so the dogfood, not a prior, judges
# its value. The heartbeat records a FIRE (fired=1) only when it actually
# suggests, so vibe-health's last_fire tracks how often it triggers = the
# FP proxy that motivated building it over killing it.
#
# Kill switches: VIBE_RESEARCH_SWEEP_DISABLE=1 (whole detector off);
#   VIBE_RESEARCH_SWEEP_TOOLTIP_DISABLE=1 (drop the user tooltip, keep the
#   model nudge).

if [ "${VIBE_RESEARCH_SWEEP_DISABLE:-0}" = "1" ]; then
  exit 0
fi

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

TMPFILES_TO_CLEAN=()
trap 'rm -f "${TMPFILES_TO_CLEAN[@]}" 2>/dev/null || true' EXIT

IN="$(mktemp -t vibe-research-sweep-in.XXXXXX)"
TMPFILES_TO_CLEAN+=("$IN")
cat > "$IN"

TOOLTIP_OFF="${VIBE_RESEARCH_SWEEP_TOOLTIP_DISABLE:-0}"

TOOLTIP_OFF="$TOOLTIP_OFF" python3 - "$IN" "$HERE/research-sweep-classify.py" <<'PY' 2>/dev/null
import importlib.util, json, os, sys

in_path, mod_path = sys.argv[1:3]
try:
    d = json.load(open(in_path))
except Exception:
    sys.exit(0)

prompt = d.get("prompt")
if not isinstance(prompt, str) or not prompt.strip():
    sys.exit(0)

spec = importlib.util.spec_from_file_location("rsc", mod_path)
rsc = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rsc)

tier, cue = rsc.classify(prompt)
if tier is None:
    sys.exit(0)

ctx = (
    f"[vibe-next research-sweep] This build/develop request depends on "
    f"current external info (cue: '{cue}'). Before writing code, prefer "
    "fanning the recon OUT to parallel 'vibe-next:research' subagents — "
    "one per source-class (official docs / specialized blogs / "
    "forums+Reddit) via the Agent tool, each covering ONE class — instead "
    "of fetching pages into your own context inline. Each research agent "
    "transports its sources (it runs on Haiku, tags provenance, preserves "
    "dissent); you do the judging. This keeps the raw pages out of your "
    "context. Suggestion, not obligation."
)
out = {"hookSpecificOutput": {
    "hookEventName": "UserPromptSubmit", "additionalContext": ctx}}
if os.environ.get("TOOLTIP_OFF", "0") != "1":
    out["systemMessage"] = (
        "vibe-next ▸ build-with-current-tech detected — I can fan out "
        "parallel 'research' agents (docs / blogs / forums) that transport "
        "sources without loading raw pages into my context."
    )
print(json.dumps(out))
sys.exit(10)  # signal FIRED to the shell for the heartbeat
PY
RC=$?

# Heartbeat AFTER classification, with the real fired flag (rc 10 = fired).
# This is the FP proxy: last_fire tracks how often the conjunctive gate
# actually triggers. Beat never fails the caller.
FIRED=0
[ "$RC" = "10" ] && FIRED=1
. "$HERE/vibe-health-beat.sh"
vibe_health_beat "research-sweep-suggest" "UserPromptSubmit" "$FIRED"

exit 0
