# VIBE NEXT

**Telemetry-first Claude Code plugin.** Captures live anomalies during real sessions as labeled GitHub issues on this repo, with the installing user's own `gh` account. **No synthetic D4 benches drive decisions** — the v1 lesson is that synthetic measurements were misapplied to a behavioral-value question they couldn't answer. Decisions about what to wire / ship / kill are driven by live dogfood data **only**.

> Successor to [`org-j/vibe-framework /vibe-next-v1-archived/`](https://github.com/org-j/vibe-framework/tree/main/vibe-next-v1-archived). v1 produced one validated positive (knowledge-novel-as-text §2) and a methodology that survives (`docs/METHODOLOGY.md`, including §4 *dominio di validità del D4* and §4b.bis *5 confound del rig comportamentale*). v1 ARCHIVED.md explains what carries over and what doesn't.

## Status

**Pre-alpha, v0.4.0.** This repo currently contains:
- Methodology + findings carried over from v1
- Plugin scaffold with the **first detector wired**: `explanation-gate`
- Telemetry recorder base script (`plugin/scripts/telemetry-record.sh`) + category-specific composer (`telemetry-body-explain.sh`)

The `explanation-gate` detector injects a 5-part explanation template on every user prompt (`UserPromptSubmit` hook), captures the model's response on `Stop`, opens or comments a per-session telemetry issue, and spawns an independent reviewer in a fresh `claude -p` subprocess that posts an auto-critique (with verbatim citation discipline) as a comment. Future detectors will be added one at a time on the same pattern.

Kill switches:
- `VIBE_EXPLAIN_GATE_DISABLE=1` — disables only the explanation-gate detector
- `VIBE_EXPLAIN_GATE_CRITIQUE_DISABLE=1` — keeps the detector but skips the reviewer subprocess
- `VIBE_TELEMETRY_DISABLE=1` — disables all telemetry plugin-wide

## What is telemetry, here

Each detector observes a class of anomalies (broad sense, deliberately wide), composes a canonical *signature*, and calls the recorder. The recorder:
1. Searches OPEN issues on this repo with the matching category label + signature
2. If found, **comments** on the existing issue with the new occurrence
3. If not found, **creates** a new issue with the labeled template

All issues are opened with the **installing user's gh account**. Privacy is the user's responsibility (consent by installing). The recorder includes minimal context, never full transcript.

## Install (for early adopters / co-maintainers)

```bash
# Requires gh authenticated (https://github.com/cli/cli#authentication)
# Once available on marketplace, install instructions go here.
```

**Not yet ship-ready.** Detectors and marketplace publishing land iteratively.

## Documentation

- `docs/METHODOLOGY.md` — decision process (carried from v1, do not modify lightly; §4 + §4b.bis are the load-bearing learnings)
- `docs/FINDINGS-v1.md` — empirical record from v1 (read for *what did not work, and why*)
- `docs/GLOSSARY.md` — terms
- `docs/CC-BASELINE.md` — Claude Code hook contract as of v1 (verify at runtime per *Filter-6*)

## License

MIT (see `LICENSE`).
