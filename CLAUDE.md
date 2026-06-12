# CLAUDE.md — VIBE NEXT project context

**For Claude Code working in this repo: read this first.**

## What this repo is

**Telemetry-first Claude Code plugin.** The previous iteration (`org-j/vibe-framework /vibe-next-v1-archived/`) was closed 2026-05-21 because its decisions were driven by synthetic D4 benches that didn't measure behavioral value in real sessions. This repo restarts from the methodology carried over (`docs/METHODOLOGY.md`) but with a **different operational model**:

> Hooks/skills/detectors are added one at a time, each capturing or acting on a class of live anomalies; their value is judged by **live dogfood with high N** (weeks of single-maintainer use + at least one second observer), **not** by synthetic D4 benches. D4 is reserved for in-domain questions (preventer precision/recall on a corpus, cost-quality token measurement, oracle prevalidation, knowledge-headroom §2) per `docs/METHODOLOGY.md §4` *dominio di validità del D4*.

## Hard rules (do not violate)

These are carried over from v1 METHODOLOGY (`docs/METHODOLOGY.md`). They survived the v1 closure because they are methodological, not technical:

- **Default-OFF / default-empty**. Code is not promoted by being written.
- **Explanation-gate 5-parti** before constructing anything (cosa/perché/risultato/contesto-utente/use-case concreto utente↔CC). Wait for explicit OK. One piece at a time.
- **Worth-Analysis 7-punti** before D4. Can kill by reasoning alone.
- **RHETORIC-GUARD**: the user disagreeing is not proof they're right. Verify with evidence before conceding. Equally: do not concede to defend the project either.
- **Verify-not-assume (Filter-6)**: never trust vendor source for a runtime claim; runtime is the arbiter.
- **Niente moonshot d'inferenza**: deterministic + explicit confirmation, never *"the model will figure it out"*.
- **Flag-don't-fix**: out of scope → flag and ASK, never silently fix.
- **Single-maintainer**: linear semantic commits on `main`, no feature branches / PR. Push is a separate explicit step.
- **No-risk-hedging**: the design eliminates risk, doesn't mention it as escape clause.

## Scope of THIS session

When working in this repo:
- The plugin scaffold is in `plugin/`. Hooks land in `plugin/hooks/hooks.json` only after a per-component explanation-gate + ratification.
- The telemetry recorder is `plugin/scripts/telemetry-record.sh`. Detectors call into it. Recorder logic = grep-based dedup via `gh issue list -l <category> --search <signature>`.
- All categorical labels live on this GitHub repo. Adding a category = adding a label + adding a detector + adding a section in the recorder.
- The body issue template lives in `docs/ISSUE-TEMPLATE.md` (TODO — v0 is in the recorder script, to be extracted + iterated).

## Carry-over from v1 (DO read before building)

- `docs/METHODOLOGY.md` — full carry-over. §4 *dominio di validità* + §4b.bis *5 confound* are the load-bearing additions.
- `docs/FINDINGS-v1.md` — what worked (§2 knowledge-novel-as-text) and what didn't (§5 trail including the v1 hook bilancio: 7 false-positive / 1 catch in session 6 dogfood).
- `docs/GLOSSARY.md` — terms.
- `docs/CC-BASELINE.md` — hook contract at v1 close. Verify at runtime if relying on it.

## NOT carry-over from v1 (deliberately abandoned)

- The always-on quality-layer hypothesis (5+ HEADROOM-NULL).
- Skill-as-procedure-recipe (Pezzo 6 v1+v2 NOT-VALIDATED).
- Any specific hook script that was D4-PASSED on synthetic corpus but had live-dogfood evidence of net-friction (see v1 FINDINGS §5).
- The 1:1 mapping "design → D4 banco → ship" — replaced by "design → live dogfood instrument → wait for data → triage with user → maybe ship".

## Telemetry destination

**This repo is PRIVATE during development** (verified 2026-06-12: `gh repo view` → `visibility: PRIVATE`). Telemetry issues are opened by the maintainer's own account on this private repo, labeled per category (see `gh label list -L 30`) — so today telemetry is single-account, not multi-user.

The original "public, consent-by-installation" model is **deferred to the eventual public release**. Direction ratified 2026-06-12: the public artifact will be a **clean extract of `plugin/` only** (shippable code), published separately, **with telemetry OFF by default** — the consent-by-installation model only holds while installer = maintainer. Research, analyses, corpus (`corpus/`, gitignored) and these working docs stay in THIS private repo and do not ship. See `docs/IMPLEMENTATION-PLAN-2026-06.md` → "Direzione di lungo periodo".
