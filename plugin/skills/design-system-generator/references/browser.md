# Visitare i siti con il Chrome della skill

Le visite ai riferimenti si fanno con **Chrome MCP sul Chrome della skill**. Il Chrome della skill è un Google Chrome
normale, con un profilo suo, acceso da `scripts/chrome.mjs`, con uno schermo e un'uscita audio virtuali dove mancano.
Chrome MCP è Chrome DevTools MCP, che il plugin registra per Claude Code e per Codex (server `chrome`). Dietro quel
server possono esserci più Chrome della skill: ogni posto di visita ne ha uno suo finché la macchina regge, acceso alla
prima pagina del posto e spento quando nessun posto lo usa più. Non si installa e non si configura niente in più.

Perché proprio così (17/11/2026, provato sui siti):
- Playwright senza finestra si presenta come «HeadlessChrome» e con l'automazione dichiarata (`navigator.webdriver`);
  una pagina pubblica di prova lo segnala in cinque punti.
- Anche il Chrome avviato da Chrome MCP dichiara l'automazione.
- Il Chrome della skill, acceso normalmente e solo collegato, si presenta come un Chrome qualunque: resta segnata solo
  la grafica in software, dove la macchina non ha una scheda grafica.
- Senza uscita audio un brano di tre minuti finisce in un secondo.

Una richiesta HTTP, un estrattore di testo, lo snippet di ricerca o il solo DOM non sono una visita visiva. Non lo è
più nemmeno Playwright senza finestra: resta per le misure (sotto).

## Prima delle visite: chi coordina

1. `node <skill>/scripts/chrome.mjs stato`. Dice che cosa c'è e che cosa manca: `MANCA` blocca le visite, `manca` no
   (va detto come limite). Se manca qualcosa, dillo al proprietario e, con il suo sì, lancia
   `node <skill>/scripts/chrome.mjs prepara`.
   - Su Linux con apt installa Google Chrome dal pacchetto ufficiale (che aggiunge il repository di Google per gli
     aggiornamenti), Xvfb, PulseAudio e ffmpeg, con sudo senza password.
   - Se sudo chiede la password, stampa i comandi: li lancia il proprietario (in Claude Code con `!` davanti).
   - Chrome MCP lo installa nella cartella della skill, senza sudo; senza, si scarica con npx al primo uso.
2. `node <skill>/scripts/chrome.mjs avvia`. Su Linux lo schermo di partenza è virtuale, così le finestre dei worker
   non si aprono sullo schermo del proprietario; `--schermo=mio` le mette su quello della sessione, se il proprietario
   vuole guardare. Se il Chrome della skill è già acceso non ne apre un secondo. Un riavvio della macchina o del
   container lo spegne: si rifà `avvia`. `ferma` spegne ciò che `avvia` ha acceso.
   Nei container Linux il profilo, lo stato e l'audio vivono nel loro spazio temporaneo; la porta
   mostrata da `stato` distingue i browser anche quando condividono la rete. Il pacchetto MCP
   installato nella home resta condiviso.
3. Controlla che la sessione abbia gli strumenti di Chrome MCP: in Claude Code `mcp__plugin_vibe-next_chrome__*`
   (server `plugin:vibe-next:chrome`), in Codex quelli del server `chrome`. Se mancano, il server non si è collegato:
   Claude lo tiene per guasto circa un quarto d'ora; in una sessione interattiva si riconnette da `/mcp`, altrimenti
   serve una sessione nuova. Non si ripiega su Playwright: si dice al proprietario.
4. Scrivi in `STATO.md` versione di Chrome, schermo, audio e grafica come li stampa `stato`. Con la grafica in software
   le scene 3D si muovono a pochi fotogrammi al secondo: è un limite della visita, come un sito bloccato.

Chrome MCP non manda statistiche d'uso né indirizzi al servizio CrUX di Google. Scrive file (foto, video, tracce)
solo nella cartella del progetto e in quella temporanea. La porta di controllo di Chrome ascolta solo su 127.0.0.1;
un container che condivide la rete con il computer la rende raggiungibile anche dai programmi di quel computer.

## Procedura del worker

1. Apri ogni pagina con `new_page` e `isolatedContext` uguale al nome del tuo posto, scritto nell'incarico (è il nome
   che chi coordina ha dato a `capacita.mjs prendi chrome`): una finestra tua, con cookie e memoria tuoi, nel Chrome
   del tuo posto. Senza quel nome la pagina finisce nel Chrome comune, insieme agli altri. Passa a ogni chiamata il
   `pageId` che ricevi: una chiamata senza va alla pagina selezionata per ultima, che può essere di un altro worker o
   di un altro Chrome. `list_pages` mostra anche le pagine degli altri worker e delle altre sessioni: non
   selezionarle, non chiuderle, non fotografarle. Chiudi con `close_page` ogni pagina finita, prima di passare al sito
   successivo: una scheda aperta in una finestra sua continua a disegnare e a consumare processore. Quando chi
   coordina libera il posto, le pagine rimaste in quel contesto le chiude Chrome MCP da solo.
2. Attendi il rendering e registra URL iniziale e finale, strumento, misura o dispositivo, data e stato di accesso.
   Guarda una schermata a dimensione utile: `take_screenshot` con `filePath` nella cartella del progetto (Chrome MCP
   rifiuta le altre), `fullPage` per la pagina intera.
3. Procedi un gesto alla volta: osserva il risultato e scegli il successivo. I comandi in vista e i loro `uid` vengono
   da `take_snapshot`; i gesti sono `click`, `hover`, `fill`, `type_text`, `press_key`, `drag`. Si scorre con
   `press_key` (PageDown) o con `evaluate_script` (`window.scrollBy`). Telefono e tablet con `emulate` e `viewport`
   (per esempio `390x844x3,mobile,touch`); tema scuro, colori forzati e movimento ridotto con `emulate`
   (`colorScheme`, `forcedColors`, `prefersReducedMotion`). Ogni chiamata a `emulate` sostituisce tutte le emulazioni
   precedenti: passa insieme quelle che vuoi tenere.
   Percorri navigazione, contenuti, stati, errori raggiungibili senza inviare dati reali, passaggio del mouse, focus,
   scorrimento e varianti pertinenti. Salva le prove e l'inventario richiesti da `riferimenti.md` e `movimento.md`, non
   solo la home.
4. **Movimento.** `screencast_start` prima del gesto e `screencast_stop` dopo danno un mp4 della coreografia; i
   fotogrammi si estraggono con `ffmpeg -i <video>.mp4 -vf fps=12 <cartella>/f-%03d.png` e si guardano uno per uno.
   Proprietà, keyframe e tempi dal runtime con `evaluate_script` (per esempio `document.getAnimations()` con
   `effect.getKeyframes()` e `effect.getTiming()`); tracce con `performance_start_trace`.
   **I valori si misurano.** In ogni stato che conta (il primo schermo al computer e al telefono, dopo uno
   scorrimento, un menu o un pannello aperti) lancia la misura della skill: `evaluate_script` con
   `sourcePath: "<skill>/scripts/pagina/valori.js"`, `filePath: "<cartella del riferimento>/valori/<stato>-<misura>.json"`
   e `waitForStableDom: false`. Dà i colori per superficie con la quota che occupano, i caratteri per quantità di
   testo con pesi, grandezze e corsivo, le forme dei pulsanti, le durate e le curve del movimento. È la base estetica
   del progetto (`confronto.md`): una descrizione a parole («palette scura con un accento») non la sostituisce. I
   colori di immagini, video e canvas non si misurano così: la loro quota è in `media`, e si guardano nelle foto.
5. **Suono.** Il Chrome della skill suona sull'uscita audio virtuale a tempo vero, dopo circa due secondi di avvio.
   Mentre la pagina suona, `node <skill>/scripts/chrome.mjs suono <cartella>/<nome>.wav --secondi=N --posto=<nome del
   posto>` registra e dice il livello: «SILENZIO» vuol dire che in quei secondi non suonava niente. Ogni Chrome suona su
   un'uscita sua: con `--posto` la registrazione contiene solo il tuo sito, non quello che un altro worker sta
   visitando nello stesso momento. L'uscita virtuale non si sente: ciò che si
   giudica a orecchio resta da far ascoltare al proprietario.
6. Se la pagina resta vuota, dà un errore o una verifica anti-bot, non dedurre assenza di contenuti, animazioni o
   caratteristiche, e non assumere che altri siti abbiano lo stesso blocco: annota il comportamento osservato. Chrome
   MCP resta uno strumento di automazione e non garantisce che il sito lo accetti. Se restano login, CAPTCHA o accesso
   negato, registra schermata e limite. L'eventuale passaggio manuale si lascia all'utente secondo le possibilità
   dell'host. Non dichiarare una visita riuscita né introdurre aggiramenti dei controlli di accesso. Puoi studiare
   materiale ufficiale pubblico alternativo, indicandolo come fonte indiretta, non come visita del sito.
7. Se nella tua sessione non ci sono gli strumenti di Chrome MCP, o il Chrome della skill non risponde («Could not
   connect to Chrome»), fermati e dillo a chi coordina: non ripiegare su Playwright o su `passo.mjs`.

Non aprire profili privati, recuperare credenziali o riutilizzare sessioni non autorizzate per superare un blocco.
Non inviare moduli, acquistare o creare account durante una semplice analisi dei riferimenti.

## Misure, sequenze e sessioni

Gli script Playwright restano utili per misure e verifiche ripetibili, soprattutto sul prodotto locale. Su un
riferimento sono una sessione diversa dalla visita, senza finestra: si dichiara, si verifica che mostri gli stessi
contenuti e stati, e non sostituisce la visita. Quando il Chrome della skill ha acceso l'uscita audio virtuale, anche
i browser degli script suonano a tempo vero (`lib/comune.mjs`).

Per il motion conserva sequenze durante il gesto e, quando accessibili, proprietà, keyframe e timing dal runtime.
Due sole immagini prima/dopo non documentano la coreografia. Se lo strumento non acquisisce una sequenza o i
parametri, dichiara il limite e integra con uno strumento disponibile: non stimare un easing esatto né dichiarare
registrato un movimento solo perché hai letto il DOM. Per canvas/WebGL/video conserva fotogrammi o registrazione e
separa stime visive da misure. Software rendering e registrazione possono alterare fluidità e tempi; non attribuire
quell'overhead al sito senza verificarlo.

## Le risorse della macchina e i posti di `passo.mjs`

Ogni browser costa fino a ~250 processi/thread e ~700 MB; ogni scheda nel Chrome della skill da 6 a 60 thread e da
50 a 350 MB (misurato il 19/11/2026 su quattro siti veri). In un container con un limite dei processi, superarlo fa cadere anche l'host con tutti i
worker (8/11/2026: otto visite in parallelo, più script con browser propri, hanno portato il container a 2048 processi
su 2048 e Claude Code è caduto con «Aborted (core dumped)»). I siti 3D resi in software usano più processori di una
pagina normale (16/11/2026: cinque visite insieme hanno portato il carico a 45 su 12 processori). Quindi:

- **Un Chrome per worker, finché la macchina regge.** Prima di ogni lancio chi coordina prende il posto con
  `capacita.mjs prendi chrome <incarico>` e lo libera a fine visita (procedura in `esecuzione.md`). Il posto dice quale
  Chrome: uno acceso e libero; se non c'è, uno nuovo, se processi e memoria reggono anche un browser in più (circa 180
  thread e un GB); altrimenti un Chrome con una sola visita. Due worker sullo stesso Chrome si aspettano: Chrome MCP
  1.13.0 esegue in fila, per tutto il suo server, `evaluate_script`, `emulate`, `select_page`, `new_page`, `close_page`
  e lo screencast (letto nel suo sorgente il 19/11/2026), e ogni Chrome ha il suo server. Misurato lo stesso giorno,
  due worker sugli stessi quattro siti: 243 e 226 s sullo stesso Chrome, 202 e 198 con un Chrome ciascuno, 328 uno dopo
  l'altro. Con un Chrome ciascuno il worker con i siti leggeri finiva come da solo (148 s contro 147), e la pagina 3D
  dell'altro worker non faceva più crollare i fotogrammi misurati (Cosmos 56-57 al secondo, contro 10 e 46 sullo stesso
  Chrome e 60 da solo). I processori restano in comune: un 3D reso in software rallenta anche gli altri Chrome.
  Aggiungi `--solo` per avere un Chrome senza altre visite e misurare i fotogrammi di una coreografia. Se una
  registrazione perde passaggi, ripeti il gesto da solo e conserva la sequenza completa.
- **Le schede si chiudono.** Ogni worker apre le sue pagine nel contesto col nome del posto e le chiude a fine sito;
  quelle rimaste si chiudono quando il posto si libera. Il ruolo di ricerca, che non ha posti, usa un contesto
  `ricerca-<argomento>` e chiude le sue pagine prima di rispondere. `node <skill>/scripts/chrome.mjs schede` elenca le
  schede aperte, di chi sono e da quanto sono ferme; `sorveglia.mjs` segnala come SCHEDA FERMA quelle senza posto e
  senza uso da 15 minuti, che chi coordina chiude con `close_page` quando il loro worker ha finito (19/11/2026: diciotto
  schede dimenticate, alcune in 3D rese in software, hanno tenuto la CPU al 55% di pressione e fermato le visite per
  un'ora).
- **Un browser per worker.** Chi visita con Chrome MCP non lancia altri browser durante la visita (script Playwright con
  `launch`, `misura-*.mjs`, un posto di `passo.mjs`): le misure si fanno prima o dopo.
- **Il posto di `passo.mjs` è tuo solo con il suo segno.** Usa in ogni comando il posto come lo stampa `prendi`
  (`l3:9f2c1a7e`), mai un posto scritto a mano o rimasto in uno script da un turno precedente: un comando con il segno
  sbagliato viene rifiutato e ti dice di chi è il posto. Mentre hai un posto, movimento ridotto, tema scuro, colori
  forzati, testo e zoom si chiedono ad `avvia` (`--ridotto`, `--scuro`, `--colori-forzati`, `--carattere=200`,
  `--zoom=200`, con la definizione di `prove.md`); le letture nella pagina si fanno con `valuta "<espressione>"`. Alla
  fine `libera`, sempre. Rifare `avvia` sulla stessa cartella continua la numerazione delle foto: per ricominciare non
  si cancella niente.
- **Gli avvisi dell'uscita sono limiti della prova.** `⚠ LENTO` (WebGL in software sotto i 10 fotogrammi al secondo:
  le scene si muovono appena; servono una GPU o la macchina dell'utente, come per un sito bloccato), `⚠ OROLOGIO`
  (tempi del video o della pagina non attendibili), `⚠ MACCHINA SOVRACCARICA` (durate e ritardi sono anche della
  macchina), `⚠ PROCESSI`/`⚠ MEMORIA` (non aprire altro; libera ciò che hai finito). Riportali nella scheda.
- **Dopo un crash** (o per vedere chi tiene che cosa): `node passo.mjs stato`, poi `node passo.mjs pulisci` libera i
  posti abbandonati. Ogni posto si chiude da solo quando finisce la sessione che lo ha preso o resta fermo 25 minuti.

La copertura dei riferimenti è dichiarata per sito. La verifica del sistema consegnato mantiene tutti i
dispositivi e i tre motori previsti da `prove.md`: usare Chrome per la ricerca non riduce quella matrice.
