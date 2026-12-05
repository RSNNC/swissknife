# BACKLOG — swissknife (single recall point)

**Last updated:** 2026-06-29 · **Repo+origin:** `0de5ea7` (v0.29.0)
**Deploy:** v0.28.0 + v0.29.0 are **PUSHED but NOT yet deployed** → run `/plugin update` + `/reload-plugins`, then `/swissknife-health` to confirm installed=repo (the executor `tools:` allowlist needs a fresh session to take effect).
**How to resume:** open THIS file. Background/why lives in memory `project_model_router_session_2026-06-27`, `project_telemetry_check_2026-06-15`, `project_session_2026-06-29_brevity_shield`, `project_executor_nested_agent_hang`; the explanation-gate tracker is `MASTER-SPEC-explanation-gate-2026-06-20.md`.

**Governing rules (apply to EVERY code item below — `/CLAUDE.md`):** explanation-gate **5-parti → explicit user OK → build default-OFF/narrowing → tests + replay on the real corpus → version bump + changelog → (separate, explicit) push → deploy → `/swissknife-health` match.** One piece at a time. No Fable. Flag-don't-fix out of scope.

---

## ✅ DONE (don't re-litigate)
- **v0.29.0** executor anti-delegation: `executor.md` gains a `tools:` allowlist (Read/Edit/Write/Bash/Grep/Glob) that **excludes Agent/Task** → the executor physically can't spawn nested agents. Root cause of the live "executor morto dopo 1 sola azione / si pianta" bug (session `reasonance-next/253499be`): the Sonnet executor (launched async/background) self-delegated to a nested background agent then went idle waiting for a notification a background parent never gets → hung → killed. NOT context (≤56K ctx, 0 max_tokens over 726 transcripts), NOT incapacity, NOT a swissknife injection (classify `(None,None)`). +manifest regression guard. **PUSHED `0de5ea7`.**
- **v0.28.0** explanation-gate brevity-shield (`_BREVITY`): one-word/yes-no prompts are no longer explanation-requests; HARD-only (soft "in breve"/"briefly" stays in). Kills live #70 FP "What is 2+2? Answer in one word."→"Four." (28/06). Proven on the real strings; suite 19/19. **PUSHED `eb36052`.**
- **v0.24.0–v0.27.0** #74 auto-pull-main split; force-Sonnet + Sonnet-exec contract (validated live); planner tooltip (validated live); `model-router-replay.py` harness (baseline Tier A4/B6/None382 over 88 files).
- B compliance denominator read: **~41% external** ("compliance, not value") → keep-measuring band.

---

## 🔨 BUILDABLE NOW (ungated — pick one, do the 5-parti first)

### 1. model-router cue-precision fix — shield the 2 FP classes  ← recommended next code item
- Found by `model-router-replay.py` (2/4 Tier-A fires are FP, both dogfood). Measurable: change classifier → re-run replay → before/after on the corpus.
- **FP-1 unclosed-quote paste:** a paste opening with `"` and no closing `"` on the line survives `strip_quoted` (`model-router-classify.py:38-44,72-77`) → quoted cue fires Tier A. *Candidate:* also strip an unclosed leading quote / opening-quote-to-EOL, without breaking balanced quotes (verify on replay).
- **FP-2 hook-feedback self-trigger:** the Stop hook's own block text "Do not write the plan inline" matched the `write-a-plan` A-pattern → router re-fired on its own injection. *Candidate:* shield prompts containing the plugin's own injected markers → classify None. Deterministic.
- **Acceptance:** both FP prompts → None on replay; the 2 genuine TPs stay Tier A; full suite green.

### 2. explanation-gate-replay list-content blindness — candidate fix (NEW, found 2026-06-29)
- `explanation-gate-replay.py` turn-stitching counts only **string-content** user events → blind to **SDK/list-content** prompts (ab-collect / `sdk-cli` sessions). It diverges from the live recorder (which handles them), so a real live FP can read FLAT on the replay — the v0.28.0 "2+2" had to be proven on extracted strings, not via the harness. Turn-stitching is reimplemented per-harness (NOT shared like the classifier), which is why it drifts. *Candidate:* share/extend the stitching to handle list-content; check whether other `*-replay.py` share the gap. Memory `project_session_2026-06-29_brevity_shield`.

### 3. (optional) explanation-gate anomaly-bucket precision — MEASUREMENT only (brevity slice DONE in v0.28.0)
- The cleanly-separable brevity FP is shipped (v0.28.0). What remains in the bucket is the **C3 class** ("perché X non funziona?" bug vs "perché si fa X?" explanation) — the unsolved discriminator. If no clean separator, **no fix** (no moonshot); stays measurement. NOT gated by the C decision-rule.

---

## ❓ GATED ON A USER DECISION

### 4. Item (b) — broaden model-router Tier-B cues
- Blocked on: which **deterministic** cues define "multi-step / likely-fan-out" prompts (no planning noun)? Without an enumerated list there is no replay target and no 5-parti. Precondition (replay harness) DONE. **Do the precision fix (#1) BEFORE broadening** — adding cues to a classifier that already FPs widens the FP surface.

### 5. model-guard disposition
- Fable-blind, "moot post-Fable-removal", still runs every SessionStart-resume + Stop (token tax). Retire, or re-scope to non-Fable family-version staleness? Maintainer call. *(Do NOT re-propose version-relay — killed by user.)*

---

## ⏳ WAIT-FOR-DATA (parked until data/conditions arrive)

### 6. executor value-hypothesis — now MEASURABLE post-v0.29.0
- v0.29.0 removed the silent-hang blocker; it does **not** prove the Sonnet executor is useful. OPEN: does the executor actually carry heavy tasks, or do you take over with Opus anyway (happened **twice** in `reasonance-next/253499be`)? At next heavy executor use, **run it FOREGROUND** and observe. If take-over persists → reconsider force-Sonnet on the executor (keep-or-drop). Memory `project_executor_nested_agent_hang`.

### 7. #78 auto-pull-main (was #74) — close-or-fix-map
- #74 closed 27/06; **#78 opened 28/06** (post-0.24.0). First #78 event = `model_ignored_directive` (model didn't call AskUserQuestion despite the directive); 2nd = legit off-menu `answered_other`. RAW still needs a **terminal-launched** session. Read residual at next check: ~all `answered_other` ⇒ close; residual `answered_unparseable` ⇒ RAW shows shape ⇒ fix label map.

### 8. #71 claim-without-search — subagent-research FP (raw event ARRIVED)
- `claim-without-search-detect.py` inspects only the MAIN turn's tool_uses → blind to a **subagent's** WebSearch/WebFetch. The confirming live event is now in hand (2026-06-26, raw "un sotto-agente sta già scavando"); `as of 2026` cue is also FP-prone. Evidence condition met; fix still non-trivial (subagent tool_uses not in main transcript, memory `reference_pretooluse_sibling_flush_race`) → feasibility check before building.

### 9. Explanation-gate C-track (C1/C2/C3)
- **Gated.** 41% external compliance = 20–60% keep-measuring band → don't open C on the denominator alone. C2 (Fable distillation) additionally Fable-blocked. Item 3 above (which *cleans* this denominator) is distinct from opening C. **Denominator confound (NEW):** #70 contains SDK/ab-collect harness events, not only organic dogfood — subtract these when reading ~41%. Memory `project_session_2026-06-29_brevity_shield`, `project_plugin_value_attribution_criterion`.

### 10. §4 hooks with nothing actionable now
- read-honesty #72 · rhetoric-guard #77 (`checked_clean`, never blocks) · stale-edit #73/#75 split (fixed fail-closed v0.21.0; left as-is by user choice).

---

## Suggested order
After **deploy + `/swissknife-health`** of v0.28.0/v0.29.0: watch **#6** (executor — does it now carry work, or do you still take over?). Code queue: **1** (model-router cue-precision) → **2** (replay list-content) → then **4** (Tier-B broaden) once you answer the cue list. Items 5,7,8,9,10 await their decision/data.
