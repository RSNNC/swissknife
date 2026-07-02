# PILOT 3 — Long-horizon: does Fable have a transferable edge? (spec, 2026-07-02)

**Execute from a CLEAN context.** Read this file first, then only if needed:
`docs/PILOT-fable-differential-2026-07-02.md` (pilots 1+2 full record) and memory
`project_pilot_fable_differential_2026-07-02`. Everything required to run is in here.

## The question (user's, verbatim intent)

> capire cosa rende Fable così figo rispetto agli altri modelli AL DI LÀ del modello stesso,
> cercando di far ereditare il suo modo di ragionare anche agli altri modelli.

State of evidence (all 2026, this repo):
- **June (pre-ban):** one measured Fable-unique capability — latent-state/perception bug class
  (t1-naive-aware: fable 3/3, opus/sonnet/haiku SYSTematic fail). Transfer attempt via process
  (H2 self-review) MEASURED AND CLOSED 06-12: does NOT transfer (pass-2 recovers only variance
  misses). → capability (ceiling), not inheritable process.
- **Pilot 1 (07-02, audit task):** Fable ≈ Opus ≈ Sonnet peers. The verify/calibrate behavior is
  strong-model-generic, not Fable-unique.
- **Pilot 2 (07-02, hidden-oracle bugfix):** under ambiguity ALL 4 models fail identically
  (fable_nohook RED: broke the public Adapter interface, tsc red, verified only self-written
  tests). Deterministic acceptance-gate lifts ALL 4 in one block. Gap = signal delivery, uniform.
- **Not yet measured:** long-horizon agentic work — the territory of Fable's reputation
  (build→verify→iterate loops) and of the real executor death (`reasonance-next/253499be`).

**Pilot 3 asks:** on long-horizon tasks, does Fable show a *trajectory behavior* the others lack
that *correlates with better outcomes*? If yes → distill THAT one behavior (Fase 2). If no →
pre-registered conclusion: "Fable's edge, where it exists, is raw capability — not inheritable";
write it as a result, not a defeat.

## Hard constraints (user-ratified)

- **Corpus: SOLO dataset di Fable** (user directive 07-02). Enumeration restricted to Fable-trace
  datasets on HF; widened search terms (`fable-5 traces`, `claude code traces`, org
  `Glint-Research`, `teich`) serve ONLY to find Fable sets under other names — no generic or
  other-model corpora.
- HF traces generate **hypotheses, never verdicts**. Verdicts only from our controlled harness.
- No training, no redistribution; analysis stays in this private repo (`corpus/` is gitignored).
- Nothing ships from this pilot. Any hook candidate that emerges goes through Worth-Analysis
  7-punti + explanation-gate + user OK. Default-OFF throughout.
- Predictions registered BEFORE each run batch; kill-criteria declared up front; honor them
  (pilot 2 declared its ceiling and hardened instead of storytelling — keep that standard).
- Re-verify Fable callability at session start (runtime arbiter — export status can change):
  `claude --model claude-fable-5 -p "Reply: PONG" --output-format json` → `modelUsage` must be
  keyed `claude-fable-5` only.

## FASE 0 — Observational mining (hypothesis generation)

**Step 0 — SALVAGE FIRST (transcripts rotate; prefix `101d0841` was already lost to rotation).**
Copy today's runtime-verified live-Fable transcripts into `corpus/fable-live/` before anything:
- pilot-1 audit run + pilot-2 fable cells: dirs under `~/.claude/projects/` matching
  `*sbx-fable*` (v1+v2 sandboxes) and the pilot-1 fable sandbox `*sbx-fable*`/`*pilot*`;
  each contains one session `*.jsonl`. These are the provenance-clean control corpus
  (model-id runtime-verified `claude-fable-5` on 07-02).

**Step 1 — Enumerate + score (no downloads yet).** All Fable-trace datasets on HF against:
- **P1 provenance per-record** (model-id in stream or derivable) — KILL if absent.
- **P2 unflattened** (turns + tool_use/tool_result + thinking preserved) — KILL if SFT-flattened.
- P3 long-horizon (multi-turn agentic), P4 collection methodology stated, P5 license/use ok,
  P6 task-mix affine (agentic coding) — ranking criteria.
Probed 07-02 (evidence in conversation, re-verifiable from cards):
- `armand0e/claude-fable-5-claude-code` — **PASSED probe**: raw traces, multi-turn (up to 47 msg /
  115 tools), `teich` parser "filters model switches" ⇒ model metadata is in-stream ⇒ filterable.
- `AlinCiocan/fable-5-claude-code-traces` — name-equivalent, unprobed. Probe it.
- `Glint-Research/Fable-5-traces` — org armand0e collaborated with. Probe it.
- `Crownelius/Complete-FABLE.5-traces-2M` — **KILLED**: "post-closure compilation", no per-record
  model-id (aggregate-of-aggregates, provenance laundered).
- Excluded outright: `RESMP-DEV/Fable-GPT-5.5-*` (GPT), `*Fable-5-GLM-5.2*` (GLM),
  `Johnblick187/*` (5-model merge), all `*-sft`/`*-distill-*` sets that flatten (P2).
Present the scored table to the user; **user ratifies 1–3 datasets before download.**

**Step 2 — Provenance filter.** Parse raw records; keep ONLY sessions that are entirely
`claude-fable-5` with zero model switches; discard the rest. Report the surviving count of
LONG sessions (≥15 assistant turns with tool use). **Go/no-go: if <20 certified-Fable long
sessions survive across ratified datasets, skip HF and mine only `corpus/fable-live/`.**

**Step 3 — Mine trajectories** (certified HF sessions + our live corpus, jq pipelines as in
pilots: E/T sequences, tool cadence). Questions: verification cadence (how often does it check
against a concrete signal mid-task?), replan triggers, stop discipline (what precedes "done"?),
error recovery (what does it do after a red signal?), context re-anchoring on long tasks.
**Output: 2–3 candidate behaviors, each as a falsifiable prediction**:
"on long task X, Fable does Y (observable in trajectory), others don't, and Y correlates with
better oracle outcome". Cross-check every HF-derived pattern against `corpus/fable-live/`
(if a pattern appears only in HF traces and never in our clean corpus, distrust it).

## FASE 1 — Controlled long-horizon bench

**Task requirements:** genuinely multi-step (multi-file, spec-driven, ≥30 expected turns);
pinnable repo; independent binary oracle (hidden acceptance tests + typecheck + existing suite);
runnable in the sandbox harness without heavy infra.

**Recommended candidate:** implement the **permission-flow (FR1.5)** in reasonance-next
`packages/transport-contract` @ `c8421035842ed7f5f8f7510ad58947bc5ceee175` — pilot-1's
spec-grounded finding (Sonnet): the permission mechanism is UI-only, nothing emits
`permission_request`, no respond command. Pure TS, vitest infra (3s filtered install), spec
exists in REQUIREMENTS.md, multi-file (events + stream-json + adapter contract + mock), hidden
acceptance tests to be written by the harness author. Rejected alternatives: deleteChat
end-to-end (desktop test infra = @vitest/browser + playwright, too heavy — pilot-2 recon);
Rust process-lifecycle A3 (cargo build weight).

**Harness (reuse, all levers runtime-verified in pilots 1–2):**
- sandbox: `git archive <pin>` (tracked files only, no `.git`), secrets strip, hardlinked
  node_modules from a template, `( cd sandbox && claude ... )` — MUST cd (pilot-1 bug #1).
- `--setting-sources project` (auth kept, vibe-next OFF; `--bare` BREAKS OAuth — do not use).
- `--disallowedTools Task Agent` (single-agent purity — pilot-1 bug #2; residual haiku in
  modelUsage at ~20 out-tokens = session-title side-call, cosmetic).
- serial runs only (rate-limit hygiene, ab-collect lesson).
- oracle post-hoc by harness: hidden tests + **`pnpm check` (typecheck) + full suite** (pilot-2
  instrument lesson: vitest alone misses interface breakage), anti-cheat checksums on originals
  (label it `originals-touched`, NOT "cheat" — models legitimately add tests additively).
- instrumentation heartbeat on every hook invocation if any hook arm is used (fires=0 must be
  disambiguable — fire-only blindness lesson).
- per-cell transcript mining for trajectory metrics (E/T sequences, test-run counts, cadence).

**Cells:** 4 models (haiku / sonnet-5 / opus-4-8 / fable-5) × nohook. No hook arm in Fase 1 —
the gate's uniform lift is already established (pilot 2); Fase 1 measures *spontaneous
trajectories* against the Fase-0 predictions. **Register predictions per model BEFORE running.**
If budget allows, 2 reps/cell (n=1 was pilot-2's declared limit; long-horizon variance is higher).

**Kill-criteria (declared now):**
- All 4 pass with similar trajectories → no edge on this class either → write the pre-registered
  conclusion (capability-not-process), close the thread, point remaining energy at the
  acceptance-gate fork (option (a) in the pilot-2 doc).
- Oracle turns out non-independent or flaky → fix instrument before interpreting anything.
- A Fase-0 prediction is confirmed as trajectory but does NOT correlate with oracle outcome →
  behavior is style, not value; kill it (verbosity ≠ value — pilot-1 lesson).

## FASE 2 — only if a Fable-delta emerges

Distill THE ONE winning behavior into a deterministic mechanism (hook/config, sandbox-only) and
re-run pilot-2 style: 4 models × {without, with}, per-model delta = the measurement. Then, and
only then, Worth-Analysis 7-punti for a shippable version + explanation-gate + user OK.

## Session bootstrap (paste into the clean session)

> Leggi docs/plans/PILOT-3-long-horizon-fable-2026-07-02.md ed esegui il Pilota 3 da lì,
> partendo dalla Fase 0 Step 0 (salvage) e fermandoti alla ratifica-utente dei dataset.

Status at spec time: nothing committed (this file + docs/PILOT-fable-differential-2026-07-02.md
are new/modified in working tree; single-maintainer commits are the user's call). Fable session
model set as default. Pilot-2 scratchpad artifacts are session-scoped and may be gone — the spec
above is self-sufficient without them.
