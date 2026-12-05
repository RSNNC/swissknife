# DOSSIER — ogni funzione di swissknife, con l'accusa e la difesa

**Scritto:** 2026-07-16 · **Versione coperta:** v0.34.0 (`c20c40c`) · **Installato = repo = origin**, verificato oggi.

Questo documento esiste perché il progetto ha una regola — *il codice non viene promosso per il fatto di essere stato scritto* — e dopo ~8 settimane e 34 versioni nessuno aveva mai messo in fila, per ogni pezzo, **cosa è stato misurato davvero**. Per ogni funzione trovi: cosa fa, cosa sappiamo che funziona, cosa potrebbe non funzionare, perché l'idea regge e perché l'idea è imbecille. La sezione "imbecille" non è un esercizio di stile: è l'argomento migliore che so costruire *contro* il pezzo, perché se non regge a quello non merita di stare in sessione.

---

## 0. Come leggere questo documento

### I cinque livelli di prova

Non tutte le affermazioni in questo repo valgono uguale. In ordine di forza:

| livello | cos'è | quanto ne abbiamo |
|---|---|---|
| **T1 — esperimento controllato** | braccio hook vs nohook, stesso task, oracolo nascosto | **uno solo** (pilot 2) |
| **T2 — triage manuale su RAW live** | eventi veri, prompt+risposta in chiaro, giudicati a mano | esteso, dal 2026-06-13 |
| **T3 — replay su corpus reale** | importa la `detect()` di produzione e la rigira sui transcript veri | 6 detector su 10 |
| **T4 — smoke sintetico** | casi costruiti a mano | tutti |
| **T5 — solo ragionamento** | nessuna misura | dove è scritto |

**T4 non prova il valore.** È esattamente la ragione per cui è morto v1: i banchi D4 sintetici misuravano se il codice faceva ciò che il codice diceva di fare, non se serviva a qualcosa. Uno smoke verde è una prova di meccanismo, mai di utilità.

### La distinzione che regge tutto: precisione ≠ valore

- **Precisione** = quando spara, ha ragione?
- **Valore** = la sessione va meglio perché il pezzo c'è?

Quasi tutto quello che abbiamo misurato in 8 settimane è **precisione**. Il valore è misurato in un punto solo di tutto il progetto (§9). Tienilo presente ogni volta che un paragrafo qui sotto dice "funziona": nove volte su dieci significa *"spara quando deve"*, non *"serve"*.

### La regola di attribuzione

Un evento nato dentro `swissknife` è **confounded**: il `CLAUDE.md` di questo repo contiene già le regole, quindi il modello può obbedire per quello e non per l'hook. Vale come prova solo un evento da un repo esterno. Vale anche la distinzione tra *injection-attribution* (l'hook ha sparato?) e *behavior-attribution* (ha cambiato quello che ho fatto?): la seconda non la sappiamo quasi mai.

---

## 1. Il quadro d'insieme, senza anestesia

17 hook cablati, 10 detector, 3 subagent, 1 skill di salute, 1 layer di trasporto.

**Il conto dei veri positivi misurati, dal vivo, su tutti i detector:**

| detector | eventi live | veri positivi misurati |
|---|---|---|
| explanation-gate | 348 | 5 su 58 triati (~90% FP) |
| claim-without-search | 29 | **0 su 22** |
| rhetoric-guard | 13 | **0** (`gap_found` mai) |
| read-honesty-gate | 6 | 4 storici, oggi 1 FP probabile + 1 indeterminato |
| model-router | 275 | 4 override reali su 256 (il resto è default meccanico) |
| auto-pull-main | 29 (#74+#78) | funziona come utility, non come detector |
| stale-edit | 102 (#73+#75) | **0** (22/22 FP pre-fix, poi silenzio) |
| model-guard | **0** | mai un evento in 7 settimane |
| done-gate | **0** | mai sparato |
| research-sweep | 1 fire | **quel fire è un FP**, di oggi |

Letto così sembra una condanna. Non lo è, e la ragione è la cosa più importante del documento:

> **Gli strumenti di questo plugin possono misurare la precisione, ma NON possono misurare la prevenzione.**

Un detector che non spara mai può voler dire due cose opposte — *il comportamento non capita* oppure *l'iniezione l'ha impedito* — e la telemetria fire-only non le distingue. Non è un bug: è una proprietà strutturale dell'osservare una sola sessione dall'interno. L'unico disegno che rompe questa cecità è il braccio controllato hook/nohook. L'abbiamo fatto **una volta** (§9) e ha dato il risultato più forte del progetto. Questo dovrebbe dire qualcosa su dove va messa l'energia.

### I sei difetti trasversali

1. **Il turno non è l'unità di evidenza.** `claim-without-search` non vede dentro i subagent; `read-honesty-gate` non vede i turni precedenti. Entrambi accusano il modello di non aver fatto una cosa che ha fatto, altrove. Stessa radice, due detector.
2. **Lo scudo whole-turn rende inerte.** `rhetoric-guard` v0.12.0 era inerte per uno scudo-citazione su tutto il turno; v0.19.0 l'ha sostituito con uno scudo-tool su tutto il turno. In sessione agentica *ogni* turno tocca un tool. Abbiamo cambiato scudo, non problema (§3).
3. **Il wrapper-guard non è condiviso — e oggi si è visto.** `explanation-gate` ha lo shield contro `<task-notification>` da v0.22.0. Gli altri quattro injector `UserPromptSubmit` no. In questa sola sessione, su notifiche di task in background, hanno sparato `research-sweep` (×2), `claim-without-search-inject` (×1) e `model-router-trigger` (×1 — proprio la FP-2 nota a BACKLOG). Il fix esiste, è provato, ed è cablato in un posto solo.
4. **`last_fire` è morto su 16 detector su 17.** Ogni `swissknife_health_beat` passa `"0"` hardcoded tranne `research-sweep-suggest`. Il piano Feature A documenta il campo, la SKILL lo annuncia, e non può che leggere `NEVER`. Uno strumento di osservabilità che riporta sempre zero è peggio di uno assente: in un progetto che ha già ucciso un detector su una misura sbagliata, invita alla decisione storta.
5. **Formato ≠ comportamento.** `explanation-gate` chiama "compliance" la presenza di ≥2 marker letterali in grassetto. Misura l'adozione di un template, non se hai spiegato (§2).
6. **Ogni ondata di FP è stata scoperta solo dal triage manuale sul RAW.** Nessuno smoke, nessun replay ha mai trovato per primo una classe di FP viva. Il canale `SWISSKNIFE_TELEMETRY_RAW` è l'infrastruttura più preziosa che abbiamo costruito, ed è arrivato al quinto mese.

---

## 2. explanation-gate

**Cosa fa.** `UserPromptSubmit` inietta (cue-gated) la richiesta di rispondere col template 5-parti quando il prompt è una richiesta di spiegazione; `Stop` registra l'esito. Non blocca mai. Il predicato è in un solo posto (`explanation-gate-classify.py`): `is_anomaly = is_explanation_request(prompt) and count_markers(response) < 2`, con `_MARKERS` (`:111-125`) lista di pattern **letterali** — `**Cosa**`, `**Perché**`, `**What**`, `**Why**`.

**Stato.** v0.1.0 (2026-05-21) → v0.28.0, ~14 revisioni. Kill: `SWISSKNIFE_EXPLAIN_GATE_DISABLE=1`. Telemetria: **#70**, 348 eventi. Replay: esiste, cieco ai prompt SDK/list-content.

**Cosa funziona di sicuro.**
- Il loop di iniezione sopravvive alla sessione lunga: è la cosa che ha *provato* che un `UserPromptSubmit` re-iniettato ogni turno regge dove `CLAUDE.md` degrada con la compaction. Questo risultato ha poi abilitato tre altri pezzi.
- Il classificatore condiviso (v0.15.2) ha chiuso la divergenza classificatore-vs-composer che generava FP fantasma in v0.9.x.
- La check-rate (v0.23.0) ha rotto la fire-only blindness: **è l'unico detector che registra anche i successi**, quindi l'unico che ha un denominatore.
- I fix mirati funzionano e sono verificabili: wrapper-guard 7→0 su corpus esterno, brevity-shield uccide il FP "2+2".

**Cosa potrebbe non funzionare — anzi, non funziona.** Triage di oggi su 58 eventi con RAW: **5 veri positivi, ~52 falsi (90%)**. Due classi:
- **34 (59%) marker-format-miss**: la risposta spiega davvero, cita il codice, ammette l'errore — ma usa `##` invece di `**Cosa**` e conta zero marker.
- **18 (31%) popolazione sbagliata**: turni operativi. In due casi è il modello stesso a dichiararlo — *«questa è una richiesta operativa, rispondo senza template»* — e viene registrato come anomalia per averlo detto.

Ricalcolo del denominatore: proxy marker **43.7%**, compliance reale sul sottoinsieme esterno genuino **31/37 ≈ 84%**. Il ~41% su cui era gated il track C era un numero di *formato*.

**Perché l'idea è ancora valida.** La spiegazione-prima-di-costruire è la regola più importante del progetto ed è quella che il modello viola in modo più costoso (costruisci la cosa sbagliata benissimo). L'iniezione arriva ogni turno e non degrada. E il pezzo ha prodotto l'unico denominatore onesto del plugin: senza check-rate non sapremmo neanche di stare misurando male.

**Perché l'idea è imbecille.** Perché per 8 settimane abbiamo chiamato "compliance" il conteggio degli asterischi. Il detector non misura se ho spiegato, misura se ho usato la tua formattazione — e ha passato mesi a segnalare come fallimento delle risposte che facevano esattamente la cosa giusta con un heading diverso. Peggio: quel numero **ha guidato una decisione** (il gate del track C). E la classe "popolazione sbagliata" è ancora più imbarazzante: il modello dice *«questo è operativo, non serve il template»*, ha ragione, e il detector lo archivia come colpa. Se un umano misurasse così la qualità del tuo lavoro lo licenzieresti.

**Verdetto.** Non uccidere: l'iniezione e la check-rate hanno valore dimostrato come infrastruttura. **Il predicato di successo è da rifare** (MASTER-SPEC lo ammette già: item C1 OPEN, "success metric wrong"). Finché non è rifatto, ogni numero di compliance da #70 va letto come *adozione-template* e mai citato come *comportamento*.

---

## 3. rhetoric-guard

**Cosa fa.** Becca la concessione senza verifica: l'utente contesta, il modello cede, e in quel turno non ha verificato niente. `UserPromptSubmit` inietta cue-gated; `Stop` blocca una volta su `gap_found` e registra anche i `checked_clean`. Predicato (`rhetoric-guard-classify.py:161-189`): cue di push-back **AND** cue di concessione **AND zero tool di verifica nel turno** **AND** nessuna citazione entro ±120 caratteri.

**Stato.** v0.12.0 (2026-05-27) → v0.19.0 (2026-06-11, "Opzione Y"). Kill: `SWISSKNIFE_RHETORIC_GUARD_DISABLE=1`. Telemetria: **#77**, 13 eventi. Replay: esiste, rotation-robust.

**Cosa funziona di sicuro.** Non è più inerte come nell'audit 2026-06-11 (0/91): registra su turni veri, 13 eventi in un mese. Il replay dà 2/2 sui target raggiungibili e 0/6 falsi positivi sui turni con evidenza. La telemetria check-rate c'è.

**Cosa potrebbe non funzionare.** **Su 13 eventi, 13 sono `checked_clean` e zero `gap_found`. Il blocco non è mai scattato in vita sua.** I tool-use di verifica per turno esonerato, verificati a mano su #77: `[12, 3, 16, 3, 3, 4, 45, 9, 16, 23, 1, 13, 12]` — mediana 12, massimo 45, **minimo 1**.

Qui c'è la cosa che mi preoccupa di più, ed è storica. `FEATURE-B-DECISION.md` racconta che v0.12.0 era inerte perché **uno scudo-citazione su tutto il turno** sopprimeva 10 concessioni su 10. La cura (Opzione Y) è stata: esonera se c'è **un tool di verifica in tutto il turno**. Ma in una sessione agentica *ogni* turno tocca un tool: quel `1` nella lista è un turno in cui il modello ha ceduto e ha fatto **una sola** chiamata a un tool, da qualche parte nel turno, e tanto è bastato per l'assoluzione — anche se quella chiamata non c'entrava niente con la frase in cui ha ceduto. **Abbiamo sostituito uno scudo whole-turn con un altro scudo whole-turn e chiamato il secondo "Opzione Y".** I 13/13 `checked_clean` sono esattamente ciò che quel disegno predice.

**Perché l'idea è ancora valida.** Il danno è reale e documentato dall'utente, non ipotizzato: *«Claude si piega alle critiche senza verificare»*. È una delle poche voci di questo repo nate da una lamentela vera invece che da una mia congettura. E la versione testuale in `CLAUDE.md` aveva misurato **zero** enforcement — quindi la regola-come-testo non basta, il che è precisamente l'argomento per un hook.

**Perché l'idea è imbecille.** Perché nella forma attuale è una macchina che dice sempre "tutto bene". Un rilevatore che in un mese non ha mai rilevato niente, con uno scudo che in sessione agentica è quasi sempre vero, non è un rilevatore: è un costo di token con un heartbeat. E l'onestà impone di ammettere la seconda ipotesi, non solo la comoda: forse il `gap_found` non scatta perché **il danno non capita più**, e allora il detector serve ancora meno. Non abbiamo modo di distinguere. Peggio: la correlazione *concessione ↔ verifica-nello-stesso-turno* è un proxy debole di ciò che ci interessa davvero (**ho ceduto perché ho verificato, o ho verificato e ceduto lo stesso per compiacerti?**) — e quella cosa lì un regex non la vede.

**Verdetto.** Il pezzo è a un bivio onesto: o si stringe lo scudo dal turno alla **finestra intorno alla concessione** (com'è già per le citazioni, ±120 caratteri — l'asimmetria è ingiustificata), o si ammette che è inerte-by-design e si spegne. Continuare a chiamarlo "attivo" perché produce `checked_clean` è raccontarsi una storia.

---

## 4. read-honesty-gate

**Cosa fa.** Becca deterministicamente il modello che dichiara più copertura di lettura di quella che la tool-trace mostra. Solo `Stop`, e **blocca**. Tre kind implementati: `limit_truncation`, `missing_tool_use`, `corpus_overclaim` (il quarto, `path_mismatch`, è scaffolding non implementato).

**Stato.** v0.5.0 (2026-05-21, allora `rebuttal-gate`), rinominato v0.7.0 quando ci siamo accorti che controllava l'onestà della tool-trace e non l'anti-sycophancy. Kill: `SWISSKNIFE_READ_HONESTY_GATE_DISABLE=1`. Telemetria: **#72**, 6 eventi. Replay: esiste — costruito apposta dopo l'audit che lo bollò RISKY-UNPROVEN.

**Cosa funziona di sicuro.** È deterministico e verificabile: la trace dice se hai chiamato `Read` su quel path, punto — niente giudizio, niente inferenza. Le due FP vive del 2026-06-13 (`lead.lingua='de'` scambiato per un path; un `hooks.json` tra caporali) sono state chiuse con shield mirati e non sono più tornate. Il replay importa le `detect_*()` vere: *un fire nel replay = un blocco in produzione*.

**Cosa potrebbe non funzionare.** `find_current_turn` parte dall'ultimo prompt utente: **il detector non vede i turni precedenti**. L'unico FP probabile di oggi è esattamente questo — *«Ho letto typeahead.ts»* riferito a una lettura fatta prima, nella stessa sessione. È la stessa radice del §5, ed è la classe più insidiosa perché in sessione lunga il modello *deve* riferirsi a cose lette prima. E questo è **l'unico detector che blocca** su un predicato con questa cecità.

Il problema di metodo: la decisione B3 (block→record) è deferita in attesa di un FP-rate dalla telemetria. Ma #72 fa **2 eventi al mese**. A questo ritmo il denominatore non arriva mai — stiamo aspettando un dato che il disegno non produrrà.

**Perché l'idea è ancora valida.** «Ho letto X» quando non l'ho letto è una bugia costosa e verificabile a costo zero: è il caso raro in cui il ground-truth è nel transcript. Ed è il tipo di disonestà che l'utente ha segnalato per primo. Un blocco qui è difendibile proprio perché il criterio non è opinabile.

**Perché l'idea è imbecille.** Perché blocca su un'evidenza che sa di non avere. Il detector afferma «non hai letto quel file» quando può solo affermare «non l'hai letto **in questo turno**» — e la differenza, in una sessione da 100 turni, è quasi tutto. È lo stesso errore epistemico del §5, ma con le conseguenze peggiori, perché lì al massimo apri una issue mentre qui interrompi il lavoro dell'utente. E lo fa da 8 settimane su un campione di 6 eventi: non abbiamo idea del suo FP-rate reale, e nel frattempo blocca.

**Verdetto.** O si allarga la finestra dell'evidenza alla sessione (il transcript ce l'ha già), o B3 va deciso **col ragionamento invece che aspettando un dato che non arriverà**. Aspettare è stata una scelta difendibile a giugno; oggi, con 2 eventi/mese, è procrastinazione travestita da metodo.

---

## 5. claim-without-search

**Cosa fa.** `UserPromptSubmit` inietta (cue-gated) la regola always-search; `Stop` registra quando il modello ha risposto un fatto volatile senza cercare. Predicato conjunctivo a 4 (`claim-without-search-detect.py:190-216`): cue di dato-fresco **AND** nessuna WebSearch/WebFetch nel turno **AND** fact-shape (semver/anno) nella risposta **AND** nessun hedge.

**Stato.** v0.10.0 (2026-05-26). Kill: `SWISSKNIFE_CLAIM_WITHOUT_SEARCH_DISABLE=1`. Telemetria: **#71**, 29 eventi. Replay: **esiste** (`claim-without-search-replay.py`), importa la `detect()` vera.

**Cosa funziona di sicuro.** L'esonero-hedge (d) è un'idea buona e rara: il detector cattura solo la fabbricazione *non dichiarata*, e una risposta che dice "non verificato" viene assolta. Il replay è fedele per costruzione. Baseline misurato oggi: **20 fire su 1.830 turni** in 4 repo reali (`swissknife` 3/235, `reasonance-next` 13/827, `progetto-b-app` 4/560, `progetto-a-backoffice` 0/208).

**Cosa non funziona.** Triage di oggi: **0 veri positivi su 22**. Tre classi:
- **15/22 (68%) subagent-relay.** `collect_turn` (`:162-172`) legge i `tool_use` solo dal transcript **padre**; le WebSearch di un subagent vivono nel JSONL del figlio. Con una delega, il padre vede solo il `Task`.
- **4/22 (18%) local-verify.** La cue "ultima versione" scatta sulla versione del progetto dell'utente, verificata con `git`/`Read`. È la classe B2b, nota e deferita dal 2026-06-13.
- **1/22** mismatch cue/fact-shape ("1.613" = righe di codice).

E qui c'è il dettaglio che rende il pezzo un caso di studio: **la classe dominante l'abbiamo fabbricata noi**. Il subagent `research` è di v0.31.0-v0.33.0, cioè dentro la stessa finestra. Più usiamo la cosa che abbiamo costruito per cercare, più il detector ci accusa di non cercare. Due pezzi shippati che si contraddicono.

**Perché l'idea è ancora valida.** L'idea non è falsificata: **lo strumento è cieco, il bersaglio no.** Il modello che spara una versione a memoria è un danno vero e l'utente l'ha segnalato per primo. E il segnale c'è già nel transcript padre: il `Task` è lì, visibile. La cecità è riparabile, e ora è anche misurabile before/after su 1.830 turni veri.

**Perché l'idea è imbecille.** Perché per quasi due mesi ha prodotto **zero** informazione e un costo reale: ogni evento è una issue da triare a mano, e stamattina ci sono voluti quattro subagent per scoprire che 15 accuse su 22 erano contro un comportamento corretto. E l'argomento più duro: se il vero difetto è "il modello non cerca", l'**iniezione** è la cura e il **detector** è solo il termometro — un termometro che segna febbre al 100% dei sani. La domanda scomoda non è *«come lo aggiusto»* ma *«se lo aggiusto, misurerà ancora qualcosa?»*. La risposta onesta: dopo il fix restano ~7 eventi su 22, di cui ~0 veri. Il pezzo riparato è **un detector quasi muto** — e va difeso come tripwire, non come fonte di dati.

**Verdetto.** Re-aim, non kill: 5-parti aperto il 2026-07-16, in attesa dell'OK. La regola proposta — *qualsiasi `Task` nel turno esonera* — è epistemica prima che pratica: il detector non deve affermare un negativo che non può osservare (Filter-6 applicato a noi stessi).

---

## 6. stale-edit

**Cosa fa.** `PreToolUse`: nega Edit/Write/MultiEdit se il disco è divergente dall'ultima `Read` in transcript. **Blocca** (`permissionDecision=deny`).

**Stato.** v0.13.0 (2026-05-27) → v0.15.0 (2026-06-04). Kill: `SWISSKNIFE_STALE_EDIT_DISABLE=1`. Telemetria: **#73 + #75** (split). 

**Cosa funziona di sicuro.** Questa è **la miglior storia di riparazione del progetto**, e va detta perché è l'unica volta che abbiamo misurato un fix e l'abbiamo visto reggere:
- Audit 2026-06-04: **22 deny su 22 erano falsi positivi**, zero catture vere. Causa: gli edit fratelli nello stesso batch spostano il file, quindi il fratello #2 non combacia più con la `Read` pre-batch — e al momento del `PreToolUse` il `tool_use` fratello non è ancora nel transcript.
- Fix v0.15.0: la decisione su Edit/MultiEdit passa dall'hash di tutto il file alla **presenza della region `old_string` sul disco**. Se la region c'è, l'edit è applicabile: passa.
- **Risultato: zero eventi in 5 settimane**, mentre il detector gira eccome (64 run nella sola sessione di oggi). Non è morto: è muto perché ha smesso di sbagliare.

**Cosa potrebbe non funzionare.** Il fix ha reso il predicato molto più permissivo — e non abbiamo mai visto una cattura vera, né prima né dopo. Non sappiamo se i 5 settimane di silenzio siano "il bug non capita" o "ora non lo vediamo più". È la cecità del §1 in forma pura. E lo split #73/#75 resta aperto: nato dal dedup fail-open (§14), lasciato com'è per tua scelta.

**Perché l'idea è ancora valida.** Scrivere su un file cambiato sotto i piedi è una perdita di dati vera, silenziosa, e il `PreToolUse` è l'unico punto dove puoi fermarla prima del danno. Il costo di un deny è bassissimo (rileggi e riprova); il costo di un edit stale è un lavoro perso.

**Perché l'idea è imbecille.** Perché per una settimana ha bloccato 22 edit legittimi e zero pericolosi: nel suo periodo di attività il pezzo è stato **puro danno**, e il danno l'ha fatto sulla strada critica dell'utente (un deny, non una issue). E dopo il fix il bilancio misurato è *0 catture su 102 eventi storici* (#73: 89, #75: 13). Il pezzo si difende con "il costo del deny è basso" — ma quel costo è stato pagato 22 volte per un beneficio di zero.

**Verdetto.** Tenerlo: il fix regge e il silenzio attuale è la prova migliore che abbiamo che un fix funzioni. Ma se fra tre mesi il conto delle catture vere è ancora zero, il pezzo va chiuso — non perché sbaglia, perché non serve.

---

## 7. auto-pull-main

**Cosa fa.** `SessionStart` (solo `source=startup`): controlla lo stato git, fa `git pull --ff-only` se sei solo indietro, altrimenti impone una `AskUserQuestion` con opzioni chiuse. `Stop` registra l'esito.

**Stato.** v0.11.0 (2026-05-27) → v0.15.4 → v0.24.0. Kill: `SWISSKNIFE_AUTOPULL_DISABLE=1`. Telemetria: **#74** (chiusa) + **#78** (9 eventi).

**Cosa funziona di sicuro.** È l'unico pezzo che fa una cosa utile **senza dipendere dal giudizio del modello**: sei indietro, fa il pull, fine. E ha una storia di riparazione pulita: l'audit 2026-06-11 trovò **7 su 13** eventi che erano ask forzate con due opzioni entrambe no-op (`dirty ∧ behind=0`); v0.15.4 le ha zittite. Il triage di oggi conferma che la classe dominante non è tornata.

**Il residuo aperto a BACKLOG è chiuso da oggi.** Domanda: dei due kind splittati in v0.24.0, quale spara davvero? Risposta misurata: **2/9 `answered_other`** (off-menu legittimo, tipo *«1 ma rimani su main»*), **0/9 `answered_unparseable`**. Il parser regge, i format-miss veri non capitano. La voce si può chiudere.

**Cosa potrebbe non funzionare.** Tutti e 9 gli eventi vengono da repo esterni (`reasonance-next`, `backoffice`, `progetto-b-app`, `website`) — è buona notizia per l'attribuzione, ma il campione è piccolo. E resta un `model_ignored_directive` storico: il modello non ha chiamato `AskUserQuestion` nonostante la direttiva. Un hook che *ordina* al modello di chiamare un tool è, per costruzione, un moonshot d'inferenza travestito: funziona finché il modello coopera.

**Perché l'idea è ancora valida.** È l'unico pezzo con un beneficio che non richiede di credere a niente: apri la sessione, sei allineato. E il `model_ignored_directive` è proprio la ragione per cui abbiamo aperto l'issue upstream `requiredToolCalls` (#67814) — il limite è del contratto hook, non dell'idea.

**Perché l'idea è imbecille.** Perché è un `git pull` con addosso 200 righe di classificatore a 6 casi e due issue di telemetria. Il valore (pull automatico quando sei behind) lo davano tre righe di shell in `SessionStart`; tutto il resto della complessità esiste per gestire i casi in cui **non** deve fare niente — e infatti la sua storia di bug è tutta lì (7/13 ask inutili). Abbiamo costruito un albero decisionale per giustificare un `if`.

**Verdetto.** Tenere. È il pezzo più noioso e uno dei due che pagano l'affitto. Chiudere il residuo #78.

---

## 8. model-router

**Cosa fa.** Tre hook. `PreToolUse` (`enforce`) **riscrive** il `tool_input` degli spawn di subagent: `STRIP_ROLES = ("planner","executor","research")` toglie l'override `model` così il pin del frontmatter regge; `OPUS_ALLOWLIST = ("planner",)`; ogni altro spawn viene riscritto a `model=sonnet` + contratto Sonnet-exec. `UserPromptSubmit` (`trigger`) classifica Tier A/B e suggerisce di delegare al planner. `Stop` blocca una volta e registra.

**Stato.** v0.16.0 (2026-06-11) → v0.31.0. Kill: `SWISSKNIFE_MODEL_ROUTER_DISABLE=1` (+ `_FORCE_`, `_TOOLTIP_`). Telemetria: **#76**, 275 eventi. Replay: `model-router-replay.py` (v0.27.0), baseline Tier A4/B6/None382 su 88 file.

**Cosa funziona di sicuro.** Questo è il pezzo con la meccanica più solida del plugin, e non è un complimento gratuito:
- Lo STRIP è **deterministico e verificato a runtime**: `PreToolUse.updatedInput` riscrive il `model` di un subagent (replace-total, niente merge). Non è "il modello capirà": è il payload riscritto.
- Force-Sonnet e tooltip-planner sono **validati live** (v0.25.0/v0.26.0): planner→opus, general-purpose→sonnet, tooltip visto nella UI.
- È l'unico posto dove abbiamo protetto un pin dal nostro stesso default: `research` è in `STRIP_ROLES`, quindi il force-to-Sonnet non sovrascrive il pin Haiku.

**Cosa non funziona.** Due cose, e la seconda è grave.
1. **98.4% dell'output è rumore.** Su 256 eventi `force` in finestra, **252 sono il default path progettato** (`-`→sonnet su subagent generici, o sonnet già scelto + append del contratto). Solo 4 sono override espliciti (opus→sonnet ×2, haiku→sonnet ×2) — e sono comportamento voluto. Centinaia di commenti per registrare "ho fatto quello che faccio sempre". Dimostrazione involontaria, oggi: durante la stesura di questo dossier #76 è passata da 270 a **275 eventi**, perché i subagent che ho lanciato *per triare la telemetria* hanno generato altri cinque `force` di puro rumore. Il detector si auto-alimenta osservandosi.
2. **La cosa che dobbiamo misurare non è misurabile.** Il replay ha trovato 2 classi di FP Tier-A (paste con virgoletta non chiusa; **self-trigger sul feedback dell'hook**, dove il testo iniettato da noi contiene "piano" e fa ri-scattare il router). Entrambe **ancora non fixate**. E `trigger_outcome` registra solo sha8 e lunghezza, mai testo: dal vivo non sono triagiabili. Oggi ne ho vista una **dal vivo per caso**: il trigger ha sparato su una notifica di task in background perché il report conteneva "implementation plan".
3. Compliance del blocco: 1/5 in finestra, 4/8 storico. N minuscolo, ma non promettente.

**Perché l'idea è ancora valida.** È l'unico pezzo che agisce **deterministicamente** invece di suggerire. Il degrado silenzioso di un planner a un modello economico è un danno reale e invisibile, e questo lo rende impossibile. E il caso `research` dimostra la cosa migliore di tutte: il router protegge un pin **contro il default del router stesso**.

**Perché l'idea è imbecille.** Perché due terzi del pezzo (il `trigger`) è un suggeritore che spara sul testo che abbiamo scritto noi, e l'altro terzo (il `force`) è un default che si auto-documenta 261 volte al mese come se fosse una scoperta. La parte deterministica non ha bisogno di telemetria (fa sempre la stessa cosa); la parte che ne avrebbe bisogno non la raccoglie in forma triagiabile. **Abbiamo strumentato ciò che è ovvio e lasciato cieco ciò che è dubbio.** È il difetto di misura del progetto in miniatura.

**Verdetto.** Lo STRIP/FORCE è tra i pezzi migliori: tenere e **smettere di registrare il caso meccanico**. Il `trigger` ha due FP note da tre settimane, non fixate, e oggi una si è mostrata dal vivo: è il candidato-codice #1 a BACKLOG e lo resta.

---

## 9. done-gate — il pezzo che ha la prova e non è mai partito

**Cosa fa.** `Stop`: se il repo espone un oracolo (`<cwd>/.claude/done-gate.cmd`) **e** il turno ha mutato file, esegue l'oracolo. Verde → passa. Rosso → **blocca una volta** con la coda dell'errore nel campo `reason` (l'unico canale Stop che raggiunge il modello). Fail-open su oracolo rotto/assente.

**Stato.** v0.30.0 (2026-07-02). Kill: `SWISSKNIFE_DONE_GATE_DISABLE=1`. Telemetria: **nessuna label, nessuna issue** → **non ha mai sparato**.

**Cosa funziona di sicuro — ed è il paragrafo più importante del dossier.** Questo è l'**unico T1** del progetto: pilot 2, 2026-07-02.
- Disegno: 4 modelli (haiku/opus/sonnet/fable) × {nohook, hook}, seriale, single-agent (`--disallowedTools Task Agent`), sandbox via `git archive`, `--setting-sources project` (swissknife escluso, auth mantenuta). Oracolo: un bug vero (`MockAdapter.stop()` no-op) in `packages/transport-contract`.
- **v1, oracolo nominato nel prompt: 8/8 verde, il gate non scatta mai.** Con un segnale nominato, il verify-before-done è universale: lì headroom zero.
- **v2, oracolo nascosto (prompt vago: "Stop doesn't stop the stream"): 4/4 nohook ROSSI → 4/4 hook VERDI, con UN solo blocco ciascuno.**
- Forense: *tutti e quattro* i braccia nohook — **anche Opus, anche Fable** — hanno cambiato la firma pubblica di `stop()` senza aggiornare l'interfaccia `Adapter`, lasciando il `pnpm check` (tsc) rosso, mentre i **loro** test passavano. Cioè: hanno verificato contro criteri scelti da sé, non contro la superficie di accettazione del progetto.
- Conclusione registrata: **il gap è la consegna del segnale, non la disciplina.** Lift uniforme, non un rialzo del pavimento del modello debole.

**Cosa non funziona.** **Non è mai partito.** È inerte finché non esiste `<cwd>/.claude/done-gate.cmd`, e quel file **non esiste da nessuna parte** — nemmeno in `swissknife`. Zero fire dal 2 luglio. La cosa con la prova più forte del progetto è spenta da due settimane per un file di config di una riga che non abbiamo scritto.

**Perché l'idea è ancora valida.** Perché è l'unica cosa qui dentro che ha fatto passare quattro modelli su quattro dal rosso al verde in un blocco, in condizioni controllate, con l'attribuzione pulita. Ogni altro pezzo di questo repo ha, nella migliore delle ipotesi, una misura di precisione. Questo ha una misura di **valore**.

**Perché l'idea è imbecille.** Due argomenti seri, e vanno detti.
1. **Il pilot è n=1 per cella, su un bug, in un repo.** Un 4/4 su n=1 è suggestivo, non conclusivo; il differenziale enorme può dipendere dall'aver scelto un oracolo (tsc su un'interfaccia pubblica) particolarmente crudele con la modalità di fallimento tipica. Chiamarlo "la tesi swissknife provata" è esattamente il tipo di salto che ha ucciso v1.
2. **Se il valore è "esegui i test e mostra il rosso al modello", perché serve un hook?** Un `pnpm check` in CI, o nel prompt, fa lo stesso — e il pilot v1 *lo dimostra*: con l'oracolo nominato, 8/8 verde senza alcun gate. Il pezzo ha valore solo nella misura esatta in cui **l'utente non nomina l'oracolo** — che è vero nella vita reale, ma è una fascia più stretta di quanto il 4/4 faccia sembrare.

**Verdetto.** La priorità più alta del repo non è scrivere altro codice: è **scrivere `.claude/done-gate.cmd` in un repo esterno vero e vedere se il 4/4 sopravvive fuori dal banco**. Abbiamo shippato l'attuatore e non abbiamo mai girato la chiave.

---

## 10. research-sweep

**Cosa fa.** `UserPromptSubmit`: su imperativo-di-build **AND** cue di informazione esterna, suggerisce (soft: `additionalContext` + tooltip sopprimibile) di ventagliare la ricognizione su subagent `research` paralleli. Non blocca, nessun sentinel.

**Stato.** v0.34.0 (2026-07-03), il 17°. Kill: `SWISSKNIFE_RESEARCH_SWEEP_DISABLE=1` / `..._TOOLTIP_DISABLE=1`. Telemetria: **nessuna, by design** — il suo unico strumento è l'heartbeat `FIRED`.

**La sua storia va raccontata per intero, perché è il pezzo più onesto e insieme il più imbarazzante.** In v0.33.0 **io l'ho worth-killed**: superficie di FP grande, ridondante con la regola always-search già in `CLAUDE.md`, e il valore vero è disciplina dell'orchestratore, non forma-da-hook. **Tu hai fatto override** (*«costruisci il 2»*). L'ho costruito nella forma meno peggiore, con una motivazione esplicita: *«che sia il dogfood a giudicarne il valore, non il mio prior»* — e con l'unico strumento di misura corretto di tutto il repo, il `FIRED` sull'heartbeat come proxy del FP-rate.

**Cosa funziona di sicuro.** Il gate conjunctivo è conservativo e il bug preso in smoke è istruttivo: il verbo di build era uno stem greedy (`aggiorn\w+`) che matchava l'**aggettivo** "aggiornata" in una domanda pura. Corretto in forme verbali esplicite. Ed è l'**unico** detector che popola `last_fire`.

**Cosa non funziona.** Oggi, **2026-07-16 alle 06:31, il primo fire della sua vita: un falso positivo su una `<task-notification>`.** Poi un secondo, uguale, alle 06:38. Non ha il wrapper-guard che `explanation-gate` ha da v0.22.0. Quindi: il suo strumento di misura ha funzionato perfettamente e il primo dato che ha prodotto dice *"ho sbagliato"*.

**Perché l'idea è ancora valida.** Perché il disegno di misura è giusto — è l'unico pezzo dove, per sapere se serve, basta guardare *quando spara*, senza triage manuale e senza rete. E perché il tuo override era metodologicamente difendibile contro di me: il mio worth-kill era un **prior**, e il progetto ha una regola che dice che i prior non uccidono i pezzi, i dati sì.

**Perché l'idea è imbecille.** Perché il mio worth-kill di v0.33.0 diceva "superficie di FP grande", e il primo fire della sua vita è stato un FP: la prima evidenza empirica dà ragione al kill, non alla costruzione. E l'argomento di ridondanza regge ancora: `CLAUDE.md` dice già di cercare prima di costruire, e stamattina l'iniezione always-search è arrivata comunque per conto suo (§5) — stiamo pagando token per dire due volte la stessa cosa, e una delle due la stiamo dicendo a una notifica di sistema.

**Verdetto.** Il wrapper-guard prima di qualsiasi giudizio: finché spara sulle notifiche, il proxy di FP-rate misura il bug, non il pezzo. Poi si guarda `last_fire` per due settimane di dogfood vero e **il dato decide**, non io e non tu.

---

## 11. research subagent

**Cosa fa.** Subagent Haiku (`plugin/agents/research.md`), pin protetto dallo STRIP del router. **Trasporta le fonti, non le giudica**: mai «qual è la risposta giusta», mai un ranking, dissenso preservato verbatim, e l'unica sintesi ammessa è un conteggio meccanico per tipo-fonte.

**Stato.** v0.31.0 → v0.33.0 (2026-07-03). Nessuna telemetria. Prove: 3 run di conferma manuali (N=3).

**Cosa funziona di sicuro.** Il risultato più utile qui non è il subagent, è **cosa abbiamo imparato costruendolo**: il gap Haiku-vs-Sonnet **era un problema di prompt, non di modello**. Lo schema dava le categorie di output senza i criteri di decisione, e Haiku collassava sul consenso mettendo le affermazioni vendor in "Authoritative". Dati i criteri espliciti, Haiku discrimina in modo robusto su **3 domini scollegati**. È una lezione che vale oltre questo pezzo.

Poi il "verdict leak" di v0.33.0, che è il dettaglio più fine del repo: la run di conferma riproduceva tutti i criteri da sola, **ma** accodava una prosa "KEY SUMMARY" che *classificava* le evidenze (*«la risposta canonica resta X»*) nonostante lo schema dicesse "nessun verdetto". Fix: prosa libera sostituita da una sezione **Evidence weight** meccanica, solo conteggi, *«COUNTS not a verdict... se i tipi disaccordano, dillo e fermati»*. Il ragionamento è quello giusto: **tallying è lookup (affidabile su Haiku), il verdetto in prosa è giudizio (non lo è).**

**Cosa potrebbe non funzionare.** N=3 e nessuna telemetria: non sappiamo niente del suo comportamento in dogfood. Reddit è WebFetch-bloccato in tutte e 3 le run → il browser è load-bearing, e quindi c'è una dipendenza fragile. E l'ironia: **è la causa del 68% dei FP di §5.**

**Perché l'idea è ancora valida.** Separare trasporto e giudizio è il principio più solido emerso in tutto il progetto: mette il lavoro caro (leggere pagine) sul modello economico e tiene il giudizio dove c'è il contesto. E l'anti-laundering (3 fonti vendor che si echeggiano non sono consenso) è una cosa che i modelli sbagliano di default.

**Perché l'idea è imbecille.** Perché due volte su due, nelle sue prime tre run, ha provato a dare un verdetto quando il contratto glielo vietava — e l'abbiamo curato con più testo nel prompt. Stiamo tenendo un confine di comportamento con la persuasione, il che è precisamente *«il modello capirà»* con un vestito buono. Il confine deterministico (lo schema di ritorno) esiste, ma la conformità a quel confine non è verificata da niente: nessun hook controlla che il brief non contenga un verdetto.

**Verdetto.** Tenere. Ma «transport-not-judge» oggi è **un'aspirazione applicata via prompt**, non un contratto imposto — e va detto così, non come se fosse garantito.

---

## 12. planner / executor

**Cosa fa.** `planner.md` (pin opus, tools `Read, Grep, Glob, Bash`) produce un piano letterale in 6 sezioni; `executor.md` (pin sonnet, tools `Read, Edit, Write, Bash, Grep, Glob`) lo esegue passo-passo e si ferma su qualsiasi discrepanza.

**Stato.** v0.16.0 (2026-06-11); allowlist `tools:` dell'executor in v0.29.0 (2026-06-29). Nessuna telemetria dedicata.

**Cosa funziona di sicuro.** La diagnosi di v0.29.0 è il miglior lavoro di root-cause del repo. Sintomo: l'executor in background *«muore dopo 1 azione»*. Causa vera: l'executor Sonnet chiamava **lui stesso** il tool `Agent`, delegava a un sotto-agente annidato anch'esso background, e poi restava fermo ad aspettare una notifica che a un parent-background non arriva → congelato → killed. **Non** era il contesto (≤56K, zero `max_tokens` su 726 transcript), **non** era incapacità, **non** era un'iniezione di swissknife. Abilitatore: `executor.md` non aveva la chiave `tools:` e quindi ereditava `Agent`. Fix: allowlist senza `Agent`/`Task`, come il planner aveva già dal primo giorno.

**Cosa potrebbe non funzionare.** Il valore dell'executor è **non provato** e sta a BACKLOG #6: v0.29.0 ha tolto il blocco dell'hang, non ha dimostrato che l'executor Sonnet porti a casa il lavoro. Il dato aneddotico contrario esiste: nella sessione `reasonance-next/253499be` sei subentrato con Opus **due volte**.

**Perché l'idea è ancora valida.** Pianificazione e esecuzione hanno profili di costo diversi e il pin deterministico impedisce il degrado silenzioso del planner. Ed è l'unico posto dove abbiamo trasformato una regola di comportamento in una **impossibilità fisica** (non "non delegare", ma "il tool non c'è") — che è la forma migliore di qualsiasi regola in questo repo.

**Perché l'idea è imbecille.** Perché stiamo forzando a Sonnet un ruolo che, quando conta, ti ha fatto subentrare con Opus. Se il pattern regge, il force-Sonnet sull'executor non è un risparmio: è un giro di riscaldamento prima che tu faccia il lavoro davvero.

**Verdetto.** Il fix è ottimo, la tesi è aperta. Al prossimo task pesante: **executor in foreground**, e si guarda se porta a casa il lavoro.

---

## 13. swissknife-health (heartbeat + skill)

**Cosa fa.** Helper condiviso sourced da ogni hook; scrive un JSON per detector sotto `${TMPDIR}/swissknife-health-$(id -u)/`. La skill `/swissknife-health` riporta per detector: last_run, **last_fire**, versione, kill-switch attivi, drift installato-vs-repo. Zero rete.

**Stato.** v0.18.0 (2026-06-11) → v0.19.1 → v0.30.1. Kill: `SWISSKNIFE_HEALTH_DISABLE=1`.

**Cosa funziona di sicuro.** Il drift installato-vs-repo è utile e concreto — l'ho usato stamattina per escludere in 30 secondi un gap di deployment tipo v0.14→v0.15.2. E lo STALE fa il suo lavoro: un detector con errore di sintassi aborta prima della scrittura dell'heartbeat e appare STALE.

**Cosa non funziona.** **`last_fire` è morto su 16 detector su 17.** Ogni `swissknife_health_beat` passa `"0"` hardcoded; solo `research-sweep-suggest` calcola `FIRED` davvero (via exit-code 10). Il piano Feature A documenta l'argomento — *«"1" if the detector actually fired/acted this invocation»* — e la SKILL annuncia «last fire» tra le cose che riporta. Non è una scelta di design: è **un call-site mai cablato in 16 posti**. Dimostrazione di oggi, nella stessa sessione: `claim-without-search-inject` e `model-router-trigger` hanno iniettato entrambi, e i loro heartbeat dicono `NEVER`.

Nota storica che si commenta da sola: i due bug veri di questo pezzo sono stati **v0.19.1** (la SKILL invocava il reporter con `bash` invece di `python3` → exit 2 al primo uso vero) e **v0.30.1** (`done-gate` mancava dal set atteso → non poteva mai apparire STALE). Lo strumento che deve accorgersi dei detector rotti si è rotto due volte da solo, e in tutti e due i casi *«il path non testato è quello che si rompe»*.

**Perché l'idea è ancora valida.** È l'unico strumento locale, a costo zero e senza rete, che distingue **"il detector non spara"** da **"il detector non gira"**. Quella distinzione è esattamente ciò che serve per non uccidere un pezzo su una misura sbagliata — cosa che qui è già successa.

**Perché l'idea è imbecille.** Perché nella forma attuale **fa proprio l'errore che dovrebbe prevenire**: mostra una colonna che dice, per ogni detector, "non ha mai sparato". È falso, ed è il tipo esatto di numero che invita al kill sbagliato. Uno strumento di osservabilità che riporta un campo sempre-a-zero non è incompleto: è **attivamente fuorviante**.

**Verdetto.** Il pezzo va tenuto e la riga `fired` va cablata dove l'evento è già noto (ogni `-record.sh` sa se ha registrato). È il fix con il rapporto costo/beneficio migliore del repo: 16 call-site, meccanico, e riaccende l'unico strumento locale di FP-rate.

---

## 14. Il recorder di telemetria

**Cosa fa.** Layer di trasporto condiviso: dedup via ricerca della issue aperta per label+signature, poi commenta o crea. `telemetry-body.sh` compone lo schema e ha una rete di sicurezza di redazione credenziali (10 pattern).

**Stato.** Introdotto 2026-05-21 → v0.15.5 → v0.21.0. Kill: `SWISSKNIFE_TELEMETRY_DISABLE=1`.

**Cosa funziona di sicuro.** Funziona cross-session e da repo esterni: ~410 eventi nuovi dal 27/06 senza intervento. E il fix **fail-CLOSED** di v0.21.0 è una lezione di metodo: il codice vecchio faceva `gh issue list --search ... || echo "[]"`, e un miss transitorio della Search API produceva un array vuoto **indistinguibile da "non esiste nessuna issue"** → il recorder creava un aggregatore duplicato. È la causa provata dello split #73/#75. Ora, se non riesce a enumerare, **salta l'evento** invece di rischiare il duplicato.

**Cosa potrebbe non funzionare.** Fail-closed significa che perdiamo eventi in silenzio quando GitHub fa i capricci, e non li contiamo. E il canale RAW, che è la cosa più preziosa, richiede `SWISSKNIFE_TELEMETRY_RAW=1` **nell'ambiente dell'hook**: una sessione già aperta non lo eredita, quindi la raccolta dipende da un dettaglio operativo fragile.

**Perché l'idea è ancora valida.** Senza questo layer non esisterebbe niente di questo documento. Ed è la scelta di design più lungimirante del repo: la telemetria come issue GitHub significa che il triage è **rileggibile, versionato e discutibile a distanza di mesi** — è il motivo per cui stamattina ho potuto ricalcolare un denominatore di giugno.

**Perché l'idea è imbecille.** Perché registra fedelmente soprattutto **rumore**: 261 eventi di model-router per dire "ho fatto il default" e 200 eventi di explanation-gate contati con la metrica sbagliata. Un trasporto perfetto di dati privi di informazione. E l'ironia più cattiva: la parte **davvero** informativa (i prompt Tier-A del router) è l'unica che, per privacy, non trasporta il testo.

**Verdetto.** Il pezzo migliore per solidità. Il problema non è mai stato il trasporto: è **cosa gli diamo da trasportare**.

---

## 15. model-guard — il candidato al ritiro

**Cosa fa.** `SessionStart` con `source=resume`: segnala se la sessione ripresa gira su una versione di modello più vecchia di quella vista altrove per la stessa famiglia. Non cambia mai il modello.

**Stato.** v0.14.0 (2026-05-29) → v0.15.3 → v0.15.5. Kill: `SWISSKNIFE_MODEL_GUARD_DISABLE=1`. Telemetria: **la label non esiste. Zero eventi in 7 settimane.**

**Cosa funziona di sicuro.** Il bug "fable-blind" dell'audit 2026-06-11 (alternanza chiusa `opus|sonnet|haiku`) è stato **fixato in giornata** in v0.15.3: la regex è aperta e non è più cieca alle famiglie nuove.

**Cosa non funziona.** Non ha mai prodotto un evento. Gira a ogni `SessionStart`-resume e a ogni `Stop`, paga la sua tassa di token, e in 7 settimane non ha mai avuto niente da dire. E la ragione con cui era parcheggiato a BACKLOG — *«moot post-Fable-removal»* — **è scaduta**: Fable è tornata callable il 2026-07-01. Il ragionamento che lo teneva in sospeso non vale più, il che non lo salva ma cambia la domanda.

**Perché l'idea è ancora valida.** Un degrado silenzioso di modello è invisibile e costoso, e il `resume` è il punto esatto in cui può capitare. Non è una preoccupazione teorica: le due auto-switch built-in (`fallbackModel` e il safety-classifier Fable→Opus) esistono davvero, e quest'ultimo **scatta anche con `switchModelsOnFlag: false`** — difetto di Claude Code verificato il 03/07.

**Perché l'idea è imbecille.** Perché segnala una cosa su cui non puoi agire: ti dice che sei su un modello vecchio, e poi? Nessun hook può cambiare il modello del main loop — l'abbiamo ri-probato il 2026-06-10. È un allarme senza pulsante. E dopo 7 settimane e zero eventi, l'ipotesi più semplice non è "il degrado non capita mai": è che stiamo pagando token a ogni resume per un rilevatore di un evento che, se anche capitasse, non ci permetterebbe di fare niente di diverso.

**Verdetto.** **Il candidato al ritiro più chiaro del repo.** Se c'è una cosa da ritirare per far posto, è questa: zero eventi, zero azione possibile, costo ricorrente. (E no: *non* ri-proporre version-relay al suo posto — ucciso da te il 2026-06-11, decisione ratificata.)

---

## 16. Cosa direi se dovessi decidere oggi

Non è un piano — nessun pezzo si costruisce senza 5-parti e OK. È l'ordine che i dati suggeriscono, dal più al meno sostenuto:

1. **Gira la chiave del done-gate.** Scrivi `.claude/done-gate.cmd` in un repo esterno vero. È l'unica cosa con una prova di valore T1 e non è mai partita. Costo: una riga.
2. **Il wrapper-guard condiviso.** Quattro injector su cinque sparano sulle notifiche di sistema; il fix esiste da v0.22.0 ed è cablato in un posto solo. Oggi ne ho viste quattro dal vivo.
3. **Cabla `fired` nei 16 call-site.** Riaccende l'unico strumento locale di FP-rate e smette di dire il falso.
4. **Re-aim di claim-without-search** (5-parti già aperto, in attesa del tuo OK).
5. **model-router: smetti di registrare il caso meccanico** e dai il RAW al `trigger`, che è l'unica parte dubbia.
6. **Decidi rhetoric-guard e read-honesty-gate col ragionamento**, non aspettando dati che a 2 eventi/mese non arriveranno.
7. **Ritira model-guard.**

E la cosa che questo dossier mi ha convinto più di tutte, che non è un pezzo di codice: **la telemetria interna misura la precisione e non potrà mai misurare la prevenzione.** Il braccio hook/nohook l'ha misurata al primo tentativo. Se c'è una capacità da costruire in questo repo, non è il diciottesimo detector: è rendere il pilot 2 una cosa che si può rifare in mezz'ora su un repo qualsiasi.

---

## Appendice — la mappa

| # | funzione | hook | agisce | telemetria | prova più forte | verdetto |
|---|---|---|---|---|---|---|
| 2 | explanation-gate | UPS + Stop | inietta | #70 (348) | T2: 5 TP / 58 | metrica da rifare |
| 3 | rhetoric-guard | UPS + Stop | blocca* | #77 (13) | T3 replay 2/2 | *mai bloccato |
| 4 | read-honesty-gate | Stop | **blocca** | #72 (6) | T3 replay | decidere B3 |
| 5 | claim-without-search | UPS + Stop | inietta | #71 (29) | T2: 0 TP / 22 | re-aim (gated) |
| 6 | stale-edit | PreToolUse | **blocca** | #73+#75 (102) | T2: 22/22 FP → 0 | fix regge |
| 7 | auto-pull-main | SessionStart + Stop | agisce | #78 (9) | T2: 0 unparseable | tenere, chiudere |
| 8 | model-router | UPS + PTU + Stop | **riscrive** | #76 (275) | live-validated | 98.4% rumore |
| 9 | done-gate | Stop | **blocca** | nessuna | **T1: 4/4** | **accendere** |
| 10 | research-sweep | UPS | suggerisce | heartbeat | 1 fire = 1 FP | wrapper-guard |
| 11 | research | — | trasporta | nessuna | N=3 | prompt-contract |
| 12 | planner/executor | — | esegue | nessuna | root-cause v0.29.0 | valore aperto |
| 13 | swissknife-health | — | osserva | — | drift utile | `fired` morto 16/17 |
| 14 | recorder | — | trasporta | — | fail-closed | solido |
| 15 | model-guard | SessionStart + Stop | segnala | **nessuna** | 0 eventi / 7 sett. | **ritirare** |

*Legenda:* T1 = esperimento controllato · T2 = triage su RAW live · T3 = replay su corpus reale · UPS = UserPromptSubmit.
