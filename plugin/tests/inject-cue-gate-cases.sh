#!/usr/bin/env bash
# B5/P-inject cue-gate regression for the two UserPromptSubmit injects.
#
# Confirms that after gating, each inject hook emits additionalContext ONLY on
# a triggering prompt and stays silent (zero token tax) on an ordinary one.
# Faithful by construction: it runs the real hook scripts with hook-shaped
# stdin and inspects their stdout, exactly as the harness would.
#
# Run: bash inject-cue-gate-cases.sh   (exit 0 = all pass)
set -u
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SCRIPTS="$HERE/../scripts"
pass=0; fail=0

jenc() { python3 -c 'import json,sys; print(json.dumps(sys.argv[1]))' "$1"; }
stdin_for() {
  printf '{"session_id":"testsess0","prompt":%s,"cwd":"/tmp","transcript_path":""}' "$(jenc "$1")"
}

check() {  # label script prompt want(yes|no)
  local label="$1" script="$2" prompt="$3" want="$4" out got
  out="$(stdin_for "$prompt" | bash "$SCRIPTS/$script" 2>/dev/null)"
  got=no
  printf '%s' "$out" | grep -q 'additionalContext' && got=yes
  if [ "$got" = "$want" ]; then
    echo "[PASS] $label ($script): inject=$got"; pass=$((pass+1))
  else
    echo "[FAIL] $label ($script): inject=$got want=$want :: out=[$out]"; fail=$((fail+1))
  fi
}

check "explanation request -> inject"   explanation-gate-inject.sh \
  "perché il detector blocca a torto su quel token? vorrei capire" yes
check "operational prompt -> silent"    explanation-gate-inject.sh \
  "committa e procedi" no
check "fresh-data cue -> inject"        claim-without-search-inject.sh \
  "qual è l'ultima versione di quella libreria?" yes
check "ordinary prompt -> silent"      claim-without-search-inject.sh \
  "come procediamo adesso con il commit?" no

echo
echo "$pass passed, $fail failed"
[ "$fail" = 0 ]
