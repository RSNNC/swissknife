# Implementation plan — sessione 2026-06-13 (LIVING DOC)

**Stato: IN PIANIFICAZIONE.** Record autoritativo unico della sessione 2026-06-13.
Si aggiorna man mano; quando converge → todo + esecuzione. Mantenuto inline (NON via
agente planner: il contenuto vive in conversazione, che un planner spawnato fresco
non avrebbe — lezione audit 11/06). **Niente codice di prodotto è stato scritto:
solo analisi + questo piano.**

---

## 0. STATO ORA + PROSSIMO PASSO (leggere per primo al ripristino)

- La sessione è partita da "Passo 2 audit / read-honesty-gate" ed è arrivata, via
  verifiche, a un **riposizionamento architetturale**: il pezzo-nuovo di valore non è
  ri-mirare i detector che ascoltano le PAROLE dell'utente, ma un detector che ascolta
  gli EVENTI-codice (`PostToolUse`) e inietta un fatto **calcolato** (§3).
- **D-direzione CHIUSA il 2026-06-13 (vedi §12, esito Track 0.1).** Ramo iniettore-latent-state
  **ucciso** (sonda runtime); ramo H1 **vince ma riformulato** dai dati della sonda:
  trigger = «esiste un linter rilevante per questo file e non è stato eseguito su questo edit»
  (PostToolUse). Il meccanismo §3 (PostToolUse) resta giusto. **Prossimo passo = Track A: A1
  (prior-art superpowers) → A2 (Worth-Analysis 7-punti, può uccidere a tavolino) → A3 (5-parti).**
- Decisioni che ASPETTANO (con innesco): D-claudemd (serve al test clean-room, quando ci
  sarà un pezzo da testare); D-privacy (serve ai pezzi minori P-triage/P-block→record).
- **Sequenza ordinata completa: §11.** Resume: leggere memoria
  `project_session_2026-06-13_honesty_arch` → questo doc (§0 → §11).

---

## 1. Contesto

- **Fable 5 disabilitato per direttiva USA il 12/06** (verificato via WebSearch; memoria
  `project_fable_removal_deadline` corretta). Lavoro Fable-dipendente bloccato
  (`DESIGN-FABLE-ARTIFACTS` righe 94-95). Tutto qui sotto è **Fable-indipendente**.
- Obiettivo di fondo: la ricerca serve a far **performare meglio i modelli che restano**
  (Opus/Sonnet/Haiku). La rimozione di Fable la rende più urgente, non moot.

---

## 2. VINCOLO FONDAZIONALE — il valore deve vivere in ciò che si spedisce

Sollevato dall'utente, verificato sui doc CC + localmente.

- **CLAUDE.md NON spedisce** (è solo a root, non in `plugin/`; verificato).
- Superficie spedibile di un plugin (lista esatta, doc `code.claude.com/docs/en/plugins`):
  `skills/`, `commands/`, `agents/`, `hooks/`, `.mcp.json`, `.lsp.json`, `monitors/`,
  `bin/`, `settings.json` (solo `agent` + `subagentStatusLine`).
  **Non esiste un "CLAUDE.md di plugin".**
- Vettori per portare una REGOLA comportamentale a un installer:
  (a) hook che inietta `additionalContext` — leggero;
  (b) `settings.json:{agent}` → agente del plugin come main-thread (MARTELLO: sostituisce
  l'agente default; sconsigliato per un plugin chirurgico);
  (c) skill model-invoked. **Un hook NON può caricare/triggerare uno SKILL.md.**

Conseguenze load-bearing:
1. I **detector (hook) NON dipendono da CLAUDE.md** → spediscono. Le **regole**
   (verify-not-assume, RHETORIC-GUARD, flag-don't-fix) sono CLAUDE.md-only → NON
   spediscono ("verify-not-assume" non è in alcun file di `plugin/`, verificato).
2. **CONFOUND DI DOGFOOD**: il comportamento di Claude in QUESTO repo è CLAUDE.md-
   contaminato; l'onestà esibita qui non è merito del plugin. Non si può giudicare il
   valore del plugin dal dogfood in questo repo (METHODOLOGY §4b.bis).
3. **CRITERIO DI SUCCESSO DI OGNI PEZZO** = "funziona per un installer SENZA CLAUDE.md?".
   Serve test clean-room (dir senza questo CLAUDE.md, via `--plugin-dir`).
4. La distinzione che salva l'idea "sempre-attivo" dalla bocciatura di v1:
   **always-on di CAPACITÀ/AZIONE** (detector, config, fatti calcolati) = info nuova →
   cambia comportamento, NON falsificato. **Always-on di ESORTAZIONE** ("verifica",
   "stai attento") = il modello già lo sa → v1 5+ HEADROOM-NULL → falsificato.

Prior-art superpowers (verificato in `references/superpowers`): SessionStart inietta
CONFIG/capacità (routing, workflow), non esortazioni; trigger MODEL-MEDIATED via
descrizioni-skill + primer "1% chance → MUST invoke" (non deterministico); e mette
**CLAUDE.md come priorità #1** ("The user is in control"). Cioè: non butta CLAUDE.md,
gli si inchina.

---

## 3. SBLOCCO ARCHITETTURALE — best-of-both via asse-evento + asse-verifica

Verificato sui doc: ~30 eventi-hook esistono; swissknife ne usa 4 (SessionStart,
PreToolUse, UserPromptSubmit, Stop). **`PostToolUse` può iniettare `additionalContext`
"next to the tool result"** (anche PreToolUse: +`updatedInput`; Stop/SubagentStop: sì).

Il binario "trigger deterministico (limitato) vs model-mediated (moonshot vietato)" era
falso: ignorava due assi.
- **Asse EVENTO**: il trigger può essere "il modello ha toccato questo codice"
  (PostToolUse Read/Edit), NON "le parole dell'utente" (il muro del register che ha reso
  inerti read-honesty/rhetoric/claim). Copertura larga MA deterministica.
- **Asse VERIFICA**: hook deterministico misura/verifica un'azione iniziata dal modello
  (pattern `model-router-enforce-stop`, già spedito) → non-determinazione MISURATA, non
  creduta. Distinto da "the model will figure it out".

**Pattern #1 (event-driven computed-capability) — il pezzo-nuovo candidato:**
`PostToolUse` su Read/Edit → l'hook CALCOLA un fatto (es. data-flow: "X settata a riga N,
letta a riga M sotto cond. Z") → inietta accanto al tool_result. Sempre-attivo,
deterministico, capacità-non-esortazione, consegnato nel punto di rilevanza, niente
moonshot (l'EVENTO decide il quando, non il modello; flessibilità = copertura, non
giudizio). **Bersaglio: gap Fable `t1-naive-aware` (stato latente cross-riga). Oracolo
A/B = corpus Fable di ieri** (dove opus/sonnet/haiku mancavano, fable no).
Caveat onesti: (i) calcolare le dipendenze è analisi statica vera = LIFT; (ii) che
l'iniezione AIUTI è IPOTESI DA MISURARE (rischio HEADROOM-NULL), non un dato.

**Pattern #2 (model-trigger + deterministic-verify):** per i trigger che richiedono
giudizio del modello — model invoca flessibile + hook deterministico verifica e registra
il miss-rate. Già incarnato in model-router.

---

## 3bis. CARRY-OVER FEDELE DELL'ANALISI FABLE (canonica) — e riposizionamento

Fonte: memoria `project_compensation_hypotheses` + `DESIGN-CORPUS-LATENT-STATE` +
`NEXT-STEPS-2026-06-12`. **Terza auto-correzione**: nello slancio sul meccanismo §3
avevo perso la leva che l'analisi Fable ha davvero ratificato.

Conclusioni ratificate (NON contraddire):
- **Il gap di modello vive dove manca il loop di verifica; SPARISCE con oracolo + retry**
  (3 soffitti 36/36, 36/36, 18/18). La perdita post-Fable è **profondità di percezione
  single-pass**, NON capacità agentica verificabile. Opus = sostituto di qualità a metà
  costo sul resto.
- **Pezzo-nuovo principale ratificato = H1**: gate *«qual è l'oracolo?»* su Edit/Write non
  banali. Forza la verifica, non migliora la percezione. Prior-art `references/superpowers`
  (TDD, verification-before-completion).
- Il gap percettivo è **N=1** (`t1-naive-aware`, stato latente cross-riga). Compensarlo è
  stato testato e **bocciato**: H2-self-review MISURATA E CHIUSA (pass-2 recupera solo
  varianza, non i punti ciechi sistematici).
- Designs corpus-v2 / fable-artifacts: taratura sulla **baseline Fable**, ora NON
  raccoglibile (Fable spento 12/06) → corpus v2 perde il metro fable, declassato a
  monitoraggio (kill-criterion del design).

**Riposizionamento del meccanismo §3.** Il meccanismo (PostToolUse computed-capability)
è giusto e riusabile, ma è separato dal CONTENUTO. Due contenuti candidati, in BIVIO:
- **Direzione H1 (ratificata, contro-il-gap-col-verify):** il PostToolUse/gate forza
  l'oracolo su Edit/Write. Allineata alla conclusione che il gap sparisce con oracolo+retry.
- **Direzione iniettore-latent-state (compensazione percettiva, NUOVA):** PostToolUse
  calcola e inietta il fatto di stato-latente. Rema contro la conclusione ratificata
  (oracolo > percezione) e contro H2 già fallita. Da trattare come ipotesi sfidante, non
  come "la miglioria da Fable".

---

## 4. EVIDENZE della sessione (con due auto-correzioni esplicite)

1. **read-honesty-gate NON è inerte** (correzione del mio "0/352 replay-proven"):
   replay su 89 transcript LOCALI → 0 fire, ma è artefatto del campione. Telemetria #72:
   **4 fire reali** (26/05–05/06) da ≥3 sessioni (`98dbaf65`,`9f2832ab`,`0a3dd676`)
   **assenti dal corpus locale** → il replay non poteva riprodurle. Avevo generalizzato
   oltre il campione misurato.
2. **Telemetria FUNZIONA ed è cross-conversazione** (verificato): 7 issue, una per
   categoria (#70-76), #72 dichiarato cross-session aggregator.
3. **FP CONFERMATO** in #72: `missing_tool_use` con Path basename=`lead.lingua='de'` (è
   codice, non un file). Il timore audit "RISKY: blocca a torto" è **realizzato**.
4. **Buco telemetria**: il corpo salva `sha8` del claim + session-prefix + kind, NON il
   testo → eventi non classificabili TP/FP dall'issue, e le sessioni che fanno fire spesso
   non sono locali → il loop "aspetta i dati e poi triaga" **non si chiude** così com'è.
5. **claim-without-search (#71)**: 3 eventi, 3 sessioni (`71d538cd`,`41ddb64a`,
   `1b7e2307`), TUTTI cue=`ultima versione` + token-versione (`4.95.0`/`4.7`/
   `4.20260602.1`), senza web tool. Anomalia-bersaglio MA ambigua TP/FP (non distinguo
   "spacciato come fatto" da "segnalato col hedge"). Conferma audit "punishes compliance
   with its own hedge".
6. **"verify-not-assume" non può essere un hook always-on**: un hook inietta o blocca,
   non forza la verifica; la versione inject-sempre è il quality-layer v1 falsificato.

---

## 5. PEZZI DI IMPLEMENTAZIONE (ri-prioritizzati dopo lo sblocco §3)

Ognuno richiede **gate 5-parti** prima di toccare codice. Default-OFF alla nascita.

- **PRIORITÀ 1 — il pezzo-nuovo, ma il CONTENUTO è in bivio (D-direzione §8/§3bis).**
  Meccanismo: §3 Pattern #1 (PostToolUse / gate). Contenuto: H1 gate-oracolo (ratificato)
  vs iniettore-latent-state (compensazione). Richiede Worth-Analysis 7-punti (D4
  in-dominio) DOPO aver scelto la direzione.
- **Minori (manutenzione, evidenza viva, basso rischio):**
  - **P-FP-read**: read-honesty `missing_tool_use` esige forma-path vera (`/` o estensione)
    → uccide l'FP `lead.lingua='de'`. Con replay che verifica il non-fire.
  - **P-FP-claim**: claim-without-search **esonera se la risposta contiene la frase-hedge**
    → cattura solo la fabbricazione NON segnalata. (D2 = ri-mirare, non uccidere: deciso.)
  - **P-block→record**: read-honesty registra invece di bloccare (giustificato dall'FP
    confermato). Dipende da P-triage per generare dati utili.
  - **P-triage**: telemetria triagiabile — NODO PRIVACY (vedi D-privacy §8).
  - **P-inject**: ridurre le iniezioni incondizionate (explanation-gate template + hedge
    ~500 tok/prompt sempre) → condizionali. = la "skill corta triggerata da hook"
    dell'utente, espressa nel meccanismo reale (hook-inject condizionale).

---

## 6. DECISIONI PRESE

- read-honesty-gate: **re-aim, non kill** (utente).
- claim-without-search: **re-aim, non kill**, via esonero-su-hedge (D2 chiusa).
- Non costruire detector ri-mirati su congetture: appoggiarsi a FP/fire REALI.
- Il pezzo-nuovo prioritario è l'asse-evento (PostToolUse), non il ri-mirare
  UserPromptSubmit.
- Non spawnare il planner per questa pianificazione (contesto in conversazione).

---

## 7. GATE METODOLOGICI CHE SI APPLICANO (hard rules)

- **Gate 5-parti** prima di costruire qualunque pezzo. Un pezzo alla volta.
- **Worth-Analysis 7-punti** prima di qualunque D4. Può uccidere a tavolino.
- La misura sul corpus Fable è **D4 in-dominio** (preventer-precision / costo-qualità,
  METHODOLOGY §4) → legittima ma da prevalidare (oracolo dichiarato).
- Default-OFF; flag-don't-fix; verify-not-assume (runtime arbiter).

---

## 8. DOMANDE APERTE (tutte, da chiudere)

- **D-direzione** (LA decisione immediata, §3bis): contenuto del pezzo-nuovo →
  **H1 gate-oracolo** vs **iniettore-latent-state**. **Da NON decidere a parole**:
  l'asse che domina è la **detection deterministica** della condizione (vedi §11 Track 0.1).
  Si sceglie dopo una sonda di fattibilità su ciascuna. Tilt verso H1 perché mira alla leva
  chiudibile (gap sparisce con oracolo+retry), col caveat che l'evidenza è sul REGIME, non
  su una feature che lo induce (rischio esortazione/frizione). Solo DOPO: D-pattern + gate
  5-parti + Worth-Analysis.
- **D-claudemd**: l'utente ha detto "butta CLAUDE.md e tutto ciò che può influenzarti".
  NON eseguito (distruttivo, load-bearing; e superpowers lo tiene come #1). Opzioni:
  (a) clean-room di test a CLAUDE.md spento via `--plugin-dir` *(raccomandato)*;
  (b) rimuoverlo davvero dal repo *(serve conferma esplicita)*. **Aperta.**
- **D-privacy**: ~~testo grezzo vs puntatore vs hash-only~~ **RISOLTA 2026-06-13** via
  ragionamento 5-D (B4): scelta = **snippet capped (~200 char) dietro `SWISSKNIFE_TELEMETRY_RAW`,
  default-OFF in codice + opt-in maintainer + strippato dal pubblico** (il pubblico spedisce
  telemetria OFF). Né testo-grezzo-sempre (viola default-OFF), né puntatore-orfano. Il
  safety-net credenziali gira comunque su tutto il body.

---

## 9. ESPLICITAMENTE NON SI FA (falsificato)

- Iniezione always-on di ESORTAZIONE ("ricordati di verificare") = quality-layer v1
  (5+ HEADROOM-NULL).
- Detector ri-mirato su classe a frequenza-zero senza evidenza viva.
- Preambolo-scaffolding nel prompt (2× overhead misurato).
- Trigger model-mediated "puro" (the model will figure it out) SENZA verifica
  deterministica a valle.

---

## 10. ARTEFATTI PRODOTTI QUESTA SESSIONE (stato working-tree)

- NUOVO: `plugin/tests/read-honesty-gate-replay.py` (harness di replay fedele al detector;
  committabile, valore indipendente dalle decisioni).
- NUOVO: questo file.
- MODIFICATO: memoria `project_fable_removal_deadline` (Fable disabilitato 12/06).
- THROWAWAY (non in repo): `/tmp/read-claim-miner.py` (analisi unsupported-read-claims).
- Nessuna modifica a hook/scripts di prodotto. Niente committato/pushato ancora.

---

## 11. SEQUENZA CRONOLOGICA DI IMPLEMENTAZIONE (todo ordinata)

Ordine sensato per dipendenze, non per importanza. **Track 0 sblocca tutto.**

### Track 0 — Decisione gating (PRIMA di tutto)
- **0.1** **D-direzione NON si decide a parole: l'asse di detection domina.** Sia H1 sia
  l'iniettore poggiano sullo stesso problema duro = rilevare DETERMINISTICAMENTE la loro
  condizione (H1: "questo edit non ha un test che lo copre"; iniettore: "stato latente
  cross-riga"). Passo concreto: **sonda di fattibilità di detection su CIASCUNA** (un hook
  la rileva con precisione accettabile sul corpus esistente?) → POI scegliere il contenuto
  davvero rilevabile. Tilt verso H1 SOLO perché mira alla leva chiudibile (gap sparisce con
  oracolo+retry), NON perché la memoria lo etichetta "principale".
  AVVERTENZA registrata: l'evidenza ratificata riguarda il REGIME oracolo+retry (oracolo
  GIÀ DATO), non una feature che lo INDUCE; H1-come-iniezione "ricordati l'oracolo" =
  esortazione = pattern falsificato v1; H1-come-block = frizione + stesso muro di detection.

### Track A — Pezzo-nuovo (sequenza scritta per H1; se 0.1=iniettore vedi nota)
- **A1** Studio prior-art `references/superpowers` (skills `test-driven-development`,
  `verification-before-completion`, `executing-plans`): COME forzano l'oracolo. [ricerca]
- **A2** Worth-Analysis 7-punti su H1 (può ucciderlo a tavolino). [gate]
- **A3** Gate 5-parti sul meccanismo H1 concreto (gate «qual è l'oracolo?» su Edit/Write
  non banali, consegnato via PostToolUse/PreToolUse, §3). **Attendere OK utente.** [gate]
- **A4** Walk T0/T1/T2 dell'osservabile (`feedback_verify_temporal_flow...`). [verifica design]
- **A5** Build H1 minimo, default-OFF + kill-switch + smoke test. [build]
- **A6** Test **clean-room** (dir senza CLAUDE.md via `--plugin-dir`) → qui si risolve
  **D-claudemd(a)**. [validazione di validità]
- **A7** Dogfood (settimane) + telemetria, poi triage con utente. [validazione viva]
- *Nota branch iniettore (se 0.1=iniettore):* A1-A2 diventano "giustificare il
  remare-controcorrente (non è H2) → test su corpus v1 (t1-naive-aware, N=1, caveat) →
  eventuale corpus v2 su opus/sonnet/haiku (senza fable)". Rischio HEADROOM-NULL alto.

### Track B — Manutenzione (basso rischio; warm-up PRIMA di A o in parallelo)
- **B1** P-FP-read: **FATTO 2026-06-13.** Scope esteso da un secondo FP catturato dal vivo
  (citazione in caporali `«»`, path con forma valida → lo scudo forma-path non bastava).
  Tre interventi in `read-honesty-gate-detect.py`: (1) scudo forma-path in
  `detect_missing_tool_use` (uccide `lead.lingua='de'`); (2) `«»` aggiunto agli strip-regex
  (uccide la citazione illustrativa); (3) dedup per path (elimina il double-report visto nel
  feedback del Stop hook). Test `plugin/tests/read-honesty-gate-fp-cases.py` 6/6; corpus
  replay 0 fire (nessuna regressione). [gate 5-parti leggero — fatto]
- **B2** P-FP-claim: esonero-su-hedge in claim-without-search. **FATTO 2026-06-13**
  (commit pending). Passo (d) in `detect()`: marcatore-hedge esplicito (`from training
  knowledge`/`not verified`/`non verificato`/… closed list) → niente gap, anche con
  cue+numero+no-web. Test `claim-without-search-fp-cases.py` 7/7; replay harness
  `claim-without-search-replay.py` aggiunto. **MA effetto locale misurato = 0** (pre-fix 1
  fire, post-fix 1 fire): l'unico fire locale #71 (`41ddb64a#3`) è una classe-FP DIVERSA,
  non un hedge → vedi B2b. B2 resta corretto (il sistema CHIEDE l'hedge col proprio hook),
  ma il suo valore sui 2 eventi #71 non-locali è non verificato.
- **B2b ACCETTATO (c) 2026-06-13 — accept + triage umano** (telemetry-only, 1 FP/90
  sessioni locali, alternative con costo FN; rivedere se la telemetria NON-locale mostra
  questa classe come dominante → allora re-aim profondo o ritiro, non patch). FP
  "claim verificato da tool LOCALE, non web":
  `41ddb64a#3` ha cue `ultima versione` (domanda project-local: quale modello usa il
  plugin, 4.7 vs 4.8), nessun WebSearch, ma l'assistente HA verificato via Bash+transcript
  (`message.model`) → i numeri sono letti dal repo, non da training. Conferma l'audit
  "claim-without-search mis-aimed". Causa-radice: il detector equipara verifica=web; la cue
  `ultima versione` è ambigua (internet-latest vs project-pinned). Opzioni da decidere:
  (a) cue-tightening; (b) esonero se il turno usa tool locali sostanziali (rischio FN /
  Bash-spoof, la ragione v0.10.0 dell'esclusione di Bash); (c) accettare (telemetry-only,
  basso danno, triage umano). NON costruito.
- **B3** P-block→record (read-honesty); dipende da B4. **SBLOCCATO** (B4 fatto), ancora aperto.
- **B4** P-triage (telemetria triagiabile) → risolve **D-privacy**. **FATTO 2026-06-13**
  (commit pending). `SWISSKNIFE_TELEMETRY_RAW=1` (default-OFF) aggiunge snippet capped: claim/
  evidence in read-honesty, response in claim-without-search (distingue fabbricazione da
  hedge / verifica-locale = classe B2b). Telemetria invariata a env spento (hash-only).
  Test `telemetry-raw-cases.sh` 8/8. Design da ragionamento 5-D (vedi D-privacy §8).
- **B5** P-inject: iniezioni condizionali. **FATTO 2026-06-13** (commit pending). Le 2
  iniezioni UserPromptSubmit ancora incondizionate sono ora cue-gated (rhetoric-guard era
  già gated da v0.19.0): `explanation-gate-inject` emette il template solo se
  `is_explanation_request(prompt)` (riuso `explanation-gate-classify.py`); `claim-without-
  search-inject` solo se `CUE_REGEX.search(prompt)` (riuso il detector). Sentinel scritto
  ogni turno invariato → recorder invariato (anomaly-gate = is_explanation_request AND
  markers<2, verificato). Test `inject-cue-gate-cases.sh` 4/4; nessuna regressione su B1/B2.
  Su prompt operativi (es. "committa e procedi") ora zero token-tax da entrambi.

### Parcheggiato (non perso)
Resto del backlog audit 11/06 (altri detector, voci Passo-2 oltre read-honesty/claim/
inject) e i design corpus-v2/fable-artifacts (declassati post-Fable). Si riprendono solo
con innesco esplicito.

### Punto di commit consigliato
Prima del context-clear: committare `IMPLEMENTATION-PLAN-2026-06-13.md` +
`read-honesty-gate-replay.py` (commit semantico; push = passo separato). Su disco
sopravvivono comunque al clear; il commit è solo per sicurezza/versionamento.
**FATTO 2026-06-13** (commit `4a77df6` + `d792632`).

---

## 12. ESITO TRACK 0.1 (2026-06-13) — D-direzione CHIUSA

Eseguite **entrambe** le sonde di fattibilità-detection, con **arbitro runtime**
(verify-not-assume), non a ragionamento. Nessun codice di prodotto scritto.

### Sonda iniettore — UCCISA
Test: ruff 0.15.17 `--select ALL` sui file Python del `corpus/perception` (dove vive il
bug fable-discriminante `t1-naive-aware`).
- **2/8 bug Python colti**, e sono esattamente i 2 mappati su regole-con-nome esistenti:
  `t1-naive-aware` → **DTZ003** (`utcnow()` naive), `t1-mutable-default` → **B006**.
  Mancati: `t1-month-mod` (boundary), `t1-delta-seconds` (api), e **0/4 concorrenza**
  (`runner.py`) — la classe che richiede *giudizio*.
- Precisione ~4% (2 reali su ~45 finding, sommersi da ANN/D/PLR).
- Verdetto: per catturare `t1-naive-aware` deterministicamente serve la conoscenza
  «utcnow→naive» = **esattamente DTZ003**. Un iniettore data-flow bespoke o re-implementa
  quella regola-di-linter (→ è un linter), oppure flagga ogni def-use cross-riga (→ rumore).
  Dove il contenuto è deterministico **collassa in "esegui un linter esistente"** (oracolo,
  già invocabile dal modello) e **non tocca il gap di percezione** (il modello non falliva
  per mancanza di linter). Dove toccherebbe il gap, la detection non è deterministica =
  moonshot vietato. → **ramo morto.**

### Sonda H1 — detection deterministica sì, ma NON misurabile sul corpus disponibile
Test: scanner (`/tmp/h1_probe.py`) sui 90 transcript locali. 114 edit di codice (101 su
sorgente, 40 file distinti).
- **sibling-test su disco (proxy A): 0% dei 101 edit sorgente** (repo-di-ricerca senza
  suite) → il segnale edit-local è costante → l'H1 "broad" sparerebbe su ~ogni edit = nag.
- **sub-condizione netta «toccato codice testato, non ri-eseguito il test»: 0/101** → zero
  istanze, FP-rate non stimabile.
- proxy B (sessione ha lanciato un test) 69% ma session-level e inquinato dai run
  ab-collect/replay → inutilizzabile come trigger a edit-time.
- Verdetto: H1-classico «dov'è il test?» **non sdoganato** — precisione di trigger
  inmisurabile su questi dati (confound §2 realizzato).

### La convergenza che decide + il riformulato
La sonda iniettore **converge su H1**: l'unica leva deterministica che cattura
`t1-naive-aware` è *«esegui l'oracolo (linter)»*. Un linter È un oracolo. Da qui il
**riformulato emerso dai dati** (non dall'argomentazione):

> **H1' = trigger «esiste un linter rilevante per questo file e NON è stato eseguito su
> questo edit»** (PostToolUse su `.py`/ecc.). Event-driven, deterministico,
> capacità-non-esortazione, scavalca il muro "0% sibling-test" (i linter non chiedono un
> file-test gemello), con **prova runtime** che coglie il bug-bersaglio (DTZ003).

Caveat ora *misurato*: l'evidenza ratificata è sul *regime* oracolo+retry; H1-come-iniezione
"ricordati l'oracolo" = esortazione falsificata; H1-come-block = frizione. La variante
"linter-non-eseguito" è **azione/capacità**, dal lato giusto della distinzione §2.4.

### Decisione ratificata dall'utente (2026-06-13)
D-direzione = **H1' (linter-non-eseguito)**. Iniettore ucciso. **Prossimo gate = A1
(prior-art superpowers: come forzano/eseguono l'oracolo) → A2 (Worth-Analysis 7-punti, può
uccidere a tavolino) → A3 (5-parti).** Nessun codice prima di A2+A3.
