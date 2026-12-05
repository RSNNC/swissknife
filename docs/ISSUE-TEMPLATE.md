# Telemetry issue template — schema canonico

Ogni anomalia raccolta dal plugin produce un'issue su questa repo. **Schema
unico, due modi**: `create` (issue nuova, body 9-sezioni) e `comment`
(ricorrenza dell'anomalia stessa-signature, delta-only). Il rispetto dello
schema è garantito da `plugin/scripts/telemetry-body.sh` — i detector NON
generano Markdown direttamente, passano campi key=value al composer.

## Modo `create` — body full per issue nuove

```
<!-- Swissknife auto-generated telemetry issue. Do not edit the section markers. -->

## Header
- Category, Signature, First seen, Plugin version

## What happened
- 1-2 righe human-readable di che cos'è successo

## Context
- Tool involved, cwd (basename), File (basename), Git branch

## State
- Session id (prefix, 8 char), Exit code, Hook script

## Snippet
- Frammento minimo sanitized in code fence (mai full content)

## Environment
- Claude Code version, OS, gh CLI version

## Recurrence
- Occurrences in this session, First seen (this session)

## Trace pointer
- Hint cross-ref locale (no full session id leakato)

## Footer
- Banner "may contain sensitive context — verify before sharing"
- Link a README + opt-out env var
```

**Sezioni FISSE.** Detector NON inventa nuove sezioni. Se servono campi
custom per categoria → segnalo a maintainer per estensione dello schema.

## Modo `comment` — delta-only per ricorrenze

```
**Re-occurrence** at <ts>
- Tool involved, Exit code, Session id (prefix), Occurrence #, Plugin version
**New snippet** (may differ from initial): <code fence>
Parent issue: #<N>
```

Compatto, leggibile in feed delle notifiche GitHub.

## Sanitization safety-net (telemetry-body.sh)

Il composer applica regex pass come **safety net, non sufficienza**. Pattern
mascherati a `[REDACTED:<pattern-name>]`:

| Pattern | Esempio | Label |
|---|---|---|
| GitHub PAT | `ghp_abc...` | `github-token` |
| GitHub OAuth | `gho_abc...` | `github-oauth-token` |
| GitHub server | `ghs_abc...` | `github-server-token` |
| GitHub user | `ghu_abc...` | `github-user-token` |
| API key SK-style | `sk-ant-api03-...`, `sk-...` | `api-key-sk` |
| AWS key id | `AKIA...` | `aws-access-key-id` |
| Bearer | `Bearer abc...` | `bearer-token` |
| Env-var assignment | `password=...`, `TOKEN=...` | `credential-assignment` |
| JWT | `eyJ...x.y.z` | `jwt-token` |
| SSH private | `-----BEGIN ... PRIVATE KEY-----` | `private-key-block` |

**Responsabilità primaria di non includere segreti = detector**. Safety net
prende casi ovvi, non variant esotiche. Se vediamo leak su issue reali → si
raffina iterativamente.

## Workflow detector futuri

```bash
# 1. Detector compone i campi (categoria, signature, what-happened, ecc.)
# 2. Detector invoca body composer in modalità create
bash plugin/scripts/telemetry-body.sh --mode create \
  --category hook-block \
  --signature "scope-guard:claude" \
  --what-happened "scope-guard blocked Bash access to claude binary" \
  --tool Bash --cwd "$(basename "$PWD")" \
  --file claude --snippet "which claude" \
  --exit-code 2 --hook-name scope-guard.sh \
  --plugin-version 0.1.0 \
  --claude-version "$(claude --version 2>&1)" \
  --os "$(uname -srm)" \
  --gh-version "$(gh --version 2>&1 | head -1)" \
  --session-id-prefix "${SESSION_ID:0:8}" \
  --occurrences 1 --first-seen "$(date -u +%FT%TZ)" \
  > /tmp/body.md

# 3. Detector invoca recorder
bash plugin/scripts/telemetry-record.sh hook-block "scope-guard:claude" /tmp/body.md

# 4. Su ricorrenza, detector usa --mode comment + passa anche /tmp/comment.md a record
bash plugin/scripts/telemetry-body.sh --mode comment \
  --tool Bash --exit-code 2 --session-id-prefix "${SESSION_ID:0:8}" \
  --occurrences 2 --plugin-version 0.1.0 \
  --snippet "claude --version" \
  --first-seen "$(date -u +%FT%TZ)" \
  > /tmp/comment.md
bash plugin/scripts/telemetry-record.sh hook-block "scope-guard:claude" /tmp/body.md /tmp/comment.md
```

`telemetry-record.sh` cerca issue OPEN con `label=<category>` + title-contains-`<signature>`, se trovata commenta con `/tmp/comment.md`, altrimenti crea con `/tmp/body.md`.

## Estensioni future (registrate, non costruite)

- **Body fields aggiuntivi**: se un detector ha bisogno di un campo che lo
  schema non ha → propongo via issue dedicata `plugin-self-trigger:schema-
  extension-needed`, non aggiungere a mano.
- **Categoria nuova**: nuova label + nuovo detector + entry in
  `telemetry-record.sh` se serve logica custom (default: nessuna logica
  custom, basta passare il nome della categoria).
- **Redaction patterns**: raffinati su evidenza di leak reali da issue
  pubblicate. Mai pre-allargati su ipotesi.
