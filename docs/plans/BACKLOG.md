# BACKLOG — vibe-next (single recall point)

**Last updated:** 2026-06-27 · **Repo+origin:** `296b41a` · **Live plugin:** v0.27.0
**How to resume:** open THIS file. Background/why lives in memory `project_model_router_session_2026-06-27` and `project_telemetry_check_2026-06-15`; the explanation-gate tracker is `MASTER-SPEC-explanation-gate-2026-06-20.md`.

**Governing rules (apply to EVERY code item below — `/CLAUDE.md`):** explanation-gate **5-parti → explicit user OK → build default-OFF/narrowing → tests + replay on the real corpus → version bump + changelog → (separate, explicit) push → deploy → `/vibe-health` match.** One piece at a time. No Fable. Flag-don't-fix out of scope.

---

## ✅ DONE this session (don't re-litigate)
- **v0.24.0** #74 auto-pull-main: split `answered_other` vs `answered_unparseable` + RAW. *(live; residual = wait-for-data, see below)*
- **v0.25.0** force-Sonnet + Sonnet-exec contract on subagent spawns. **Validated live** (planner→opus, general-purpose→sonnet+contract). Kill: `VIBE_MODEL_ROUTER_FORCE_DISABLE=1`.
- **v0.26.0** user-facing planner tooltip (`systemMessage`). **Validated live** (renders as `⎿ UserPromptSubmit says: …`). Kill: `VIBE_MODEL_ROUTER_TOOLTIP_DISABLE=1`.
- **v0.27.0** `model-router-replay.py` corpus harness. Baseline: Tier A 4 / B 6 / None 382 over 88 files.
- Test-infra: `telemetry-raw-cases.sh` hermetic + `rhetoric-guard-replay.py` rotation-robust.
- B compliance denominator read: **~41% external** ("compliance, not value") → keep-measuring band.

---

## 🔨 BUILDABLE NOW (ungated — pick one, do the 5-parti first)

### 1. model-router cue-precision fix — shield the 2 FP classes  ← recommended next
- **Found by** `model-router-replay.py` (2/4 Tier-A fires are FP, both from dogfood). **Measurable**: change classifier → re-run replay → show before/after on the corpus.
- **FP-1 unclosed-quote paste:** a paste opening with `"` and no closing `"` on the line survives `strip_quoted` (`model-router-classify.py:38-44,72-77`, regex `"[^"\n]+"` needs a same-line close) → quoted cue fires Tier A. *Candidate:* also strip an unclosed leading quote / opening-quote-to-EOL, without breaking balanced quotes (verify on replay).
- **FP-2 hook-feedback self-trigger:** the Stop hook's own block text "Do not write the plan inline" matched the `write-a-plan` A-pattern → router re-fired on its own injection. *Candidate:* shield prompts containing the plugin's own injected markers (e.g. `Stop hook feedback:` / `[vibe-next model-router]`) → classify None. Deterministic.
- **Acceptance:** both FP prompts → None on replay; the 2 genuine TPs stay Tier A; full suite green.

### 2. (optional) explanation-gate anomaly-bucket precision — MEASUREMENT only
- Run `explanation-gate-replay.py --verbose`; tabulate the 16 #70 "anomaly" fires into deterministically-separable-FP vs not. *(planner item 3.)*
- **Honest gate:** distinguishing "perché X non funziona?" (bug) from "perché si fa X?" (explanation) is the unsolved C3-class problem — if no clean discriminator, **no fix** (no moonshot), stays measurement. NOT gated by the C decision-rule (it's an A-precision narrowing).

---

## ❓ GATED ON A USER DECISION (can't start without your answer)

### 3. Item (b) — broaden model-router Tier-B cues
- **Blocked on:** which **deterministic** cues define "multi-step / likely-fan-out" prompts (no planning noun)? e.g. ordinal/step markers ("poi… poi…"), chained imperatives. Without an enumerated list there is no replay target and no 5-parti.
- Precondition (replay harness) is now DONE (v0.27.0), so once the cue list exists it's measurable. **Note:** do the precision fix (#1) BEFORE broadening — adding cues to a classifier that already FPs widens the FP surface.

### 4. model-guard disposition
- Fable-blind, "moot post-Fable-removal" (MASTER-SPEC §4), still runs every SessionStart-resume + Stop (token tax). **Retire, or re-scope to non-Fable family-version staleness?** Kill-vs-keep is a maintainer call. *(Do NOT re-propose the version-relay detector — killed by user, memory `project_version_relay_killed_2026-06-11`.)*

---

## ⏳ WAIT-FOR-DATA (parked until data/conditions arrive)

### 5. #74 auto-pull-main — close-or-fix-map
- Latest #74 events are still **pre-fix** (v0.23.1). Need post-0.24.0 events, and the RAW needs a **terminal-launched** session (env `VIBE_TELEMETRY_RAW=1`). At next telemetry-check read the `answered_other` vs `answered_unparseable` residual → ~all `answered_other` ⇒ **close #74**; residual `answered_unparseable` ⇒ RAW shows shape ⇒ fix the label map.

### 6. #71 claim-without-search — subagent-research FP (real bug, planner-found)
- `claim-without-search-detect.py` `has_fresh_data_tool()`/`collect_turn` (lines ~162-187) inspects only the MAIN turn's tool_uses → blind to a **subagent's** WebSearch/WebFetch (sidechain). Live #71 fired while a subagent was researching. **Gated:** N=1 post-fix + fix non-trivial (subagent tool_uses not in main transcript, memory `reference_pretooluse_sibling_flush_race`). Wait for ≥1 more event + a feasibility check.

### 7. Explanation-gate C-track (C1/C2/C3)
- **Gated.** 41% external compliance = 20–60% "keep-measuring" band → do NOT open C on the denominator alone (MASTER-SPEC §3-B). **C2** (Fable distillation) additionally **Fable-blocked**. **C1/C3** not Fable-blocked but held by the in-band denominator + the user's Fable-resume directive. Item 2 above is the only non-gated slice (it *cleans* this denominator, distinct from opening C).

### 8. §4 hooks with nothing actionable now
- read-honesty #72 (0 post-fix events) · rhetoric-guard #77 (`checked_clean`, works) · stale-edit #73/#75 split (fixed fail-closed v0.21.0; left as-is by user choice — consolidate only if asked).

---

## Suggested order
**1** (cue-precision fix) → **2** (measure anomaly bucket) → then, after you answer the **(b)** cue list (item 3), broaden Tier-B replay-gated. Items 4–8 await their decision/data.
