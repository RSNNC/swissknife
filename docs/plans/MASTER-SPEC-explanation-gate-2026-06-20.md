# MASTER SPEC — best-of-both inject-hooks (swissknife)

**Date:** 2026-06-20 · **Plugin baseline:** v0.21.0 · **Status:** ACTIVE · **Owner:** single-maintainer
**Scope:** plugin-wide *structure* (principles §1 + pattern §2 are general to every inject-hook); **explanation-gate is the first worked instance** (§3) in detail; other hooks are stubs (§4), triage-first.
**Relates to:** `IMPLEMENTATION-PLAN-2026-06-13.md` (broader tracks). **Governing rules:** `/CLAUDE.md` Hard-rules + `docs/METHODOLOGY.md` — this spec does not override them.

---

## §0 — Goal, and what "measurable" honestly means

**Goal:** a *deterministically-gated injection whose injected CONTENT measurably improves Opus's reasoning.*

Best-of-both = the reliability of a deterministic hook trigger + the semantic richness of a skill, via one primitive we already own — the **inject-hook**: a deterministic cue-gate that emits **guaranteed `additionalContext`** (unlike skill.md, model-decided and prone to not firing in long contexts). `explanation-gate-inject.sh` already IS this (verified live 2026-06-20). We are not inventing the mechanism — we are fixing its two halves (trigger *precision*, content *value*) and building the *measurement*.

**Honest measurement chain (the load-bearing clarification):**
- **Check-rate (item B) measures COMPLIANCE only** — "was the injected template applied?" (markers≥2). It gives the missing *denominator*; it does **NOT** measure value. We already proved marker-count is a *bad* value proxy (a well-reasoned prose answer scores as non-compliant).
- **VALUE ("did it improve reasoning?") is measured by live dogfood quality judgment** (the methodology's primary instrument — `CLAUDE.md`), with check-rate as a supporting denominator, **not** as the value metric itself. Per `docs/METHODOLOGY.md §4`, behavioral value is NOT a D4 question.
- Therefore "measurable" in the goal = *dogfood-quality-judgment (value) + check-rate (compliance denominator)* — never "compliance rate = value."

---

## §1 — Ratified principles (general; constrain every item)

1. **Plugin-value attribution criterion** (memory `project_plugin_value_attribution_criterion`). A value/misfire claim is admissible **only from a repo WITHOUT the matching rule in its CLAUDE.md**; inside swissknife it is confounded. Keep the two attributions separate and **do not collapse them**: *injection-attribution* (did the hook fire? — clean by construction, the text is bespoke) vs *value/behavior-attribution* (did it change/improve what I did? — needs an external-repo turn). The #70 events are injection-attributable to the plugin; their *value* reading still obeys this rule.
2. **Goal-first, not tool-first** (memory `feedback_goal_first_not_tool_first`). Reason from the result, not the operation in hand; don't mistake a tool's limit for the idea's limit; earn critique by attempting goal-first first.
3. **Measurement gates content — and name which measurement.** No content/value claim ships until (a) check-rate exists (compliance denominator) AND (b) a dogfood-value read is possible. Compliance alone is insufficient. Shipping on compliance-as-value = v1's closure cause.
4. **Fable bounds** (memory `project_fable_removal_deadline`; existing material in `docs/plans/DESIGN-FABLE-ARTIFACTS.md`). Already-collected Fable info = legitimate design input. NEW collection impossible (disabled 2026-06-12). Anything distilled must become **deterministic trigger + explicit content** (no "Opus will channel Fable" — moonshot, forbidden), and its value is unprovable until B + dogfood.
5. **Carried hard rules:** default-OFF, 5-parti per component before building, one piece at a time, flag-don't-fix, no-risk-hedging, push is a separate explicit step.

---

## §2 — The pattern (general to every inject-hook)

Each inject-hook is improved along the same three axes, in this dependency order (goal-derived):

- **A — trigger precision.** Narrow the deterministic cue-gate so injection (and telemetry) fire on the *right* turns. De-noises both the token-tax and the telemetry.
- **B — check-rate measurement.** Record compliant turns too, not only anomalies — so we have a denominator. **Reference implementation already exists:** `model-router` (#76, "compliance AND non-compliance — check-rate, not fire-only"). B precedes value work because without a clean denominator the value read is garbage; **A precedes B** because A cleans that denominator.
- **C — content value.** Decide what the injection should *induce* (goal-first), measured by dogfood-quality (value) once B gives the denominator. Includes Fable distillation. Feasibility-gated where the trigger is fuzzy.

**Validation criterion (applies to every item — fix for the old "done" ambiguity):** an item touching a live detector is *validated* only after the methodology's live-dogfood-high-N window (`CLAUDE.md`: weeks of single-maintainer use + ≥1 second observer), operationalized as a **measurable predicate per item** (stated in each item's Acceptance). Until then it is *shipped-provisional*. **Rollback path:** every detector has a kill-switch (e.g. `SWISSKNIFE_EXPLAIN_GATE_DISABLE=1`); a provisional item that shows a new misfire class is reverted via kill-switch, not left live.

---

## §3 — Worked instance: explanation-gate

### Current state & evidence (2026-06-20)
- Issue **#70** is the dominant telemetry volume. Triage of 15 new events (12 with RAW): **9/12** are `<task-notification>` follow-ups → classifier misfire (runtime-confirmed: a task-notification payload with `?`+cue → `{"explanation_request": true, "anomaly": true}`); **3/12** genuine explanation requests answered in prose; **0/12** demonstrate the gate *helping* — not because none exist, but because successes are discarded (below).
- **Fire-only blindness:** `record.sh:247-251` records ONLY anomalies (markers<2); template-applied turns are never recorded → #70 can show misfire, is structurally **blind to value**.
- **Success metric wrong:** marker-count<2 flags good prose as failure (demonstrated live).
- **Cost caveat (fix #8):** fire-only also hides the *total* injection count, so the wasted-token figure is under-measured — A's saving is real but not precisely quantifiable from #70.
- **Data-quality crack (RESOLVED v0.23.1, item D):** the body's `interrog` field used a subset regex divergent from the SSOT, printing `interrog=no` on genuinely-recorded events. Verified 2026-06-20; flag dropped (redundant post-B — every recorded event is is_explanation_request=true).
- **Missing test:** `classify.py:7` cites `plugin/tests/explanation-gate-replay.py` — it does **not** exist (only `explanation-gate-smoke.py`).

### A — system-wrapper guard · STATUS: DEPLOYED + LIVE v0.22.0 (2026-06-20) — installed=repo=0.22.0 (swissknife-health match, 0 STALE); dogfood validation predicate still open
- **What:** in `explanation-gate-classify.py:101` (`is_explanation_request`, shared SSOT for inject+record+body), early-return `False` when the stripped prompt starts with a system-wrapper tag — anchored to `<task-notification>` only (proven case; more wrappers need their own evidence).
- **Why:** 9/12 #70 events; the imperative guard (`classify.py:57-76`) can't catch it (first-word on `<task-notification>` is empty — `<` not in `_FIRST_WORD:49` strip set). Runtime-verified.
- **Result:** one point in the shared predicate fixes BOTH the wasted injection (`inject.sh:149`, gated on `IS_EXPL`) AND the false record (`record.sh:247-251`). No false-negative risk: a real prompt never begins with the literal tag (runtime controprova holds). It is a narrowing — the conservative direction the recorder already prefers (`record.sh:230-235`).
- **Acceptance:**
  - [x] task-notification with `?`+cue → `False`; genuine explanation prompt → still `True` (smoke 14/14; runtime controprova).
  - [x] **Created** `explanation-gate-replay.py` (real-transcript harness, gates wrapper-fires==0). Real-data before/after on `-workspace-progetto-a-backoffice` (16 files): **7 → 0** task-notification misfires (guard OFF→ON, same shared module).
  - [x] full suite green (manifest-valid 21/21, explanation smoke 14/14, replay PASS); version bump 0.22.0 + changelog.
  - [ ] *Validation predicate (post-deploy, still open):* over the next dogfood window, the task-notification misfire class → 0 new #70 events, no new misfire class. Else revert via `SWISSKNIFE_EXPLAIN_GATE_DISABLE`.

### B — check-rate telemetry · STATUS: DEPLOYED + LIVE v0.23.0 (2026-06-20) — installed=repo=0.23.0 (swissknife-health match, 0 STALE); compliance denominator now accruing
- **What (built):** the Stop recorder now records BOTH outcomes on explanation-request turns — `kind=anomaly` (markers<2) AND `kind=complied` (markers≥2) — on #70, giving a denominator. Decision in the shared classifier (`outcome_kind` + CLI `kind`); recorder branches + passes `--kind`; composer renders `complied` lightweight (no raw snippet even under `SWISSKNIFE_TELEMETRY_RAW=1`). Telemetry-only, no model-behaviour change.
- **Why:** §3-evidence — #70 could not measure even the compliance base-rate (fire-only). Prerequisite for any value read.
- **Decision-rule (SET, per fix #4):** the **external-repo (plugin-attributable)** compliance rate routes C — ~<20% = injection ignored on genuine requests → open **C1**; ~>60% = behaviour changes → question becomes does-compliance-equal-value (**dogfood**, not telemetry); in between = keep measuring. Thresholds provisional, fixed on the first real denominator.
- **Design choice (resolved):** per-turn recording (model-router style), `kind` field on the same #70 aggregator; compliant events lightweight. Sampling/rollup deferred unless dogfood shows spam.
- **Acceptance:** [x] mechanism built + validated (smoke 14/14 w/ kind, composer eyeball complied=lightweight / anomaly=full, manifest 21/21, replay PASS). [x] *post-deploy read (2026-06-27, telemetry-check):* **27 post-B events (06-21→06-27), 11 complied / 16 anomaly = ~41% compliance** — **labelled "compliance, NOT value."** Attribution per §1.1: every mappable session is **external** (UMBRA-HANDS, progetto-a); no swissknife-internal turn in the window → clean plugin-attributable denominator. **Decision-rule verdict: 41% is in the 20–60% "in-between" band → keep measuring; C stays gated, NOT opened on the denominator alone.** Caveat (confirms §0): the anomaly bucket is polluted with the highest-value verify-not-assume prose (markers=0), so 41% measures template-format compliance, not value — and those RAWs are direct content signal for C1 when opened.

### C — content value (split into 3 distinct strands, all gated on B) · STATUS: OPEN
- **C1 — purpose/metric rethink.** Decide what the gate should *induce* (goal-first), not what template to format. Candidate: induce reasoning discipline before deciding (causal attribution; goal-first; tool-limit≠idea-limit; attempt-before-critique — memory `feedback_goal_first_not_tool_first`). Replaces marker-count as the notion of "success."
- **C2 — Fable distillation.** Distill `docs/plans/DESIGN-FABLE-ARTIFACTS.md` + collected notes into candidate *trigger words + injected content*; parallel research; value validated only post-B via dogfood.
- **C3 — candidate new reasoning-honesty detector** (sibling of rhetoric-guard / read-honesty / `concession_no_evidence`). **Feasibility gate:** can "tool-first / lazy-critique" be detected *deterministically*? If not, it is not a detector — at most an injection on a deterministically-gated turn class. Settle feasibility before any build (no moonshot).

---

## §4 — Other inject-hooks (same pattern §2; triage-first, TBD)

Stubs only — no detailed plan until each has a fresh #-issue triage like §3. Statuses from memory `project_hooks_audit_2026-06-11`, to be re-verified at runtime before acting.

| hook | issue | known status (memory; verify) | next step |
|---|---|---|---|
| model-router | #76 | **already check-rate** — the B-pattern exemplar | mine as B reference; no A/B/C debt known |
| rhetoric-guard | #77 | inert (replay 0/91 + 9/9 shielded) | triage #77 → A or kill decision |
| claim-without-search | #71 | mis-aimed | triage #71 → A |
| read-honesty-gate | #72 | block B1-tightened, deferred (keep+measure FP) | triage #72 → B before B3 removal |
| auto-pull-main | #74 | **v0.24.0 (2026-06-27):** `answered_unparseable` split into `answered_other` (off-menu/free-text, working-as-intended) vs true format-miss + `SWISSKNIFE_TELEMETRY_RAW` answer snippet | **wait-for-data:** next check — ~all `answered_other` ⇒ close #74; residual `answered_unparseable` ⇒ raw shows shape ⇒ fix label map |
| model-guard | — | fable-blind regex (now moot post-Fable-removal) | re-scope or retire |
| stale-edit | #73/#75 | split issue (dedup) | investigate split, not consolidate |

---

## §5 — Execution protocol (per item)
1. Goal-first restatement → 2. 5-parti → 3. explicit OK → 4. build (default-OFF / narrowing) → 5. tests + replay on real labelled sample → 6. version bump + changelog → 7. (separate) push + deploy + `/swissknife-health` installed-vs-repo match → 8. enter *shipped-provisional*; validate against the item's predicate over the dogfood window (§2); revert via kill-switch on regression → 9. update this spec + memory. **One item at a time.**

## §6 — Open questions / parking lot
- C3 feasibility: deterministic trigger for reasoning-discipline injection.
- ~~`interrog=no` body-vs-predicate disagreement~~ — RESOLVED v0.23.1 (item D): flag dropped (redundant post-B + divergent subset regex).
- Whether B should retro-fit every fire-only hook in §4 (likely yes; sequence after explanation-gate proves the pattern).

## §7 — Status log
- 2026-06-20 — spec created (hybrid scope). Principles §1 + pattern §2 ratified this session. A: 5-parti done, awaiting build go. B/C scoped; C split into C1/C2/C3. §4 stubs listed.
- 2026-06-20 — **item A BUILT (v0.22.0)**: system-wrapper guard in `explanation-gate-classify.py`; new `explanation-gate-replay.py`; smoke +`FP-system-wrapper-tasknotif` (14/14). Local validation green; real-data before/after **7→0** on progetto-a-backoffice.
- 2026-06-20 — **item A DEPLOYED + LIVE (v0.22.0)**: committed `867f1ed`, pushed `origin/main`; `/plugin` update + `/reload-plugins` + `/swissknife-health` → installed=repo=0.22.0, **match**, **0 STALE**, 15/15 detectors ran. Dogfood window for A open (predicate: 0 new task-notification events on #70).
- 2026-06-20 — **item B BUILT (v0.23.0)**: check-rate telemetry — recorder records `kind=anomaly`+`kind=complied`; `outcome_kind` in the shared classifier; composer `--kind` (complied lightweight). smoke 14/14 (kind), manifest 21/21, replay PASS, composer eyeballed. Decision-rule SET.
- 2026-06-20 — **item B DEPLOYED + LIVE (v0.23.0)**: committed `e98bfcf`, pushed `origin/main`; `/plugin`+`/reload-plugins`+`/swissknife-health` → installed=repo=0.23.0, **match, 0 STALE**, 15/15 ran. **Compliance denominator now accruing on #70.** **C is gated on the first real denominator** — read it at the next telemetry-check before opening C.
- 2026-06-20 — **item D BUILT + PUSHED (v0.23.1)**: dropped the self-contradicting `interrog` flag from `telemetry-body-explain.sh` (redundant post-B + divergent subset regex; verified). bash -n ok, manifest 21/21, smoke 14/14, replay PASS, composer eyeballed (Prompt row = len+bucket only). Committed `a47677d`, pushed origin/main; **DEPLOYED + LIVE** (swissknife-health: installed=repo=0.23.1, match, 0 STALE, 15/15 ran).
- 2026-06-27 — **telemetry-check + #74 auto-pull-main shipped (v0.24.0).** (1) **B denominator read:** 27 post-B #70 events, ~41% compliance, all-external/plugin-attributable, "compliance not value" → 20–60% band → **keep measuring, C stays gated** (recorded in §3-B acceptance). (2) **#74 fix:** the WATCH'd `answered_unparseable` grew (06-23/06-24); root cause = recorder blind to answer text, conflating off-menu/free-text (live-proven `="2 poi 1"`) with real parse misses. Split into `-2 answered_other` vs `0 answered_unparseable` + `SWISSKNIFE_TELEMETRY_RAW`-gated capped answer snippet (record + body); smoke → 9 groups. Makes #74 measurable (wait-for-data to close-or-fix-map). (3) **Two pre-existing suite reds fixed at root cause** (test-infra, no plugin-behaviour change): `telemetry-raw-cases.sh` non-hermetic (inherited exported `SWISSKNIFE_TELEMETRY_RAW=1` broke its default-OFF assertions → now unsets the var itself, 14/14 even with it exported); `rhetoric-guard-replay.py` brittle target set (`50f319cf` deleted from the live corpus, unrecoverable → permanent false-red) → rotation-robust acceptance (every PRESENT target fires + 0 unexpected + ≥1 survives else fail-loud). Full suite 18/18.
- 2026-06-20 — **§4 triage-scan** (claim-without-search #71, read-honesty #72, auto-pull-main #74, rhetoric-guard #77): **nothing actionable now.** #72 = 0 events since the B1 fix (the lone event is pre-fix 0.19.0); #77 = 2 `checked_clean` (working as designed, no spurious block); #74 core healthy post-de-noise, lone blemish = 1 `answered_unparseable` telemetry-parse miss (06-18, N=2 → too thin to act, **WATCH**); #71 = 1 post-fix event, no RAW → untriageable. Conclusion: all data-thin / recently-fixed → **wait-for-data, not Fable-gated**. No new build. Everything buildable-now is shipped.
