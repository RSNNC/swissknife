# Rifondazione di Swissknife

Swissknife va rivalutato a partire dai risultati che deve produrre: fornire evidenze utili prima delle decisioni e rendere visibile l'esito dei controlli del progetto. La ricerca deve essere sempre delegata: Haiku latest su Claude Code, Luna latest su Codex. Gli altri componenti vanno rivalutati rispetto alle capacità native dell'ambiente in cui girano.

**Stato:** proposta di rifondazione, avviata su richiesta dell'utente. La delega obbligatoria della ricerca a Haiku latest su Claude Code e Luna latest su Codex è una decisione dell'utente del 2026-10-12, descritta nel [requisito research](RESEARCH-MODEL-POLICY-2026-10-12.md). Non richiede telemetria, benchmark o test per decidere se mantenerla. Le altre disposizioni restano raccomandazioni. La prima fase è applicata localmente: detector bocciati e vecchio routing rimossi, ricerca obbligatoria configurata per i due runtime. Su richiesta dell’utente del 2026-10-13, v0.35.1 elimina anche tutta la telemetria del plugin, senza sostituirla con un recorder locale. Il 2026-10-13, dopo il chiarimento finale dell’utente, v0.37.0 usa instradamento ibrido: segnali locali riconosciuti da UserPromptSubmit, istruzioni solo nel turno pertinente e supporto semantico per altre formulazioni. Le ricerche broad/worldwide richiedono filoni e query distinti su Haiku/Luna latest; i chiarimenti caricano direttamente la guida didattica sulla risposta precedente. La selezione della skill non è necessaria sul percorso riconosciuto. Nessuna telemetria o guida didattica a ogni sessione. Gli hook Claude sono sei; Codex ha un handler sul prompt; le utility rimaste attendono la revisione successiva.

**Base esaminata:** v0.34.0, commit `8c4a651`. Valutazione e verifiche locali del 2026-10-12. Le statistiche del dossier del 2026-07-16 sono storiche: non rappresentano nuove misure live di ottobre.

**Aggiornamento della base di evidenza:** il 2026-10-12 sono state lette direttamente le issue GitHub, dopo che l'utente ha segnalato l'omissione nella prima analisi. Su autorizzazione dell'utente è stato completato il triage dei 1.123 commenti recenti, collegando i transcript disponibili. Il [rapporto completo](../GITHUB-TRIAGE-2026-10-12.md) e il [registro per commento](../evidence/github-triage-2026-10-12.json) sostengono le disposizioni aggiornate sotto. Le disposizioni iniziali erano proposte; la prima fase di rimozione e research è stata successivamente autorizzata e applicata localmente.

La revisione successiva autorizzata del 2026-10-13 è applicata in v0.38.0:
stale-edit e planner/executor archiviati, Git esplicito, acceptance riscritto per
entrambi i runtime ed estrazione richiesta per ogni URL trovato. Gli hook attivi
sono ora quattro su Claude e due su Codex. I dettagli sono nell'aggiornamento
v0.38.0 sotto; la tabella di disposizioni conserva le raccomandazioni iniziali.

## Aggiornamento dalle issue GitHub

Snapshot del 2026-10-12: 10 issue disponibili, di cui 9 aggregatori di telemetria e una richiesta manuale, con 1.947 commenti scaricati tramite paginazione REST completa. I commenti successivi al 2026-07-16 sono 1.123. I conteggi riportati qui riguardano commenti: escludono il primo evento nel corpo della issue e non rappresentano errori del modello convalidati.

| Issue | Commenti totali | Successivi al dossier | Risultato del triage |
|---|---:|---:|---|
| [Explanation gate 70](https://github.com/RSNNC/swissknife/issues/70) | 546 | 191 | Letti tutti i 105 estratti `anomaly`: 102 mostrano contenuto sostanziale, 3 solo un preambolo. Gli 86 `complied` misurano i marcatori. 70 risposte complete allineate tramite hash; nessun conteggio certifica qualità o correttezza. |
| [Claim without search 71](https://github.com/RSNNC/swissknife/issues/71) | 47 | 17 | 11 falsi positivi verificati tramite hash della risposta e trace: 7 notifiche, 2 riepiloghi, 2 versioni locali. Restano 6 candidati falsi positivi senza trace. Quattro worker collegati sono `swissknife:research` su Haiku con attività web osservata. |
| [Read honesty 72](https://github.com/RSNNC/swissknife/issues/72) | 30 | 24 | 12 diagnosi riprodotte dal codice di produzione: 11 falsi positivi, uno indeterminato. Otto fra gli 11 non sono dichiarazioni di lettura, tre hanno letture tramite Bash. Altri 12 commenti restano indeterminati senza trace. |
| [Stale edit 73](https://github.com/RSNNC/swissknife/issues/73) | 89 | 0 | Nessun nuovo commento nella finestra; il silenzio non prova da solo inutilità o prevenzione. |
| [Auto pull 74](https://github.com/RSNNC/swissknife/issues/74) | 20 | 0 | Aggregatore chiuso, storico da conservare. |
| [Stale edit 75](https://github.com/RSNNC/swissknife/issues/75) | 14 | 0 | Include il triage manuale del deployment gap del 2026-06-11. |
| [Model router 76](https://github.com/RSNNC/swissknife/issues/76) | 1.125 | 838 | Tutti i nuovi commenti sono `force`, senza nuovi `trigger_outcome`. Il modello originale registrato è assente in 736 casi, `opus` in 16 e `sonnet` in 86; il contratto è aggiunto in tutti gli 838. Questi numeri non dimostrano risparmio o beneficio. |
| [Rhetoric guard 77](https://github.com/RSNNC/swissknife/issues/77) | 29 | 16 | Un `gap_found` con blocco il 2026-07-28; gli altri 15 nuovi commenti sono `checked_clean`. La descrizione storica «mai bloccato» è superata. |
| [Auto pull 78](https://github.com/RSNNC/swissknife/issues/78) | 47 | 37 | Nuovi esiti: 17 scelta opzione 1, 5 scelta opzione 2, 6 risposte fuori opzioni, 9 etichette `auto_pull_executed`. Il predicato conta qualsiasi comando che inizia con `git `, non un pull riuscito. Le scelte e le etichette non provano il risultato della sincronizzazione. |
| [Versioni aggiornate 79](https://github.com/RSNNC/swissknife/issues/79) | 0 | 0 | Richiesta manuale da riportare nei requisiti della rifondazione. |

Il [blocco del rhetoric guard](https://github.com/RSNNC/swissknife/issues/77#issuecomment-5104358415) riporta zero tool di verifica e cue di concessione, ma nessun testo RAW: non è ancora un vero positivo convalidato. La sua esistenza corregge l'assenza storica di fire senza dimostrare da sola utilità.

La [issue 79](https://github.com/RSNNC/swissknife/issues/79) richiede l'uso delle versioni aggiornate dei modelli configurati e propone di verificare versione CLI e routing API, con un requisito collegato all'avvio di Reasonance. Il bisogno va conservato separatamente da `model-guard`, da una riscrittura globale del router e dalla soluzione proposta per Reasonance. Modello richiesto, modello effettivo e politica di aggiornamento saranno verificati sul primo ambiente scelto; aggiornare un altro progetto non è parte di questa fase.

Le evidenze aggregate dello snapshot sono in `docs/evidence/github-telemetry-2026-10-12.json`; la classificazione dei 1.123 commenti recenti è in `docs/evidence/github-triage-2026-10-12.json`. La copia integrale dei corpi e commenti e i contesti dei transcript selezionati sono locali in `.vibe/analysis/`, gitignored. Il triage usa il livello di evidenza realmente disponibile: eventi meccanici e metriche di formato non diventano errori del modello. I casi irrisolti rimangono tali; i 1.947 commenti storici non sono dichiarati tutti convalidati.

## Requisiti ricavati dai feedback recenti

Il rapporto di triage raccoglie otto bisogni con i commenti sorgente: verifiche effettive e visuali; decisioni attuali e perimetro; fonti e calcoli pertinenti; giudizio autonomo; obiettivo e priorità; spiegazioni e scrittura utili; stato del lavoro riconciliabile; origine dei fatti sul cliente. Sono candidati da trasformare in istruzioni brevi e casi di valutazione, con le preferenze specifiche mantenute nel rispettivo progetto.

Questi bisogni ampliano la definizione dei due workflow. Research deve usare fonti pertinenti alla configurazione effettiva e separare fatti sul cliente da esempi della knowledge base. Acceptance deve riportare i controlli del flusso realmente eseguito, incluse le evidenze visuali quando richieste. La configurazione deve preservare decisioni e politiche di modello esplicite, compresa la richiesta #79 sulle versioni aggiornate.

## Risultati da perseguire

1. Una richiesta di ricerca produce fonti raggiunte, estratti verificabili, posizioni discordanti e lacune dichiarate, con un costo di coordinamento proporzionato alla domanda.
2. Un lavoro sul codice viene valutato contro i controlli dichiarati dal progetto, e l'utente vede se quei controlli sono passati, falliti o non eseguiti.
3. Un evento sconosciuto, una ricerca delegata o un risultato mancante rimangono evidenza insufficiente: non diventano automaticamente una violazione del modello.

La qualità del ragionamento non si deduce dalla presenza di titoli Markdown o dalla sola chiamata a un tool. Il risparmio non si deduce dal nome del modello scelto: va misurato sul lavoro completo, incluse correzioni e interventi dell'utente.

## Cosa conservare

- Il registro dei risultati negativi, i casi reali di errore e la distinzione fra meccanismo funzionante e beneficio per l'utente.
- L'onere della prova per i componenti ancora da valutare, i componenti disattivabili e la verifica del runtime. La scelta research su Haiku latest o Luna latest, secondo il runtime, è già fissata dall'utente.
- Il contratto della ricerca: provenienza, differenza fra snippet e pagine lette, dissenso, indipendenza delle evidenze e copertura dichiarata.
- Il principio del controllo di accettazione dichiarato dal progetto.
- I test di regressione utili, convertendo i difetti emersi nell'audit in casi ripetibili.
- Il risultato storico sulla consegna di conoscenza specifica assente dal contesto, entro i limiti descritti in `docs/FINDINGS-v1.md`. Non prova il valore di una particolare skill o di un hook generico.

Conservare questi risultati non implica riutilizzare gli script attuali.

## Disposizione proposta dei componenti

| Componente attuale | Disposizione proposta | Motivo e condizione di rientro |
|---|---|---|
| `research` | Conservare e rendere obbligatorio | Decisione esplicita dell'utente: Haiku latest su Claude Code, Luna latest su Codex, aggiornandosi alle nuove release della famiglia. Nessun confronto con ricerca nativa o telemetria come condizione di mantenimento. |
| `research-sweep` | Sostituire il suggerimento con l'instradamento della ricerca | Le richieste esplicite di ricerca vengono perse; notifiche interne possono attivarlo. Una richiesta reale deve avviare il ricercatore del runtime, senza affidarsi al suggerimento attuale. |
| `done-gate` | Conservare il principio e sostituire le parti fragili | Candidato centrale. Correggere copertura delle modifiche, confini del turno ed esito rosso dopo il primo tentativo. |
| `swissknife-health` | Rimosso | Heartbeat e dashboard ritirati nella prima fase. La decisione del 2026-10-13 esclude un nuovo sottosistema di telemetria. |
| Telemetry recorder e composer | Rimossi in v0.35.1 | Decisione esplicita dell’utente del 2026-10-13: eliminare raccolta e invii a GitHub. Rimossi anche Stop recorder auto-pull, stato dedicato e test relativi. Nessun recorder sostitutivo. |
| `model-router` STRIP | Rivalutare per ambiente | Proteggere solo i propri ruoli dove il runtime ne mostra il bisogno. In Codex il modello del custom agent ha già precedenza secondo la documentazione attuale. |
| `model-router` FORCE | Escludere dal primo rilascio | La forzatura indiscriminata sovrascrive scelte intenzionali e agenti altrui. Eventuali politiche future saranno esplicite e circoscritte. |
| `model-router` trigger e Stop enforcement | Escludere dal primo rilascio | Le parole relative alla pianificazione non dimostrano la necessità del planner. Valutare prima una richiesta esplicita di delega. |
| `planner` e `executor` | Parcheggiare come workflow separato | La restrizione anti-delegazione risolve un difetto specifico, ma non dimostra il vantaggio della catena completa. Confrontare con esecuzione nativa sullo stesso compito. |
| `explanation-gate` | Detector di formato ritirato; attivazione ibrida in v0.37.0 | UserPromptSubmit riconosce i chiarimenti comuni in italiano/inglese e carica direttamente la guida sulla risposta precedente. La skill copre formulazioni ulteriori. Il principale introduce significato, termini, prerequisiti ed esempi. Riconoscimento dei segnali e consegna della guida sono deterministici; la qualità didattica resta responsabilità del modello. |
| `claim-without-search` | Ritirare l'attuale predicato | 11 falsi positivi recenti verificati: ignora worker, riepiloghi e versioni locali. Il bisogno di ricerca rimane; la sostituzione dovrà usare evidenza positiva e osservabile. |
| `read-honesty` | Parcheggiare il blocker | 11 falsi positivi verificati su 12 casi locali riprodotti: otto frasi non dichiarano lettura, tre letture avvengono via Bash. Rientro solo su dichiarazioni realmente contraddette dalla copertura osservata. |
| `rhetoric-guard` | Parcheggiare il blocker | Qualunque tool di verifica nel turno, inclusi strumenti di scrittura, esonera la concessione. Non dimostra il nesso fra verifica e risposta. |
| `stale-edit` | Escludere dalla prima base e verificare il bisogno residuo | Difetto confermato sui percorsi con spazi; sovrapposizione con controlli nativi da misurare. Conservare i casi di regressione prima di scegliere una nuova protezione. |
| `auto-pull-main` | Separare come utility opzionale | La sincronizzazione Git non è un controllo di qualità del modello; il proxy di successo va sostituito con il risultato del comando specifico. Non introdurre richieste Git nel workflow di ricerca o verifica. |
| `model-guard` | Escludere dalla prima base nella forma presente | Conservare il requisito #79: modello richiesto, modello effettivo e politica di aggiornamento verificabili. Il confronto col massimo modello storico non dimostra di usare l'ultima versione disponibile. |
| Harness e corpus | Conservare risultati e casi; rendere esecuzione portabile | Percorsi temporanei hardcoded e dataset locali non costituiscono una verifica ripetibile da un secondo utilizzatore. |

## Evidenze locali che vincolano la rifondazione

I 16 script smoke e casi locali passano. Il test del recorder è stato rieseguito con la telemetria abilitata verso il suo stub: disabilitarla globalmente impedisce al test di esercitare i rami attesi. Nessuna issue è stata inviata a GitHub.

I controlli sintattici passano su 32 file shell sotto `plugin/` e 38 file Python sotto `plugin/` e `tools/`. Non equivalgono a prove di utilità o di integrazione nel runtime.

| Caso aggiuntivo | Risultato osservato | Implicazione |
|---|---|---|
| Notifica interna con cue di ricerca e piano | Router, research-sweep e claim injector producono contesto; explanation injector rimane silenzioso | La distinzione fra input utente e messaggio interno va condivisa. |
| Edit obsoleta su `file.txt` e `my file.txt` | Il primo viene negato; il secondo passa | I campi JSON non vanno trasportati con suddivisione per spazi. |
| Modifica Edit e controllo rosso | Done-gate blocca | Meccanismo locale funzionante nel caso coperto. |
| Modifica Bash e controllo rosso | Done-gate resta silenzioso | Le chiamate a tool di editing non rappresentano tutte le modifiche. |
| Nuovo prompt con contenuto a lista | Done-gate può includere una modifica del turno precedente | Un prompt non è identificato dalla sola forma stringa del contenuto. |
| Blocco reale del done-gate | `last_fire` resta nullo | Un campo non aggiornato non misura l'attività. |
| 32 heartbeat concorrenti | Una prova registra 15 run e perde il fire | Il valore è un esempio di perdita, non una percentuale generale. Servono aggiornamenti coordinati. |
| Heartbeat del 2020 | Reporter mostra `ran` | Esistenza del file e salute nella sessione attuale sono cose diverse. |
| `another-plugin:planner` con override | Router elimina l'override | Identità completa del ruolo, senza rimozione indiscriminata del namespace. |
| Due marcatori vuoti e buona prosa senza marcatori | Classificati rispettivamente `complied` e `anomaly` | La metrica rappresenta formato, non qualità. |
| Elenco issue invalido con exit 0 | Recorder crea una issue | Risposta invalida e lista vuota devono restare distinti. |
| Signature con apostrofo | Aggregatore esistente non riconosciuto; viene creata una nuova issue | Passare stringhe come dati, mai come codice Python costruito con quoting Bash. |
| Output RAW done-gate con credenziale sintetica | Composer conserva il token sintetico | Redazione unica prima di qualsiasi esportazione. |

Nel predicato di claim-without-search una chiamata WebFetch esonera indipendentemente dal suo risultato; una chiamata Agent con ricerca delegata non esonera. Read-honesty considera analogamente la chiamata Read senza accertare che la lettura sia riuscita.

I cinque replay predefiniti restituiscono `NO CORPUS` nel percorso locale configurato. I corpus archiviati presenti nel workspace non sono stati reinterpretati come campione etichettato equivalente: mancano una selezione riproducibile e il relativo criterio di giudizio.

Gli esiti sintetici aggiuntivi sono conservati in `docs/evidence/refoundation-2026-10-12.json`; non contengono prompt privati o credenziali reali. Gli esempi vincolano i futuri test, senza dimostrare quanto spesso i difetti avvengano dal vivo.

## Capacità native da usare prima di ricostruire

Codex documenta custom agent TOML con modello e istruzioni proprie e hook `UserPromptSubmit` con contesto aggiuntivo. Gli agenti si avviano su richiesta diretta o istruzioni applicabili; un hook che inietta contesto non prova da solo che la ricerca sia partita. [Subagent Codex](https://learn.chatgpt.com/docs/agent-configuration/subagents), [hook Codex](https://learn.chatgpt.com/docs/hooks).

Claude Code documenta subagent con contesto separato, tool circoscritti e selezione del modello. Il parametro di modello della singola invocazione precede il frontmatter; la necessità di proteggere un proprio ruolo dipende quindi dal contratto e dalla configurazione effettivi. [Subagent Claude Code](https://code.claude.com/docs/en/sub-agents#choose-a-model).

La documentazione attuale di Claude Code prevede anche feedback Stop tramite `additionalContext`: l'assunzione storica «solo block+reason raggiunge il modello» non deve diventare un vincolo permanente della nuova implementazione. [Hook Claude Code](https://code.claude.com/docs/en/hooks#stop-decision-control).

Queste capacità sono state seguite da verifiche locali nella prima fase: CLI correnti installate sotto `.vibe/runtime/`, catalogo nativo Codex interrogato e ricercatori avviati su Haiku e Luna. Le trace complete restano locali; le verifiche di integrazione non sono un confronto di qualità o costo.

## Base tecnica proposta

Partire da due workflow indipendenti: research obbligatorio sul modello assegnato al runtime e acceptance da definire. Research richiede configurazione, delega e restituzione delle fonti; non richiede un sottosistema di telemetria o valutazione. Non costruire in anticipo un framework universale per agenti, policy o provider.

Il codice condiviso riguarderà solo ciò che i due ambienti richiedono davvero in comune: politica dei modelli, istruzioni del ricercatore e lettura della configurazione. Parsing degli eventi, avvio degli agenti e output degli hook appartengono agli adattatori del runtime. Un adapter non deve presumere identiche semantiche perché i nomi dei campi si somigliano.

Acceptance restituisce direttamente l’esito del controllo nel contesto della sessione, senza recorder o raccolte di eventi. Lo stato strettamente operativo necessario a evitare blocchi ripetuti rimane separato. Research restituisce fonti e lacune nel brief.

Per research, il modello è una politica dinamica: ultima versione Haiku su Claude Code, ultima versione Luna su Codex, senza fissare una release nel codice. Ogni integrazione risolve il modello corrente della propria famiglia tenendo conto di CLI, provider e override. Codex usa un ricercatore Luna nativo; la proposta non richiede un collegamento esterno ad Anthropic.

La raccolta di telemetria e l’esportazione verso GitHub sono state eliminate. Il corpus e gli audit precedenti rimangono documenti storici; nessun nuovo evento viene raccolto dal plugin.

## Workflow research obbligatorio

**Cosa:** ogni attività del workflow di ricerca è delegata a un ricercatore sulla versione più recente della famiglia assegnata: Haiku su Claude Code, Luna su Codex. Il principale mantiene il ragionamento e la risposta all'utente.

**Perché:** è la scelta architetturale esplicita dell'utente. Il suggeritore attuale può perdere «fai una ricerca» e non garantisce un avvio; la nuova integrazione deve eseguire la delega richiesta.

**Risultato atteso:** richiesta di ricerca → il ricercatore del runtime raccoglie le fonti → restituisce evidenze e lacune → il principale valuta e sintetizza. Le nuove versioni Haiku o Luna vengono adottate automaticamente attraverso la risoluzione del modello.

**Contesto utente:** ricerche su tecnologie e alternative prima di sviluppare, sempre appaltate a Haiku latest su Claude Code e Luna latest su Codex.

**Esempio:** «Ricerca le alternative per questa autenticazione e confronta documentazione e limiti» → Haiku latest su Claude Code, oppure Luna latest su Codex, raccoglie fonti e passaggi → il principale valuta le evidenze e motiva la scelta. Se servono altre fonti, le richiede al ricercatore. Le fonti irraggiungibili rimangono dichiarate come lacune.

La delega non è opzionale né subordinata a un confronto con ricerca nativa. Il protocollo comparativo preparato prima di questa decisione è ritirato. Si conserva il [contratto delle evidenze](RESEARCH-EVIDENCE-CONTRACT.md), che definisce il materiale da restituire senza introdurre telemetria o test per ratificare il workflow.

## Candidato acceptance

**Cosa:** eseguire i controlli dichiarati dal progetto prima di presentare come verificato un lavoro che ha modificato codice.

**Perché:** il pilot storico mostra che verificare soltanto test scelti dal modello può lasciare rotti contratti esistenti.

**Risultato atteso:** risultato verde, rosso o non verificato riconciliabile con il controllo realmente eseguito. Un esito saltato non diventa un successo.

**Contesto utente:** lavoro agentico su repository reali con typecheck, test e controlli specifici già definiti.

**Esempio:** «Correggi stop dello stream» → l'agente modifica il codice → il controllo del repository fallisce sull'interfaccia → il risultato viene consegnato all'agente → se il tentativo seguente è ancora rosso, il risultato rimane chiaramente rosso anziché essere presentato come completamento verificato.

Prima di implementare occorre verificare il canale del runtime e definire la politica di continuazione. Le modifiche via shell e subagent vanno coperte con eventi e/o stato del repository; le sole tool call non provano né successo né responsabilità di una modifica. I tentativi sono limitati e osservabili, senza promettere verde per costruzione.

## Misura di valore

Research è un requisito deciso dall'utente: non si confronta con ricerca nativa per decidere se conservarlo e non si introduce telemetria o un banco di test a questo scopo. Le fonti restano parte del risultato richiesto, non una metrica di promozione.

Acceptance va confrontato almeno con: lavoro nativo, stessi criteri forniti nel prompt, criteri consegnati tramite gate. Il terzo braccio aiuta a separare il valore dell'informazione dal valore della sua consegna al momento dello Stop. Riportare task e repliche, non trattare quattro modelli sullo stesso task come quattro problemi indipendenti.

Per i componenti ancora da valutare, i test locali verificano i meccanismi e i confini; il confronto controllato verifica il candidato sui task dichiarati; l'uso reale verifica attrito e utilità nel flusso dell'utente. Questa procedura non riapre la scelta research su Haiku latest o Luna latest secondo il runtime.

## Sequenza di lavoro

1. Fissare il primo runtime della rifondazione. Il primo workflow è research obbligatorio sul modello assegnato al runtime.
2. Definire l'avvio del ricercatore e la risoluzione automatica dell'ultima versione Haiku o Luna per quel runtime.
3. Implementare delega, accesso alle fonti e restituzione del brief, senza banco comparativo o telemetria come prerequisiti.
4. Definire separatamente acceptance e i suoi controlli di progetto. Non trasferire i prerequisiti di acceptance alla scelta research.
5. Valutare i componenti ancora aperti con baseline o uso reale dove necessario.
6. Aggiungere il secondo runtime conservando la delega obbligatoria e la selezione latest della sua famiglia, oppure supportare entrambi subito se l'utente lo sceglie.
7. Migrare packaging e documentazione e dismettere il codice sostituito. Conservare risultati e possibilità di rollback; non trasferire automaticamente tutti i vecchi hook.

Il corpus privato rimane fuori dagli artefatti pubblici. Commit e push non fanno parte della presente proposta. Il primo ambiente da supportare è una scelta aperta sottoposta all'utente nella conversazione.

## Decisioni aperte

### Aggiornamento autorizzato: v0.38.0, 2026-10-13

L'utente ha approvato rimozione di stale-edit, archiviazione di planner/executor,
revisione di acceptance e Git opzionale. Le vecchie implementazioni e i relativi
test sono conservati in `docs/archive/components-2026-10-13/`, fuori dal plugin.

Acceptance è ora condiviso fra Claude e Codex e opt-in per progetto attraverso
`.swissknife/check.cmd` (compatibilità con `.claude/done-gate.cmd`). Il controllo
viene eseguito a ogni Stop principale del progetto configurato, senza dedurre le
modifiche da Edit o dalla forma del transcript. Un fallimento chiede un tentativo
di correzione; un secondo esito irrisolto termina con `continue:false` e un
messaggio visibile. Successo, errore infrastrutturale e timeout non sono confusi.
Nessuno stato persistente, telemetria o classificatore aggiuntivo.

Gli hook attivi sono quattro su Claude e due su Codex. Git è una utility esplicita
(`tools/git-status.py`, con fetch solo se richiesto). Il contratto research è
precisato: estrazione dei dati da ogni URL unico restituito dalle query, con
inventario completo di letture, dati e lacune; sintesi breve senza perdita di
copertura. Le istruzioni non certificano deterministicamente la qualità delle
estrazioni del modello.

Il punto 6 (memoria/stato di ripresa automatico) è escluso da questa versione,
su indicazione dell'utente del 2026-10-13. Non è stato dimostrato un problema
residuo che giustifichi un ulteriore sistema di aggiornamento e il suo costo di
contesto e manutenzione. Eventuali note manuali restano legate al bisogno del
singolo lavoro. Nessun autosave periodico o scrittore automatico aggiuntivo.

- Packaging definitivo dei due runtime: questa prima fase include entrambi attraverso il launcher locale.
- Eventuale distribuzione oltre il launcher locale. L'avvio locale aggiorna la CLI e risolve Luna dal catalogo nativo; Haiku usa l'alias della CLI corrente.
- Perimetro di acceptance e controlli richiesti dai repository destinatari.

La prima implementazione applica il requisito research in un percorso dedicato. `CLAUDE.md`, README e hook del plugin sono aggiornati; il vecchio backlog e le installazioni globali non sono modificati. Avvio e aggiornamento del ricercatore sono descritti nel README.
