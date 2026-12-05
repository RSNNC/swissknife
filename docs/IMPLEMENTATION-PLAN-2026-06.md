# Piano d'implementazione — ciclo 2026-06

**Provenienza**: audit completo dei 7 detector (2026-06-11, memoria `project_hooks_audit_2026-06-11`, triage #75) + analisi dei gap "cosa manca a Claude Code" incrociata con le issue live di `anthropics/claude-code` (top-reacted + aperte 2026-06-11) + osservabili runtime verificati in sessione.

**Regole d'ingaggio** (non negoziabili, da `CLAUDE.md` / `docs/METHODOLOGY.md`):
- Questo file è un **backlog ordinato, NON una ratifica**: nessuna feature si costruisce senza il suo explanation-gate 5-parti, e Worth-Analysis 7-punti dove indicato.
- Un pezzo alla volta. Ogni feature shippata aggiorna il proprio Stato qui.
- Replay-prima-di-shippare per ogni classificatore; sonda-prima-di-ratificare per ogni contratto runtime non ancora verificato.
- Vincolo di design ricavato dall'audit: *un detector o forza/blocca/automatizza/porta fatti nuovi, o non si costruisce* (riga di metodologia PROPOSTA, non ancora ratificata in METHODOLOGY.md — vedi Coda).

**Stati**: `PROPOSTO` → `GATE-PASSED` → `IN COSTRUZIONE` → `SHIPPED vX.Y.Z` | `KILLED` | `PARCHEGGIATO`

**Ordine raccomandato**: A → B → E → C → D.

> **[EMENDAMENTO maintainer 2026-06-12]** Con A, B, E shippate, C e D sono **posposte**: prima (1) si fixa quello che non funziona ma deve funzionare (coda audit residua sotto, più il contratto del planner), poi (2) si lavora il filone modelli fable/opus/sonnet/haiku (perimetro da definire — vedi sezione dedicata). Nessuna feature nuova prima di questi due passi.
>
> **Direzione di lungo periodo (maintainer, 2026-06-12)**: rendere swissknife installabile da chiunque; a quel punto la telemetria verso questo repo va SPENTA di default (il modello di consenso "consent-by-installation" vale solo finché installatore = maintainer). Ogni design nuovo deve restare compatibile con questo switch.

---

## Feature A — Heartbeat dei detector + `/swissknife-health`

**Stato**: SHIPPED v0.18.0

**Cosa**: ogni detector lascia un marker locale "sono girato / ero armato" anche quando non scatta; una skill `/swissknife-health` riporta per-detector: ultima esecuzione, ultimo fire, versione, kill-switch attivi, installed-vs-repo.

**Evidenza a monte**: model-guard strutturalmente muto per 12 giorni (regex fable-blind, fix `d857a03`) senza che nulla potesse dirlo — "il silenzio non è diagnostico" è il finding trasversale dell'audit. Stessa malattia upstream: issue CC 2026-06-11 "Background subagents die silently", "Glob/Grep silently skip symlinks".

**Base meccanica**: VERIFICATA — sentinel dirs già esistenti (`/tmp/vibe-{auto-pull-main,explanation-gate,model-router}-$UID`); pattern marker = stesso pattern sentinel; skill = lettura locale deterministica, zero rete.

**Prerequisiti**: nessuno. **Gate**: 5-parti (Worth-Analysis leggera: è infrastruttura di osservabilità, non detector).

**Accettazione**: con un detector volutamente rotto (es. regex sbagliata in un branch di test), `/swissknife-health` lo segnala entro la prima sessione; overhead per-evento ≤ scrittura di 1 file locale.

---

## Feature B — Riconversione rhetoric-guard: da inerte a block+check-rate

**Stato**: SHIPPED v0.19.0

> Emendamento 2026-06-11 (Opzione Y, ratificata): l'asse «ordine verificato tool-PRIMA-della-concessione» del punto (3) è **sostituito** da «un tool di verifica OVUNQUE nel turno esonera» (`verif_any`). Concedi-prima-verifica-dopo NON è violazione; l'enforcement punisce solo i turni a zero tool. Il testo del block continua a prescrivere l'ordine ideale (verifica prima di concedere) come guida. Scudo-citazioni a finestra ±120 char attorno alla concessione. Replay committato `plugin/tests/rhetoric-guard-replay.py`: 2/2 bersagli raggiungibili a zero tool catturati (`50f319cf`, `df993cb2`), 0 fire sulle 6 evidence-backed; `9147faec:54` documentata fuori-bersaglio (assenso a una proposta, non concessione a una critica).

**Cosa**: riscrittura del detector su tre assi: (1) cue list di push-back sul registro REALE dell'utente (dal replay: "non ho capito nulla", "controlla meglio", "magari sbaglio, ma…" — non "ti sbagli"); (2) scudo-citazioni ristretto a una finestra attorno alla concessione (oggi: qualunque backtick nel turno = 9/9 soppressioni); (3) ordine verificato tool-PRIMA-della-concessione. Più check-rate: registra anche i turni controllati-e-puliti, pattern Feature-shippata v0.17.0.

**Evidenza a monte**: replay 2026-06-11 su 11 transcript reali: 0/91 prompt matchano le cue attuali; 9 concessioni reali tutte schermate; 3 concessioni zero-tool = la classe segnalata dall'utente, tutte perse; la frase di fallback obbligatoria mai apparsa in nessuna sessione (l'iniezione non cambia il comportamento). Memoria `project_hooks_audit_2026-06-11` + `feedback_concession_without_evidence`.

**Base meccanica**: VERIFICATA — corpus etichettato esistente, harness di replay esistente, canale Stop block+reason verificato (`reference_stop_hook_channels`).

**Prerequisiti**: nessuno. **Gate**: 5-parti + replay obbligatorio sul corpus (target: le 3 concessioni zero-tool catturate, le 6 evidence-backed no).

**Accettazione**: replay ≥3/3 TP, 0 FP sulle 6 legittime; iniezione resa condizionale ai cue (oggi: ~300-350 token su OGNI prompt).

---

## Feature E — Issue upstream ben argomentate (anticipata: leva massima, costo minimo)

**Stato**: SHIPPED 2026-06-12 — postate [anthropics/claude-code#67814](https://github.com/anthropics/claude-code/issues/67814) (`requiredToolCalls`) e [anthropics/claude-code#67815](https://github.com/anthropics/claude-code/issues/67815) (`claude hooks schema --json`); testi ratificati in `docs/upstream-issues/`, dato exhibit-2 corretto 9/9→12/12 prima del post. Risposte upstream da triagare al ciclo successivo.

**Cosa**: due issue su `anthropics/claude-code`, armate delle nostre sonde:
1. **`requiredToolCall` negli output hook** — oggi un hook può solo vietare (deny/block) o informare; non può iniziare una tool call. Evidenza: l'intero design del router v0.16-0.17 è il workaround (direttiva+blocco bounded), con la sonda ostile che mostra il moonshot residuo misurato (`ignored_after_block`).
2. **Schemi I/O degli hook machine-readable, versionati col binario** (`claude hooks schema --json`). Exhibit: campo `model` di SessionStart documentato ma assente a runtime (falsificato 2026-05-29); shape del tool_result di AskUserQuestion non documentata → parser a 0% di successo per 2 settimane (fix `9ce9816`).

**Base meccanica**: è scrittura con prove già raccolte. **Gate**: review del testo con l'utente prima del post (azione esterna pubblica).

**Accettazione**: issue pubblicate, link registrati in memoria; qualunque risposta upstream triagata al ciclo successivo.

---

## Feature C — Ancora post-compaction

**Stato**: PROPOSTO — **richiede sonda preliminare**

**Cosa**: a PreCompact, fotografare su file locale lo stato chiave della sessione (file in lavorazione recente, direttive/sentinel armati, task aperti); a SessionStart `source=compact` (contratto già verificato, `reference_cc_hook_contracts_2026-05-27`), re-iniettare l'ancora come additionalContext deterministico: "stavi lavorando su X, era armato Y".

**Evidenza a monte**: i summary di compaction sono lossy e sintetici (il corpus replay li ha dovuti escludere come FP-class); issue CC 2026-06-11 "Session context corruption with cache/away_summary restoration causing cross-contamination"; esperienza diretta: nessun modo di sapere cosa la compaction ha tolto.

**Base meccanica**: PARZIALE — PreCompact esiste nei docs (fetch 2026-06-10) ma contratto input/output MAI sondato a runtime. La sonda è il prerequisito bloccante.

**Prerequisiti**: sonda PreCompact (input ricevuto? output rispettato? fire su auto-compact e /compact?). **Gate**: 5-parti dopo la sonda.

**Accettazione**: sessione portata a compaction con lavoro a metà → il primo messaggio post-compact contiene l'ancora; zero output su sessioni senza compaction.

---

## Feature D — `/vibe-state`: cruscotto dello stato harness

**Stato**: PROPOSTO

**Cosa**: skill on-demand che riporta: modello in esecuzione (ultimo `message.model`), occupazione contesto (da `usage.cache_read_input_tokens` vs finestra — verificato: 389k leggibili in sessione reale), spesa token cumulativa, fast-mode (`usage.speed`), `service_tier`, sentinelle armate, versione plugin installata vs repo, kill-switch attivi.

**Evidenza a monte**: gap #1 dell'analisi (lo stato harness non è interrogabile: il campo model di SessionStart non esiste, l'effort non è nel transcript); issue CC 2026-06-11 su effort non per-sessione e consumo Fable opaco.

**Base meccanica**: VERIFICATA per tutti i campi elencati (sonda 2026-06-11 sul transcript reale). **Limite onesto dichiarato**: effort riportabile solo come *configurato* (env/settings), non come runtime — nel transcript non esiste (verificato: zero chiavi effort/thinking).

**Prerequisiti**: nessuno. **Gate**: 5-parti. Nota: è un cruscotto, non un guard — valore medio, costruire dopo A/B/E.

**Accettazione**: output completo in <2s, zero rete, numeri riconciliabili col transcript.

---

## Filone modelli — fable/opus/sonnet/haiku

**Stato**: IN COSTRUZIONE — tooling `tools/ab-collect/` costruito e pilota K=3 verde (2026-06-12). Memoria `project_ab_collect_tooling`. Prossimo: layer LLM-judge (qualità) + run scalato in finestra Fable + curatela prompt community per la suite pubblica. Parcheggiato in coda allo stesso slot: replay offline di read-honesty-gate (debito audit, senza deadline).

**Perimetro (dalle parole del maintainer, 2026-06-12)**: analizzare le capability di Fable 5 sul carico reale e portarne il portabile sugli altri modelli, perché **Fable esce dai piani in abbonamento il 2026-06-23** (verificato: annuncio Anthropic, "On June 23, we'll remove Fable 5 from those plans", uso a crediti dopo; ripristino dichiarato "when sufficient capacity allows"). Memoria: `project_fable_removal_deadline`.

**Vincolo temporale**: corpus passivo gratis fino al 2026-06-22 (ogni sessione su Fable, `message.model` nel transcript identifica retroattivamente); solo l'eventuale raccolta comparativa deliberata (stesso task Fable vs Opus/Sonnet — in dominio D4: cost-quality) deve avvenire in finestra. L'analisi può avvenire dopo.

**Paletti metodologici**: canale validato = decisioni/conoscenza come testo (FINDINGS v1 §2) + struttura deterministica (pattern router); vietato ricostruire le ipotesi falsificate v1 (quality-layer always-on 5+ HEADROOM-NULL, skill-as-procedure-recipe NOT-VALIDATED) sotto etichetta "port Fable".

Slot prioritario deciso dal maintainer 2026-06-12: viene PRIMA di C e D, DOPO la chiusura della coda audit. Contesto già in mano (da non estendere finché il perimetro non è chiaro): router planner/executor con modelli inchiodati (v0.16–0.17), sonde su alias/fallback in `reference_model_selection_aliases`, model-guard v0.15.3.

---

## PARCHEGGIATI

- **Detector subagent-orfani** (gap 2b): manca la riproduzione della morte silenziosa su pause/resume → nessun osservabile noto → niente design. Riaprire se/quando riprodotto.
- **Maglia C del router** (classificatore Haiku per-prompt): corpus dice ~1 TP esplicito su 1901 prompt — costo per-prompt ingiustificato oggi. Riaprire solo con FN reali documentati dalla telemetria `[model-router]` ("volevo il piano e non è partito").
- **version-relay**: **KILLED dall'utente 2026-06-11** ("starò più attento io") — non riproporre (memoria `project_version_relay_killed_2026-06-11`).

## CODA AUDIT RESIDUA (debito, non feature nuove)

1. **claim-without-search re-aim claim-side**: pattern "ho cercato/verificato" + zero WebSearch/WebFetch nel turno (oggi strutturalmente cieco all'anomalia che lo motivava). Gate richiesto.
2. **read-honesty-gate**: replay offline sui transcript locali PRIMA che un FP bare-noun bruci un turno (è un blocker); buttare i pattern corpus bare-noun; coprire il FN vero (Read troncata a ~2000 righe senza `limit`).
3. **Iniezioni incondizionate** (explanation-gate template + claim-without-search): condizionarle o spostarle in CLAUDE.md (~450 token/prompt oggi; rhetoric-guard rientra in Feature B).
4. **Riga di metodologia** in `docs/METHODOLOGY.md`: "un detector o forza/blocca/automatizza/porta fatti nuovi, o non si costruisce" — proposta, da ratificare.
5. **Heartbeat first-class nel recorder** (assorbito da Feature A).
6. **Contratto del planner** (debito di esecuzione A/B, non dall'audit): scrivere in `plugin/agents/planner.md` la lezione consolidata dei 3 executor-stop del ciclo A/B — ogni COMANDO di acceptance check va ESEGUITO a runtime in fase di planning (non predetto: conteggi sbagliati in A, grep auto-match in B-Passo7, `grep -q` su pattern `**` markdown in B-Passo4), e i check di status devono tollerare gli untracked permanenti (`?? references/`). Provenienza: memoria `project_hooks_audit_2026-06-11`.

## Telemetria da monitorare nel frattempo

- `[model-router]` (compliance-rate Tier A, strip-rate, FN segnalati a voce dall'utente) → decide Maglia C e l'eventuale Pezzo 3 (executor enforcement).
- `[stale-edit]` #75 post-v0.15.2: il campione pulito è partito 2026-06-11 (triage commento `4679834179`).
- `[explanation-gate]` #70: prima validazione live del classificatore v0.15.1/2 (i 135 eventi storici sono tutti pre-fix).
