#!/usr/bin/env bash
# vibe-next / telemetry-body.sh
#
# Compose a standardized Markdown body for a telemetry issue or comment.
# Used by detectors before they call telemetry-record.sh. Centralizes
# the body schema so every detector produces consistent issues.
#
# Modes:
#   --mode create   full 9-section body for a brand-new issue
#   --mode comment  delta-only body for a recurrence comment
#
# Fields (all optional except --mode + --category + --signature in create):
#   --category <label>            telemetry sub-category (e.g. hook-block)
#   --signature <str>             canonical key for dedup; echoed in body
#   --what-happened <str>         1-2 line human-readable description
#   --tool <str>                  tool involved (Bash, Edit, Read, ...)
#   --cwd <str>                   basename of cwd at event time
#   --file <str>                  basename of file involved (no full path)
#   --branch <str>                git branch name (if in repo)
#   --snippet <str>               minimal context snippet (sanitized; will
#                                 also be passed through the helper's
#                                 own safety-net regex)
#   --exit-code <int>             tool/hook exit code if applicable
#   --hook-name <str>             hook script that fired (if applicable)
#   --plugin-version <str>        VIBE NEXT plugin version
#   --claude-version <str>        Claude Code version (optional)
#   --os <str>                    OS short string (optional)
#   --gh-version <str>            gh CLI version (optional)
#   --session-id-prefix <str>     first 8 chars of session-id (cross-ref;
#                                 NOT the full id)
#   --occurrences <int>           occurrence count in this session
#   --first-seen <iso8601>        first occurrence timestamp
#   --parent-issue <int>          (comment mode) link to parent issue#
#
# Output: Markdown body to stdout. Exit 0 on success, 2 on usage error.
#
# Sanitization safety-net: scans the assembled body for credential-shaped
# substrings and replaces them with [REDACTED:<pattern>]. This is a
# safety net only — detectors are primary-responsible for not passing
# secret values.

set -u

MODE=""
declare -A F=()

while [ $# -gt 0 ]; do
  case "$1" in
    --mode)               MODE="$2"; shift 2;;
    --category)           F[category]="$2"; shift 2;;
    --signature)          F[signature]="$2"; shift 2;;
    --what-happened)      F[what]="$2"; shift 2;;
    --tool)               F[tool]="$2"; shift 2;;
    --cwd)                F[cwd]="$2"; shift 2;;
    --file)               F[file]="$2"; shift 2;;
    --branch)             F[branch]="$2"; shift 2;;
    --snippet)            F[snippet]="$2"; shift 2;;
    --exit-code)          F[exit_code]="$2"; shift 2;;
    --hook-name)          F[hook_name]="$2"; shift 2;;
    --plugin-version)     F[plugin_version]="$2"; shift 2;;
    --claude-version)     F[claude_version]="$2"; shift 2;;
    --os)                 F[os]="$2"; shift 2;;
    --gh-version)         F[gh_version]="$2"; shift 2;;
    --session-id-prefix)  F[session_id_prefix]="$2"; shift 2;;
    --occurrences)        F[occurrences]="$2"; shift 2;;
    --first-seen)         F[first_seen]="$2"; shift 2;;
    --parent-issue)       F[parent_issue]="$2"; shift 2;;
    *) echo "telemetry-body: unknown arg: $1" >&2; exit 2;;
  esac
done

case "$MODE" in
  create|comment) ;;
  *) echo "telemetry-body: --mode create|comment required" >&2; exit 2;;
esac

# Defaults for the recorder.
TS="$(date -u +%FT%TZ)"

# Helper: emit a key/value row only if value non-empty.
row() { [ -n "${2:-}" ] && printf -- "- **%s**: %s\n" "$1" "$2"; }

# Helper: code-block-fence-safe snippet (escape triple backticks).
fence_snippet() {
  local s="${1:-}"
  s="${s//\`\`\`/\\\`\\\`\\\`}"
  printf '%s' "$s"
}

# Compose body.
case "$MODE" in
  create)
    [ -n "${F[category]:-}" ] || { echo "telemetry-body: --category required in create mode" >&2; exit 2; }
    [ -n "${F[signature]:-}" ] || { echo "telemetry-body: --signature required in create mode" >&2; exit 2; }
    BODY="$(cat <<EOF
<!-- VIBE NEXT auto-generated telemetry issue. Do not edit the section markers. -->

## Header

- **Category**: \`${F[category]}\`
- **Signature**: \`${F[signature]}\`
- **First seen**: ${F[first_seen]:-$TS}
- **Plugin version**: ${F[plugin_version]:-unknown}

## What happened

${F[what]:-_(detector did not describe the event)_}

## Context

$(row "Tool involved" "${F[tool]:-}")
$(row "cwd (basename)" "${F[cwd]:-}")
$(row "File (basename)" "${F[file]:-}")
$(row "Git branch" "${F[branch]:-}")

## State

$(row "Session id (prefix)" "${F[session_id_prefix]:-}")
$(row "Exit code" "${F[exit_code]:-}")
$(row "Hook script" "${F[hook_name]:-}")

## Snippet

$( if [ -n "${F[snippet]:-}" ]; then printf '```\n%s\n```\n' "$(fence_snippet "${F[snippet]}")"; else printf '_(no snippet provided)_\n'; fi )

## Environment

$(row "Claude Code" "${F[claude_version]:-}")
$(row "OS" "${F[os]:-}")
$(row "gh CLI" "${F[gh_version]:-}")

## Recurrence

- **Occurrences in this session**: ${F[occurrences]:-1}
- **First seen (this session)**: ${F[first_seen]:-$TS}

## Trace pointer

$( if [ -n "${F[session_id_prefix]:-}" ]; then printf 'Local sessions starting with \`%s\` may have related context (cross-ref only on the installing user'"'"'s machine; the full session id is NOT included).\n' "${F[session_id_prefix]}"; else printf '_(no trace pointer)_\n'; fi )

---

_Auto-generated by VIBE NEXT plugin telemetry recorder. May contain sensitive
context — verify before sharing. See [README](https://github.com/org-j/vibe-next)
for opt-out (\`VIBE_TELEMETRY_DISABLE=1\`)._
EOF
)"
    ;;

  comment)
    BODY="$(cat <<EOF
**Re-occurrence** at ${F[first_seen]:-$TS}

$(row "Tool involved" "${F[tool]:-}")
$(row "Exit code" "${F[exit_code]:-}")
$(row "Session id (prefix)" "${F[session_id_prefix]:-}")
$(row "Occurrence #" "${F[occurrences]:-}")
$(row "Plugin version" "${F[plugin_version]:-}")

$( if [ -n "${F[snippet]:-}" ]; then printf '**New snippet** (may differ from initial):\n```\n%s\n```\n' "$(fence_snippet "${F[snippet]}")"; fi )

$( if [ -n "${F[parent_issue]:-}" ]; then printf 'Parent issue: #%s\n' "${F[parent_issue]}"; fi )
EOF
)"
    ;;
esac

# Sanitization safety-net. Mask credential-shaped substrings. Patterns
# are conservative; tighten or loosen iteratively as we observe false
# positives / leaks in real telemetry issues. Each pattern -> a named
# label inserted in place.
# Note: body is passed via env var (VIBE_BODY) because `python3 - <<HEREDOC`
# consumes stdin as the script, leaving no stdin for sys.stdin.read().
VIBE_BODY="$BODY" python3 <<'PY'
import os, re, sys
body = os.environ.get("VIBE_BODY", "")
patterns = [
    # GitHub tokens
    (r'\bghp_[A-Za-z0-9]{20,}',                'github-token'),
    (r'\bgho_[A-Za-z0-9]{20,}',                'github-oauth-token'),
    (r'\bghs_[A-Za-z0-9]{20,}',                'github-server-token'),
    (r'\bghu_[A-Za-z0-9]{20,}',                'github-user-token'),
    # Anthropic / OpenAI / generic API keys
    (r'\bsk-(?:ant-)?[A-Za-z0-9_\-]{20,}',     'api-key-sk'),
    # AWS access key id
    (r'\bAKIA[0-9A-Z]{16}\b',                  'aws-access-key-id'),
    # Bearer tokens
    (r'(?i)\bBearer\s+[A-Za-z0-9_\-\.=]{16,}', 'bearer-token'),
    # Common env-var-like assignments
    (r'(?i)(?:password|passwd|pwd|secret|token|api[_-]?key|access[_-]?key)\s*[=:]\s*[^\s"\'`]{6,}',
                                                'credential-assignment'),
    # JWT-looking strings (3 base64 segments)
    (r'\beyJ[A-Za-z0-9_\-]{8,}\.[A-Za-z0-9_\-]{8,}\.[A-Za-z0-9_\-]{8,}\b',
                                                'jwt-token'),
    # SSH private key header
    (r'-----BEGIN (?:RSA |OPENSSH |EC |DSA )?PRIVATE KEY-----',
                                                'private-key-block'),
]
for pat, label in patterns:
    body = re.sub(pat, f"[REDACTED:{label}]", body)
sys.stdout.write(body)
sys.stdout.write("\n")
PY
