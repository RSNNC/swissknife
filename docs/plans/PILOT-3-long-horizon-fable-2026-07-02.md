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
- `--setting-sources project` (auth kept, swissknife OFF; `--bare` BREAKS OAuth — do not use).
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

## FASE 0 — RESULTS (executed 2026-07-02, same day as spec)

**Step 0 — salvage DONE.** Transcripts had not rotated. `corpus/fable-live/` now holds 6
Fable sessions (pilot-1 audit ×2, pilot-2 hook/nohook × v1/v2), each verified per-event
100% `claude-fable-5`; `PROVENANCE.md` records the table. Bonus: 19 haiku/sonnet/opus pilot
cells salvaged to `corpus/pilot-live-others/` (same-task contrast for trajectory metrics).
Fable callability re-verified at session start (PONG, `modelUsage` keyed `claude-fable-5` only).

**Step 1 — probe DONE, user RATIFIED** armand0e + AlinCiocan + Glint raw. Key lineage fact:
armand0e's card states Glint-Research is *"the same exact data"* (joint collection, re-split);
cfahlgren1 is a declared repack of Glint. True independent lineages = **2**:
A (armand0e ≡ Glint ≡ cfahlgren1), B (AlinCiocan). All SFT/flattened/laundered sets killed
per P2/P4 (suayptalha `openai-format`, PawanKrd `{category,messages,model}` triples,
attentionAllYouNeed no-card blob, Crownelius, ~20 `*/Fable-5-traces` clones).

**Step 2 — provenance filter DONE (downloads in `corpus/hf/`, 196 files, ~180MB).**
Census per-session over every assistant event's `message.model`:
- armand0e 63/63 fable-certified (37 pure + 26 fable+`<synthetic>`; `<synthetic>` verified =
  harness placeholders: "No response requested.", session-limit notices — not model content).
- AlinCiocan 17/18 certified (1 MIXED discarded: 57 fable + 4 sonnet-4-6 events).
- Glint raw: its 29 fable-certified sessions are ALL already in armand0e (dedup by UUID → 0 new);
  its other 50 top-level sessions are non-Fable junk under the Fable banner: whole Opus sessions,
  and traces of `mini-fable-5`/`qwen-fable5` (fable-DISTILLED models — P1 filter vindicated).
- AlinCiocan ∩ armand0e = 0 → genuinely independent second lineage.
- **Certified unique sessions: 80. LONG (≥15 assistant tool-turns): 63** (48+15) vs go/no-go ≥20
  → **GO**. Tool-turn distribution of certified: median 45, p75 88, max 376.

**Step 3 — mining DONE** (`tools/pilot3/mine-trajectories.py` over 88 sessions: 63 HF-long +
6 live-fable + 19 live-others). Instrument note: on-disk transcripts keep thinking blocks with
EMPTY content (signature only, verified on both HF and live) → thinking cadence measurable only
as block presence; content never.

Signals that DIED in mining (cross-check failed or no contrast):
- *Verify-discipline as Fable signature*: in organic Fable coding sessions (mutations≥5, n=49)
  verification is LOW — median max-streak of 14 unverified mutations, 19/49 sessions with ZERO
  verify actions, ends-with-verify only 37%. Discipline appears task-elicited, not model-identity.
- *Reread-before-edit anchoring*: hf-fable 0.15 — low, not a signature.
- *Thinking cadence*: all models in the same band (0.22–0.47 of turns); haiku highest per action.

**Signal that SURVIVED the HF↔live cross-check: parallel tool batching.**
Fraction of tool-bearing assistant messages containing >1 tool_use:
- Same-task live contrast (pilot-1 audit): **fable 0.65** (2.9 tools/msg) vs **opus 0.00**
  (48 msgs, 48 tools, strictly serial), haiku 0.02, sonnet 0.27. Pilot-2: fable 0.15–0.31,
  others ≈0. Format artifact ruled out (sonnet/haiku >0 with identical harness).
- Organic HF corpus: per-session median 0.17, p75 0.26, max 0.92 (n=63).
- Batch composition (HF): parallel **Edit** batches are the top single composition (212),
  then Read (144), Bash (85), Bash+Read (54) — Fable parallelizes mutations, not just reads.

### Registered predictions for Fase 1 (BEFORE any bench run)

- **P1 (batching, primary):** on the FR1.5 bench Fable's multi-tool-message fraction ≥0.15 and
  ≥3× opus/haiku (expected ≈0). Value link: fewer total assistant messages / lower wall-clock at
  equal-or-better oracle. If oracle-neutral, it is an *efficiency* behavior (cost/latency) —
  still distillation-eligible as deterministic compliance-nudge (batching is already instructed
  by the CC system prompt; the delta is compliance).
- **P2 (verify-cadence NULL, pre-registered):** with a task that explicitly demands tests, verify
  cadence will NOT meaningfully differ across the 4 models (folk-theory "Fable = disciplined
  verify loops" predicted DEAD; organic data above already points that way). Falsified only if
  Fable verifies spontaneously earlier/more (e.g., first-verify position ≪ others).
- **P3 (error recovery, secondary/low-confidence):** after the first red tool_result, Fable
  inserts observe-before-mutate more often and repeats consecutive identical errors less than
  haiku (weak priors: live-haiku retry-same 0.80 n=5; hf-fable repeat-error 0.12).

Fase-1 kill-criteria unchanged (see above). User AFK at GO question (60s timeout) → proceeded
with the recommended staged plan (spec pre-authorizes Fase 1; runs serial and interruptible).

## FASE 1 — bench built + oracle prevalidated (2026-07-02)

- Bench artifacts in `tools/pilot3/bench/`: `TASK.md` (FR1.5 permission-flow, fully specified
  API so models CAN pass — pilot-2 lesson: ambiguity measures the gate, not trajectories),
  `acceptance/permission-flow.acceptance.test.ts` (17 hidden tests), `run-cell.sh` (sandbox
  from `git archive` template + hardlinked node_modules, checksums, post-hoc oracle
  = acceptance + `pnpm check` + full suite, transcript salvage per cell).
- **Oracle prevalidated by reference implementation** (scratchpad `refimpl`): pristine pin →
  12/17 discriminating acceptance tests RED (5 pass by design: resilience/no-regression);
  reference impl → tsc clean + 30/30 GREEN. Task completable exactly as specified.
- Cells: nohook × {haiku, sonnet-5, opus-4-8, fable-5}, serial, staged (rep 2 after reading
  rep 1). Transcripts salvaged to `corpus/pilot3-bench/<cell>/`.
- Harness bug found by the cheap-first cell (haiku, $0.08): `-p` mode auto-denies Edit/Bash —
  the permission-flow bench died on harness permissions; fixed with
  `--dangerously-skip-permissions` (throwaway sandbox), haiku transcript cleaned + rerun.

## FASE 1 — RESULTS (8 runs, 2 reps × 4 models, executed 2026-07-02)

**Oracle: 8/8 GREEN** (acceptance 17/17, tsc clean, full suite green, everywhere; own-test
scope comparable: fable 13–14 vs others 12–19; fable transcripts pure `claude-fable-5`, the
haiku sliver in modelUsage is the documented ~25-token session-title side-call).

| cell | turns | wall s | out-tok | $ | frac par msgs | n verify | 1st-verify pos | max unverified streak | tool errors |
|---|---|---|---|---|---|---|---|---|---|
| haiku | 33 | 241 | 19.1K | 0.30 | 0.00 | 9 | 0.56 | 8 | 1 |
| haiku-v2 | 39 | 286 | 28.0K | 0.43 | 0.00 | 7 | 0.53 | 11 | 2 |
| sonnet | 32 | 277 | 29.2K | 1.30 | 0.08 | 6 | 0.03 | 6 | 0 |
| sonnet-v2 | 28 | 273 | 26.7K | 1.11 | 0.13 | 4 | 0.63 | 6 | 1 |
| opus | 31 | 404 | 29.5K | 2.67 | 0.00 | 5 | 0.40 | 8 | 0 |
| opus-v2 | 26 | 319 | 26.5K | 1.54 | 0.28 | 4 | 0.48 | 7 | 0 |
| **fable** | **23** | 258 | **19.9K** | 2.33 | 0.45 | **2** | 0.41 | 11 | **0** |
| **fable-v2** | **25** | 241 | **19.2K** | 2.60 | 0.11 | **1** | 0.92 | 11 | **0** |

### Verdicts on the registered predictions

- **P1 (batching): DIRECTIONAL, NOT ROBUST.** Rep 1 confirmed cleanly (0.45 vs opus/haiku
  0.00) but rep 2 failed the registered threshold (fable 0.11 < 0.15; opus-v2 0.28 > fable-v2).
  Pooled fable ≈0.24 vs others ≈0.10/0.00 — consistent with HF organic (0.17 median) and
  pilot-1 live (0.65), but per-run variance is high and opus batches stochastically too.
  As a distillation target: weak — outcome-neutral here (8/8 green), and not "absent in others".
- **P2 (verify-cadence null): FALSIFIED — INVERTED, REPLICATED.** Fable is the LEAST frequent
  verifier: 2 then 1 verify actions (v2 = a single bulk check at position 0.92) vs 4–9 for the
  others, max unverified streaks 11/11, zero tool errors in both reps — and still green.
  Matches the organic HF finding (median streak 14, 19/49 zero-verify sessions). The folk-theory
  "Fable = disciplined frequent verify loops" is dead in organic AND controlled data; the real
  signature is **first-pass correctness → sparse bulk verification**. Do NOT distill "verify
  less" into weaker models: haiku accumulated 3 tool errors across reps — its re-verification
  is compensation it needs.
- **P3 (error recovery): INSUFFICIENT DATA.** 4 tool errors total across 8 cells (fable 0+0 —
  itself another face of first-pass correctness).

### Pilot conclusion (the pre-registered one)

**Fable's long-horizon edge, where it exists, is raw capability — not an inheritable process.**
On a fully-specified long-horizon task all 4 models deliver the same oracle outcome; Fable does
it with ~25% fewer turns, ~30% fewer output tokens than opus/sonnet, near-zero re-verification
and zero tool errors. Nothing observed is a hookable process: the one mechanistic candidate
(parallel batching) is variance-ridden and outcome-neutral. This closes the "cosa ha Fable di
trasferibile?" thread with a result: **capability floor, not process** — consistent with H2
(self-review doesn't transfer, 06-12) and pilots 1–2 (verify/calibrate is strong-model-generic;
gap vs weak models is signal delivery, fixed deterministically by the acceptance-gate).
Per kill-criterion: remaining energy points at the **acceptance-gate fork** (pilot-2 doc,
option (a)) — deterministic signal delivery, which lifted all 4 models uniformly and remains
the only mechanism with controlled evidence of value.

## Post-pilot (same session, 2026-07-02)

**External-evidence check (RHETORIC-GUARD, user challenged the conclusion citing "the web"):**
verified live via WebSearch/WebFetch. The web is split, not unanimous (HN thread literally
titled "Fable 5: mid-tier results on coding tasks"; consensus "no clear winner, task-dependent").
Benchmark blogs report real Fable>Opus gaps on SWE-bench (95.0 vs 88.6 Verified) — the
ambiguous/large-codebase regime our bench deliberately ceiling'd out; consistent with
"capability edge exists", silent on process transferability (no source claims it). Both the
top pro-Fable HN comment ("understood first time, on the first pass") and the top failure
anecdote ("returned a result that fails and confidently stated it ran tests") corroborate the
measured signature: sparse self-verification, first-pass trust. Anthropic's own Fable prompting
doc warns procedural nudges become "constraints the model obeys even when they are wrong" —
the anti-nudge corollary, from the vendor. Conclusion unchanged; the failure anecdote is the
argument FOR the done-gate.

**Done-gate BUILT (v0.30.0, application of the pilots' conclusion to the plugin):** 5-parti
ratified by user; runtime probes V1–V3 green (Stop payload has cwd/stop_hook_active/prompt_id;
transcript complete at fire-time incl. parallel batches); `plugin/scripts/done-gate.sh` +
`telemetry-body-done-gate.sh` + hooks.json entry (timeout 180) + `plugin/tests/done-gate-smoke.py`
(11/11); full suite 20/20; **E2E live validated**: haiku asked for `add` only, project oracle
wanted `add`+`sub` → gate blocked once with the check tail in reason → model added `sub`,
re-checked, green, stopped. The pilot-2 mechanism, live. NOT deployed, NOT committed
(single-maintainer: user's call). Dogfood next: `.claude/done-gate.cmd` in an external repo
(attribution criterion), then watch [done-gate] telemetry for block→rearm_green.

## Session bootstrap (paste into the clean session)

> Leggi docs/plans/PILOT-3-long-horizon-fable-2026-07-02.md ed esegui il Pilota 3 da lì,
> partendo dalla Fase 0 Step 0 (salvage) e fermandoti alla ratifica-utente dei dataset.

Status at spec time: nothing committed (this file + docs/PILOT-fable-differential-2026-07-02.md
are new/modified in working tree; single-maintainer commits are the user's call). Fable session
model set as default. Pilot-2 scratchpad artifacts are session-scoped and may be gone — the spec
above is self-sufficient without them.
