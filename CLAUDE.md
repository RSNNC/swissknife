# CLAUDE.md — VIBE NEXT project context

**For Claude Code working in this repo: read this first.**

Release and installation workflow: [RELEASING](docs/RELEASING.md). Before an authorized publication of runtime changes, use `tools/release.py prepare` to advance both manifests and add notes, then verify Actions and the GitHub Release after pushing. The `stable` distribution branch is advanced by CI only; all authored commits stay on `main`.

Latest shared decisions and verified installation state: [VIBE NEXT 0.42.3](docs/UPDATE-0.42.3.md). Read this first for design agnosticism, host-specific model routing, releases and automatic updates; it supersedes incompatible historical notes.

Current decisions and install/update commands: [VIBE NEXT 0.38.0](docs/UPDATE-0.38.0.md); the design system skill added in [0.39.0](docs/UPDATE-0.39.0.md).
Shared Claude/Codex hook correction, Explain behavior and activation: [0.40.3](docs/UPDATE-0.40.3.md).
This shared note supersedes historical plans and local memories for deployment.

## Identità e direzione del progetto (decisione dell'utente, 8/11/2026)

- **Oggi Reasonance non c'entra con vibe-next.** Il lavoro di Reasonance (aggiornamenti
  propri, schermate, routing delle sue API) non va nelle issue, nei documenti o nei piani
  di vibe-next, né le cose di vibe-next vanno spostate su Reasonance. Un progetto che usa il
  plugin (per esempio il workspace REASONANCE) resta un utente come gli altri.
- **In futuro** vibe-next diventerà uno degli add-on di Reasonance (il termine è da
  confermare: addon, perk o plugin) e **resterà installabile da solo** come plugin delle CLI:
  Claude Code, Codex e altre future.
- **Nuovo nome**: `reasonance-sidekick` o `reasonance-wingman`, da decidere insieme
  ([#80](https://github.com/org-j/vibe-next/issues/80)).
- **Organizzazione e licenza**: il repository va portato sotto l'organizzazione GitHub RSNNC,
  legata a SANSEVIERIA OÜ (come legarla è da decidere), con la stessa licenza dei progetti
  SANSEVIERIA, la SANSEVIERIA License 1.0, applicata con la procedura aziendale
  ([#81](https://github.com/org-j/vibe-next/issues/81)). Fino ad allora vale l'attuale `LICENSE`.
- Nuovo nome, trasferimento e licenza si eseguono insieme all'utente, con una sola migrazione
  delle installazioni: cambiano id del plugin e registrazioni del marketplace, e la licenza è un
  atto legale. Questa decisione supera il piano storico «reasonance-framework» (luglio 2026).

## What this repo is

**Research-first plugin, v0.38.0 refoundation.** Information research requested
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
- **Worth-Analysis 7-punti** before D4. Can kill by reasoning alone.
- **RHETORIC-GUARD**: the user disagreeing is not proof they're right. Verify with evidence before conceding. Equally: do not concede to defend the project either.
- **Verify-not-assume (Filter-6)**: never trust vendor source for a runtime claim; runtime is the arbiter.
- **No speculative automation for undecided components**. The user explicitly
  authorized hybrid prompt routing: local signals are deterministic; semantic
  interpretation, query planning and explanations remain model work.
- **Flag-don't-fix**: out of scope → flag and ASK, never silently fix.
- **Single-maintainer**: linear semantic commits on `main`, no feature branches / PR. Push is a separate explicit step.
- **No-risk-hedging**: the design eliminates risk, doesn't mention it as escape clause.

## Current implementation

- Hybrid prompt routing: `plugin/scripts/prompt_signals.py` recognizes common
  Italian/English research and clarification requests locally. UserPromptSubmit
  injects only the relevant turn instructions. Ordinary prompts are silent.
- Broad/worldwide research receives distinct briefs and queries on the research
  role, with requested geographic coverage and concurrency within runtime limits.
- Every unique search-result URL is opened for data extraction or recorded as
  an explicit access gap. Return a complete per-URL inventory plus a synthesis;
  do not save context by omitting discovered URLs.
- Clarification hooks load the shared `vibe-explain` body directly and target the
  previous assistant reply. Teach unfamiliar definitions and prerequisites.
  Native skill selection is a fallback, not required for recognized signals.
  No always-loaded explanation body, extra explanation agent or format detector.
- Design skill routing (user decision 2026-10-25): the same matcher recognizes
  interface/design work in Italian and English (UI, UX, layout, popup, components,
  motion, design system…), skipping file names, quotes and negations, and injects
  the instruction to load `design-system-generator` (Claude: Skill tool; Codex:
  `.agents/skills/design-system-generator/SKILL.md`). The model judges relevance.
- Claude SessionStart and Codex AGENTS.md carry a short fallback for other wording.
  Recognizing known signals is deterministic; understanding arbitrary wording,
  planning queries, spawning agents and writing explanations remain model work.

- Permission prompts in bypass mode (user decision 2026-11-08): not a blanket
  deny. `plugin/scripts/permission_review.py` (PermissionRequest) has a tool-less
  Sonnet reviewer judge each prompt against the task in the transcript and allow
  it if it serves the task within scope, or deny with a safer alternative; a
  failed review denies, so no prompt waits. Other modes stay with the user;
  Codex is untouched. `denyInsteadOfPrompting` only denies, in every mode: unused.
- Claude plugin hooks: `plugin/hooks/hooks.json`. Research policy:
  `plugin/scripts/research_policy.py`; role: `plugin/agents/research.md`.
- Launch through `python3 tools/vibe.py claude` or `python3 tools/vibe.py codex`.
  The launcher uses the current published CLI. Codex reads its native model
  catalog before launch and generates the researcher configuration for Luna.
- Research is mandatory once requested, including inside mixed tasks. The local
  matcher covers common signals; the coordinator rule covers other wording.
- Explanation/read-honesty/claim/rhetoric detectors, old model-router, old
  model-guard, research-sweep and heartbeat dashboard have been removed.
- Planner/executor, stale-edit, old auto-pull and old done-gate are archived under
  `docs/archive/components-2026-10-13/`, outside native plugin discovery.
- Acceptance is opt-in through `.vibe-next/check.cmd`, with a legacy
  `.claude/done-gate.cmd` fallback. Main Stop runs the declared check regardless
  of editing tool. Failure requests one correction; unresolved retry stops with
  a visible failure result. Passing never triggers another model continuation.
- Git inspection is explicit: `python3 tools/git-status.py [--fetch]`. No startup
  fetch or Git menu. Additional automatic project memory/handoff is excluded
  by user decision (2026-10-13); use task-specific manual notes only when needed.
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
removed, including telemetry-only state writes. The rewritten done-gate uses
the native stop_hook_active input and keeps no persistent sentinel or event log.

Historical audits, GitHub references and the private local analysis corpus are
retained as evidence of earlier decisions. Their telemetry instructions are
superseded by the removal decision above.
