# [FEATURE] Machine-readable hook I/O schemas shipped with the binary (`claude hooks schema --json`)

> Target repo: `anthropics/claude-code` · Draft 2026-06-11 · Status: POSTED 2026-06-12 as https://github.com/anthropics/claude-code/issues/67815

## Problem

Hook input/output contracts are documented only on the website, and the docs drift from the binary. Plugin authors discover the real contract by runtime probing, one painful field at a time. Three concrete exhibits from building a telemetry-first plugin ([org-j/vibe-next](https://github.com/org-j/vibe-next)), all on current versions:

1. **Documented field that does not exist.** The hooks doc stated SessionStart input delivers a `model` field. Runtime-falsified (probe 2026-05-29): the actual SessionStart input key set is `cwd, hook_event_name, session_id, source, transcript_path` — no `model`, and no `$CLAUDE_MODEL` env var either. Any plugin trusting the doc reads `undefined` forever, silently.

2. **Undocumented shape that breaks parsers.** The `AskUserQuestion` tool_result body shape (`Your questions have been answered: "<question>"="<answer>". …`) is not documented anywhere. Our telemetry recorded `answered_unparseable` for **100% of events for two weeks** (12/12 live events where the question was asked and answered, 2026-05-28 → 2026-06-11) until we reverse-engineered the shape from transcripts and rewrote the parser against it.

3. **Undocumented semantics that require probe batteries.** `PreToolUse.updatedInput` replace-vs-merge semantics are unspecified. We needed four runtime probes to characterize it on 2.1.172: it **replaces wholesale** (no per-field merge); omitting required fields fails loudly with schema validation naming the hook (good!); omitted optional fields silently fall to their defaults — including the spawned agent's frontmatter `model`. All load-bearing facts for any rewrite hook; none documented.

## Proposal

Ship the contracts **with the binary** and make them queryable:

```
claude hooks schema --json
```

emitting, per hook event, the input JSONSchema and the accepted output JSONSchema for the *installed* version — including tool_result shapes for built-in tools that hooks commonly parse (AskUserQuestion at minimum), and explicit semantics annotations where a schema can't express them (e.g. `updatedInput: replace`).

Benefits:
- Plugins validate against the binary they actually run under, not against a website snapshot; CI can diff schemas across versions.
- Doc drift becomes mechanically detectable (docs can be generated from the same source).
- Changelog entries for schema changes become enforceable ("schema version bumped") instead of best-effort prose.

## Environment

- Claude Code 2.1.172 (CLI), Linux
- Probe write-ups and the affected parser fix: https://github.com/org-j/vibe-next (commit `9ce9816` for the AskUserQuestion parser; plugin/scripts/model-router-enforce.sh header for the updatedInput characterization)
