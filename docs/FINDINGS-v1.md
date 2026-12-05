# Swissknife — Buildout Findings (verbale)

**Status:** maintainer-internal record of the 2026-05-16 from-scratch buildout.
Not shipped, not loaded into model context, `plugin/` untouched, no commit.
Companion to the 2026-05-16 base dissertation (not kept in the repository);
this records what the buildout *measured*. Decision **A** taken: stop at the
finding; productionising delivery is engineering, not research — out of this
cycle. Every claim below is cited to a run or scope-tagged. Negatives carry
equal weight to the positive (dissertation §6 discipline).

---

## 1. What was built (the instrument — Swissknife is, first, this)

`swissknife/harness/`, each piece built then verified by running it:

- **measure.sh** — ON/OFF cost A/B (reuse of frozen `tests/net-token-baseline/
  run-ab.sh`), generalised; task-mode produces a real code artifact per run.
- **analyze.py / verdict.py** — token math (proven formula) + oracle-based
  quality; N-aware; never prints a PASS unless BOTH D4 halves hold; `PARITY=1`
  mode for faithfulness tests.
- **oracle-validate.sh** — the 3c discipline mechanised: an oracle must fail
  `pristine/` and pass `reference/` or it is rejected (not the candidate).
- **headroom.sh (#2b)** — calibration gate: base model unaided must FAIL the
  task or the task is rejected as unable to measure quality.
- **provider-ab.sh / delivery-ab.sh** — knowledge A/B and delivery-faithfulness
  A/B; old plugin disabled both arms to isolate the variable.
- **knowledge/** registry + **inject-knowledge.sh** — the minimal delivery
  mechanism (trigger-regex → doc).

Self-check value confirmed: the build process itself caught real defects
(see §5). The instrument is the durable first-class component.

## 2. PROVEN, in-regime (cited, oracle-objective, replicated)

Knowledge the strongest model demonstrably lacks, delivered as minimal raw
text, passes the full D4 (quality up, cost not up), replicated across two
structurally different knowledge types:

- **Headroom established (#2b, Opus 4.7, K=2):** base model *with the Read tool
  and a populated workdir* failed `privlib` 2/2 and `intcode` 2/2 — because the
  knowledge was absent from everything readable. This is direct evidence the
  effect is **not** redundant with Claude Code's native file reading: there was
  nothing to read. (`emailvalid` was correctly *rejected* by #2b — base solved
  it 2/2 unaided — proving the gate culls non-measurable tasks.)
- **privlib (binary format), provider-ab N=3 Opus 4.7:** quality OFF 0/3 vs ON
  3/3; cost OFF mean 112,068 (sd 9,233) vs ON mean 64,703 (sd 17,906);
  distributions non-overlapping (max ON 90,025 < min OFF 104,908). D4 ACCENDI.
- **intcode (business-rule string transform), provider-ab N=3 Opus 4.7:**
  quality OFF 0/3 vs ON 3/3; cost OFF mean 131,027 vs ON mean 51,479 (sd 34);
  non-overlapping. D4 ACCENDI, second distinct knowledge type.
- Mechanism (consistent across runs and with dissertation T3): without the
  knowledge the model wanders trying to reverse-engineer the unknowable (high
  cost, high variance); with it, it converges (low, stable cost).

This is the strongest positive result the project has produced. It moves the
dissertation's "one open bet" (context-provisioning regime) from **UNTESTED**
to **SUPPORTED within the stated recinto**.

## 3. Delivery mechanism — built, faithful, but brittle

- **Faithful (delivery-ab, Opus N=2, PARITY):** auto-injection reproduces
  hand-paste — quality AUTO 2/2 == MANUAL 2/2 on both tasks; cost within noise
  (privlib AUTO 52,166 ≤ MANUAL 70,725; intcode +41 tok = +0.08%). The
  registry→trigger→inject pipe delivers identical content at negligible cost.
- **Brittle (verified on code, inject-knowledge.sh L21–31):** it is a
  pre-registered regex-trigger → doc lookup with zero semantic understanding.
  Not registered → nothing. Phrasing not matching the trigger → nothing.
  Verified silent on unrelated prompts (good: zero false-fire tax) — the price
  of that precision is exactly this brittleness.

## 4. Scope bounds (binding — the claim dies if propagated past these)

- "Compact, well-specifiable knowledge" only (≤1-screen specs). Large
  codebases / sprawling APIs / fuzzy conventions are **not** this and are
  untested.
- All fixtures are fictional and self-designed; oracles self-validated but
  authored by the same party. N small (1–3 per arm).
- Validates the **knowledge delivered as free text**, NOT any skill/hook/MCP
  machinery. The minimal provider sets a *high* baseline any heavier delivery
  must beat, not merely beat no-knowledge.
- In the experiments the registry triggers were **hand-aligned to the task
  prompts**. Real-world trigger precision/recall is **UNMEASURED**.
- Redundancy vs Claude Code native search: the core case (knowledge absent
  from workspace) is shown non-redundant by §2; the narrow sub-case "doc placed
  as an in-repo file, Claude free to find it, no injection" (NATIVE baseline)
  is **UNMEASURED**. Relative robustness of native grep vs trigger is
  **UNMEASURED**, arguments cut both ways — not a lean either direction.
- Does **not** rehabilitate the old VIBE skill/agent/composite layer (different
  regime; that layer remains measured-negative in 3b/3c).

## 5. Defects the discipline caught (recorded, not hidden)

- **Legacy `tests/net-token-baseline/run-ab.sh` uses `> f 2>&1`** — stderr
  ("Shell cwd was reset…") corrupts the JSON in this environment; legacy
  analyze.py silently skipped corrupt files. **Implication: the historical
  T3 −36% datapoint may rest on partially-corrupted data and should be
  re-examined before being hardened.** Legacy NOT modified (frozen).
- **verdict.py applied an asymmetric rule (ON≤OFF) to a parity question** →
  false "bocciato" on intcode delivery (+0.08%). Fixed: `PARITY=1` mode.
- **headroom.sh defaulted to sonnet** (weaker) → would manufacture fake
  headroom. Fixed to opus-4-7, aligned with measure.sh.
- **project-ops-nudge op-key extraction polluted by compound/builtin
  commands** — FIRST defect caught by **live dogfood**, not the harness
  (2026-05-19, real session `.vibe/.ops-fails`: keys `echo "===`, `for r`,
  `cd /tmp`). Naive whitespace first-2-tokens → garbage keys → latent
  false-nudge (the precision-class failure that disables a hook, §8 / the
  meta-lesson). The header had *declared* the "first-2-tokens" seam as a
  known residual; dogfood proved it non-benign. Fixed in `swissknife/` (legacy
  frozen): shlex tokenization + last-simple-command-segment + fixed stop-list,
  zero inference. Re-D4-precision PASS (corpus extended with the dogfood
  garbage as 0-nudge fixtures + a compound positive `cd worker && terraform
  apply` → key `terraform apply`). Meta: validates the dogfood-install
  decision — the install earned its first real catch on day one. v0.7.0.
- **LIVE dogfood triage of every v0.6.0 wired hook (2026-05-19, 7 real
  sessions)** — first measurement of the always-on layer's behavioral value
  from *production* use, not a rig. **oracle-gate**: 34 fires / 7 sessions,
  **33 PASS + 1 HARD_FAIL**, and that one is a placeholder probe
  (`pippo.py:42`) — organic catch ~ **0/34**. **bash-compound-permission**
  and **project-ops-resurface**: *structurally inert* — require user-curated
  `.vibe/bash-allow` / `.vibe/project-ops` the user never created.
  **project-ops-nudge**: misfired (the v0.7.0 defect above).
  **scope-guard / read-before-edit**: fired only as friction on legitimate
  maintainer work. **#11447 pair / pre-tool-security / post-edit-lint**: no
  offline artifact — genuine [LIVE-TODO], NOT asserted. Net: the always-on
  layer produced ~zero captured value and non-zero friction in real use.
  **4th consecutive HEADROOM-NULL-class signal, the FIRST from live data.**
  Bound: single user / single repo / ~1 day / Opus 4.7 — not universal, but
  the strongest evidence class the project has on this layer.
- **Reckoning kill/keep executed on the triage (v0.8.0)** — two wired hooks
  REMOVED from `hooks.json` based on the principle: *measured-null in
  frequency-class → off; not-measured + tail-risk asymmetry → keep.*
  Removed: **oracle-gate** (Stop) — 34/0 LIVE-NULL, frequency-class; and
  **bash-compound-permission** (PreToolUse Bash) — structurally inert, no
  chain dependency. Left dormant (not removed): `project-ops-resurface` —
  consumer of the Feature A chain whose suggester (`project-ops-nudge`) is
  KEEP-provisional after the v0.7.0 fix; removing it would orphan the
  chain. KEEP-confirmed (tail-risk preventers + fail-safe pairs +
  user-ratified borderlines): scope-guard, pre-tool-security,
  sed-source-guard+edit-fail-track, read-before-edit, post-edit-lint,
  failure-loop-detect+failure-reset. Net: 12 → 10 wired. Swissknife
  post-reckoning is honestly a "tail-risk preventer pack + 1 pending-live
  nudge fix + 1 dormant consumer", NOT an always-on quality layer.
  Removed scripts stay in the repo (negatives/dormants), re-cablable only
  with new proof-of-value. Coherent with the central thesis and §5 above.
- **D4 skills-on-demand bench v1+v2 (sessione 6, 2026-05-20, `e7ec52f`).**
  First attempt to measure whether a Skill-as-procedure (description+body
  instructing `gh issue view N -R owner/repo`) captures value vs the
  always-on hook variant and vs the bare model. Two iterations, each
  3 arms × 4 fixtures × N=3 = 36 runs.

  **v1 (famous issues pre-cutoff + empty tempdir + action-oriented prompt):**
  arm-niente 0.19 (coop-only) / arm-skill 0.528 / arm-hook 0.333.
  Verdict §9 letter = FAIL_REGIME. Confound dominante: training-knowledge
  (the model knows #11447/#1669/#28240 from training, the skill description
  primed memory recall, not on-demand fetch — gh-call observed 0/12).

  **v2 (synthetic issues on RSNNC/vibe-framework#1-4 created post-cutoff,
  closed post-bench with d4-bench-fixture label, history preserved; cwd =
  real repo `/workspace/SWISSKNIFE_FRAMEWORK`; prompt reformulated exploratory):**
  arm-niente 0.611 / arm-skill 0.833 / arm-hook 0.639. Latency niente
  181.9s, skill 55.9s, hook 30.9s. Verdict §9 letter = FAIL_REGIME (C1
  0.611 vs ≤0.60 borderline; C2 +0.222 vs ≥0.30 borderline; C3 PASS skill
  dominates hook; C4 unmeasurable — parser bug, see METHODOLOGY 4b.bis).

  **User critique closing the front (sessione 6, ratified):** "Una skill
  per fetchare un tipo-di-issue non è un caso d'uso reale — il modello lo
  fa già nativamente quando il prompt utente è specifico (cwd .git +
  remote, gh autenticato). Il +0.22 misurato in v2 è un nudge contro
  l'over-exploration causata dal mio prompt esplorativo, non valore
  intrinseco della skill."

  **Stato del fronte**: CHIUSO come **NON-VALIDATED-AS-PROCEDURE-SKILL**,
  NON come 5°-HEADROOM-NULL puro (in v2 il gap +0.22 è reale ma artefatto
  del prompt). La forma *"skill = ricetta-per-procedura-tool"* non vale la
  complessità + cost-to-system-prompt. **Resta intatto e separato il
  regime §2 (knowledge-novel-as-text)** — NON testato da questo banco
  perché le 4 fixture sintetiche descrivono codice presente nel cwd
  (confound 5 §4b.bis: arm-niente sale da 0.19 v1 a 0.611 v2 per
  inferenza-da-codice).

  **Bench artifacts** (committed `e7ec52f`): `swissknife/swissknife-exp-skill/`
  + `swissknife/swissknife-exp-hook/` + `swissknife/harness/d4-skill-*` +
  `swissknife/harness/.runs/runs-{niente,skill,hook}.jsonl` (36 v2) +
  `swissknife/harness/.bench/verdict.{json,md}` + plugin-state-pre.txt.
- **LIVE hook bilancio of session 6 itself, grep-from-transcript
  (2026-05-20, `e7ec52f`).** Sessione di 732 eventi, ~6h dogfood
  effettiva. Estratto i blocchi-hook letterali dal transcript JSONL
  (`~/.claude/projects/-workspace-VIBE-FRAMEWORK/<session>.jsonl`,
  pattern `VIBE scope-guard:` / `PreToolUse:Bash hook error ... BLOCKED`):
  - **scope-guard: 5 fires** — 4× `which claude` / `PATH` benign info-
    gathering + 1× heredoc-body con path-mentionato-ma-non-eseguito.
    Tutti **false-block**, ognuno richiesto un workaround (`cd` /
    file-as-body / Write tool al posto di Bash heredoc).
  - **pre-tool-security: 2 fires** — `rm -f /path/subdir/*` (wildcard
    su subdir scoped, falso-block) + `gh issue create` con il body
    Markdown del fixture #2 contenente la stringa SQL-destructive
    nel testo descrittivo (self-fulfilling: l'hook descritto nell'issue
    è scattato sul comando che lo descriveva). Tutti **false-block**.
  - **read-before-edit: 1 fire (REAL CATCH)** — scattato durante questa
    sessione 6 mentre l'assistente tentava di Edit `METHODOLOGY.md`
    senza Read full (avevo solo gre/sed-snippet). **Primo true-positive
    di un hook in questa sessione**, e ha effettivamente forzato il
    pattern corretto (Read full → poi Edit). Boundary stretta ma reale.
  - **post-edit-lint, failure-loop-detect/reset, sed-source-guard+
    edit-fail-track, project-ops-resurface/nudge: 0 fires.** O strut-
    turalmente inerti (ledger non popolato), o boundary mai stressata.

  **Bilancio netto (singolo session, single-maintainer)**: 8 fires
  totali. **7 false-block + 1 true-positive** (read-before-edit su me).
  Attrito stimato: 30s-2min per false-block = ~10-15 min totali persi
  a girare intorno. Catture reali: 1 (read-before-edit ha effettivamente
  forzato la disciplina, anche se sarebbe stata catturata anche solo
  dal constraint built-in dell'Edit tool).

  **Sub-finding meta-importante**: **RHETORIC-GUARD non esiste come
  hook**. È una regola METHODOLOGY (rule 9 trasversale, sezione
  "Regole trasversali"). Vive nel system prompt / nel training /
  nella disciplina dell'assistente, non in nessuno script di
  `swissknife/plugin/`. **Se rimuovi Swissknife plugin interamente,
  RHETORIC-GUARD continua a funzionare** perché è disciplina,
  non codice. Implicazione: il valore più replicabilmente catturato
  dal "progetto Swissknife" in questa sessione è METODOLOGICO, non
  pluginabile.

  **Bound del bilancio**: 1 sessione, 1 maintainer, ~6h, task-mix
  meta-research (atypically codice-heavy con molti rm/gh-create/path-
  juggling). Non universalizzabile. Ma è la **traccia più rigorosa
  esistente** sul comportamento empirico degli hook always-on di
  swissknife v0.6.0: grep-da-transcript, non auto-report. Conferma e
  rafforza il 4° HEADROOM-NULL dalla dogfood-triage v0.6.0 (2026-05-19)
  con dati più strutturati. La forma "always-on quality layer" è
  net-negativa anche su utente esperto in single-session dogfood.

## 6. Non-conclusions (state every time)

"Compact private knowledge the model lacks, delivered as minimal text, passes
D4 — replicated, 2 types, Opus 4.7, oracle-objective" — **SUPPORTED**.
Everything broader — robust real-world delivery, large/fuzzy knowledge,
trigger precision in the wild, native-search redundancy, any value of the old
VIBE layer — **UNMEASURED, therefore open**. The project's worth is not trading
"VIBE good" for "VIBE useless" without paying the same evidence price.
**Update 2026-05-19:** one slice is no longer fully unmeasured — the always-on
hook layer's *behavioral value in live single-user dogfood* is LIVE-corroborated
≈null (§5, 4th consecutive HEADROOM-NULL, first from production). Still bounded
(1 user / 1 repo / Opus 4.7 / ~1 day) — NOT the universal claim, and NOT a
verdict on the knowledge-provider line (§2, still the only proven positive).
Issue-sweep #2 (more hooks of this class) KILLED on this evidence.

**Update 2026-05-20 (sessione 6):** D4 skills-on-demand bench v1+v2 CHIUSO
as NOT-VALIDATED-AS-PROCEDURE-SKILL (§5 — la skill-come-procedura non vale,
ma §2 knowledge-novel-as-text RESTA INTATTO non-testato-da-questo-banco).
Plus LIVE hook bilancio of the session itself: 8 hook fires, 7 false-block
+ 1 true-positive (read-before-edit catching the assistant). Plus the
meta-finding: **RHETORIC-GUARD non è un hook**, è disciplina METHODOLOGY —
il valore più replicabile del "progetto Swissknife" in sessione è metodologico,
non pluginabile. Plus 5 confound del rig comportamentale registrati in
METHODOLOGY §4b.bis e il principio nuovo *"il rig deve emulare il regime
di sessione reale, non un'astrazione purificata"*. Plus la critica di
chiusura dell'utente (sessione 6, ratificata): *"I miei test misurano
quello che voglio io ma non come si comporterebbe un hook/skill in
sessione reale. Il mio lavoro è incompleto, lacunoso, poco realistico
per il mondo reale. Non è ancora sicuro se sia colpa dell'idea o dei
test inadeguati."* — bound onesto da non scordare quando si interpreta
qualunque verdetto di questo progetto.

## 7. Status / deferred by Decision A

- Research value extracted and proven. Line closed at the finding.
- Deferred (engineering, not research; needs no further experiment to be
  recognised as such): robust delivery (trigger quality or retrieval), real
  hooks.json wiring, NATIVE baseline, adversarial-trigger test.
- Pointers: memory `project_swissknife_buildout`,
  `feedback_swissknife_explanation_gate`; harness `swissknife/harness/`;
  base doc: the 2026-05-16 dissertation (not kept in the repository).
