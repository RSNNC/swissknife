# Il banco di prova

Le prove trovano difetti osservabili; la revisione visiva valuta il risultato rispetto a compiti e direzione del progetto.

## Indice

1. [Preparare](#1-preparare)
2. [I dispositivi](#2-i-dispositivi)
3. [Le prove, una per una](#3-le-prove-una-per-una)
4. [La controprova](#4-la-controprova)
5. [Cercare tutti i casi uguali](#5-cercare-tutti-i-casi-uguali)
6. [Le foto, la revisione visiva e la finestra vera](#6-le-foto-la-revisione-visiva-e-la-finestra-vera)
7. [Come si riferiscono i risultati](#7-come-si-riferiscono-i-risultati)

---

## 1. Preparare

**Playwright.** Gli strumenti in `scripts/` non aggiungono dipendenze al progetto: cercano Playwright nel progetto
(`node_modules/playwright`) o dove dice la variabile `PLAYWRIGHT` (il percorso di `playwright/index.mjs` di un altro
progetto che ce l'ha). I browser sono quelli di `npx playwright install` (cartella `~/.cache/ms-playwright`).

**La configurazione.** Copia `scripts/config.esempio.mjs` nella cartella del progetto come `metodo.config.mjs` (o
indica un altro file con `METODO_CONFIG=percorso`) e lancia gli strumenti da lì. Scrivi: l'indirizzo del server locale, le pagine (con le scene e le azioni da fare prima
di guardarle), le parti da escludere dall'esame (miniature, cose tagliate apposta), il selettore dei pezzi della pagina
per lo spegnersi.

**Il server.** Le prove guardano il sito servito in locale (`npm run dev`, un server statico sulla cartella costruita).
Non ricostruire il sito mentre le prove girano: i risultati non valgono più.

**La capacità della macchina.** Prima delle matrici: `node scripts/capacita.mjs --misura <una pagina del progetto>`
misura thread, memoria e processori di un browser per motore e scrive `metodo-capacita.json`. Quanti lavori
girano insieme lo decidono quella misura e le risorse del momento, non un numero fisso: uno solo lascia ferma la
macchina, troppi la fanno cadere (il limite dei processi di un container conta anche i thread).

**Chromium** parte sempre. Con la finestra sullo schermo di Wayland: `headless: false` e
`args: ['--ozone-platform=wayland']` (senza il flag: «The platform failed to initialize»). Per il 3D senza scheda
grafica: `--enable-unsafe-swiftshader`.

**Firefox e WebKit senza permessi di amministratore.** Spesso mancano librerie di sistema (GTK, GStreamer, EGL…).
Senza `sudo` si prendono dai pacchetti Debian e si scompattano in una cartella, senza installarle:
```
bash scripts/prepara-motori.sh firefox   # librerie in /tmp/metodo-motori/ff
bash scripts/prepara-motori.sh webkit    # librerie in /tmp/metodo-motori/wk + copia del browser con il percorso giusto
```
`lib/comune.mjs` li avvia con le variabili giuste (le cartelle si possono indicare a mano con `FF_LIB`, `WK_LIB`, `WK_BROWSER`). Cosa fa lo script, se va rifatto a mano:
1. scarica l'indice dei pacchetti Debian (trixie) e con `risolvi-deb.py` segue le dipendenze dei pacchetti chiesti,
   saltando quelli già presenti;
2. scarica i `.deb` da `deb.debian.org` e li scompatta con `dpkg-deb -x` (o `ar` + `tar`) in una cartella;
3. per Firefox basta `LD_LIBRARY_PATH` e `XDG_DATA_DIRS`;
4. per WebKit il lanciatore `MiniBrowser` riscrive `LD_LIBRARY_PATH`: si copia la cartella del browser di Playwright e
   si aggiungono le librerie nella sua riga `export LD_LIBRARY_PATH=`; serve anche Mesa in software
   (`__EGL_VENDOR_LIBRARY_DIRS`, `LIBGL_DRIVERS_PATH`, `LIBGL_ALWAYS_SOFTWARE=1`), altrimenti «Could not create WPE EGL
   display» e la pagina non si apre; e `PLAYWRIGHT_SKIP_VALIDATE_HOST_REQUIREMENTS=1`;
5. la copia deve essere la versione di WebKit che vuole il Playwright del progetto (`webkit.executablePath()`), non la
   più nuova nella cache: con un'altra versione il browser parte, ma `setContent` e `goto` non finiscono mai e nessun
   errore lo dice. Per questo lo script si lancia dalla cartella del progetto (o con `PLAYWRIGHT=`), scrive da dove ha
   copiato in `COPIATO-DA`, e `lib/comune.mjs` si ferma con un messaggio se il Playwright vuole un'altra versione;
6. con le librerie vengono i decodificatori di suono e video: per WebKit i plugin di GStreamer
   (`gstreamer1.0-plugins-base`, `-good`, `-libav`; Debian collega `libblas.so.3` e `liblapack.so.3` solo
   all'installazione, e senza quei due collegamenti il plugin libav non si carica: lo script li crea), per Firefox
   `libavcodec61`. GStreamer scrive l'elenco dei suoi plugin nella cartella dei motori (`GST_REGISTRY_1_0`, lo mette
   `lib/comune.mjs`), non in `~/.cache`; l'elenco ricorda anche i plugin scartati, quindi lo script lo toglie ogni
   volta che aggiunge librerie.
`/tmp` si svuota al riavvio: in quel caso si rifà. `node scripts/motori-test.mjs` dice in mezzo minuto se i tre
motori sono pronti anche per il suono e il video: va lanciato dopo ogni preparazione, prima delle matrici.

**Le differenze fra i motori da sapere.**
- Firefox non ha CDP: per osservare il movimento a riposo si usano `document.getAnimations()` e il conto dei fotogrammi;
  per il carattere più grande si usano le preferenze (`font.size.variable.x-western`).
- WebKit non ha un modo per cambiare il carattere predefinito: per lui conta lo zoom.
- `isMobile` vale solo in Chromium; il tocco (`hasTouch`) in Chromium e WebKit.
- **Il suono e il video.** Un motore a cui manca un decodificatore non lo dice: la pagina sembra rotta. Con le sole
  librerie di GStreamer e senza i plugin WebKit moriva al primo elemento audio («Target page, context or browser has
  been closed»), e un mp4 (H.264 con AAC) non partiva né in WebKit né in Firefox (`NotSupportedError`,
  `NS_ERROR_DOM_MEDIA_METADATA_ERR`), mentre il webm sì: è successo il 15/11/2026 con la prima pagina che parla, e
  per un giorno gli stati con la voce erano stati provati solo in Chromium. Da allora `prepara-motori.sh` porta i
  decodificatori e `motori-test.mjs` lo controprova (un wav, un mp4 e un webm generati sul momento, nei tre motori).
  Resta una differenza che lo script non può togliere: **Firefox senza finestra ha bisogno di un'uscita audio vera**
  (PulseAudio o ALSA). Dove non c'è (un container, una macchina senza scheda audio: «libpulse not found» nel
  registro `MOZ_LOG=cubeb:5`), ogni elemento audio non muto dà `playing` e subito `error`, codice 3, messaggio
  «OnMediaSinkAudioError»: il file è stato letto e decodificato (durata giusta, `readyState` 4), manca dove farlo
  uscire. Non è un difetto della pagina, e la pagina mostrerà il suo stato d'errore: non va corretta né dichiarata
  come limite del progetto. Non c'è un'uscita finta da accendere: la preferenza `media.cubeb.force_null_context`
  simula proprio il guasto (provata: lo stesso errore), cubeb su Linux non ha un backend nullo, e un `pcm` nullo di
  ALSA non viene nemmeno provato (questo Firefox cerca solo PulseAudio). Firefox usa l'orologio di sistema solo per
  un elemento muto o senza traccia audio. La strada documentata è un server PulseAudio dell'utente con un'uscita
  nulla e `PULSE_SERVER` per il browser (è ciò che fanno le prove di Firefox in Docker, bug 1928019). Dal 17/11/2026
  lo accende `chrome.mjs avvia` dove manca un'uscita (`browser.md`), e `lib/comune.mjs` lo passa ai browser degli
  strumenti: Firefox suona, e il suono scorre a tempo vero, dopo circa due secondi di avvio.
  **Senza quell'uscita i tempi del suono in Chromium e in WebKit sono falsi:** suonano su un'uscita finta che corre
  centinaia di volte più veloce (un brano di tre minuti finisce in un secondo). Il 16/11/2026 un giudice ha segnato
  come bloccante «la canzone non parte», che era questo. Prima di provare gli stati del suono si accende il Chrome
  della skill; dove non si può, gli stati in cui il suono deve partire si provano con un suono finto dichiarato (i
  tempi veri, nessun file) e il suono vero va fra le cose non verificate. Un video muto o senza traccia audio parte nei
  tre motori. L'uscita virtuale non si sente: «chi decide l'ha sentito» resta da fare con il proprietario.
- In WebKit ogni foto di Playwright mette un foglio di stile nella pagina: con una CSP senza `'unsafe-inline'` la
  console dice «Refused to apply a stylesheet…», anche con `caret: 'initial'`. È lo strumento, non il sito (provato il
  31/10/2026 su una pagina con la sola CSP: una violazione per foto in WebKit, zero in Chromium e Firefox; zero senza
  foto). `pagina()` di `lib/comune.mjs` scarta quel messaggio solo mentre si fa una foto (`p.screenshot` passa già di
  lì; la foto di un pezzo si avvolge con `inFoto`); uno stile in linea vero resta segnalato nei tre motori.
- Il testo del telefono passato alla pagina (`<meta name="text-scale">`) c'è solo da Chrome 146: si prova con Chrome for
  Testing (`CFT=percorso`) e `Emulation.setEmulatedOSTextScale`; Chrome arrotonda il 125% a circa il 131%.

## 2. I dispositivi

Tutte le voci di `scripts/dispositivi.mjs` (oggi 17) sono obbligatorie nelle simulazioni vive del catalogo e nella
matrice delle prove, nei tre motori. Genera l'elenco da quel file. Un filtro di sviluppo non vale come verifica
completa; un caso bloccato resta in elenco con il motivo, mai contato come passato. Le viewport non simulano
integralmente hardware, sensori o cerniere. Le note sulle stime devono restare visibili.

Pixel CSS del viewport, non dello schermo. Sono simulazioni: la verifica di un modello resta sul telefono vero.

| Dispositivo | Misura | Nota |
|---|---|---|
| Telefono | 390×844 | iPhone 16, Galaxy S25 |
| Telefono piccolo | 360×740 | Android economici, telefoni di qualche anno fa |
| Telefono girato | 844×390 | |
| Galaxy Z Fold chiuso | 412×915 | schermo esterno |
| Galaxy Z Fold aperto | 750×832 | piega verticale |
| iPhone Duo chiuso | 466×678 | simulatore di Xcode |
| iPhone Duo aperto | 951×669 | più largo che alto, piega verticale |
| Huawei Pura X chiuso | 326×326 | schermo esterno quadrato |
| Huawei Pura X aperto | 440×706 | piega orizzontale |
| Huawei Pura X View | 440×744 | stima |
| Huawei Pura X Max chiuso | 421×616 | stima |
| Huawei Pura X Max aperto | 861×609 | più largo che alto, stima |
| Tablet | 820×1180 | iPad 11″ in verticale |
| Tablet girato | 1180×820 | |
| Computer | 1440×900 | portatile |
| Monitor | 1920×1080 | Full HD, a tutto schermo |
| Monitor grande | 2560×1440 | 27″ a 2560×1440, a tutto schermo |

L'elenco è in `scripts/dispositivi.mjs`: un elenco solo per tutte le prove. Per l'esame del testo grande bastano tre
misure (360×760, 820×1180, 1440×900) moltiplicate per i modi, più 1920×1080 e 2560×1440 soltanto al 100%; per i
dispositivi tutte le voci al 100%.

Le combinazioni richieste sono distinte, non un unico prodotto cartesiano:

| Famiglia | Combinazioni |
|---|---|
| Dispositivi | Tutte le pagine/scenari configurati × tutte le voci di `dispositivi.mjs` × tre motori, al 100% |
| Impaginazione e testo grande | Pagine/scenari × le tre misure sopra × modi e percentuali supportati dal motore (§1 e §3) |
| Gesti, preferenze e altri controlli | Stati, input, lingue e direzioni pertinenti secondo il contratto del controllo e del progetto |

**L'ordine segue i motori veri del prodotto.** La scheda del progetto dice su quali motori gira ogni superficie
(`progetto.md`): le prove e la revisione visiva partono da quelli, così i difetti che contano emergono per primi.
Gli altri motori restano nella matrice di consegna; cambia l'ordine, non la copertura. Dichiara l'ordine nel piano.

**Le larghezze di mezzo.** I difetti d'impaginazione nascono alle soglie delle regole e fra una soglia e l'altra, e
l'elenco dei dispositivi non cade per forza su ognuna. `node scripts/soglie.mjs <indirizzo | cartella del sito>`
legge dalle regole `@media` e `@container` le larghezze a cui la pagina cambia e stampa le misure da provare: ogni
soglia e il pixel prima, il mezzo di ogni intervallo, gli estremi. L'elenco va com'è a `esame-impaginazione.mjs` e
alle foto; le soglie d'altezza sono elencate a parte, per gli schermi bassi. Si rifà dopo ogni correzione
dell'aspetto: una correzione guardata a due misure rompe quelle di mezzo.

**Prima della direzione approvata, niente matrice completa.** Durante il cancello e il percorso (`direzione.md` §5 e
§6) bastano le prove del percorso in esame, nel motore del prodotto: l'esame dell'impaginazione sui dispositivi e
sulle soglie, gli stati e gli errori, la tastiera, senza JavaScript, il movimento ridotto, e `confronta-scelta.mjs`
contro la direzione scelta. La matrice completa parte quando il percorso è approvato e le regole sono estese.

Non estendere automaticamente tutti i modi del testo grande a tutti i dispositivi, né tutti gli stati a ogni
combinazione di lingua, input e preferenza. Questo non esonera da una combinazione richiesta dal progetto o
necessaria per riprodurre un difetto. La revisione visiva copre tutte le schermate e sequenze richieste, senza
confondere due contesti diversi. Per un piano con più incarichi o correzioni usa `lavoro-incrementale.md`.

## 3. Le prove, una per una

**L'esame dell'impaginazione** (`esame-impaginazione.mjs [motore] [modo] [filtro] [misure]`). Modi: `normale` (testo
al 100%), `carattere` (125, 150, 200%), `zoom` (125, 150, 200%), `sistema` (testo del telefono, Chrome 146+), `tutti`.
Carattere e zoom hanno una definizione sola, in `lib/comune.mjs`, usata anche da `passo.mjs avvia --carattere/--zoom`
nelle visite dei riferimenti.
Cerca in tutta la pagina, non solo nella parte in vista:
- SCORRE DI LATO: la pagina è più larga dello schermo;
- FUORI: un testo o un tasto esce dallo schermo;
- TAGLIATO / TAGLIATO SOTTO: un testo nascosto dal suo contenitore (non con i puntini voluti);
- SPEZZATA: una parola va a capo a metà senza trattino;
- A CAPO NEL MEZZO: un orario, un numero con l'unità, un giorno con il mese, una percentuale, «mini-app» spezzati;
- ESCE: un testo, o un'etichetta con il suo fondo, esce dalla sua scheda (la cosa più vicina con un bordo o un
  fondo, di colore o dipinto con un'immagine o una sfumatura);
- SOPRA / TASTI SOPRA: testi o tasti uno sopra l'altro nella stessa zona;
- COPERTO: un testo che una scatola che non lo contiene copre, anche solo in parte (una finestra tirata su sopra la
  nota accanto). Guarda che cosa sta in cima in tre punti di ogni riga; non vede ciò che copre senza ricevere il
  puntatore (`pointer-events: none`) né un fondo dipinto da `::before` o `::after`;
- UNA PAROLA PER RIGA: una frase di almeno sei parole ridotta a una parola per riga;
- STRETTO: un testo che va a capo in un contenitore più stretto di circa 12 caratteri del suo carattere (un menu
  troppo stretto non trabocca e non taglia, ma spezza le parole: nessun altro controllo lo vede). La soglia si
  cambia con `strettoCaratteri` nella configurazione;
- COMPOSIZIONE: solo se il progetto l'ha decisa in `composizione` (nessuna soglia di serie): da una larghezza della
  finestra, un contenitore più stretto del minimo deciso o la prima azione più in basso del limite deciso. Serve a
  vedere il telefono allargato sul computer quando la direzione ha deciso altro;
- NON SEGUE IL TESTO DEL SISTEMA (modo `sistema`): la radice non cresce.

**SPAZIO, il contrario di ciò che non ci sta.** Da 1024 px in su, con il testo al 100%, l'esame scrive per ogni pagina
quanta larghezza occupa il contenuto, su quella che resta tolto il menu laterale (i bordi
sono quelli di quasi tutta l'altezza: una barra larga in cima non conta), e il vuoto più largo dentro una riga;
alla fine, per ogni misura, la pagina più stretta e la riga più vuota. Sono dati per il giudice (`giudizio.md`, parte F),
non difetti: non cambiano l'esito e non hanno soglie. I due numeri si leggono insieme: un contenuto bloccato al centro
occupa poco, una tabella stirata occupa tutto e svuota le righe. Il contenuto è `main`, o il primo `contenuto` dichiarato
in `composizione`. Non vede fondi e bordi (una scheda larga e vuota conta per ciò che contiene), un pannello vuoto né i
bordi che non coincidono: quelli si guardano nelle foto. Se il progetto decide un minimo o l'altezza a cui deve cominciare
la prima azione, lo dichiara in `composizione` e da lì è un difetto. Un elenco di misure scritto a mano, come quello di
`soglie.mjs`, sostituisce quelle di serie: aggiungi le due larghe se servono.

**Gli stati sono pagine.** L'esame e i dispositivi guardano ciò che la configurazione elenca: con la sola pagina a
riposo non vedono una scheda aperta, un menu, un messaggio d'errore. Ogni stato che cambia l'impaginazione è una voce
in più di `pagine` sulla stessa pagina: `dopo` fa il gesto e aspetta che sia finito, `inVista` è il selettore di ciò
che il gesto ha aperto e della scena in cui si vede il suo effetto (la scheda dei comandi e la bolla in cui si
accendono le parole). Una prova che guarda solo il comando passa mentre la pagina, scorrendo per mostrarlo, manda la
scena sotto la barra. Subito dopo il gesto, prima di scorrere, lo strumento guarda che ognuna di quelle cose si veda
lì dov'è:
- FUORI VISTA: esce dallo schermo, di lato o sotto il bordo (una cosa più alta dello schermo deve cominciarci);
- COPERTO DOPO IL GESTO: è nello schermo ma sotto un'altra cosa (una barra fissa);
- NON APERTO: il gesto non ha aperto niente.

Poi fa l'esame della pagina in quello stato. Le misure sono le stesse della pagina a riposo, schermi bassi e stretti
compresi: una scheda che a 1440×900 sta nello schermo, a 1366×640 finisce sotto il bordo e a 320 px esce di lato.
Uno stato che a certe misure non esiste (il menu dove la barra mostra le voci) lo dice `dopo` restituendo `false`:
lì la voce è saltata e resta scritto.
L'esame gira con «riduci movimento», per misurare cose ferme; i dispositivi girano con il movimento vero. Uno stato
si prova con tutti e due, e il movimento stesso si prova in Chrome MCP con l'input del dispositivo e si misura con
`movimento-visibile.mjs` (`browser.md`, «Il prodotto»).

**I limiti dichiarati.** A certe misure non ci sta tutto (il telefono girato, uno schermo quadrato di 326 px) e la
direzione decide che cosa resta in vista. Quella segnalazione torna a ogni giro e, mischiata alle altre, nasconde un
difetto nuovo. Si dichiara in `limiti`, una voce per decisione:

```js
limiti: [{pagina: 'ascolto-aperto', misure: '844x390, 667x375', che: 'FUORI VISTA', cosa: 'div.bolla-corpo',
          perche: 'telefono girato: vincono i comandi (CORREZIONI-3.md)'}],
```

- `pagina` è il nome della pagina o dello stato (o un elenco); `misure` le misure esatte, con un asterisco al posto
  di un numero per tutte; `che` l'etichetta della segnalazione; `cosa` un pezzo della riga, di solito il nome
  dell'elemento come lo scrive lo strumento; `perche` che cosa è stato deciso e dove sta scritto. Tutti obbligatori.
- La segnalazione sta a parte (LIMITE DICHIARATO), non conta fra i difetti e nei dispositivi resta scritta nel
  risultato del caso. Un'altra segnalazione sulla stessa pagina resta un difetto.
- Un limite che a una misura provata non è servito viene segnalato (LIMITE NON USATO): va tolto, perché coprirebbe
  un difetto nuovo. Gli errori della pagina, NON APERTO ed ERRORE IN VISTA non si dichiarano.

Un limite lo decide il ruolo di direzione, guardando; chi costruisce lo trascrive con il rimando. Chi giudica guarda
i limiti uno per uno, con le foto: sono decisioni da confermare, non difetti chiusi.
Gli strumenti non provano la ricarica a metà pagina né il ritorno da un'altra pagina: restano prove del percorso
(`direzione.md` §6), da scrivere nel progetto.

**Il confronto con la scelta** (`confronta-scelta.mjs <scelta> <adesso> <uscita>`): la stessa schermata nella direzione
che il proprietario ha scelto e nella pagina di adesso. Dice che cosa si è spostato, ha cambiato misura, carattere o
colore, manca o è in più, e la quota di pixel diversi, con le due foto e la foto delle differenze. Ciò che si muove di
continuo non si confronta e viene elencato. Serve a ogni passo dopo la scelta (`direzione.md` §6): un confronto con
la copia del passo prima non vede un difetto che quella copia ha già.

Le differenze volute si dichiarano in un file (`--ammesse`), una per causa, e restano scritte nel risultato:

```json
[{"chi": "p «Ricostruzione", "che": ["SPOSTATO", "MISURA"], "perche": "la didascalia sta sotto la colonna sinistra"}]
```

- `che` è obbligatorio e dice quale differenza è voluta (SPOSTATO, MISURA, CARATTERE, COLORE, FONDO, ANGOLI, MANCA,
  IN PIÙ): una posizione dichiarata non copre un colore cambiato per sbaglio.
- Ciò che sta dentro una cosa dichiarata la segue senza altre voci: se si sposta quanto lei, o se lei ha cambiato
  misura per scelta e il suo testo va a capo altrove. Un colore o un carattere cambiati al suo interno restano
  differenze. Ciò che scende perché sta sotto di lei, fuori dalla sua scatola, si dichiara a parte.
- Un testo diviso in più elementi con le stesse parole (o più elementi riuniti in uno) è confrontato intero: stesso
  posto e stesso aspetto, nessuna differenza; resta scritto come «stessa cosa».
- Una dichiarazione che a nessuna misura è servita viene segnalata (DICHIARAZIONE NON USATA): va tolta, perché
  coprirebbe un difetto nuovo.

Chi giudica guarda le dichiarazioni una per una, con le foto: sono affermazioni di chi ha costruito.

**I dispositivi** (`dispositivi-qa.mjs [motore] [filtro] [dispositivo] [--continua]`): le pagine su tutti i
dispositivi, con le stesse prove e in più le cose ferme a metà della loro entrata (in Firefox una cosa che entra
mentre le colonne scorrono può restare ferma a metà anche se la sua animazione risulta finita). Le pagine di un
dispositivo girano insieme (`lavoratori` nella configurazione, 4 di serie; vale anche per l'esame) e ogni caso è
scritto appena finisce. `--continua` riprende un giro interrotto o fatto a gruppi: tiene i casi già scritti, con la
loro ora, e lancia solo quelli mancanti; l'esito finale è quello di tutta la matrice. Vale finché la pagina non è
cambiata: dopo una modifica si rilancia tutto.

**Ciò che va sopra** (`sopra-qa.mjs [motore]`): su ogni pagina apre una finestra e controlla che le cose fisse non si
spostino, che la finestra resti accesa (leggendo un pixel del suo margine) e che chiusa la pagina torni com'era. Le cose
di «sopra» nella configurazione si aprono e si chiudono, con «chiudi» o con Esc, e la pagina deve tornare com'era. Al
telefono, o al computer con `telefono: false`. Le scelte del progetto si dichiarano nella configurazione:
`dietro: 'filtro'` solo se il progetto ha scelto quel trattamento; `copertura` solo se ha deciso una quota
massima. Non esistono profili o quote predefinite. Il selettore dei pezzi segue la struttura del progetto.

**Le transizioni cancellate** (`transizioni-qa.mjs [motore]`): toglie le regole che danno una transizione sola (per
esempio solo `filter`) e guarda se sotto ricompare una transizione dell'elemento che era stata cancellata.

**I pulsanti finti** (`pulsanti-finti-qa.mjs`): ricava l'aspetto dai pulsanti veri della pagina (bordo, angoli, fondo)
e cerca le scritte con lo stesso aspetto che non si toccano e non contengono niente da toccare. Se la pagina non ha
pulsanti da cui imparare, dichiara la lacuna e richiede revisione visiva; non applica uno stile di riserva. I tondi (iniziali,
numeri) non contano. Il ritratto di un'altra interfaccia dentro la pagina (la finestra di un'app ricostruita, uno
schermo d'esempio) contiene per forza cose che sembrano pulsanti: il progetto lo dichiara in `ricostruzioni` (un
selettore) e ciò che contiene è elencato a parte, senza contare come conflitto. Resta da guardare che alla persona
si presenti come un ritratto (una cornice, una didascalia) e che dentro niente si aspetti di essere premuto.

**Le tendine** (`tendine-qa.mjs`): ogni tendina del sistema (role=combobox) si apre con la scelta segnata, sceglie con
freccia e Invio, resta in pari con il select vero, si chiude con Esc. Con `tendine: 'sistema'`
controlla anche che nessun select del sistema operativo si mostri, in tutto il documento.

**I link dentro le frasi** (`link-spenti-qa.mjs`) e **gli alfabeti** (`alfabeti-qa.mjs`, solo Chromium): le lingue
sono quelle di `lingue` nella configurazione; senza, quella della pagina e l'inglese.

**I gesti a metà** (`gesti-meta.mjs`): registra lo stato prima e ai tempi dichiarati dal progetto, anche con
movimento ridotto. Ogni gesto specifica `verifica({prima, campioni, ridotto, errori})`: il contratto può prevedere
interpolazione, fasi ferme, cambi istantanei o altri comportamenti. Senza questa funzione lo strumento raccoglie
dati ma restituisce «non verificato», non successo. Nessun obbligo estetico di movimento continuo o uscita più corta.

**La barra di scorrimento.** Le prove senza finestra non hanno la barra classica (15 px su Windows e Linux): ciò che si
sposta per stare al centro, o che ne dipende, si prova fingendola (`document.documentElement.style.setProperty('--barra',
'15px')` se il sistema la misura così) o con il browser con la finestra.

**A riposo.** Misura il costo del movimento e degli effetti: in Chromium il tempo di processore in 5 secondi (CDP `Performance.getMetrics`,
`TaskDuration`), in Firefox le animazioni attive (`document.getAnimations()`) e il conto dei fotogrammi. Le animazioni
continue si valutano rispetto a funzione, controllo, preferenze e budget del progetto.

**Il contrasto reso** (`contrasto-qa.mjs [motore] [filtro] [misure]`): per ogni testo visibile, schermata per
schermata, in ogni tema (`temi`, di serie chiaro e scuro), il colore del testo contro i pixel che ha davvero dietro:
fondi, gradienti, immagini, veli e strati compresi. Si fanno due foto, una con il testo e una con il testo reso
trasparente; conta la parte peggiore del fondo dietro le lettere (fondo vario dichiarato). Lo strumento non ha una
soglia sua. Se il progetto dichiara i suoi minimi (`contrasto: {normale, grande}`; «grande» è il testo da 24 px, o da
18,66 px con peso almeno 700, e senza valore usa quello di «normale») segnala i testi che stanno sotto, e un minimo
dichiarato non si arrotonda: 6,99:1 non raggiunge 7:1. Sulle superfici in cui WCAG AA è obbligatorio si dichiarano
4,5 e 3 (`accessibilita.md`). Se il progetto non li dichiara riporta i valori e i più bassi di ogni
pagina, da guardare a vista, senza giudicare. Il colore di un testo con filtri, fusioni o riempimento a gradiente si
stima dai pixel e lo dice; quando non si legge resta «da guardare». Controllare le coppie di token dichiarate non basta: una coppia
non dichiarata, un inserto o uno stato possono scendere a 1:1 senza che nessun controllo dei token lo veda.
Una pagina può cambiare mentre la si misura: una scena che va avanti da sola toglie una riga fra la raccolta dei
testi e le foto, e il colore di un momento contro i pixel di un altro dà un valore falso (un testo bianco su un
pulsante blu, sparito prima della foto, letto 1,01:1). Dopo le foto ogni testo deve stare ancora dov'era, con lo
stesso colore: ciò che è cambiato si misura di nuovo, ciò che è sparito non si misura, ciò che non sta mai fermo
resta «da guardare»; i testi cambiati restano scritti nel risultato. Mentre misura lo strumento ferma le transizioni
della pagina: con `transition: all` il testo reso trasparente sfumerebbe piano e la seconda foto lo avrebbe ancora.
Un valore molto basso su un testo che a vista si legge bene va riprodotto e capito, non spiegato a parte.

**I sorgenti** (`controlla-sorgenti.mjs`): valori solo nel file dei token, caratteri presi dai token, nessun
`font-size` scritto a mano, ogni variabile usata definita, la riga `text-scale` in ogni pagina costruita. I vincoli
estetici del progetto si dichiarano in `sorgenti.vincoli` (`effettiVietati`: elenco esplicito di proprietà CSS, `fontUnico`, `maxAnimazioniContinue`).
`profili-test.mjs` verifica che nessun vincolo estetico scatti se non dichiarato e che i controlli trovino i difetti.

**Il resto, a mano o con un programma del progetto**: senza JavaScript la pagina si legge; da destra a sinistra
(arabo); con «riduci il movimento»; solo con la tastiera (il primo Tab porta al «Vai al contenuto»); con la console
pulita (nessun errore); i caratteri degli altri alfabeti scaricati solo quando servono.

**Le matrici lunghe** (`coda.mjs lavori.json`): una coda sola per tutte le corse di una matrice, invece di worker che
lanciano ciascuno le sue. Ogni lavoro è un comando (programma e argomenti) con il suo motore e una priorità: i motori
veri del prodotto prima. La coda ammette un lavoro alla volta finché processi, memoria e processori lo permettono,
impara quanti processori usa un lavoro di ogni motore e scrive tutto in una cartella nuova per corsa: un `.log` e un
`.esito.json` per lavoro, `riepilogo.json` e, a corsa completa, `FATTO`. Prima di partire stampa il piano (lavori,
parallelo, stima dai tempi delle corse precedenti); alla fine il tempo misurato. `--riprendi --corsa=<nome>` rifà
soltanto i lavori interrotti; `--entro=<minuti>` smette di ammettere lavori e permette a un worker di portarla avanti
a pezzi brevi; se la sessione che l'ha lanciata finisce, ferma i lavori e li lascia da riprendere. Così nessuno deve
cancellare l'uscita di una corsa per rifarla, né aspettare con `pgrep` un processo che forse è suo.

Gli strumenti del metodo rinnovano il browser ogni `riciclo` pagine (50 se non è scritto): Firefox senza finestra
che tiene lo stesso browser per una matrice lunga cresce fino a gigabyte. I runner del progetto fanno lo stesso:
un browser nuovo ogni gruppo di pagine e mai due lavori pesanti dello stesso motore oltre ciò che la misura regge.

## 4. La controprova

Ogni prova nuova si fa fallire apposta: si rimette il difetto (con uno stile o uno script iniettato nella pagina, o
tornando al codice di prima) e si controlla che la prova dica NO. Poi si toglie e si controlla che dica ok.

Perché: una prova che non fallisce mai non prova niente. Così si sono scoperti, in un giorno solo:
- una regola che non teneva in nessun motore (lo spazio normale con l'unione invisibile) e una prova che passava lo
  stesso, perché non riconosceva l'unione invisibile;
- una funzione che saltava il primo caso di ogni testo;
- una prova delle transizioni che, togliendo solo la regola del sistema, non poteva mai trovare la regola che
  cancellava le altre.

Si inietta il difetto senza toccare i file: `page.addInitScript(() => addEventListener('DOMContentLoaded', () => {
const s = document.createElement('style'); s.textContent = '…il difetto…'; document.head.append(s); }))`.

## 5. Cercare tutti i casi uguali

Quando si trova un difetto (o lo segnala chi guarda), non si corregge solo l'esempio. Si scrive un controllo che
cerca tutti i casi uguali in tutte le pagine e a tutte le misure, si correggono tutti, e il controllo resta fra le
prove. Esempi: «gli hyperlink devi correggerli tutti» (era stato corretto solo «Leggilo»); l'orario che si spezzava →
144 casi uguali nella stessa pagina.

Durante le correzioni riesegui le prove su tutti gli usi toccati e sulle dipendenze condivise; se l'impatto non
è noto, allarga la regressione. Non rilanciare indistintamente prove ancora valide dopo ogni modifica. Prima
della consegna verifica l'integrazione finale completa secondo la matrice richiesta, sulla stessa build stabile;
i risultati superati non dimostrano il comportamento corrente. Il riuso e i suoi limiti sono in
`lavoro-incrementale.md`.

Una prova vale per i file su cui è girata. Alla consegna di un percorso o di un giro di correzioni tutte le prove
girano sugli stessi file finali: se ne registrano le impronte prima e dopo il giro, e una prova più vecchia
dell'ultima modifica si rifà. Un difetto trovato guardando, che le prove non vedevano, diventa una prova: rossa
sulla copia di prima, verde dopo.

## 6. Le foto, la revisione visiva e la finestra vera

`foto.mjs chromium [filtro] [misure|dispositivi]` conserva percorsi e nomi storici e lo stesso contesto fra
le pagine di una misura. Per acquisire più lingue e larghezze senza helper di progetto duplicati usa
`foto.mjs chromium [filtro] --matrice`, con una matrice esplicita in `metodo.config.mjs`:

```js
foto: {
  misure: ['326x326', '390x844', '1440x900'], // oppure 'dispositivi'; nessuna misura implicita
  varianti: [
    {id: 'it', lingua: 'it-IT'},
    {id: 'ar', lingua: 'ar', direzione: 'rtl', url: pg => `/ar${pg.url}`},
    {id: 'en', lingua: 'en-GB', dopo: async (p, pg) => {
      await p.getByRole('button', {name: 'English', exact: true}).click();
      await p.locator('html[lang="en"]').waitFor();
    }},
  ],
}
```

`url(pg)` restituisce la route di quella pagina nella variante; può scegliere route diverse per nome pagina.
Senza `url` si apre la route normale. `dopo(p, pg)` cambia lingua con un gesto reale e ne attende l'effetto;
poi si esegue il normale `pg.dopo` per aprire lo stato. La sola impostazione del locale del browser non
dimostra che il sito abbia cambiato lingua: la matrice confronta `html[lang]` con `Intl.Locale`: stessa
lingua, script richiesto esplicitamente dimostrato e nessuna regione esplicita discordante. Un marcatore
generico `it` è accettato per `it-IT`; `en-US` non vale per `en-GB` e `zh` o `zh-Hans` non valgono per `zh-Hant`.
Controlla anche, se dichiarata, la direzione resa. Per applicazioni senza quel marcatore o varianti che richiedono
un controllo più preciso, `verifica: async (p, pg) => { ... }` sostituisce il controllo della lingua:
deve lanciare un errore o restituire `false` se testo, locale o stato sono sbagliati. La direzione dichiarata
resta controllata. Non viene forzato `dir` per far passare una variante RTL.

Ogni caso della matrice usa un contesto isolato; la preparazione necessaria va nella variante o nella pagina.
Nomi di pagine che collidono dopo normalizzazione, id di variante duplicati e misure duplicate sono errori.
Ogni corsa scrive una cartella nuova sotto `foto/<motore>/corsa-*`, con sottocartelle per variante e un
`risultati.json` aggiornato dopo ogni caso: pagina, variante, locale, viewport, lingua/direzione osservate,
URL finale, foto relative ed errori. I nomi delle foto includono misura e numero di schermata. Un errore di
route, gesto, lingua o acquisizione fallisce quel caso e il comando restituisce codice 1, continuando gli
altri casi; `pg.dopo` che restituisce `false` registra una non applicabilità esplicita. Si scorre l'altezza
iniziale e, se i contenuti caricati allo scorrimento la cambiano, si ripassa sull'altezza aggiornata. Una
pagina che cambia ancora è incompleta e fallisce, senza presentare una copertura parziale come completa.
Una pagina finita viene acquisita per tutta l'altezza, senza un tetto implicito al numero di schermate;
si scatta schermata per schermata e si verifica che l'altezza non sia cambiata anche alla fine.
L'eventuale terzo argomento di misure prevale sulla configurazione: è un filtro di sviluppo dichiarato,
non una prova della matrice intera. `foto-test.mjs` verifica il comando con Chromium, RTL, route, gesti,
narrow, errori e compatibilità; le immagini prodotte richiedono comunque revisione visiva.

Una matrice senza fallimenti non dimostra che il risultato funzioni a vista: non vede composizione, gerarchia, menu
stretti che non traboccano o il contrasto del testo davvero reso. La revisione visiva è quindi una fase obbligatoria,
con copertura dichiarata: ogni stato richiesto almeno una volta nei motori su cui il prodotto gira, prima i
difetti bloccanti. Si fa a gruppi abbastanza piccoli da restare sotto i limiti di lettura delle immagini dell'host
(una lettura vuota o rifiutata è una lacuna da rifare, non un'immagine guardata) e i risultati si scrivono su file
mentre si procede, con gravità e prova. La parte di qualità usa la scheda di `giudizio.md`.

- **Le foto si guardano a grandezza vera.** Per una pagina lunga si taglia in pezzi da guardare uno per uno; per
  confrontare si mettono affiancate (prima e dopo, tre motori, telefono e computer). Le miniature servono solo da
  indice.
- **Per il testo grande** la foto si fa schermata per schermata: la foto «pagina intera» di Playwright rimette il
  carattere a 16 px.
- **A metà gesto**: una foto subito dopo il gesto e una dopo la durata, per vedere che non scatta.
- **Il movimento non si giudica dai fotogrammi.** Ogni entrata e ogni uscita si registra con lo screencast di Chrome
  MCP e si misura con `movimento-visibile.mjs`: durata visibile, come cambia ciò che c'era, ritmo, e una striscia sola
  al posto della cartella dei fotogrammi. Le misure vanno accanto a quelle dei riferimenti; la sensazione a velocità
  vera la giudica il proprietario sul video.
- **Leggere un pixel**: si fotografa l'elemento e si legge un punto che è sicuramente suo (il margine interno), mai un
  angolo arrotondato. Con la controprova (l'elemento scurito apposta deve risultare scuro).
- **La finestra vera** (`mostra.mjs`): Chromium con la finestra sullo schermo di chi guarda, una per il computer e una
  per il telefono, così vede quello che vedi tu e lo prova con le mani. Si chiude da sola dopo tre ore.
- **La pagina per chi decide** (`cancello.mjs <cancello.json> [--servi [porta] | --su <indirizzo>] [--apri]`): le cose da guardare, la direzione
  (o le direzioni chieste) o il percorso, ognuna con l'idea in una frase, la pagina viva, i video con un fotogramma
  fermo e il suo design system (catalogo da aprire, valori dei token e, con `base`, da dove vengono), e il riassunto
  del giudice in fondo. Senza il sistema non compone la pagina; dice ciò che manca (un video senza fotogramma, il
  giudizio, la pagina viva, valori senza fonte). La serve su questa
  macchina; la apre sullo schermo soltanto chi coordina. Prima di aprire dice se la finestra sarà muta (nessuna
  scheda audio né server audio, `uscitaAudio()` di `lib/comune.mjs`): una pagina che suona va allora fatta
  ascoltare in un altro modo, e detto a chi decide (`direzione.md` §5).

## 7. Come si riferiscono i risultati

- Con i numeri e il motore: «105 casi puliti in Chromium, 105 in Firefox, 60 in WebKit (per lui solo lo zoom)».
- Con quello che resta e non è stato toccato, e dove («5 casi uguali in altre pagine, da sistemare con loro»).
- Con quello che non è provato: «sono simulazioni, non telefoni veri»; «Safari su iPhone non passa il testo grande del
  telefono alle pagine».
- Con i propri errori trovati dalla controprova, detti per primi.
- Mai «verificato a campione» come garanzia.
- Anche nel catalogo, non solo nel resoconto: la sezione «Le prove» legge i numeri dall'ultima corsa (`catalogo.md`).
