# Esecuzione nativa per ambiente

Questa skill richiede delega per attività. Il coordinatore identifica il lavoro necessario, assegna i ruoli,
attende le evidenze e verifica il risultato. Non riavvia l'intero ciclo per una modifica circoscritta.
La raccolta delle fonti resta su Luna/Haiku; visite e analisi visive, sintesi e implementazione usano i ruoli
specializzati. Questa distinzione è esplicita anche nella policy del plugin.

## Selezionare un solo profilo

Riconosci l'host dagli strumenti e dal contesto della sessione: Codex oppure Claude Code. Non dedurlo dal nome
del modello principale o da `CLAUDE_PLUGIN_ROOT` da sola: Codex può esporre anche quell'alias.
Leggi soltanto la tabella dell'host: [Codex](esecuzione-codex.md) oppure [Claude Code](esecuzione-claude.md).
Le due tabelle sono generate da `../routing.json`, fonte unica usata anche da launcher e hook.

Per ottenere la delega di una fase:

```bash
python3 <skill>/scripts/instradamento.py --runtime codex --activity motion
python3 <skill>/scripts/instradamento.py --runtime claude --activity comparison
```

Lo script restituisce ruolo, modello e strumento nativo; non avvia modelli, non usa chiavi API e non decide
da solo quale attività sia richiesta. Il coordinatore esegue la delega con gli strumenti nativi disponibili.
Se un'attività ha più ruoli, assegna a ciascuno la sua parte: raccolta prima dell'interpretazione, produzione
prima della revisione. Non far rifare a tutti la stessa visita o lo stesso documento.

## Preparazione e disponibilità

- **Codex:** il plugin prepara a ogni avvio `swissknife_research`, `swissknife_design_visual`, `swissknife_design_direction`,
  `swissknife_design_judge`, `swissknife_design_build` e `swissknife_design_review` in `~/.codex/agents/`. Ogni ruolo segue
  il modello visibile più recente della famiglia in tabella (`latest-<famiglia>`), scelto dal catalogo nativo. Un modello
  nuovo vale dalla sessione in corso; i ruoli appena installati dalla successiva, e l'hook lo dice insieme ai ruoli
  indisponibili. Servono gli hook approvati (`/hooks`). Senza plugin li prepara nel progetto
  `python3 <checkout-swissknife>/tools/swissknife.py codex --cwd <progetto> --prepare-only`, con il riepilogo in
  `.codex/swissknife-design-routing.json`. Verifica che i ruoli compaiano davvero negli strumenti della sessione.
- **Claude Code:** il plugin distribuisce i subagenti `swissknife:research`, `swissknife:design-visual`,
  `swissknife:design-direction`, `swissknife:design-judge`, `swissknife:design-build` e `swissknife:design-review`.
  Il frontmatter fissa modello e livello di ragionamento: `opus[1m]` e `sonnet[1m]` sono sempre l'ultima versione, anche
  da una sessione su una precedente. Non passare `model` ad `Agent`: per i ruoli di design l'hook lo toglie.
- **Chi decide, chi giudica, chi esegue.** Il modello più forte sta dove si decide l'idea e dove si giudica, che
  sono poco volume e pesano su tutto; il modello economico con più ragionamento sta dove si visita e si costruisce.
  Chi giudica non è mai chi ha reso o costruito ciò che giudica. L'aspetto e il movimento, anche della pagina intera
  nella direzione scelta e delle sue correzioni, li decide rendendoli il ruolo di direzione; il ruolo di costruzione
  completa stati, errori, larghezze e prove senza ridisegnare (`direzione.md` §6).
  I worker ereditano gli strumenti MCP della sessione: provato il 17/11/2026 con Chrome MCP, i ruoli visivi di Claude
  Code (anche in background) e di Codex li usano. Il plugin registra Chrome MCP come server `chrome` e in Codex ne
  approva gli strumenti; il Chrome a cui si collega lo accende chi coordina (`browser.md`).
- Un ruolo/modello o un browser mancante si dichiara come impedimento per la relativa attività. Non delegare
  in silenzio al modello principale, a un'altra famiglia o a un altro provider. Le attività indipendenti
  possono continuare. Gli strumenti e le autorizzazioni dell'host restano validi.

## Deleghe, contesto e controllo

In Codex usa `spawn_agent` con `agent_type` della tabella; in Claude usa `Agent` con `subagent_type`, senza
`model`. I ruoli configurati determinano il modello: non presumere che una frase nel prompt lo cambi.
Per un nuovo incarico passa un brief autosufficiente. In Codex specifica `fork_turns: "none"`
se presente nello schema di `spawn_agent`. Ometti gli override di modello e ragionamento: li stabilisce il ruolo.
Se lo schema non espone il controllo del contesto, segnala che l’isolamento non è verificato.
I subagenti lavorano direttamente senza creare altri agenti.

Dimensiona l’incarico per un artefatto verificabile e le sue dipendenze, non per un timer: per esempio una scheda
completa o un gruppo coerente di scene. Passa solo regole, fonti e prove pertinenti, con accesso agli originali.
Un incarico grande si divide in unità, ciascuna con un punto fermo su disco: un worker bloccato costa un'unità,
non un pomeriggio.

### Un incarico ha il tempo di un giro

Le regole di `direzione.md` («Quanto costa un giro», 15/11/2026) valgono per ogni incarico, e le applica chi coordina,
anche mentre scrive ai worker (20/11/2026: un incarico di ripresa, «correggi un difetto e consegna», allargato tre
volte con messaggi al worker, è andato avanti sei ore; chi coordina non aveva letto quelle regole, e lo stato diceva
soltanto «worker al lavoro»).
- **Un incarico in corso non si allarga.** Un difetto nuovo trovato durante il lavoro, anche vero e importante, si
  scrive nella consegna con la prova e diventa un incarico a parte, dopo. A un worker al lavoro si mandano avvisi
  (il carico della macchina, un file cambiato), non compiti nuovi.
- **Un incarico che non consegna si chiude.** `sorveglia.mjs` dice INCARICO LUNGO quando un worker lavora da più di
  un giro senza consegnare (150 minuti, o il tempo che l'incarico dichiara con `--giro`): chi coordina guarda che
  cosa è su disco e gli scrive di consegnare adesso, con ciò che resta non verificato. Non è un tetto al lavoro: ciò
  che manca continua in un incarico nuovo, con il suo brief.
- **Una correzione piccola si prova dove può avere effetto**, con il motivo scritto (`lavoro-incrementale.md`); si
  allarga solo dove l'impatto non si sa dimostrare, non per abitudine.
- **Un incarico di ripresa consegna quando il compito è fatto**: «non chiudere il turno finché la consegna non è fatta»
  vuol dire consegnare ciò che c'è, non aprire un giro in più.

- **Il brief sta su disco prima del lancio**, in `incarichi/<attività>.md` nel progetto; il prompt del worker
  rimanda a quel file. Chi riprende il lavoro non deve ripescarlo dal transcript.
- **Il worker tiene `progresso.md` nella sua area** e lo aggiorna a ogni unità finita: fatto, in corso, prossimo
  passo, ultimo comando, problemi aperti. I risultati di una revisione (difetti, giudizi, copertura) si scrivono
  su file mentre si trovano, non solo nella risposta finale: un worker che cade non deve portarli con sé.
- **Una nuova unità può partire con un worker nuovo** quando il risultato precedente è verificabile sui file.
  Nel punto di consegna riporta anche i tentativi falliti, il contesto in cui sono avvenuti, le discrepanze
  tra le fonti e ciò che resta da provare, con i collegamenti agli originali. Chi subentra verifica che questi
  limiti arrivino al risultato. Se manca una prova o una decisione è ancora aperta, prosegui con chi l’ha vista.
  Una sola unità di confronto non giustifica una rotazione sistematica. Quando confronti due modalità, separa
  token di input in cache e fuori cache e valuta la qualità degli elaborati sulle stesse fonti.
- **Per un giro di correzioni si riprende lo stesso worker**, se l'host lo permette: chi ha reso o giudicato una
  pagina conserva ciò che ha visto. Se non è più raggiungibile, chi subentra parte dal brief, da `progresso.md` e
  dai file, e l'incarico lo dice.
- **Dopo un riavvio della macchina** i worker della sessione precedente non si riprendono, e i server locali e ciò
  che stava in `/tmp` (le librerie dei motori) non ci sono più. Si riaccende il server, si rifà `prepara-motori.sh`
  per Firefox e WebKit e si lancia `motori-test.mjs`, poi si rilancia dal `progresso.md` di ogni worker. Un motore
  che non parte è saltato con un messaggio, non fallito: senza questo passo le prove girano in silenzio nel solo
  Chromium (15/11/2026: un giorno intero, e una controprova che dipendeva dal motore non era mai stata lanciata
  negli altri due). Gli orari che un worker scrive nel
  progresso sono stime: per l'ordine dei fatti valgono le date dei file.
- **Sullo schermo del proprietario mostra il lavoro soltanto chi coordina.** Un worker non apre finestre sullo
  schermo dell'utente con `mostra.mjs`, con `cancello.mjs --apri` o con un browser lanciato da sé; dove la sessione vede
  lo schermo vero dell'utente, gli script Playwright girano senza finestra (su Linux: senza `DISPLAY` e
  `WAYLAND_DISPLAY`). Non vuol dire «niente finestre»: il Chrome della skill ha la finestra sullo schermo virtuale, e
  con Chrome MCP si visitano i riferimenti e si prova il prodotto (`browser.md`). Parte sullo schermo del proprietario
  solo se lui chiede di vederlo. (20/11/2026: letta come «nessuna finestra», questa regola aveva tolto Chrome MCP dal
  prodotto per due giorni: aspetto e movimento giudicati solo da fogli di fotogrammi.)

Sono file espliciti dell'incarico, non una memoria o un passaggio automatico globale.

Ogni incarico contiene: ID dell'attività, scopo, regole del progetto, percorso della skill, fonti già raccolte,
prove originali pertinenti, percorsi dei risultati, file di cui il worker è responsabile e condizioni di
completezza. **Ciò che il progetto chiede non si riassume nell'incarico: si rimanda al documento, con il paragrafo.**
Chi coordina, riassumendo, perde righe e cambia il senso di altre senza accorgersene, e chi lavora non può sapere
che cosa manca (12/11/2026: un'ipotesi mai confermata passata per requisito; 15/11/2026: «escluso, da spiegare»
diventato «non c'è»). Nell'incarico stanno lo scopo, i confini e ciò che è nuovo rispetto al documento. Una
decisione che il proprietario prende a lavoro avviato si aggiunge al documento di progetto, con la data e le sue
parole, e gli incarichi rimandano lì: lasciata in un incarico, il worker successivo non la trova.
**La visione del proprietario** (`visione.json`, `progetto.md`) non sta negli incarichi di ricerca, di visita e di
confronto, nemmeno riassunta, e non si indica loro dove trovarla: la ricerca resta un'osservazione e non cerca
conferme. La ricevono, con `base.json`, chi rende la direzione, chi la giudica e chi costruisce il catalogo.
Gli altri worker possono essere attivi: non devono annullarne le modifiche. Parallelizza solo
lavori indipendenti, con sessioni browser separate o turni espliciti; due schede non bastano se il tool
mantiene una sola scheda selezionata globale.

### Worker in parallelo: risorse, permessi e attese

Prima di assegnare una visita, o una prova del prodotto con Chrome MCP (chi rende, chi costruisce, chi giudica, il
ruolo visivo), chi coordina esegue dalla cartella del progetto
`node <skill>/scripts/capacita.mjs prendi chrome <incarico>`. Per una build o un worker che
avvia direttamente browser di misura usa `prendi build <incarico>`. Conserva il segno stampato e scrivi
nell'incarico il nome del posto: il worker lo usa come `isolatedContext` di ogni pagina, che così arriva al Chrome del
posto, e come `--posto` di `chrome.mjs suono`. Quando liberi il posto Chrome MCP chiude da solo le pagine rimaste in
quel contesto. Dai a ogni posto un nome che nessun altro incarico in corso usa.
Con codice 3 il lavoro resta in attesa: il messaggio dice perché e, quando la macchina è carica, chi la sta usando
(i processi del container e le schede del Chrome della skill rimaste aperte senza posto). Se il carico viene da
schede dimenticate, chiudile; altrimenti riprova quando si libera un posto o scende la pressione.
Avvia il worker solo dopo la prenotazione. A fine incarico, anche dopo un errore o un lancio fallito,
esegui `node <skill>/scripts/capacita.mjs libera <segno>`. La prenotazione segue la sessione
proprietaria. Se il comando segnala che la sessione è irriconoscibile, usa
`capacita.mjs rinnova <segno>` ogni 30 secondi durante il lavoro.

Ogni posto Chrome ha un Chrome suo finché la macchina regge: `prendi` sceglie un Chrome acceso e libero, poi ne fa
accendere uno nuovo (fino a quattro per container) se processi e memoria reggono anche il browser, e solo dopo mette
due worker sullo stesso Chrome, mai di più (`references/browser.md` dice perché e con quali misure). Prendi un posto
per ogni worker di visita che vuoi lanciare, finché `prendi` risponde ATTESA, e dividi i riferimenti fra i worker che
hanno un posto; quando un posto si libera, i riferimenti rimasti vanno al worker successivo. Per una ripresa che
richiede precisione temporale usa `prendi chrome <incarico> --solo`: un Chrome senza altre visite, anche fra progetti.
Esegui le misure Playwright prima o dopo le visite.
Per un incarico eseguito interamente da `passo.mjs prendi` o da `coda.mjs` la prenotazione è già
inclusa. Libera il posto del worker prima di passare a questi strumenti.

Una richiesta di permesso dell'host aperta da un worker (per esempio prima di cancellare file) può arrivare solo
all'utente: il worker resta fermo e al coordinatore non arriva niente. Nell'incarico vale quindi la disciplina dei
ruoli: niente cancellazioni né comandi che chiedono conferma, niente lavori in background che il worker poi aspetta.
Avvia il comando in primo piano. Se Claude Code lo sposta in background, conserva l’ID e raccogli la
notifica di completamento. In Codex attendi sulla sessione restituita dal comando. Se l’attesa dell’host
scade, riagganciati alla stessa sessione. Evita cicli di `sleep`, `tail` e chiamate di stato.
Chi prende in carico un processo ancora vivo riceve ID e percorso del risultato. Prima di leggere gli
artefatti verifica l’esito terminale, anche in caso di errore. Per una coda leggi il riepilogo delle prove:
il file `FATTO` indica soltanto che la coda è terminata.

Durante il lavoro in parallelo fai girare la sorveglianza con lo strumento di monitoraggio dell'host (in Claude Code:
Monitor), una riga per evento:

```bash
node <skill>/scripts/sorveglia.mjs --claude      # oppure --codex, oppure --cartella=<transcript dei worker>
```

Segnala risorse oltre i limiti, posti abbandonati e worker che non scrivono da 10 minuti senza aver finito, dicendo
se l'ultima voce è un comando senza risultato (forse una richiesta di permesso) o una richiesta all'API senza
risposta. Per un worker fermo chiedi all'utente di guardare il terminale oppure scrivigli. Segnala anche l'INCARICO
LUNGO, un worker che lavora da più di un giro senza consegnare (`--giro=150` minuti, o il tempo dichiarato
nell'incarico): fallo consegnare su ciò che c'è («Un incarico ha il tempo di un giro», sopra). Lo stato di ogni
dieci minuti dice da quanto lavora ogni worker: riferiscilo al proprietario. Una `PAUSA DEL SISTEMA`
(macchina o container sospesi) si segnala una volta e azzera i tempi di fermo; i worker `DA RILANCIARE` erano su
una richiesta all'API quando il sistema si è fermato: rilanciali dal loro `progresso.md`. Per lavori lunghi chiedi
all'utente di tenere la macchina sveglia. Dopo un crash dell'host: `node <skill>/scripts/passo.mjs pulisci`, poi
rilancia solo il lavoro non finito.

Più worker sullo stesso catalogo lavorano su aree separate (cartelle e file propri, per esempio una parte di dati
e una di stile per area) che il catalogo scopre per convenzione, così nessuno tocca il nucleo per registrare le
sue pagine. Il server locale lo avvia una volta chi coordina e ne passa l'indirizzo negli incarichi.

### Capacità della macchina e lavori lunghi

Prima di visite in parallelo o di matrici di prove misura la macchina una volta per sessione:
`node <skill>/scripts/capacita.mjs --misura` scrive `metodo-capacita.json` con processori, memoria, limite dei
processi e costo reale di un browser per motore, e indica quanti browser per motore reggono insieme. Il numero
dei worker o dei lavori paralleli viene da lì, non da una stima: uno solo lascia ferma la macchina, troppi la fanno
cadere. Le matrici lunghe le esegue `coda.mjs` (`prove.md`), una coda sola che ammette un lavoro alla volta secondo
le risorse correnti. I progetti della stessa macchina usano il registro in `~/.cache/swissknife/posti`.
Se le home sono separate, configura `SWISSKNIFE_REGISTRO_POSTI` sullo stesso volume locale per tutti i progetti.
Un posto senza rinnovo scade dopo 60 secondi. Il registro considera la memoria disponibile, i limiti
del container, i processori già prenotati e la pressione CPU e memoria. Con swap in uscita e stallo di memoria tiene libero anche il costo in memoria del prossimo lavoro.
Un posto su un Chrome già acceso costa una scheda (60 thread e 400 MB); uno che fa accendere un Chrome in più costa
anche il browser e il suo server Chrome MCP (180 thread e 950 MB in tutto, misurati il 19/11/2026). Un posto prenota il suo costo finché il lavoro non può comparire nei contatori della macchina:
chi dice il proprio consumo (`passo.mjs`, `coda.mjs`) prenota ciò che gli manca, gli altri il costo intero per i primi
5 minuti e poi niente, perché ciò che usano è già nei processi e nella memoria letti dal sistema.
La pressione (PSI, CPU «some» e memoria «full») ferma un posto solo se supera la soglia sia nella media degli ultimi
10 secondi sia in quella dell'ultimo minuto: 20% per la CPU, 10% per la memoria. Da dove vengono è scritto in
`scripts/lib/registro.mjs`; `SWISSKNIFE_PSI_CPU` e `SWISSKNIFE_PSI_MEMORIA` le cambiano. Per ritararle, confronta sulla macchina i
tempi dello stesso comando e il PSI stampato da `capacita.mjs` a ogni aumento di carico.
Senza lavori in corso `coda.mjs` non resta ferma per la pressione o per le prenotazioni degli altri: parte un lavoro
solo, se processi e memoria veri lo reggono.

### Le prove che non servono più

Le prove si conservano finché servono, poi si tolgono: senza una regola un progetto arriva a decine di GB (22/12/2026).
- **Chi coordina segna lo stato quando una fase si chiude**, cioè dopo la decisione del proprietario o dopo che una
  correzione ha sostituito una prova:
  `node <skill>/scripts/pulisci.mjs segna <cartella> superata --decisione "respinta dal proprietario il …"`. La direzione e
  il percorso approvati si segnano `termine`: sono il termine di confronto e non si toccano mai, nemmeno dentro una
  cartella superata. Una cartella senza stato vale come aperta.
- **`pulisci.mjs` elenca** che cosa toglierebbe dalle cartelle superate da almeno 14 giorni; con `--applica` lo sposta in
  `.swissknife/cestino/`, da cui `ripristina` lo rimette al suo posto. Toglie solo immagini: restano schede, JSON,
  rapporti, video, ciò che un documento cita e un'immagine per vista. Lo spazio si libera quando `svuota --applica` cancella
  i cestini di oltre 30 giorni. Mostra l'elenco al proprietario prima di `--applica` e di `svuota --applica`.
- **Le prove di un worker stanno nella cartella del progetto principale**, anche se lavora in un worktree git:
  l'incarico gli dà il percorso assoluto dove scriverle. Lasciate nel worktree restano sul disco a lavoro finito;
  `pulisci.mjs` le segnala, e il worktree si toglie con `git worktree remove` quando il lavoro è unito.

### Stato del lavoro e consumi

`STATO.md` nel progetto ha una riga per fase di `metodo.md` (fatta, in corso, da fare) e, per ogni attività, worker,
inizio e fine, durata, comandi e token misurati, esito e prossimo passo. Riporta anche il tempo perso con il motivo
(un worker bloccato, una correzione rifatta, una sospensione) e la stima di ciò che resta, con il modo in cui è
stata calcolata. Durata, comandi e token vengono da `modello-effettivo.mjs`; i tempi delle matrici da `coda.mjs`.
Aggiornalo dopo ogni attività e mostralo all'utente ai traguardi: attività finita, decisione presa o da prendere,
problema trovato, con che cosa hanno comprato tempo e token. Non mandare un messaggio a ogni giro della
sorveglianza. **A che punto è un worker lo dicono i suoi file, non la memoria di chi coordina:** prima di dirlo al
proprietario rileggi il suo `progresso.md` (o la cartella dei risultati) e riporta l'ultima unità finita e quella in
corso. Passa i file di avanzamento a `sorveglia.mjs` con `--progresso=<file>`: ogni riga nuova arriva come AVANZAMENTO,
e quando il proprietario ha chiesto di essere tenuto aggiornato è quella la notizia da dargli (19/11/2026: «una su
sette» detto quando i siti visitati erano già tre). Prima di un lavoro lungo dichiara il piano (quanti casi, quanti in parallelo, stima del tempo);
dopo, il tempo misurato. Una stima molto lontana dal misurato si spiega e si ripianifica il modo di lavorare,
senza ridurre la copertura.

Misure, intersezioni e controlli ripetibili restano agli script. I modelli interpretano i dati, guidano le
visite e prendono decisioni. Non ridurre le 21 dimensioni, le peculiarità, gli effetti, gli stati o tutti i
15 dispositivi e tre motori per risparmiare token. Riusa le acquisizioni e passa riferimenti alle prove
originali; una sintesi non deve nascondere al modello successivo una peculiarità omessa.
Per coordinare riuso e correzioni fra incarichi usa `lavoro-incrementale.md`. Tempi e token, quando disponibili
localmente, aiutano a diagnosticare le ripetizioni: non sono tetti, scadenze dei worker o ragioni per ridurre
copertura. Non dichiarare risparmi senza un confronto misurato su risultati e copertura equivalenti.

L'escalation è una decisione motivata del coordinatore su un problema concreto, con evidenze e tentativo
precedente o ragione specifica. Non è una fase finale obbligatoria. Per materializzarne il piano:

```bash
python3 <skill>/scripts/instradamento.py --runtime claude --activity escalation --escalation-reason '<problema e prove>'
```

Conserva nei risultati del progetto attività, ruolo, modello configurato/richiesto, ID del worker se disponibile,
strumenti usati, prove, esito e lacune. Il modello effettivo viene dai metadati dell'host:
`node <skill>/scripts/modello-effettivo.mjs <transcript o cartella dei worker>` legge il modello che ha risposto
(Claude Code: le risposte dell'API nei transcript dei subagenti; Codex: i turni dei rollout) e i consumi di ogni
worker per `STATO.md`. Se i metadati non ci sono scrivi «non verificabile», senza usare l'autodichiarazione
del modello come prova. Nessuna telemetria o registrazione globale. Questi profili sono una scelta iniziale: i test di routing non dimostrano parità
qualitativa o risparmio sul progetto; quelli richiedono confronti sui risultati e consumi reali.
