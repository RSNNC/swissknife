# Swissknife — CC-BASELINE (la "verità di oggi")

**Cos'è.** L'unico doc autorevole del **contratto-hook Claude Code attuale**
limitato alla superficie che Swissknife spedisce. Nasce dalla regola affinata
([[feedback_readmit_not_blind_copy]]): riammettere dal legacy ≠ copiare codice
datato; serve una baseline aggiornata sola, condivisa, non N audit per-componente.
RECAP/FINDINGS devono **puntare qui**, non ri-derivare.

- **CLI installata: 2.1.143** (`claude --version`, 2026-05-17). Header legacy
  oracle-gate diceva "confirmed CC 2.1.108" → **35 minor di scarto**.
- Ogni riga è taggata per **fonte d'evidenza**: `[DOCS]` code.claude.com/docs
  (via agente claude-code-guide 2026-05-17), `[RUNTIME]` misurato in questa
  sessione sul binario 2.1.143, `[LIVE-TODO]` non risolvibile senza sessione
  CC reale multi-turno.

---

## 1. Contratto per evento — solo la superficie che usiamo

### PreToolUse  (scope-guard, pre-tool-security, project-ops-resurface)
- Input: `session_id, tool_name, tool_input.command, tool_input.file_path,
  cwd, transcript_path, hook_event_name` — **tutti correnti** `[DOCS]`.
- Block: `hookSpecificOutput.permissionDecision:"deny"`+exit0, **oppure**
  `exit 2`. Inject senza bloccare: `hookSpecificOutput.additionalContext`+exit0.
  **Tutti e tre correnti, non deprecati 2.1.108→2.1.143** `[DOCS]`.
- `permissionDecision ∈ {allow,deny,ask,defer}`; campi opz.
  `permissionDecisionReason, additionalContext, updatedInput` `[DOCS]`.
- **Precedenza hook co-locati: DENY-WINS.** Con ≥2 hook PreToolUse sullo
  stesso matcher, un blocco (`exit 2` **o** `permissionDecision:"deny"`)
  **prevale su un `permissionDecision:"allow"` co-locato**, in ENTRAMBI gli
  ordini e ENTRAMBI i canali. `[RUNTIME]` 2026-05-19, CC 2.1.143,
  `probe-pretool-allow-precedence.sh` (7 celle, 3 controlli validati,
  sentinel-file, haiku). Conseguenza: un hook auto-allow **non può**
  neutralizzare `pre-tool-security`/`scope-guard`. (Colma il buco
  "precedenza non documentata" emerso al gate-1 del candidato
  compound-bash.)

### PostToolUse  (post-edit-lint — CANDIDATO A1, non spedito)
- **Evento liscio, fired dopo un tool RIUSCITO** (≠ PostToolUseFailure).
- **`exit 2`+stderr È mostrato a Claude, esecuzione continua, NON deprecato**
  2.1.108→2.1.143 `[DOCS]` (hooks.md, tabella exit-code PostToolUse:
  "Exit Code 2 | Non-blocking error. Stderr shown to Claude. Execution
  continues", via claude-code-guide 2026-05-17 re-query) **+ `[RUNTIME]`**
  (probe-posttooluse.sh v2: braccio exit2 `reach=YES`, metrica `.result`
  non contaminata). **Il canale legacy di `post-edit-lint.sh` è CORRETTO.**
- `exit 0` + `{"decision":"block"}` + `hookSpecificOutput.additionalContext`
  (+ **`continueOnBlock:true`**, NUOVO v2.1.141) è un **equivalente**, non un
  obbligo: stesso effetto di exit2+stderr (rialimenta a Claude, turno continua).
  Senza `continueOnBlock`, `decision:block` ferma il turno (gate manuale) `[DOCS]`.
- **Lezione Filter-6 (registrata):** la PRIMA doc-lookup claude-code-guide
  generalizzò il passaggio eventi-non-bloccabili (SessionStart/Setup/Notif.) e
  "PostToolUse can't undo" → asserì erroneamente "exit2 non raggiunge il
  modello". Il runtime-probe l'ha smentita; la re-query mirata (con l'evidenza
  runtime) ha dato il contratto corretto. Una sola doc-lookup-agente può
  mal-leggere; il runtime resta l'arbitro [[feedback_runtime_verification]].
- **(a) il side-effect del tool non è annullabile = vero; (b) il modello non è
  informato = FALSO; (c) il modello è informato e può agire = vero.** (a)∧(c).
- **Reach comportamentale (il modello agisce davvero sul feedback-lint) =
  `[LIVE-TODO]`**, non chiudibile in harness single-shot — classe oracle-gate.

### PostToolUseFailure  (project-ops-nudge)
- **L'evento ESISTE** in 2.1.143 `[DOCS]`. Input: `…tool_error,
  tool_error_type, tool_use_id…` oltre ai comuni.
- **Canale verso il modello = `hookSpecificOutput.additionalContext` + exit 0.**
  Lo **stdout JSON è parsato solo a exit 0**; stderr è mostrato solo su
  exit≠0 (e bloccare non ha senso, il tool è già fallito) `[DOCS]`.
- **Non può bloccare** (tool già fallito): solo side-effect + context-inject.

### Stop  (oracle-gate)
- Block/continuazione: `{"decision":"block","reason":…}`+exit0 **ancora
  corretto, NON deprecato** `[DOCS]`; equivalente `exit 2`+stderr. Il modello
  vede `reason`/`additionalContext` e **genera un nuovo turno** `[DOCS]`.
  Corroborato `[RUNTIME]`: la sonda + rhetoric-guard sono girati end-to-end
  sotto `claude -p` 2.1.143 questa sessione.
- `last_assistant_message`: **assente dai docs 2.1.143 MA consegnato e
  popolato** — `"had_last_assistant_message":true` nel log eventi
  rhetoric-guard di questa sessione `[RUNTIME]` (Filter-6: runtime batte docs).
- `stop_hook_active`: letto senza errore `[RUNTIME]`, ma il path
  loop-prevention al **secondo** fire nello stesso turno NON è stato
  esercitato `[LIVE-TODO]`. È l'unica incognita Stop residua (rischio medio:
  oracle-gate non ha fire-cap, `stop_hook_active` è il suo solo anti-loop).

### Env / hooks.json
- `${CLAUDE_PLUGIN_ROOT}`, `${CLAUDE_PLUGIN_DATA}`, `${CLAUDE_PROJECT_DIR}`:
  correnti, stessa semantica, sostituiti in hooks.json **e** esportati come
  env al subprocess `[DOCS]`.
- Struttura `hooks.json` (eventi, matcher, handler) **invariata** dal 2.1.108
  `[DOCS]`. Il nostro hooks.json è valido.

## 2. Breaking / novità rilevanti 2.1.108→2.1.143

- **v2.1.139 BREAKING: hook senza accesso terminale diretto.** Verificato
  `[RUNTIME]`: nessuno script swissknife usa sequenze-terminale (`\033`/`tput`)
  → **NON ci tocca.**
- v2.1.139 NON-breaking: exec-form `"args"` in hooks.json (gestione path più
  pulita) — nice-to-have, non richiesto.
- v2.1.119 BREAKING: SessionStart/Setup/SubagentStart solo `"command"` —
  non usiamo quei tre eventi → non ci tocca.
- Nuovi campi input non-breaking (`effort.level`, `tool_use_id`,
  `tool_error*`, `duration_ms`) — ignorabili se non usati.

## 3. Matrice componente × assunzione (azione)

| Componente | Contratto usato | Stato vs 2.1.143 | Azione |
|---|---|---|---|
| scope-guard | PreToolUse `hookSpecificOutput.permissionDecision`, env | ✓ corrente `[DOCS]` | nessuna |
| pre-tool-security | PreToolUse `exit 2` | ✓ corrente `[DOCS]` | nessuna |
| project-ops-resurface | PreToolUse `hookSpecificOutput.additionalContext` | ✓ corrente `[DOCS]` | nessuna |
| **project-ops-nudge** | PostToolUseFailure **stderr@exit0** (righe 102/110) | ✗ **canale sbagliato**: corretto = `hookSpecificOutput.additionalContext`@exit0 `[DOCS]` | **REFACTOR-con-ragione + re-D4** (chiude il debito P3) |
| oracle-gate | Stop `{"decision":"block"}`+exit0; `last_assistant_message`; `stop_hook_active` | block ✓ `[DOCS]`+`[RUNTIME]`; LAM ✓ `[RUNTIME]`; loop-guard `[LIVE-TODO]` | block OK; verifica loop-guard in sessione reale |
| **post-edit-lint** (cand. A1) | PostToolUse **`exit 2`+stderr** | ✓ **corretto, non deprecato**: stderr@exit2 mostrato a Claude, exec continua `[DOCS]`+`[RUNTIME]` (sonda v2 exit2 reach=YES) | **riammissione quasi-verbatim + D4** (canale INTATTO; eventuale refactor solo-efficienza spawn, come B7-1) |

## 3b. Audit livello-IMPLEMENTAZIONE 2026-05-17 (oltre il contratto)

La §3 verifica il *contratto-hook*. Questo passaggio verifica che lo script non
poggi su *altre* assunzioni datate (comandi esterni, formato/path, terminal-seq,
pattern deprecati). Opus-free, lettura+ispezione `[RUNTIME-CODE]`.

| Componente | Controllato | Verdetto |
|---|---|---|
| scope-guard.sh | jq/python3/`realpath -m`; `hookSpecificOutput.permissionDecision`; no terminal-seq | **pulito, nessuna azione** |
| pre-tool-security.sh | jq/`grep -qP`/sed/awk; `exit 2`+stderr (stderr@exit2 È mostrato a Claude [DOCS]); no terminal-seq | **pulito, nessuna azione** |
| project-ops-resurface.sh | jq/python3; `hookSpecificOutput.additionalContext` (canale GIÀ corretto) | **pulito, nessuna azione** |
| project-ops-record.sh | grep/printf; non-hook (script utente), zero superficie-contratto | **pulito, nessuna azione** |

**Evidenza, non difetto:** resurface (Piece 2) usava già il canale corretto
che a nudge (Piece 3) mancava → il difetto nudge era **incoerenza per-script
dentro Feature A**, NON un buco sistemico della baseline. Conferma che
l'audit livello-implementazione (non solo contratto) è necessario nel processo
[[feedback-swissknife-baseline-audit]]. Set spedito ora auditato a ENTRAMBI i
livelli (contratto + implementazione).

## 4. Debiti aperti generati da questa baseline
1. **project-ops-nudge: refactor canale** stderr→`hookSpecificOutput.additionalContext`,
   poi re-D4. Difetto concreto, fix documentato. (Era il "P3 rischio-accettato".)
2. **oracle-gate loop-guard** `stop_hook_active`: test in sessione CC reale
   (secondo fire stesso turno) — `[LIVE-TODO]`, non chiudibile in harness.
3. RECAP §6 + FINDINGS/GLOSSARY/README: far **puntare a questo doc** invece di
   ri-derivare (doc-staleness risolta alla radice).
4. **post-edit-lint (cand. A1): NESSUN debito-canale.** L'audit A1 + sonda
   runtime + re-query doc hanno **risolto**: il canale legacy `exit 2`+stderr
   è corretto e non deprecato (≠ debito #1 nudge, che era PostToolUse*Failure*
   exit0). A1 = riammissione quasi-verbatim + D4 (precisione/recall/latenza),
   canale intatto. Buco-baseline reale chiuso = §1 PostToolUse ora documentata
   (prima assente). Nota-processo: una doc-lookup-agente isolata mal-lesse il
   contratto; solo la sonda-runtime+re-query l'ha corretta — conferma che
   l'audit-baseline DEVE includere verifica runtime, non solo [DOCS].
