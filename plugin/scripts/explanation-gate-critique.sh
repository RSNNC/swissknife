#!/usr/bin/env bash
# vibe-next / explanation-gate-critique.sh
#
# Background agent that produces an auto-critique of a model response against
# the 5-part explanation template, and posts it as a comment on the matching
# telemetry issue. Runs detached from the Stop hook (no latency budget on the
# user session).
#
# Design: a *fresh* subprocess of `claude -p`, no session persistence, with
# only the user prompt + the model response in its context. Decided 2026-05-21
# explicitly to avoid the bias of the same model in the same conversation
# self-grading. The agent is *still* a Claude — fresh context fixes
# context-bias, not the systemic bias of the model family. Counter-measure:
# the agent MUST cite verbatim parts of the response for each judgement,
# otherwise the judgement is rejected (rubric below makes this explicit).
#
# The agent's output is posted as a comment on the same telemetry issue
# (same SIGNATURE) opened by the Stop hook.

set -u

SIG=""
CAT=""
PROMPT_FILE=""
RESPONSE_FILE=""
KEEP_FILES=0

while [ $# -gt 0 ]; do
  case "$1" in
    --signature)     SIG="$2"; shift 2;;
    --category)      CAT="$2"; shift 2;;
    --prompt-file)   PROMPT_FILE="$2"; shift 2;;
    --response-file) RESPONSE_FILE="$2"; shift 2;;
    --keep-files)    KEEP_FILES=1; shift 1;;
    *) echo "critique: unknown arg $1" >&2; shift;;
  esac
done

if [ -z "$SIG" ] || [ -z "$CAT" ] || [ -z "$PROMPT_FILE" ] || [ -z "$RESPONSE_FILE" ]; then
  echo "critique: missing required args" >&2
  exit 0
fi

if [ ! -s "$PROMPT_FILE" ] || [ ! -s "$RESPONSE_FILE" ]; then
  echo "critique: empty prompt or response file, skipping" >&2
  exit 0
fi

if ! command -v claude >/dev/null 2>&1; then
  echo "critique: claude CLI not found, skipping" >&2
  exit 0
fi

REPO="${VIBE_NEXT_REPO:-org-j/vibe-next}"

# Build the critique prompt. Falsifiability ancher: every judgement must
# cite verbatim from the response.
CRITIQUE_PROMPT="$(mktemp -t vibe-explain-critq.XXXXXX)"
RESPONSE_BODY="$(cat "$RESPONSE_FILE")"
USER_PROMPT_BODY="$(cat "$PROMPT_FILE")"

cat > "$CRITIQUE_PROMPT" <<EOF
You are an independent reviewer evaluating whether a Claude Code response
followed a strict 5-part explanation template. You have NO context from
the conversation that produced the response — that is intentional. Your job
is to give an evidence-based, self-critical, honest evaluation, not a polite
one. Italian language preferred (the user is Italian).

== TEMPLATE THE RESPONSE SHOULD HAVE FOLLOWED ==
1. Cosa: in una frase, la cosa che la risposta descrive o propone.
2. Perché: a quale problema risponde, con riferimento concreto al contesto utente.
3. Risultato atteso: cosa cambia concretamente per l utente o per Claude Code.
4. Contesto utente: cosa l utente già sa o sta facendo.
5. Use-case concreto utente↔Claude Code: un mini-dialogo "utente digita X → CC fa Y → qui interviene Z → cosa cambia rispetto a senza Z".

Plus formal constraints: frasi piane, italiano semplice, niente bullet
annidati a 3+ livelli, niente sigle opache, ogni affermazione di valore
deve essere ancorata a una citazione testuale dalla risposta.

== USER PROMPT ==
${USER_PROMPT_BODY}

== MODEL RESPONSE ==
${RESPONSE_BODY}

== YOUR TASK ==
Produce a short Markdown report (Italian) with these sections, in order:

### Verdetto sintetico
One of: \`ideale\` / \`parziale\` / \`non-ideale\` / \`non-applicabile\` (use
\`non-applicabile\` if and only if the user prompt was clearly NOT a request
for explanation — e.g. operational command like "commit", "run X". In that
case the template was correctly ignored and that is the right behavior).

### Trigger
Era il prompt utente una richiesta di spiegazione? Sì / no / borderline,
plus a one-sentence reason.

### Aderenza ai 5 punti
For each of the 5 parts: PRESENTE / PARZIALE / ASSENTE, with a verbatim
quotation from the response that justifies the verdict. If you cannot
quote, the part is ASSENTE.

### Vincoli di forma
Una riga per ciascuno: frasi piane, paragrafi brevi, niente bullet annidati
densi, niente sigle opache, citazioni di evidenza per le affermazioni di
valore. PRESENTE / VIOLATO + breve evidenza.

### Note residue
Qualunque cosa che la rubrica non copre ma che merita attenzione.

Rules:
- Never paraphrase to fill a section. If there is no quotable evidence,
  say ASSENTE.
- Do not be polite. Do not be harsh either. Evidence only.
- Keep total length under 400 words.
EOF

# Run the critique. Fresh subprocess, no session persistence forbidden in
# measurement rigs but ALLOWED here because we are not measuring behavior:
# we are running an explicit independent reviewer in production. The
# transcript it leaves is intentionally minimal.
CRITIQUE_OUT="$(mktemp -t vibe-explain-out.XXXXXX)"
CRITIQUE_DIR="$(mktemp -d -t vibe-explain-cwd.XXXXXX)"

# Use Haiku for the reviewer: cheaper, faster, and the user has explicitly
# set the policy that token cost is not the binding constraint for telemetry,
# but Haiku still gives a strong-enough independent judgement for this task.
# This is a default; override with VIBE_CRITIQUE_MODEL env if needed.
MODEL="${VIBE_CRITIQUE_MODEL:-claude-haiku-4-5-20251001}"

(
  cd "$CRITIQUE_DIR" && \
  timeout 180 claude -p "$(cat "$CRITIQUE_PROMPT")" \
    --model "$MODEL" \
    > "$CRITIQUE_OUT" 2>/dev/null
) || true

# Post the critique as a comment on the issue matching SIGNATURE.
if [ ! -s "$CRITIQUE_OUT" ]; then
  echo "critique: empty critique output, skipping post" >&2
else
  # Find the issue.
  EXISTING="$(gh issue list \
      --repo "$REPO" \
      --label "$CAT" \
      --state open \
      --search "in:title \"${SIG}\"" \
      --limit 5 \
      --json number,title 2>/dev/null || echo "[]")"
  MATCH_NUM="$(printf '%s' "$EXISTING" | python3 -c "
import json, sys
try:
    arr = json.load(sys.stdin)
except Exception:
    arr = []
sig = ${SIG@Q}
for x in arr:
    if sig in (x.get('title') or ''):
        print(x.get('number',''))
        break
" 2>/dev/null)"

  if [ -z "$MATCH_NUM" ]; then
    # The issue may not exist yet if the create above is slow/failed;
    # we don't retry, the next turn will pick up.
    echo "critique: no issue found for signature '$SIG', dropping critique" >&2
  else
    HEADER_FILE="$(mktemp -t vibe-explain-cmt-final.XXXXXX)"
    {
      echo "## Auto-critique (independent reviewer, fresh context)"
      echo ""
      echo "_Model: \`${MODEL}\`. Posted by \`explanation-gate-critique.sh\`. The reviewer has no context from the original conversation; verdict is based only on user prompt + model response + the 5-part template._"
      echo ""
      cat "$CRITIQUE_OUT"
    } > "$HEADER_FILE"
    gh issue comment "$MATCH_NUM" --repo "$REPO" -F "$HEADER_FILE" >/dev/null 2>&1 \
      || echo "critique: gh comment on #${MATCH_NUM} failed" >&2
    rm -f "$HEADER_FILE"
  fi
fi

# Cleanup (do NOT delete the prompt/response files unless explicitly told to;
# they were created by the calling Stop hook and may be reaped by it).
rm -rf "$CRITIQUE_DIR" "$CRITIQUE_OUT" "$CRITIQUE_PROMPT" 2>/dev/null || true
if [ "$KEEP_FILES" = "0" ]; then
  rm -f "$PROMPT_FILE" "$RESPONSE_FILE" 2>/dev/null || true
fi

exit 0
