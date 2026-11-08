# Project instructions

Release and installation workflow: [RELEASING](docs/RELEASING.md). Before an authorized publication of runtime changes, use `tools/release.py prepare` to advance both manifests and add notes, then verify Actions and the GitHub Release after pushing. The `stable` distribution branch is advanced by CI only; all authored commits stay on `main`.

Latest shared decisions and verified installation state: [VIBE NEXT 0.42.3](docs/UPDATE-0.42.3.md). Read this first for design agnosticism, host-specific model routing, releases and automatic updates; it supersedes incompatible historical notes.

Current decisions and update/install commands: [VIBE NEXT 0.38.0](docs/UPDATE-0.38.0.md); the design system skill added in [0.39.0](docs/UPDATE-0.39.0.md).
Shared Claude/Codex hook correction, Explain behavior and activation: [0.40.3](docs/UPDATE-0.40.3.md).
Read this for refoundation or deployment work; it supersedes historical plans and memory.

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

<!-- vibe-next research start -->
[vibe-next routing] Main conversation: source gathering for requested information research, including research inside a larger task, MUST delegate to 'vibe_research' on latest Luna. Broad/worldwide research needs distinct queries across multiple workers of that same role. Wait for evidence; keep judgment here. If unavailable, report it; never substitute another model. Recognize requests beyond the local hook's phrase list. For unmatched clarification requests, use vibe-explain to teach the previous reply's concepts. Quotes, negations and notifications are not requests. Inside 'vibe_research', collect evidence directly; do not spawn agents. For work on anything people see or touch (UI, UX, layout, components, motion, visual QA, design systems) that the local signals miss, use the 'design-system-generator' skill. [vibe-next design execution] When design-system-generator applies, source gathering stays with the research role; delegate visual visits/analysis, synthesis/build and scoped escalation through the native host roles: visual: 'vibe_design_visual' (gpt-6.1-terra); build: 'vibe_design_build' (gpt-6.1-sol); review: 'vibe_design_review' (gpt-6-astra). Read the skill's references/esecuzione.md and only this host's table before assigning activities. Review is only for an evidenced unresolved problem, not a routine stage. Use Chrome MCP or an equivalent interactive browser first for site visits; a blocked fetch is not a visit. Report unavailable roles/models/tools without silent substitution. Workers perform their brief directly and never spawn agents.
<!-- vibe-next research end -->
