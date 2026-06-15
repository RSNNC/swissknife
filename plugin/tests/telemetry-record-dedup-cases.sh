#!/usr/bin/env bash
# Dedup fail-closed regression for telemetry-record.sh.
#
# Root cause guarded (diagnosed 2026-06-15 from the stale-edit #73/#75 split):
# the old dedup used the eventually-consistent GitHub Search API plus a
# `... || echo "[]"` fallback, so a transient search miss / error looked
# identical to "no existing issue" and the recorder created a DUPLICATE
# aggregator. The fix enumerates via the strongly-consistent core `issue list`
# (no --search) and fails CLOSED (skip, never create) when the list call errors.
#
# This stubs `gh` on PATH and asserts the three branches plus the no-`--search`
# guarantee. Run: bash telemetry-record-dedup-cases.sh   (exit 0 = all pass)
set -u
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REC="$HERE/../scripts/telemetry-record.sh"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
pass=0; fail=0
assert() { if [ "$2" = 1 ]; then echo "[PASS] $1"; pass=$((pass+1)); else echo "[FAIL] $1"; fail=$((fail+1)); fi; }

# --- gh stub on PATH ---------------------------------------------------------
# Logs every invocation to $GH_STUB_LOG; `issue list` behaviour is selected by
# $GH_STUB_LIST_MODE: match (existing aggregator) | empty (none) | fail (error).
BIN="$TMP/bin"; mkdir -p "$BIN"
cat > "$BIN/gh" <<'STUB'
#!/usr/bin/env bash
echo "$*" >> "$GH_STUB_LOG"
case "$1 $2" in
  "auth status")   exit 0 ;;
  "issue list")
    case "${GH_STUB_LIST_MODE:-empty}" in
      match) echo '[{"number":42,"title":"[stale-edit] events"}]'; exit 0 ;;
      empty) echo '[]'; exit 0 ;;
      fail)  exit 1 ;;
    esac ;;
  "issue comment") exit 0 ;;
  "issue create")  exit 0 ;;
  "label create")  exit 0 ;;
  *) exit 0 ;;
esac
STUB
chmod +x "$BIN/gh"

BODY="$TMP/body.md"; printf '## body\nstuff\n' > "$BODY"
CMT="$TMP/cmt.md";   printf '### event\nstuff\n' > "$CMT"

RC=0; LOG=""
run() { # $1 = list mode
  LOG="$TMP/log.$1"; : > "$LOG"
  GH_STUB_LOG="$LOG" GH_STUB_LIST_MODE="$1" PATH="$BIN:$PATH" \
    bash "$REC" stale-edit events "$BODY" "$CMT" >/dev/null 2>&1
  RC=$?
}
loghas() { grep -q "$1" "$LOG" && echo 1 || echo 0; }
lognot() { grep -q "$1" "$LOG" && echo 0 || echo 1; }

# 1. list ERROR -> fail-closed: skip, never create, never comment (the regression).
run fail
assert "fail: recorder exits non-zero"       "$([ "$RC" -ne 0 ] && echo 1 || echo 0)"
assert "fail: did NOT create an issue"        "$(lognot 'issue create')"
assert "fail: did NOT comment"                "$(lognot 'issue comment')"

# 2. existing aggregator -> comment, never a duplicate.
run match
assert "match: commented on existing issue"   "$(loghas 'issue comment')"
assert "match: did NOT create a duplicate"     "$(lognot 'issue create')"

# 3. no aggregator yet -> create one.
run empty
assert "empty: created the aggregator"        "$(loghas 'issue create')"
assert "empty: did NOT comment"               "$(lognot 'issue comment')"

# 4. the Search API is never used again, in any branch.
assert "never uses Search API (--search)"     "$(grep -rqe '--search' "$TMP"/log.* && echo 0 || echo 1)"

echo; echo "$pass passed, $fail failed"; [ "$fail" = 0 ]
