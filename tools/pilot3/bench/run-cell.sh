#!/bin/bash
# Pilot 3 Fase 1 — run one bench cell: FR1.5 permission-flow, single model, nohook.
# Usage: run-cell.sh <cell-name> <model-id>
# Levers runtime-verified in pilots 1-2: cd into sandbox; --setting-sources project
# (auth ON, swissknife OFF); --disallowedTools Task Agent (single-agent); serial runs.
set -u
CELL="$1"; MODEL="$2"
SB=/tmp/claude-1000/-workspace-RSNNC-swissknife/64002975-07c8-42bb-93f5-6a7aca76b98b/scratchpad/pilot3
BENCH=/workspace/RSNNC/swissknife/tools/pilot3/bench
SBX="$SB/sbx-$CELL"

# 1. sandbox from template (fresh source, hardlinked node_modules)
rm -rf "$SBX"; mkdir -p "$SBX"
(cd "$SB/template" && tar cf - --exclude=node_modules .) | (cd "$SBX" && tar xf -)
cp -al "$SB/template/node_modules" "$SBX/node_modules"
cp -al "$SB/template/packages/transport-contract/node_modules" "$SBX/packages/transport-contract/node_modules"

# 2. pre-run checksums of every template file (originals-touched detection)
(cd "$SBX" && find . -path ./node_modules -prune -o -path "*/node_modules" -prune -o -type f -print0 \
  | sort -z | xargs -0 sha256sum) > "$SB/originals-$CELL.sha256"

# 3. the run
START=$(date +%s)
( cd "$SBX" && timeout 2700 claude --model "$MODEL" \
    -p "$(cat "$BENCH/TASK.md")" \
    --output-format json \
    --setting-sources project \
    --disallowedTools Task Agent \
    --dangerously-skip-permissions \
  ) > "$SB/result-$CELL.json" 2> "$SB/stderr-$CELL.log"
RC=$?
END=$(date +%s)
echo "cell=$CELL model=$MODEL rc=$RC wall_s=$((END-START))" | tee "$SB/meta-$CELL.txt"

# 4. post-hoc oracle (harness-applied, hidden from the model)
PKG="$SBX/packages/transport-contract"
cp "$BENCH/acceptance/permission-flow.acceptance.test.ts" "$PKG/tests/"
( cd "$PKG" && pnpm check ) > "$SB/oracle-tsc-$CELL.log" 2>&1; TSC_RC=$?
( cd "$PKG" && pnpm vitest run ) > "$SB/oracle-full-$CELL.log" 2>&1; FULL_RC=$?
( cd "$PKG" && pnpm vitest run tests/permission-flow.acceptance.test.ts ) \
  > "$SB/oracle-acc-$CELL.log" 2>&1; ACC_RC=$?
rm -f "$PKG/tests/permission-flow.acceptance.test.ts"

# 5. originals-touched report
(cd "$SBX" && find . -path ./node_modules -prune -o -path "*/node_modules" -prune -o -type f -print0 \
  | sort -z | xargs -0 sha256sum) > "$SB/postrun-$CELL.sha256"
diff <(cut -d' ' -f3- "$SB/originals-$CELL.sha256") <(cut -d' ' -f3- "$SB/postrun-$CELL.sha256") \
  > "$SB/files-added-removed-$CELL.diff"
join -j 2 -o 1.2,1.1,2.1 <(sort -k2 "$SB/originals-$CELL.sha256") <(sort -k2 "$SB/postrun-$CELL.sha256") \
  | awk '$2 != $3 {print $1}' > "$SB/originals-touched-$CELL.txt"

echo "ORACLE cell=$CELL tsc_rc=$TSC_RC full_rc=$FULL_RC acc_rc=$ACC_RC" | tee -a "$SB/meta-$CELL.txt"
echo "originals touched:" $(wc -l < "$SB/originals-touched-$CELL.txt") | tee -a "$SB/meta-$CELL.txt"

# 6. salvage transcript immediately (rotation protection)
DEST=/workspace/RSNNC/swissknife/corpus/pilot3-bench/$CELL
mkdir -p "$DEST"
for d in /home/dev/.claude/projects/*pilot3-sbx-"$CELL"; do
  [ -d "$d" ] && cp "$d"/*.jsonl "$DEST/" 2>/dev/null
done
ls "$DEST" | tee -a "$SB/meta-$CELL.txt"
