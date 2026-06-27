#!/usr/bin/env bash
# B4/P-triage: VIBE_TELEMETRY_RAW gate regression for the triageable composers.
#
# Hard rule is default-OFF: with no env, the body stays hash-only (current
# behaviour, no regression). With VIBE_TELEMETRY_RAW=1 (maintainer opt-in) a
# capped raw snippet is added so events become TP/FP-triageable from the issue.
# This runs the real composers and inspects their stdout.
#
# Run: bash telemetry-raw-cases.sh   (exit 0 = all pass)
set -u
# Hermetic: the default-OFF cases assert the ABSENCE of raw content, which
# only holds when VIBE_TELEMETRY_RAW is not "1". The maintainer exports
# VIBE_TELEMETRY_RAW=1 in ~/.bashrc (for the live #70 raw collection), so an
# inherited value would make the OFF cases emit raw and falsely fail. Unset
# it here so the test controls its own environment; the raw=1 cases below
# re-set it inline (per-command), unaffected by this unset.
unset VIBE_TELEMETRY_RAW
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SCRIPTS="$HERE/../scripts"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
pass=0; fail=0
assert() { if [ "$2" = 1 ]; then echo "[PASS] $1"; pass=$((pass+1)); else echo "[FAIL] $1"; fail=$((fail+1)); fi; }
has() { printf '%s' "$1" | grep -q "$2" && echo 1 || echo 0; }
hasnt() { [ "$(has "$1" "$2")" = 0 ] && echo 1 || echo 0; }

# --- read-honesty ---
RH_GAPS="$TMP/rh.json"
printf '{"gaps":[{"kind":"missing_tool_use","claim":"SENTINEL_CLAIM_RH","claimed_path":"a/b.py","evidence":"SENTINEL_EVID_RH"}]}' > "$RH_GAPS"
RH_OFF="$(bash "$SCRIPTS/telemetry-body-read-honesty.sh" --mode comment --signature events --gaps-file "$RH_GAPS" 2>/dev/null)"
RH_ON="$(VIBE_TELEMETRY_RAW=1 bash "$SCRIPTS/telemetry-body-read-honesty.sh" --mode comment --signature events --gaps-file "$RH_GAPS" 2>/dev/null)"
assert "RH default: hash present"        "$(has "$RH_OFF" 'sha8=')"
assert "RH default: NO raw claim"        "$(hasnt "$RH_OFF" 'SENTINEL_CLAIM_RH')"
assert "RH raw=1: raw claim present"     "$(has "$RH_ON" 'SENTINEL_CLAIM_RH')"
assert "RH raw=1: hash still present"    "$(has "$RH_ON" 'sha8=')"

# --- claim-without-search ---
CWS_GAPS="$TMP/cws.json"
printf '{"gaps":[{"kind":"claim_without_search","cue":"ultima versione","fact_shape_hit":"4.2.0","evidence":"ev"}]}' > "$CWS_GAPS"
CWS_RESP="$TMP/resp.txt"; printf 'SENTINEL_RESP_CWS not verified now' > "$CWS_RESP"
CWS_OFF="$(bash "$SCRIPTS/telemetry-body-claim-without-search.sh" --mode comment --signature events --gaps-file "$CWS_GAPS" --response-file "$CWS_RESP" 2>/dev/null)"
CWS_ON="$(VIBE_TELEMETRY_RAW=1 bash "$SCRIPTS/telemetry-body-claim-without-search.sh" --mode comment --signature events --gaps-file "$CWS_GAPS" --response-file "$CWS_RESP" 2>/dev/null)"
assert "CWS default: hash present"       "$(has "$CWS_OFF" 'sha8=')"
assert "CWS default: NO raw response"    "$(hasnt "$CWS_OFF" 'SENTINEL_RESP_CWS')"
assert "CWS raw=1: raw response present" "$(has "$CWS_ON" 'SENTINEL_RESP_CWS')"
assert "CWS raw=1: cue still verbatim"   "$(has "$CWS_ON" 'ultima versione')"

# --- explanation-gate ---
# Dominant FP class is an interrogative prompt that was not an explanation
# request, so the PROMPT snippet is the load-bearing triage signal; assert both.
EG_PROMPT="$TMP/eg_prompt.txt"; printf 'SENTINEL_PROMPT_EG come funziona questo?' > "$EG_PROMPT"
EG_RESP="$TMP/eg_resp.txt";     printf 'SENTINEL_RESP_EG una risposta senza template' > "$EG_RESP"
EG_OFF="$(bash "$SCRIPTS/telemetry-body-explain.sh" --mode comment --signature events --prompt-file "$EG_PROMPT" --response-file "$EG_RESP" 2>/dev/null)"
EG_ON="$(VIBE_TELEMETRY_RAW=1 bash "$SCRIPTS/telemetry-body-explain.sh" --mode comment --signature events --prompt-file "$EG_PROMPT" --response-file "$EG_RESP" 2>/dev/null)"
assert "EG default: hash present"        "$(has "$EG_OFF" 'sha8=')"
assert "EG default: NO raw prompt"       "$(hasnt "$EG_OFF" 'SENTINEL_PROMPT_EG')"
assert "EG default: NO raw response"     "$(hasnt "$EG_OFF" 'SENTINEL_RESP_EG')"
assert "EG raw=1: raw prompt present"    "$(has "$EG_ON" 'SENTINEL_PROMPT_EG')"
assert "EG raw=1: raw response present"  "$(has "$EG_ON" 'SENTINEL_RESP_EG')"
assert "EG raw=1: hash still present"    "$(has "$EG_ON" 'sha8=')"

echo; echo "$pass passed, $fail failed"; [ "$fail" = 0 ]
