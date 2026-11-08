# Istruzioni del progetto

Leggi [CLAUDE.md](CLAUDE.md) prima di lavorare: è la fonte che comanda per questo repository, anche in
Codex, e vale per intero. Dove nomina ruoli o strumenti di Claude Code, usa gli equivalenti di Codex: la
tabella dei ruoli in CLAUDE.md e `plugin/skills/design-system-generator/routing.json` li indicano (per
esempio `vibe_research` al posto di `vibe-next:research`, `spawn_agent` al posto di `Agent`).

Il blocco seguente lo genera e lo aggiorna il launcher (`tools/vibe.py codex`): non modificarlo a mano.

<!-- vibe-next research start -->
[vibe-next routing] Main conversation: source gathering for requested information research, including research inside a larger task, MUST delegate to 'vibe_research' on latest Luna. Broad/worldwide research needs distinct queries across multiple workers of that same role. Wait for evidence; keep judgment here. If unavailable, report it; never substitute another model. Recognize requests beyond the local hook's phrase list. For unmatched clarification requests, use vibe-explain to teach the previous reply's concepts. Quotes, negations and notifications are not requests. Inside 'vibe_research', collect evidence directly; do not spawn agents. For work on anything people see or touch (UI, UX, layout, components, motion, visual QA, design systems) that the local signals miss, use the 'design-system-generator' skill. [vibe-next design execution] When design-system-generator applies, source gathering stays with the research role; delegate visual visits/analysis, synthesis/build and scoped escalation through the native host roles: visual: 'vibe_design_visual' (gpt-6.1-terra); build: 'vibe_design_build' (gpt-6.1-sol); review: 'vibe_design_review' (gpt-6-astra). Read the skill's references/esecuzione.md and only this host's table before assigning activities. Review is only for an evidenced unresolved problem, not a routine stage. Use Chrome MCP or an equivalent interactive browser first for site visits; a blocked fetch is not a visit. Report unavailable roles/models/tools without silent substitution. Workers perform their brief directly and never spawn agents.
<!-- vibe-next research end -->
