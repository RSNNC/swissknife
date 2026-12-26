# CLAUDE.md — Swissknife

Questo file comanda per tutto il repository, anche per Codex (`AGENTS.md` rimanda qui). Le decisioni
datate sono dell'utente e prevalgono su note storiche, piani e memorie incompatibili.

## Identità e direzione (decisione del 5/12/2026)

- **Si chiama swissknife** ed è il **primo add-on di Reasonance**, nell'organizzazione GitHub RSNNC
  (`RSNNC/swissknife`). Fino alla 0.53.x si chiamava vibe-next: id del plugin, ruoli, skill, variabili
  d'ambiente e file gestiti sono cambiati con la 0.54.0, e il lanciatore Codex trasloca da solo i file che il
  vecchio nome aveva scritto nei progetti.
- **Resta installabile da solo** come plugin delle CLI: Claude Code, Codex, lumo-cli (runtime `lumo`: solo
  istruzioni e nessun blocco, decisione del 12/12/2026) e altre future. Oggi è un plugin; diventare un add-on vero, con il contratto degli add-on di Reasonance, è lavoro da fare dopo.
- **Il framework di Reasonance** (metodo safe-Ralph + Praxis, prima in `RSNNC/reasonance-framework`, ora
  archiviata) è una parte futura di swissknife: la descrizione è in [`docs/framework/`](docs/framework/), le
  sue issue sono qui, tutte chiuse (l'epica è la #18): per riprenderlo se ne apre una nuova.
- **Licenza:** SANSEVIERIA Fair License 1.0, titolare Davide Briani (`LICENSE`, `NOTICE`). Nessuna società.

## Che cosa fa il plugin

Un plugin per Claude Code e Codex, con la stessa sorgente per i due host (`plugin/`). Componenti attivi:

- **Ricerca delegata** (decisione del 12/10/2026, obbligatoria, senza esperimenti per decidere se
  tenerla). La raccolta di informazioni richiesta in qualunque punto di un prompt va al ruolo di
  ricerca: latest Haiku in Claude Code (`swissknife:research`), latest Luna in Codex
  (`swissknife_research`). Le ricerche ampie ricevono incarichi e query distinti sullo stesso ruolo. Ogni URL
  trovato viene aperto, oppure registrato come lacuna di accesso; il ruolo restituisce l'inventario
  completo per URL più una sintesi. Il giudizio e la risposta finale restano all'agente principale.
- **Instradamento dei prompt.** `plugin/scripts/prompt_signals.py` riconosce in locale, in italiano e
  in inglese, le richieste di ricerca, di chiarimento e di lavoro su interfacce e design, saltando nomi
  di file, citazioni e negazioni. L'hook `UserPromptSubmit` inietta solo le istruzioni pertinenti; i
  prompt normali restano silenziosi. `SessionStart` (Claude) e il blocco generato in `AGENTS.md`
  (Codex) coprono le altre formulazioni. Riconoscere i segnali noti è deterministico; capire le
  formulazioni nuove, pianificare query, delegare e spiegare restano lavoro del modello.
- **Spiegazioni**: le richieste di chiarimento caricano `swissknife-explain` e insegnano definizioni e
  prerequisiti della risposta precedente.
- **Design system** (`plugin/skills/design-system-generator`, decisione del 25/10/2026 sull'attivazione).
  Agnostico rispetto a marchi, stili e soluzioni di altri progetti: nessuna estetica ereditata, neppure
  come opzione ([dettaglio](docs/DESIGN-SYSTEM-AGNOSTICO.md)). Ogni sito di riferimento si analizza da
  solo (21 dimensioni, peculiarità, motion in dettaglio); il catalogo copre tutti i dispositivi previsti.
  **Le visite si fanno con Chrome MCP sul Chrome della skill** (decisione del 16/11/2026: «la skill deve prevedere
  l'installazione di chrome-mcp», altrimenti l'analisi dei siti è fallace). `chrome.mjs` installa ciò che manca e
  accende un Google Chrome normale, con profilo suo, schermo e uscita audio virtuali dove mancano; il plugin registra
  Chrome DevTools MCP (`plugin/.mcp.json`, lo stesso file per Claude Code e Codex), che parte solo al primo uso.
  Ogni posto di visita ha un Chrome suo finché la macchina regge, dietro lo stesso server, senza niente da installare
  in più (decisione del 19/11/2026: «l'importante è che si installi insieme al plugin»).
  Playwright senza finestra non vale come visita: si presenta come automazione e senza uscita audio i suoni finiscono
  subito. **Anche il prodotto si prova con Chrome MCP** (decisione del 20/11/2026, #83 e #84): gesti veri con l'input
  di ogni dispositivo (mouse e tastiera al computer, tocco al telefono), ogni movimento registrato nei due versi e
  misurato con `movimento-visibile.mjs` accanto ai riferimenti, perché il modello legge fotogrammi fermi e non vede la
  velocità vera; il giudice non promuove un movimento senza misure, e un movimento nuovo o corretto si chiude dopo che
  il proprietario ne ha visto il video. Playwright resta per misure e regressioni. `passo.mjs` resta per le misure e
  dà posti con segno, ammessi secondo processi e memoria della macchina, che si chiudono da soli quando la sessione
  proprietaria finisce. Le regole per worker in parallelo sono in `references/browser.md` ed
  `esecuzione.md`; il coordinatore ha `sorveglia.mjs`, `modello-effettivo.mjs`, `capacita.mjs` e `coda.mjs`.
  La direzione parte da un criterio di ambizione positivo e tratta i requisiti funzionali come ripieghi.
  **Una direzione fatta bene, con il suo sistema (decisione del 20/11/2026).** All'inizio si chiede al proprietario
  che cosa si immagina (`visione.json`): non entra nella ricerca, che resta un'osservazione, ma nella resa
  dell'aspetto. Le visite misurano i valori dei riferimenti (`pagina/valori.js`) e il confronto li riunisce nella base
  estetica (`base-estetica.mjs`). L'aspetto si decide guardando una direzione resa in movimento sulla base e sulla
  visione, con il suo catalogo HTML vivo; ogni colore, carattere e tempo viene dalla base, dalla visione o da una
  scelta dichiarata (`controlla-valori.mjs`). La giudica chi non l'ha resa e decide il proprietario; più direzioni
  solo se le chiede o dopo una respinta, e un'unione di due direzioni passa prima da un abbozzo. Poi la pagina intera
  nella direzione approvata, resa dal ruolo di direzione, completata dal ruolo di costruzione, giudicata e mostrata
  prima di estendersi, con la scelta del proprietario come termine di confronto (`references/direzione.md`,
  `cancello.mjs`, `confronta-scelta.mjs`, `controlla-direzione.mjs`); `contrasto-qa.mjs` misura il contrasto del testo
  reso.
  **Lo spazio si giudica (decisione del 26/12/2026, #23 e #25):** le prove arrivano a 2560 px e l'esame misura larghezza
  occupata e vuoto nelle righe, come dati e senza soglie; la direzione dice che cosa succede sugli schermi larghi e il
  giudice risponde alla parte F di `references/giudizio.md`. Un elemento già approvato si può contestare, ma solo come
  proposta: cambia se lo decide il proprietario.
  **Il sistema nasce con la direzione (decisione del 15/11/2026):** la direzione è scritta sui suoi token e
  componenti, senza congelare nulla prima della scelta; la pagina intera è costruita sopra quelli della direzione
  approvata e il catalogo cresce con lei. Al proprietario arrivano sempre insieme la proposta e il suo sistema (file
  dei token, componenti, catalogo vivo), dalla prima direzione: `cancello.mjs` non compone la pagina senza (20/11);
  il sistema non si ricava a posteriori da una pagina finita, e alla consegna copre tutte le superfici.
  Prima di rendere la pagina si elenca dal documento di progetto ciò che dice e ciò che lascia fuori, e gli
  incarichi rimandano a quel documento senza riassumerlo.
  **Visione e priorità (decisione del 13/11/2026):** il risultato privilegia l'estetica e la
  «performance per watt»: prima il design più bello e vivo possibile, funzionale per UX e UI; poi
  l'ottimizzazione perché giri così com'è su qualunque dispositivo, anche datato, senza perdere
  l'effetto. Tutto ciò che la skill produce è vivo, armonioso, pragmatico e mai fine a sé stesso. Il metodo
  segue questa visione fino alla pagina intera approvata; la fase delle prestazioni è ancora da scrivere
  ([dettaglio](docs/DESIGN-SYSTEM-VISIONE.md)).
  **WCAG AA per applicazioni e strumenti di lavoro (decisione del 26/12/2026, supera quella del 13/11):** le interfacce
  di backoffice, SaaS, ERP e simili e tutte le applicazioni (webapp, miniapp, app mobile) rispettano tutti i criteri A e
  AA dell'ultima versione pubblicata. Siti e materiali di comunicazione no: lì WCAG non è un obiettivo, una soglia né una
  motivazione. I video in motion graphics hanno uno studio a parte (#27) e fino ad allora nessuna regola. La ricerca sui
  riferimenti non cambia; la conformità nasce con la prima direzione e non è una scusa per attenuarla
  (`references/accessibilita.md`).
  **Ottimizzazione del processo (decisione del 10/11/2026):** preservare qualità e copertura eliminando
  acquisizioni, riletture e verifiche duplicate; niente tetti di tempo o token. Incarichi per risultati
  coerenti, revisione visiva anticipata e regressioni per dipendenze, con ampliamento se l'impatto è ignoto.
  Procedura in `references/lavoro-incrementale.md`; `controlla-piano.mjs` verifica il piano dichiarato e
  l'attualità delle prove, senza eseguire test né decidere quali requisiti omettere.
  **Un incarico ha il tempo di un giro (decisione del 20/11/2026):** un incarico in corso non si allarga (un difetto
  nuovo va nella consegna e diventa un incarico a parte) e uno che non consegna si chiude su ciò che c'è;
  `sorveglia.mjs` dice INCARICO LUNGO oltre un giro (150 minuti, o il tempo dichiarato). Non è un tetto al lavoro:
  ciò che manca continua in un incarico nuovo (`references/esecuzione.md`).
  **Le prove superate si tolgono (#22):** chi coordina segna le cartelle di lavoro e `pulisci.mjs` sposta in un cestino le
  immagini delle fasi superate; il termine di confronto non si tocca.
- **writer** (`plugin/skills/writer`, decisioni del 5-6/12/2026): testi per altri (report, documenti, testi di
  siti, README, descrizioni) senza le distorsioni misurate da Abdulhai et al. (arXiv 2603.18161): parole
  dell'autore sostituite, testo più emotivo, neutro e formale, testi spostati in una direzione comune (saggi in inglese:
  che cosa è misurato e che cosa è scelta editoriale sta in [fonti](docs/writer/fonti.md)).
  **Doppia scelta su un testo esistente (decisione del 22/12/2026):** *correggere* (il ruolo `editor` propone interventi
  locali, `applica.py` rifiuta quelli che non lo sono, le parole restano dell'autore) oppure *riscrivere* (testo nuovo nel
  tono scelto, con gli stessi fatti e le stesse opinioni). Se la richiesta non lo dice, si chiede. I testi nuovi li scrive
  il ruolo `writer` dai fatti e dai punti del proprietario (chat, issue, note) oppure, per siti, README e documentazione,
  **dal prodotto** (la codebase, ogni affermazione legata a un file). **Il plugin è agnostico (22/12/2026):** conservare le
  parole di chi lo usa non è un obiettivo, salvo nella correzione; lo stile viene dal **tono**, chiesto prima di scrivere e
  salvato per progetto con `tono.py`: colloquiale, diretto, sobrio (`references/toni.md`) o **`mio-stile`**, ricavato da uno
  o più testi indicati dall'utente, che danno lo stile e mai i fatti. Al massimo tre domande dopo il primo testo.
  `fatti.py` confronta numeri, nomi e link con le fonti e con gli esempi di stile. `controlli.py` segnala
  sintassi, sintesi, prosa e vocabolario per il tono; `distorsione.py` misura lo spostamento come nel paper. Entrambi i ruoli girano a contesto
  pulito **sul modello della sessione** (in Codex il modello si passa allo spawn). Nei testi d'interfaccia
  si decide prima se un elemento serve, senza dire all'editor quale trasformazione è chiesta, poi si ritocca ciò che
  resta (#21). Le risposte in chat non passano da writer; altri modelli come giudice solo opzionali ([progetto](docs/writer/PROGETTO.md)).
- **Ruoli e modelli per attività** (fonte unica `plugin/skills/design-system-generator/routing.json`):

  | Attività | Codex | Claude Code |
  |---|---|---|
  | Raccolta delle fonti | Luna latest | Haiku latest |
  | Visite, analisi visiva e motion, schede di giudizio, visual QA | Terra latest | Sonnet (high) |
  | Idea, direzioni rese in movimento, aspetto della pagina intera nella direzione scelta | Astra latest | Opus |
  | Giudizio accanto ai riferimenti (mai chi ha costruito) | Astra latest | Opus |
  | Sintesi, completamento del percorso, costruzione, codice, verifiche | Sol latest | Sonnet (xhigh) |
  | Problema irrisolto, con evidenze | Astra latest | Opus |

  **Sempre l'ultima versione (decisione del 25/12/2026):** in Codex ogni ruolo usa il modello visibile più recente della
  sua famiglia, letto dal catalogo nativo (`latest-<famiglia>` in `routing.json`). Chi installa il plugin apre `codex` direttamente:
  i ruoli li scrive e li aggiorna l'hook SessionStart in `~/.codex/agents/` (`codex_roles.py`), senza launcher; i ruoli
  della prima installazione valgono dalla sessione successiva, un modello nuovo da quella in corso;
  in Claude Code gli alias li risolve la CLI, quindi una sessione rimasta aperta tiene i modelli della sua versione. Un
  alias della stessa famiglia della sessione ne eredita la versione: per questo i ruoli di design dichiarano `opus[1m]` e
  `sonnet[1m]`, sempre l'ultima, e `plugin/.lumo-plugin/plugin.json` li traduce per lumo. Anche `writer` ed `editor` in Codex
  passano all'ultima versione della famiglia della sessione; quale famiglia fissare lo dirà il test della #24.
  Assegnazione per scopo (decisione del 13/11/2026): il modello più forte dove si decide e si giudica,
  quello economico con più ragionamento dove si esegue. Non è una parità dimostrata. Fable è escluso.
  L'escalation non è automatica; il modello principale resta quello scelto dall'utente. Ruoli, modelli
  o strumenti mancanti si dichiarano, senza sostituzioni silenziose. I worker non creano altri agenti,
  non cancellano file, non usano comandi che chiedono conferma né lavori in background da aspettare.
- **Permessi in modalità bypass** (decisione dell'8/11/2026: valutare, non negare a prescindere).
  `plugin/scripts/permission_review.py` (hook `PermissionRequest`) fa giudicare ogni richiesta rimasta,
  dell'agente principale o di un worker, a un revisore Sonnet senza strumenti, sul compito della
  sessione: consentita se serve allo scopo e resta nel suo perimetro, negata con un'alternativa sicura
  altrimenti; se la revisione fallisce, negata. Nelle altre modalità decide l'utente; Codex e lumo invariati.
  `permissions.denyInsteadOfPrompting` non si usa: nega soltanto, e in tutte le modalità.
- **Controllo di accettazione** facoltativo: `.swissknife/check.cmd` (o `.claude/done-gate.cmd`).
  Allo Stop principale gira il controllo dichiarato; un fallimento chiede una correzione, un secondo
  fallimento chiude con un esito visibile; un esito positivo non riapre la conversazione.
- **Launcher**: `python3 tools/swissknife.py claude` o `python3 tools/swissknife.py codex`, con la CLI pubblicata
  corrente; per Codex legge il catalogo nativo dei modelli e prepara i ruoli.
- **Git**: solo su richiesta, con `python3 tools/git-status.py [--fetch]`.

Esclusi per decisione dell'utente (13/10/2026): telemetria ed esportazioni verso GitHub (non
reintrodurre raccolta di eventi; anche Chrome MCP parte con statistiche d'uso e CrUX spenti), memoria o passaggi di consegne automatici, auto-pull dei repository
dei progetti. I componenti rimossi o archiviati (rilevatori, model-router, planner/executor, stale-edit,
vecchio done-gate) stanno in `docs/archive/components-2026-10-13/`, fuori dal plugin.

## Come si lavora

**Sviluppo, ricerca e qualità della soluzione**
- Prima di scegliere o implementare, cerca lo stato dell'arte nelle fonti ufficiali, mai a memoria
  (con il ruolo di ricerca, secondo la regola sopra).
- Il risultato deve essere il migliore per tecnologia, modalità ed efficienza, non «funziona e basta».
- La prima idea non è necessariamente la migliore: almeno due alternative, smonta la preferita, poi
  conferma con una motivazione.

**Spiega prima di costruire**
- Prima di sviluppare qualunque cosa spiega bene che cosa e perché proprio adesso, e aspetta il via.
- Sfida lo scope: gli opzionali si rinviano, non si costruiscono di default.
- Per un componente nuovo, l'analisi di valore a 7 punti di `docs/METHODOLOGY.md` può bocciarlo già con il
  ragionamento, prima di costruirlo.
- Fuori perimetro: segnala e chiedi, non correggere in silenzio.

**Verifica**
- Verifica a runtime, non presumere: il comportamento reale decide, non le fonti del fornitore. Un
  componente nuovo e non deciso resta spento finché l'utente non lo decide; niente automazioni
  speculative.
- Test iterativi end-to-end e «come utente»: far girare davvero, non solo unit test o typecheck, e
  iterare fino al verde.
- Ogni modifica di interfaccia: test end-to-end funzionali, simulazione dell'utente, test estetici e
  visivi e test di UX, e vanno visti (con la finestra: video e foto degli stati chiave; dove non si
  può, foto di tutte le schermate, analizzate). I comandi di avvio dei server per le prove
  li esegue l'AI.
- Un bug si corregge alla causa, valutando gli impatti sull'intera codebase, non nell'ultimo miglio.
- Il disaccordo dell'utente non è una prova: verifica prima di concedere. Né si concede per difendere
  il progetto. Il progetto elimina i rischi, non li cita come clausola di salvezza.

**Commit e rilascio**
- A verde (test, lint e formattazione, prove dal vivo viste) → commit → fase successiva.
- Un solo manutentore: commit semantici e lineari su `main`, niente rami di funzionalità né PR. Il push
  è un passo esplicito, solo su autorizzazione.
- Le modifiche al runtime (`plugin/`, `tools/swissknife.py`, `tools/update.py`, marketplace)
  richiedono una nuova versione: `python3 tools/release.py prepare <versione> --notes <file>` aggiorna
  i due manifest e aggiunge `docs/releases/v<versione>.md`; `python3 tools/release.py check` controlla.
- Ogni push su `main` fa girare la CI; con i controlli verdi pubblica tag e GitHub Release, poi avanza
  il ramo `stable`, che le installazioni seguono. `stable` lo muove solo la CI.
- Dopo il push verifica Actions, Release, `stable` e l'installazione effettiva prima di dichiarare
  completato il rilascio ([RELEASING](docs/RELEASING.md)).

## Installazione e aggiornamenti

```bash
python3 tools/update.py claude --enable-auto
python3 tools/update.py codex --enable-auto --prepare /percorso/del/progetto
python3 tools/update.py <claude|codex> --status
```

Claude Code usa l'aggiornamento automatico nativo del marketplace. Codex aggiorna da solo i marketplace
Git a ogni avvio (non si disattiva) e lega l'approvazione degli hook al contenuto del plugin: dopo ogni
versione gli hook di Swissknife vanno riapprovati una volta, con `/hooks` e `t` oppure con
`python3 tools/update.py codex`. Un hook del plugin non può farlo da sé, perché arriva già cambiato
(verificato il 9/11/2026). Gli hook hanno un nome che inizia con «Swissknife», per riconoscerli. Le nuove
istruzioni valgono da una nuova sessione (in Claude anche con `/reload-plugins`). Comandi completi:
[RELEASING](docs/RELEASING.md).

## Dove leggere

- `docs/RELEASING.md`: rilascio e aggiornamenti; `docs/releases/`: che cosa contiene ogni versione.
- `docs/DESIGN-SYSTEM-AGNOSTICO.md`: la decisione sul design system.
- `docs/METHODOLOGY.md`, `docs/FINDINGS-v1.md`, `docs/GLOSSARY.md`: metodo e risultati della prima
  versione, utili come storia e per i termini; `docs/CC-BASELINE.md`: contratti degli hook di allora,
  da riverificare a runtime.
- Le note `docs/UPDATE-0.38.0.md`, `0.39.0`, `0.40.3` e i piani in `docs/plans/` sono storici: dove
  contraddicono questo file, vale questo file.
