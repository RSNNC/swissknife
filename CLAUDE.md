# CLAUDE.md — VIBE NEXT project context

**For Claude Code working in this repo: read this first.**

## What this repo is

**Research-first plugin, v0.35.1 refoundation.** Information research requested
anywhere in a user prompt must be delegated to the research role: latest Haiku
on Claude Code, latest Luna on Codex. Independent parallel research uses the
same role and model policy. The main agent retains judgment and the final answer.

User decision of 2026-10-12: this feature is required, without telemetry,
benchmarks or an experiment to decide whether to keep it. This instruction
supersedes the historical default-off/value-study gate for research. The
methodology and historical findings remain useful for other components.

## Hard rules (do not violate)

These are carried over from v1 METHODOLOGY (`docs/METHODOLOGY.md`). They survived the v1 closure because they are methodological, not technical:

- **Default-OFF for undecided components**. Research delegation is explicitly required by the user.
- **Explanation-gate 5-parti** before constructing anything (cosa/perché/risultato/contesto-utente/use-case concreto utente↔CC). Wait for explicit OK. One piece at a time.
- **Worth-Analysis 7-punti** before D4. Can kill by reasoning alone.
- **RHETORIC-GUARD**: the user disagreeing is not proof they're right. Verify with evidence before conceding. Equally: do not concede to defend the project either.
- **Verify-not-assume (Filter-6)**: never trust vendor source for a runtime claim; runtime is the arbiter.
- **Niente moonshot d'inferenza**: deterministic + explicit confirmation, never *"the model will figure it out"*.
- **Flag-don't-fix**: out of scope → flag and ASK, never silently fix.
- **Single-maintainer**: linear semantic commits on `main`, no feature branches / PR. Push is a separate explicit step.
- **No-risk-hedging**: the design eliminates risk, doesn't mention it as escape clause.

## Current implementation

- Claude plugin hooks: `plugin/hooks/hooks.json`. Research policy:
  `plugin/scripts/research_policy.py`; role: `plugin/agents/research.md`.
- Launch through `python3 tools/vibe.py claude` or `python3 tools/vibe.py codex`.
  The launcher uses the current published CLI. Codex reads its native model
  catalog before launch and generates the researcher configuration for Luna.
- Research is mandatory once requested; there is no word-list classifier or
  requirement that the prompt also request a code change.
- Explanation/read-honesty/claim/rhetoric detectors, old model-router, old
  model-guard, research-sweep and heartbeat dashboard have been removed.
- Existing stale-edit, project acceptance and Git utilities remain separately
  pending review. Their retained tests validate mechanisms, not research value.
- All plugin telemetry and GitHub exports were removed on user request
  (2026-10-13). Do not reintroduce event collection or exports. Research does
  not start reviewer processes.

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

## Historical evidence

Telemetry recorders, body composers and the auto-pull Stop recorder have been
removed, including telemetry-only state writes. The done-gate sentinel still
prevents repeated blocks; it is operational state, not event collection.

Historical audits, GitHub references and the private local analysis corpus are
retained as evidence of earlier decisions. Their telemetry instructions are
superseded by the removal decision above.
