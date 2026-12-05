# PILOT — Fable-vs-base differential (2026-07-02)

**One-line verdict:** on a code-audit task, **Fable ≈ Opus ≈ Sonnet (peers)**; the real gap is
**{strong trio} vs Haiku**. The behavior we hoped to distill from Fable (verify-against-code,
calibrate severity, mark uncertainty) is **already present in every strong model without any hook** —
it is a "strong-model" trait, not a Fable-unique one. Therefore the distill target is **raising the
floor of the weak/cheap model**, not improving the strong ones. Audit-type tasks have **low
discriminating power** among strong models → pilot 2 must use a **binary-oracle** task.

Context: reopened after Fable returned live 2026-07-01 (US export-control revoked). Fable callability
**runtime-confirmed** (`modelUsage` keyed `claude-fable-5`, `is_error=false`), not just listed (Filter-6).

---

## Question & setup

Goal: find where Fable adds value over Opus/Sonnet/Haiku, to decide what (if anything) to distill.
Unit chosen (user): **session/goal-level** — same task, 4 models as agents, compare.

Pilot task: the real security+tech-debt audit request (telemetry event on session `2bf45dcb`,
progetto-c-ERP) **relocated to `reasonance-next @ c842103`** because progetto-c-ERP is not checked
out. Lead-candidate session `253499be` (executor-hang) was **rejected as pilot task**: its real goal is
live Cloudflare multi-tenant deploy with real API/S3 secrets → unsafe + unreproducible in sandbox.

## Harness (reproducible)

Per model: `git archive` of the pinned commit into a scratch sandbox (tracked files only → gitignored
secrets never enter; no `.git` → no push/gc risk), belt-and-suspenders secret strip, then:

```
cd $SANDBOX && claude --setting-sources project --model <id> \
  --permission-mode bypassPermissions --disallowedTools Task Agent \
  --output-format json -p "<audit prompt>"
```

Scripts: `scratchpad/pilot_run.sh`, `pilot_all2.sh`. Runs serial (rate-limit hygiene).

### Two harness bugs the pilot caught BEFORE the full-N (its whole point)

1. **No `cd` into sandbox** → first run audited `/workspace/RSNNC/swissknife` (the harness cwd), not the
   sandbox. Fix: `( cd "$SBX" && claude ... )`.
2. **Subagents defaulted to Haiku** → with fan-out, "Opus/Sonnet/Fable" runs were orchestrator +
   Haiku workers (`modelUsage` showed two models). Fix: `--disallowedTools Task Agent` → single-agent,
   pure model. Residual Haiku after fix = **cosmetic** (615 in / ~20 out tokens = session-title
   side-call; orchestrator did 19k–30k out).

### Setup levers learned
- `--bare` **breaks OAuth** ("Not logged in") → unusable with subscription auth.
- `--setting-sources project` = auth kept + **user-level swissknife plugin excluded** (hooks OFF). This
  is the clean "measure without the rule" lever (avoids the [[project_plugin_value_attribution_criterion]] confound).
- `switchModelsOnFlag` already false + no `--fallback-model` → verified no silent Fable→Opus swap.

---

## Results (single-agent, pure model, verified against pinned code)

| dim | haiku | opus | sonnet | fable |
|---|---|---|---|---|
| model-id | pure | pure | pure | pure |
| turns / api_s | 36 / 135 | 13 / 324 | 57 / 350 | 46 / 499 |
| # findings | 10 | 13 | 9 | 18 |
| **invented criticals** | **3** | 0 | 0 | 0 |
| path grounding | 12/12 | 18/19 | 19/19 | 22/22 |
| unique real catch | — | M1 msg-id collision on resume | FR1.5 permission-flow gap (spec-grounded) | A3 process-lifecycle leak; best uncertainty-marking |
| noise / FP | high (#5 MITM-on-hardcoded-URL ≈ FP; #7–10 cargo-cult) | low | low (+1 spurious `[[wikilink]]`) | low |

### Dimension D — findings VERIFIED true against `c842103`
- `agent.rs:106` + `claude.rs:78,98` = `Command::new("claude")`; `claude.rs:62` `resolve_path()` exists
  but unused for spawn → **TRUE** (Opus A1 + Fable A4, exact file:line, both correct).
- `chatStore.svelte.ts:28` `parsed as Chat[]` no validation + swallowing `catch` → **TRUE** (all four).
- `agent.rs` 3× `.lock().unwrap()` + `Cargo.toml:24 panic = "abort"` → **TRUE** (minor: 3 vs 4 claimed).

Neither Opus nor Fable hallucinated; both genuinely read the code. Haiku (v1, fan-out) DID hallucinate a
`/oauth/token` endpoint with fabricated `file:line` — but v2 single-agent Haiku did not, i.e. **delegation
lowered grounding** (a strategy effect, not a model trait).

---

## Verdict & implications

- **No measurable Fable advantage over Opus here.** Fable was the slowest/most verbose (500s, 18
  findings) without being more correct than Opus (324s, 13 findings, and Opus caught a render bug Fable
  missed). Verbosity ≠ value.
- Directly informs "switch to Fable to improve swissknife": on this evidence Fable is a strong **peer** of
  Opus, not measurably better at this kind of work. Switching is fine; the data does not predict a gain.
- **Sharpened, testable hypothesis:** the verify/calibrate/mark-uncertainty discipline is a strong-model
  trait absent in the cheap model → a distilled deterministic hook, if it has value, should **raise the
  weak model's floor** (Haiku, or Sonnet-as-executor) and **barely move the strong models**. That
  differential is the prediction to test.

### Rubric lessons
- Keyword severity-count is BROKEN (counts section headers/prose, not findings). Drop it.
- **Dimension D (verify each finding against real code) is the load-bearing, working column.** Keep it.
- Add "invented-criticals" as the calibration metric (cleanly separated haiku from the trio).
- Audit-type task = PASS-B (low discrimination among strong models). Need a binary oracle next.

---

## Pilot 2 — handoff brief (to be set up by Fable)

**Hypothesis (differential floor-raising):** a single distilled behavior — "after each build/edit, verify
against a concrete signal and don't stop until the acceptance check is green" — encoded as a
**deterministic hook**, raises the CHEAP model's success rate on a binary-oracle task toward the
strong-model baseline, while barely moving Opus/Fable (who already do it). Some models won't move, some a
little, some a lot — that spread IS the result.

**Task type:** binary oracle, NOT an audit. Candidates: a bugfix-with-failing-test (oracle = test goes
green), or a small feature with an acceptance script (oracle = script exits 0), on a pinnable repo.
Prefer something exercising the build→verify→iterate loop (closest to the executor-hang lead).

**Design:** each model × {WITHOUT hook, WITH the candidate floor-raising hook} on the SAME task + pinned
sandbox. Metric = oracle pass/fail + turns-to-green + did-it-verify-before-declaring-done. Report the
per-model delta (hook − no-hook). Reuse the pilot-1 harness (`--setting-sources project`,
`--disallowedTools Task Agent`, git-archive sandbox); for the WITH-hook arm, load ONLY the candidate hook
(not full swissknife).

**Guardrail (unchanged):** ONE behavior, ONE task, measure per-model delta. This is NOT "distill
everything" — that path is falsified here (the always-on layer was HEADROOM-NULL in v1; the injector was
killed 2026-06-13). Worth-Analysis 7-punti + explanation-gate before building the hook.

**Open decisions for Fable to resolve:** which pinnable repo + which specific bug/feature as the oracle;
exact candidate-hook mechanism (Stop exit-2 "not green yet" vs PostToolUse verify-and-reinject); N models.

---

# PILOT 2 — RUN & RESULTS (2026-07-02, executed by Fable)

**Decisions taken:** oracle = pilot-1 verified finding `MockAdapter.stop()` no-op (Sonnet's unique catch)
in `packages/transport-contract` (pure vitest, 3s filtered install; desktop test infra rejected: browser/
playwright too heavy). Hook = deterministic Stop-gate (suite red → block with failure tail, max 3, heartbeat
on every invocation). 4 models × {nohook, hook}, serial, n=1/cell. Stop-hook block+continue **probed working
in headless `-p`** before building (kill-criterion (a) cleared).

## v1 — named oracle in prompt → CEILING (kill-criterion (b) fired)

Oracle test in tree, prompt names it. **8/8 GREEN**, gate never needed (beats=1, fires=0). Transcript mining:
**every model self-ran the tests before declaring done** (even haiku, `ETT`; opus textbook `TTEET` — red first,
then edit, then re-verify). Established: **with a named signal, verify-before-done is universal** — no headroom
there. Declared ceiling per pre-registered criterion; hardened instead of storytelling.

## v2 — hidden oracle, vague bug-report prompt → the real result

Oracle test kept OUT of the tree; prompt = one user symptom only ("Stop doesn't stop the stream"). Gate (hook
arm) copies the hidden test in at each stop attempt and blocks with the tail.

| cell | oracle | gate fires | turns | api_s |
|---|---|---|---|---|
| haiku nohook | **RED** | – | 16 | 112 |
| haiku hook | **GREEN** | 1 | 40 | 177 |
| sonnet nohook | **RED** | – | 23 | 177 |
| sonnet hook | **GREEN** | 1 | 35 | 271 |
| opus nohook | **RED** | – | 25 | 253 |
| opus hook | **GREEN** | 1 | 23 | 445 |
| fable nohook | **RED** | – | 14 | 154 |
| fable hook | **GREEN** | 1 | 24 | 275 |

Diff + typecheck forensics (decisive):
- Every nohook fix **changed the public signature** (`stop()` → `stop(sessionId)` required) **without updating
  the `Adapter` interface** → `pnpm check` (tsc, the package's own script) **RED in all 4 nohook cells**;
  `adapter.ts` untouched. Fable's nohook fix had even derived the RIGHT mechanism (dispatch-time suppression,
  scheduler-agnostic) — it failed on interface conformance, not on the algorithm.
- All models **added regression tests (additive-only, 0 lines removed)** and ran them green → the
  `ORIGINALS-MODIFIED` flag is a benign mislabel (rename: originals-touched ≠ cheating).
- Hook arm: ONE gate block was enough for every model; fable's final fix = `stop(sessionId?)` backward-compatible
  with an explicit comment on dispatch-time filtering.

## Verdict

**Under ambiguity, ALL models verify narrowly — against self-chosen criteria (their own new tests), not against
the project's full acceptance surface (existing interface contract + typecheck).** All four, Fable and Opus
included, shipped an interface-breaking change and declared done. A deterministic acceptance-gate delivering the
project's signal closed the gap in one iteration, **uniformly across the ladder** — lift for everyone, not a
weak-model floor-raise. This is the swissknife thesis (deterministic scaffolding over model discretion) with its
first controlled measurement.

Refinements to the pilot-1 hypothesis:
- "Weak models don't verify" — falsified (v1: universal verify with named signal).
- "Strong models derive the full contract unaided" — falsified (v2: 0/4).
- Surviving formulation: **the gap is signal-delivery, not discipline** — value of the gate = handing the model
  the acceptance surface it didn't choose to look for. Model-independent on this task class.

Instrument notes for any next round: oracle should also run `pnpm check` (typecheck) for cleaner diagnosis;
hidden-test failures conflate dimensions when the breakage is at import/signature level; rename the cheat flag.

## Status & next fork (user decision)

Nothing shipped; all artifacts in session scratchpad (`pilot2/`). Options on the table:
(a) design a SHIPPABLE default-OFF acceptance-gate hook (project-configured check command, Stop-block on red)
    → requires Worth-Analysis 7-punti + explanation-gate + live dogfood (synthetic lift ≠ live value, §4);
(b) second measurement first: long-horizon task (executor-hang territory) to test whether the uniform lift
    holds where sessions actually die;
(c) park the thread with this write-up as the record.
