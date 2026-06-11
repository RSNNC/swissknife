#!/usr/bin/env bash
# vibe-next / stale-edit-detect.sh
#
# PreToolUse hook for STALE-EDIT. Fires BEFORE Edit / Write / MultiEdit
# executes. Walks the current session transcript backward to find the
# most recent Read of the target file_path, extracts the content from
# that Read's tool_result, compares it against the file's current
# content on disk. If different AND no self-modification of the same
# path happened between that Read and now, returns
#   {"hookSpecificOutput": {"hookEventName": "PreToolUse",
#    "permissionDecision": "deny",
#    "permissionDecisionReason": "<rewrite hint>"}}
# so CC sees the reason, blocks the Edit, and (per the rewrite hint)
# re-reads the file before re-editing.
#
# Architecturally on PreToolUse (not Stop) because at Stop the Edit has
# already updated the file's mtime/content and we cannot distinguish
# external vs. own modification anymore. (Earlier Stop+mtime design was
# discarded for this reason — see audit 2026-05-27.)
#
# Verification source: `https://code.claude.com/docs/en/hooks`
# PreToolUse output schema confirmed: hookSpecificOutput +
# permissionDecision="deny" + permissionDecisionReason. Reason reaches
# the model on next regeneration so CC can recover with a Read.
#
# Known accepted FN scope (documented):
#   - Read with offset/limit (partial coverage): skipped. We cannot hash
#     a full-file comparison from a partial Read.
#   - File modifications via Bash (echo >, sed -i, etc.): not tracked
#     as anchors; if a Bash command changed the file we'd FP on a real
#     content diff. Skip if any Bash tool_use in this session contains
#     the basename of the path.
#   - NotebookEdit: skipped. .ipynb is JSON and Read returns text; hash
#     comparison would always mismatch.
#
# Contract:
#   - Pure bash + python3 stdlib.
#   - Conservative (FN > FP): any uncertainty -> allow (no deny output).
#   - Telemetry recorded BEFORE emitting deny (in-line, optional).
#   - Kill switch: VIBE_STALE_EDIT_DISABLE=1 -> exit 0 silently.

set -u

if [ "${VIBE_STALE_EDIT_DISABLE:-0}" = "1" ]; then
  exit 0
fi

. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/vibe-health-beat.sh"
vibe_health_beat "stale-edit-detect" "PreToolUse" "0"

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

TMPFILES_TO_CLEAN=()
trap 'rm -f "${TMPFILES_TO_CLEAN[@]}" 2>/dev/null || true' EXIT

IN="$(mktemp -t vibe-stale-edit-in.XXXXXX)"
TMPFILES_TO_CLEAN+=("$IN")
cat > "$IN"

# Parse hook input. We need tool_name, tool_input.file_path, cwd,
# transcript_path, session_id.
read -r TOOL_NAME FILE_PATH CWD TRANSCRIPT_PATH SESSION_ID <<<"$(python3 - "$IN" <<'PY' 2>/dev/null
import json, sys
try:
    d = json.load(open(sys.argv[1]))
except Exception:
    d = {}
tool = (d.get("tool_name") or "").strip()
inp = d.get("tool_input") or {}
fp  = inp.get("file_path") or inp.get("path") or ""
print(
    tool or "-",
    fp or "-",
    d.get("cwd") or "-",
    d.get("transcript_path") or "-",
    d.get("session_id") or "-",
)
PY
)"

# Only run on file-modifying text tools. NotebookEdit excluded (JSON
# format breaks our hash comparison).
case "$TOOL_NAME" in
  Edit|Write|MultiEdit) ;;
  *) exit 0 ;;
esac

[ "$FILE_PATH" = "-" ] || [ -z "$FILE_PATH" ] && exit 0
[ "$TRANSCRIPT_PATH" = "-" ] || [ ! -s "$TRANSCRIPT_PATH" ] && exit 0

# Resolve relative path against cwd.
case "$FILE_PATH" in
  /*) ABS_PATH="$FILE_PATH" ;;
  *)
    if [ "$CWD" != "-" ]; then
      ABS_PATH="$CWD/$FILE_PATH"
    else
      ABS_PATH="$FILE_PATH"
    fi
    ;;
esac

# Run the comparison in python (jsonl walking + hashing + bash-skip detection).
RESULT_FILE="$(mktemp -t vibe-stale-edit-result.XXXXXX)"
TMPFILES_TO_CLEAN+=("$RESULT_FILE")

TOOL_NAME="$TOOL_NAME" FILE_PATH="$FILE_PATH" ABS_PATH="$ABS_PATH" \
TRANSCRIPT_PATH="$TRANSCRIPT_PATH" IN_FILE="$IN" SESSION_CWD="$CWD" \
python3 - "$RESULT_FILE" <<'PY' 2>/dev/null
import json, os, re, sys, hashlib

result_path = sys.argv[1]
tool_name = os.environ["TOOL_NAME"]
file_path_input = os.environ["FILE_PATH"]
abs_path = os.environ["ABS_PATH"]
transcript_path = os.environ["TRANSCRIPT_PATH"]
session_cwd = os.environ.get("SESSION_CWD", "") or ""

# Read the full hook input so we can recover tool_input.old_string / edits
# (needed for the region-presence decision, patch 1' 2026-06-04).
try:
    hook_in = json.load(open(os.environ.get("IN_FILE", "")))
except Exception:
    hook_in = {}
tool_input = hook_in.get("tool_input") or {}

# Resolve any path spelling (relative-to-session-cwd or absolute) to a single
# normalized absolute path, so the Read-anchor match is by IDENTITY of file,
# not by basename. Patch 3 (2026-06-04): basename-only matching anchored on a
# same-named file in a different directory in repos with many +page.svelte /
# README.md, producing apples-to-oranges comparisons (ratios 0.04-0.35).
def resolve(p):
    if not p:
        return ""
    if p.startswith("/"):
        return os.path.normpath(p)
    if session_cwd and session_cwd != "-":
        return os.path.normpath(os.path.join(session_cwd, p))
    return os.path.normpath(p)

target_abs = resolve(abs_path if abs_path.startswith("/") else file_path_input)

def write_result(verdict, **kw):
    payload = {"verdict": verdict}
    payload.update(kw)
    open(result_path, "w").write(json.dumps(payload))

# File must exist on disk and be readable.
try:
    if not os.path.isfile(abs_path):
        write_result("skip_no_file"); sys.exit(0)
    current_bytes = open(abs_path, "rb").read()
except Exception:
    write_result("skip_unreadable"); sys.exit(0)

# Walk the JSONL.
try:
    events = [json.loads(line) for line in open(transcript_path, encoding="utf-8", errors="replace") if line.strip()]
except Exception:
    write_result("skip_no_transcript"); sys.exit(0)

# Find the most recent Read tool_use of this file_path.
# Match either the literal file_path passed by the model (often relative
# to cwd) OR the resolved absolute path OR the basename. The Read may
# have used any of those spellings.
basename = os.path.basename(file_path_input or abs_path)

last_read_idx = None
last_read_tu_id = None
last_read_partial = False
for i, ev in enumerate(events):
    if ev.get("type") != "assistant":
        continue
    msg = ev.get("message") or {}
    for c in msg.get("content") or []:
        if not isinstance(c, dict):
            continue
        if c.get("type") != "tool_use":
            continue
        if (c.get("name") or "").lower() != "read":
            continue
        inp = c.get("input") or {}
        p = inp.get("file_path") or inp.get("path") or ""
        # Patch 3: match by ABSOLUTE-PATH IDENTITY only. A basename match on a
        # different directory is a different file and must not anchor here.
        if not p or resolve(p) != target_abs:
            continue
        # Partial Read? offset or limit set -> we can't full-hash compare.
        offset = inp.get("offset") or 0
        limit = inp.get("limit")
        try:
            offset = int(offset)
        except Exception:
            offset = 0
        partial = (offset > 0) or (limit is not None)
        last_read_idx = i
        last_read_tu_id = c.get("id")
        last_read_partial = partial

if last_read_idx is None:
    # No prior Read of this path in transcript. CC built-in supposedly
    # rejects Edit without Read; if we reached here either CC allowed
    # it (post-compaction maybe) or the path spelling didn't match.
    # Either way, conservative: don't deny on absence (FN > FP).
    write_result("skip_no_prior_read"); sys.exit(0)

if last_read_partial:
    # We cannot reliably full-file-hash compare against a partial Read.
    # Conservative: skip. Documented as known FN scope.
    write_result("skip_partial_read"); sys.exit(0)

# Was there a self-modification AFTER the last Read? If yes, our own
# Edit changed the file; comparing now would FP. Self-modify =
# Edit/Write/MultiEdit/NotebookEdit tool_use targeting the same path
# at an index > last_read_idx.
self_modified_after_read = False
for i in range(last_read_idx + 1, len(events)):
    ev = events[i]
    if ev.get("type") != "assistant":
        continue
    msg = ev.get("message") or {}
    for c in msg.get("content") or []:
        if not isinstance(c, dict):
            continue
        if c.get("type") != "tool_use":
            continue
        name = (c.get("name") or "").lower()
        if name not in ("edit", "write", "multiedit", "notebookedit"):
            continue
        inp = c.get("input") or {}
        p = inp.get("file_path") or inp.get("path") or ""
        if p and resolve(p) == target_abs:
            self_modified_after_read = True
            break
    if self_modified_after_read:
        break

if self_modified_after_read:
    write_result("skip_self_modified"); sys.exit(0)

# Bash-modified-since-read shield. If any Bash tool_use after the Read
# contained the basename in its command, we cannot prove staleness was
# external. Conservative skip.
bash_touched = False
for i in range(last_read_idx + 1, len(events)):
    ev = events[i]
    if ev.get("type") != "assistant":
        continue
    msg = ev.get("message") or {}
    for c in msg.get("content") or []:
        if not isinstance(c, dict):
            continue
        if c.get("type") != "tool_use":
            continue
        if (c.get("name") or "").lower() != "bash":
            continue
        cmd = ((c.get("input") or {}).get("command") or "")
        if basename and basename in cmd:
            bash_touched = True
            break
    if bash_touched:
        break

if bash_touched:
    write_result("skip_bash_touched_basename"); sys.exit(0)

# Extract Read tool_result content for last_read_tu_id.
read_content = None
for ev in events:
    if ev.get("type") != "user":
        continue
    msg = ev.get("message") or {}
    content = msg.get("content")
    if not isinstance(content, list):
        continue
    for c in content:
        if not isinstance(c, dict):
            continue
        if c.get("type") != "tool_result":
            continue
        if c.get("tool_use_id") != last_read_tu_id:
            continue
        body = c.get("content")
        if isinstance(body, str):
            read_content = body
        elif isinstance(body, list):
            parts = []
            for b in body:
                if isinstance(b, dict) and b.get("type") == "text":
                    parts.append(b.get("text") or "")
            read_content = "".join(parts)
        break
    if read_content is not None:
        break

if read_content is None:
    write_result("skip_no_read_result"); sys.exit(0)

# Patch 2 (2026-06-04): the "most recent Read" may have returned a CC
# INJECTION rather than file content. Two confirmed cases (exact strings
# from real transcripts):
#   - the dedup stub "Wasted call — file unchanged since your last Read..."
#     (len 93) — CC itself asserting the file is UNCHANGED, so denying here
#     is self-contradictory and created an unsatisfiable re-Read loop.
#   - a "<system-reminder>...</system-reminder>" wrapper prepended to memory
#     / short-file Reads, which is absent on disk -> false divergence.
# In both cases we cannot trust read_content as the file's bytes -> allow.
_rc = read_content.lstrip()
if _rc.startswith("Wasted call"):
    write_result("skip_wasted_call_stub"); sys.exit(0)
if "<system-reminder>" in read_content:
    write_result("skip_system_reminder"); sys.exit(0)

# Strip line-number prefix `<N>\t` per Read tool output format
# (verified on real transcript 2026-05-27: `1\t{\n2\t  "env":...`).
# Each line is `^\d+\t` followed by the actual file content.
def strip_lineno_prefix(text: str) -> str:
    out_lines = []
    for line in text.split("\n"):
        # Match leading digits followed by a tab.
        m = re.match(r"^\d+\t(.*)$", line, re.DOTALL)
        if m:
            out_lines.append(m.group(1))
        else:
            out_lines.append(line)
    return "\n".join(out_lines)

read_stripped = strip_lineno_prefix(read_content)
# Read tool returns content typically with a trailing newline missing
# (cat -n style); current file may or may not end with newline.
# Normalize trailing newline difference to avoid trivial FP.
def normalize(s: str) -> str:
    return s.rstrip("\n")

try:
    current_text = current_bytes.decode("utf-8", errors="replace")
except Exception:
    current_text = ""

read_hash = hashlib.sha256(normalize(read_stripped).encode("utf-8", errors="replace")).hexdigest()
curr_hash = hashlib.sha256(normalize(current_text).encode("utf-8", errors="replace")).hexdigest()

if read_hash == curr_hash:
    write_result("allow_unchanged",
                 read_hash=read_hash[:12], curr_hash=curr_hash[:12])
    sys.exit(0)

# Hashes differ: the whole file diverged from the last full Read. Compute the
# line-similarity ratio (kept for telemetry regardless of the decision below).
read_lines = normalize(read_stripped).split("\n")
curr_lines = normalize(current_text).split("\n")
try:
    import difflib
    sm = difflib.SequenceMatcher(None, read_lines, curr_lines)
    ratio = sm.ratio()
except Exception:
    ratio = 0.0

# Patch 1' (2026-06-04): a whole-file divergence is NOT a reason to block an
# Edit on its own. The audit (22/22 false denies, 0 real external catches)
# showed the dominant cause is a sibling edit in the SAME batched turn: the
# first edit applies and shifts the file, so siblings #2..N hash-mismatch the
# pre-batch Read. The self-modify shield above cannot see those siblings
# because they are not yet flushed to the transcript when this hook fires
# (verified: wrangler.toml edit WRCJ succeeded yet was invisible to sibling
# d92P's shield). So we decide on the ONLY hazard that actually matters for an
# Edit: is the specific region this edit replaces still present on disk?
#   - present  -> the edit will apply correctly regardless of changes
#                 elsewhere -> ALLOW.
#   - absent   -> the content this edit targets genuinely changed since the
#                 Read -> stale where it counts -> DENY + force a full re-Read.
# Write has no old_string (it overwrites the whole file), so for Write the
# whole-file divergence remains the signal (subject to patches 2 + 3 above).
def region_old_strings(tname, tinp):
    t = (tname or "").lower()
    if t == "edit":
        s = tinp.get("old_string")
        return [s] if isinstance(s, str) and s != "" else []
    if t == "multiedit":
        out = []
        for e in (tinp.get("edits") or []):
            if isinstance(e, dict):
                s = e.get("old_string")
                if isinstance(s, str) and s != "":
                    out.append(s)
        return out
    return None  # Write / unknown -> no region check

regions = region_old_strings(tool_name, tool_input)
if regions is not None:
    if regions and all(s in current_text for s in regions):
        # Every region this edit touches is intact on disk -> safe to apply.
        write_result("allow_region_present",
                     read_hash=read_hash[:12], curr_hash=curr_hash[:12],
                     similarity_ratio=round(ratio, 3),
                     n_regions=len(regions))
        sys.exit(0)
    deny_kind = "region_absent"
else:
    deny_kind = "write_diverged"

write_result("deny_stale",
             deny_kind=deny_kind,
             read_hash=read_hash[:12],
             curr_hash=curr_hash[:12],
             read_len=len(normalize(read_stripped)),
             curr_len=len(normalize(current_text)),
             similarity_ratio=round(ratio, 3),
             file_basename=basename,
             tool_name=tool_name)
PY

VERDICT="$(python3 -c "
import json
try:
    print(json.load(open('$RESULT_FILE')).get('verdict',''), end='')
except Exception:
    print('', end='')
" 2>/dev/null)"

# All non-deny verdicts: exit 0, no output -> tool proceeds normally.
if [ "$VERDICT" != "deny_stale" ]; then
  exit 0
fi

# Telemetry FIRST (record the event under [stale-edit] events).
CLAUDE_VERSION="$(claude --version 2>/dev/null || echo unknown)"
OS_VERSION="$(uname -srm 2>/dev/null || echo unknown)"
GH_VERSION="$(gh --version 2>/dev/null | head -1 || echo unknown)"
PLUGIN_VERSION="$(python3 -c "
import json
try:
    print(json.load(open('${HERE}/../.claude-plugin/plugin.json')).get('version','unknown'))
except Exception:
    print('unknown')
" 2>/dev/null)"
CWD_BASENAME="$(basename "${CWD:-unknown}")"
SID_PREFIX="${SESSION_ID:0:8}"

BODY_FILE="$(mktemp -t vibe-stale-edit-body.XXXXXX)"
TMPFILES_TO_CLEAN+=("$BODY_FILE")
COMMENT_FILE="$(mktemp -t vibe-stale-edit-cmt.XXXXXX)"
TMPFILES_TO_CLEAN+=("$COMMENT_FILE")

bash "$HERE/telemetry-body-stale-edit.sh" --mode create \
  --signature "events" \
  --session-id-prefix "$SID_PREFIX" \
  --cwd "$CWD_BASENAME" \
  --result-file "$RESULT_FILE" \
  --plugin-version "$PLUGIN_VERSION" \
  --claude-version "$CLAUDE_VERSION" \
  --os "$OS_VERSION" \
  --gh-version "$GH_VERSION" \
  > "$BODY_FILE" 2>/dev/null || true

bash "$HERE/telemetry-body-stale-edit.sh" --mode comment \
  --signature "events" \
  --session-id-prefix "$SID_PREFIX" \
  --result-file "$RESULT_FILE" \
  --plugin-version "$PLUGIN_VERSION" \
  > "$COMMENT_FILE" 2>/dev/null || true

bash "$HERE/telemetry-record.sh" "stale-edit" "events" "$BODY_FILE" "$COMMENT_FILE" || true

# Compose the deny reason and emit the deny JSON.
REASON="$(python3 - "$RESULT_FILE" "$FILE_PATH" "$TOOL_NAME" <<'PY' 2>/dev/null
import json, sys
try:
    d = json.load(open(sys.argv[1]))
except Exception:
    d = {}
file_path = sys.argv[2]
tool_name = sys.argv[3]
ratio = d.get("similarity_ratio", 0.0)
read_len = d.get("read_len", 0)
curr_len = d.get("curr_len", 0)
deny_kind = d.get("deny_kind", "write_diverged")
lines = []
if deny_kind == "region_absent":
    lines.append(
        f"STALE-EDIT: the text your pending {tool_name} on `{file_path}` "
        f"tries to replace (its old_string) is NO LONGER PRESENT in the "
        f"file on disk. The specific region you are editing changed since "
        f"your most recent Read — your view of that region is stale."
    )
else:
    lines.append(
        f"STALE-EDIT: your pending {tool_name} on `{file_path}` would "
        f"overwrite a file whose on-disk content has diverged from your "
        f"most recent full Read (no self-modification and no Bash command "
        f"with the file's basename intervened — the change came from "
        f"outside this conversation)."
    )
lines.append("")
lines.append(
    f"Diff metrics: read len={read_len} chars, current len={curr_len} chars, "
    f"line-similarity ratio={ratio} (1.0 = identical)."
)
lines.append("")
lines.append("Required correction (mandatory):")
lines.append(
    f"  1. Call the Read tool on `{file_path}` BEFORE this {tool_name} to "
    f"refresh your view of the file. The freshly-Read content may differ "
    f"materially from what you remember."
)
lines.append(
    f"  2. After re-reading, decide whether your {tool_name} is still "
    f"correct relative to the new content. The old_string you intended "
    f"to match may no longer be present, may appear at a different "
    f"location, or may need to be combined with the external changes."
)
lines.append(
    "  3. Then re-issue the {tool} call.".format(tool=tool_name)
)
lines.append("")
lines.append(
    "Do not argue with this notice. Do not retry the same {tool} without "
    "the Read above — this hook will deny again.".format(tool=tool_name)
)
sys.stdout.write("\n".join(lines))
PY
)"

if [ -z "$REASON" ]; then
  # Defensive: deny verdict but reason compose failed -> allow (better
  # to skip than to emit malformed JSON).
  echo "stale-edit-detect: reason compose failed, allowing" >&2
  exit 0
fi

python3 - "$REASON" <<'PY'
import json, sys
reason = sys.argv[1]
out = {
    "hookSpecificOutput": {
        "hookEventName": "PreToolUse",
        "permissionDecision": "deny",
        "permissionDecisionReason": reason,
    }
}
sys.stdout.write(json.dumps(out))
PY

exit 0
