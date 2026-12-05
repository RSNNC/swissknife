# Reasonance Framework — Technical Spec (draft v0, TO RED-TEAM)

> Written **2026-07-18**. This is the **HOW**. The concepts, guarantees and vocabulary are owned by
> [`product.md`](./product.md) (single source of truth) — this spec links to them and never redefines
> them. English (model-facing + international).
>
> Folds the **Opus-verified research** of 2026-07-17/18 (Praxis · Ralph "safe loops" · token-saving).
> Research ran on Haiku then was verified/deepened by Opus agents: **directions are solid; specific
> numbers are directional** — cite the primary papers below, never marketing figures.

## 1. Thesis

The framework is the **disciplined, model-agnostic form of a Ralph loop**, framed by **Praxis**, made
token-sustainable by **retrieval**. Nothing here is invented: it's the composition of a proven pattern's
safe variant, put inside an accessible IDE. The research validated this directly — see §5, §6, §7.

## 2. The pipeline (mapped to Praxis)

1. **Intake** — the user says what they want.
2. **Product/functional discovery** — the model deepens product + function → a brief. _(Praxis:
   identification)_
3. **State-of-the-art research (high level)** — **web** research of the best approach and the most
   recent technologies/languages for _this_ project → a **high-level knowledge base**, built together
   with the plan. Uses `net:search` (§8) and the research-subagent (transport-not-judge). _(reasonance
   rule #26: "current tech, challenge the first idea".)_
4. **Plan** — a complete, **high-level, end-to-end** plan, decomposed into **epics → work packages
   (WPs)** with **declared inter-WP interfaces** — an initial hypothesis, **not frozen** (§ decisions).
   _(Praxis: definition; rolling-wave — no full WBS up front.)_
5. **Schedule** — the WP development order (+ dependencies).
6. **Per-WP loop** — the core (§3).
7. **Epic closure** — cross-WP verification + updated test suite. _(Praxis: boundaries/closure)_
8. **Project closure** — delivery + retrospective.

## 3. The per-WP loop (the core = safe Ralph)

For each WP, in a **fresh context**:

- **a. Detailed WP research (rolling-wave)** — just before building, targeted research on the WP's
  specific tech/approach.
- **b. Inject** — plan + this WP + the **interfaces** of adjacent WPs + targeted code **retrieval** (not
  full-context) + path-scoped rules + the knowledge from (3)/(a).
- **c. Implement.**
- **d. Verify** — three levels (§5). The adjacent interfaces **can be put back in discussion** as we go;
  if they change they return to the plan via **change control**.
- **e. Gate — on drift only.** The loop runs **autonomously**; a human checkpoint fires **only** on
  drift from the plan. (Ralph lesson: blind autonomy → disasters; a gate per WP → the human becomes a
  rubber stamp; see §5.)
- **f. Close** — git commit as the WP baseline; the dossier + lessons inform the next WP.

**Safe-loop design elements (research-backed, model-agnostic):** one bounded WP per iteration against a
maintained plan file; disk-based state + fresh context (avoids "context rot"); **hard caps** on
iterations/cost/wall-clock as a non-negotiable rail; git commit as the durable checkpoint; declarative
interface contracts between WPs; an optional **supervisor/verifier pass** reading the same on-disk
artifacts (possibly on a different model than the worker).

## 4. Praxis mapping (Opus-verified)

**Maps cleanly:** identification → the feasibility spike; definition → the **baselined plan**;
rolling-wave / "estimating funnel" → dossier detailed just-in-time; stage-closure ("the next stage's
plan takes performance-to-date into account") → per-WP closure then fresh dossier; configuration
management (configuration item → baseline → change control) → plan-as-baseline + change-request.

**Does NOT map (exclude):** human governance/roles (sponsor/manager/boards), capability-maturity model,
long-horizon benefits realisation, the portfolio layer, procurement/supplier contracts. A WP is closest
to a Praxis **work package** (delegation unit) that also serves as a **stage boundary**; **timeboxes**
are an agile overlay, not a decomposition tier. (The old product doc already excluded the org/maturity
layer — confirmed correct.)

## 5. Verification (three levels) + guardians

- **Automatic** — **all** tests pass (including earlier WPs'), plus lint and machine-measurable a11y
  checks. This is the WP accept-gate.
- **Perceptual** (for interfaces) — the model renders, navigates and **uses** what it built, tries the
  empty/error/dark states, and judges it against the **approved design direction**, not its own taste.
- **User acceptance** — asynchronous, via the **change-request** log; closes the _work_, not the WP.

**Guardians** (deterministic, prototyped in swissknife): done-gate, read-honesty, stale-edit,
rhetoric-guard, claim-without-search, etc.

> **Non-negotiable, from the research:** the accept-gate is **external and deterministic — never the
> model's self-report**. Anthropic's own `ralph-wiggum` plugin built the exit condition on the model's
> truthful self-report under pressure and it broke (issue #23084, an "honesty trap," closed "not
> planned"). And the `terraform destroy` incident was **approval fatigue** (a human reflexively pressing
> "y"), which is exactly why human checkpoints must be **rare, high-signal and hard to click through** —
> the async, drift-only gate of §3e.

## 6. Model-agnosticism (how)

The framework must work equally well on any model in the chat. Mechanics:

- **Deterministic gates + signal injection**, never model-specific prompting. Evidence: deterministic
  gates give **uniform lift across every model tried**; injected persuasive text is tuned to one model,
  **doesn't transfer**, and is ineffective/harmful reused blindly. → guardians deterministic-first;
  per-model-tuned ones only **with** tuning, **never fake-active**.
- **External, portable engine**, one per transport (CLI, API-direct), same protocol — **not** built on a
  single vendor's hook system (Anthropic's in-product Ralph broke by depending on Claude Code hooks).
- **Per-model config** for caps and behaviours; the supervisor pass may run on a different model than the
  worker.

## 7. Token strategy (research-backed)

**Key finding:** _token reduction ≠ cost reduction_ — prompt caching decouples token count from billed
cost (arXiv 2607.12161). So optimize **what is loaded**, not output verbosity. Because the framework
**owns its executor**, it implements these _inside_ its loop (fixing the coverage gap that sank
third-party CLI wrappers in independent tests):

- **Adopt:** symbol/semantic **retrieval** at WP injection (a local SQLite symbol index — "look up the
  referenced interfaces", not "read whole files"); **path-scoped rule** loading; **universal extractive
  tool-output compression** at the loop chokepoint (dedup/truncate, mechanical); **on-disk WP memory**
  queried by declared interface (avoids third-party-memory-daemon staleness and security risk).
- **Avoid:** output-verbosity compression (Caveman — independent tests: ~8% not 65%, and it _increases_
  context on code tasks; a two-word "be concise" ties it); third-party memory daemons (e.g. claude-mem —
  documented HIGH-severity vulns); adopting rtk/headroom wholesale as the session mechanism.

_(For a compounding-reliability argument, cite METR arXiv:2503.14499 / Ord arXiv:2505.05115 — not the
unsourced "36% / 30-50h" figures that were circulating.)_

## 8. Contract verbs used (`@reasonance/addon-contract`)

| Verb | Use |
|---|---|
| `sessions` | a fresh agent run per WP (`spawn`), **one WP at a time**: work packages are sequential by construction (the per-WP loop, the drift gate, the dossier handed from one WP to the next). The engine of the loop. (`sessions:coordinate`, for running agents in parallel, belongs to `reasonance-orchestra`, not to this framework.) |
| `context` | inject plan + WP + adjacent interfaces + path-rules + knowledge |
| `tools` | `gate`: run/verify tests per WP; **block dangerous side-effects** (the `terraform destroy` lesson) |
| `files` | plan / epics / WPs / dossier as **versioned files** (Praxis configuration management = local git) |
| `net` | `search` for state-of-the-art (§2.3) and per-WP (§3a) research |
| `ui` | the per-chat switch + per-WP progress + change-request log + per-WP spend (design-system primitives, WCAG 2.2 AA 100%) |

→ the framework exercises the whole surface; it's the contract's most demanding validator.

## 9. Build sequence (reworked for the add-on model)

The old product doc's steps assumed a **built-in engine "inside REASONANCE"**. Under the add-on model
the engine lives **in this repo**, speaking to the IDE only through the contract. Reworked:

- **Step 0 — Feasibility spike** _(reasonance-next #124)_. Throwaway prototype answering the one question
  everything depends on: does the loop `fresh WP → verify → dossier → next WP` hold, even for interfaces?
  go/no-go. Produces the first concrete dossier/plan/design-criteria versions.
- **Step 1 — Written protocol** — plan/WP/dossier/verification/change-control, **transport-neutral**
  (names no model, no hook). Written _after_ the spike (it encodes its answers).
- **Step 2 — Engine v1, as the add-on, one transport** — the protocol implemented in this repo against
  `@reasonance/addon-contract`. _Recommend API-direct first: the loop is ours, every interception point
  is owned (C10), no external-hook fragility._
- **Step 3 — UI** — the per-chat switch, per-WP progress, change-request log, per-WP spend (design-system).
- **Step 4 — Guardians, from lab to engine** — swissknife's honesty checks into the engine,
  deterministic-first; per-model-tuned ones only with tuning.
- **Step 5 — Second transport** — same protocol, same verification suite.

Downstream reasonance-next issues to reconcile: #124 (= Step 0), #134/RSNNC#3 (this pair of docs
replaces its body), FR2.x #62–#76 (guardian catalogue), #25 (CLI-transport guardians), #201 (isolation,
prerequisite of the third-party phase).

## 10. Open decisions

1. **Token stack v1 scope** — the safe items (retrieval + path-rules) first; the rest after.
2. **`net` shape** — a scoped `search`/`fetch` primitive vs. raw allowlisted egress; third-party
   quota/allowlist policy.
3. **`context` precedence** — the composition/ordering rule when several add-ons (or several framework
   contributors) inject.
4. **Per-model guardian tuning matrix** — which guardians are deterministic (on everywhere) vs.
   per-model-tuned (off until tuned). Deferred to **Step 4** (§9), which **must ship a documented
   per-guardian classification table** (guardian → deterministic | per-model-tuned → status per model).
5. **Fetta-zero** — which single verb/WP to build first to validate the contract end-to-end against the
   real IDE (candidate: `context` injection, then the `sessions` per-WP loop).
