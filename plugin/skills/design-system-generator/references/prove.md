# Il banco di prova

Le prove trovano difetti osservabili; la revisione visiva valuta il risultato rispetto a compiti e direzione del progetto.

## Indice

1. [Preparare](#1-preparare)
2. [I dispositivi](#2-i-dispositivi)
3. [Le prove, una per una](#3-le-prove-una-per-una)
4. [La controprova](#4-la-controprova)
5. [Cercare tutti i casi uguali](#5-cercare-tutti-i-casi-uguali)
6. [Le foto e la finestra vera](#6-le-foto-e-la-finestra-vera)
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
   copiato in `COPIATO-DA`, e `lib/comune.mjs` si ferma con un messaggio se il Playwright vuole un'altra versione.
`/tmp` si svuota al riavvio: in quel caso si rifà.

**Le differenze fra i motori da sapere.**
- Firefox non ha CDP: per osservare il movimento a riposo si usano `document.getAnimations()` e il conto dei fotogrammi;
  per il carattere più grande si usano le preferenze (`font.size.variable.x-western`).
- WebKit non ha un modo per cambiare il carattere predefinito: per lui conta lo zoom.
- `isMobile` vale solo in Chromium; il tocco (`hasTouch`) in Chromium e WebKit.
- In WebKit ogni foto di Playwright mette un foglio di stile nella pagina: con una CSP senza `'unsafe-inline'` la
  console dice «Refused to apply a stylesheet…», anche con `caret: 'initial'`. È lo strumento, non il sito (provato il
  31/10/2026 su una pagina con la sola CSP: una violazione per foto in WebKit, zero in Chromium e Firefox; zero senza
  foto). `pagina()` di `lib/comune.mjs` scarta quel messaggio solo mentre si fa una foto (`p.screenshot` passa già di
  lì; la foto di un pezzo si avvolge con `inFoto`); uno stile in linea vero resta segnalato nei tre motori.
- Il testo del telefono passato alla pagina (`<meta name="text-scale">`) c'è solo da Chrome 146: si prova con Chrome for
  Testing (`CFT=percorso`) e `Emulation.setEmulatedOSTextScale`; Chrome arrotonda il 125% a circa il 131%.

## 2. I dispositivi

Tutte le voci di `scripts/dispositivi.mjs` (oggi 15) sono obbligatorie nelle simulazioni vive del catalogo e nella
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

L'elenco è in `scripts/dispositivi.mjs`: un elenco solo per tutte le prove. Per l'esame del testo grande bastano tre
misure (360×760, 820×1180, 1440×900) moltiplicate per i modi; per i dispositivi tutte e quindici al 100%.

Le combinazioni richieste sono distinte, non un unico prodotto cartesiano:

| Famiglia | Combinazioni |
|---|---|
| Dispositivi | Tutte le pagine/scenari configurati × tutte le voci di `dispositivi.mjs` × tre motori, al 100% |
| Impaginazione e testo grande | Pagine/scenari × le tre misure sopra × modi e percentuali supportati dal motore (§1 e §3) |
| Gesti, preferenze e altri controlli | Stati, input, lingue e direzioni pertinenti secondo il contratto del controllo e del progetto |

Non estendere automaticamente tutti i modi del testo grande ai quindici dispositivi, né tutti gli stati a ogni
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
- ESCE: un testo esce dalla sua scheda (la cosa più vicina con un fondo o un bordo);
- SOPRA / TASTI SOPRA: testi o tasti uno sopra l'altro nella stessa zona;
- UNA PAROLA PER RIGA: una frase di almeno sei parole ridotta a una parola per riga;
- NON SEGUE IL TESTO DEL SISTEMA (modo `sistema`): la radice non cresce.

**I dispositivi** (`dispositivi-qa.mjs [motore] [filtro]`): le pagine sui quindici dispositivi, con le stesse prove e
in più le cose ferme a metà della loro entrata (in Firefox una cosa che entra mentre le colonne scorrono può restare
ferma a metà anche se la sua animazione risulta finita).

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
numeri) non contano.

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

**I sorgenti** (`controlla-sorgenti.mjs`): valori solo nel file dei token, caratteri presi dai token, nessun
`font-size` scritto a mano, ogni variabile usata definita, la riga `text-scale` in ogni pagina costruita. I vincoli
estetici del progetto si dichiarano in `sorgenti.vincoli` (`effettiVietati`: elenco esplicito di proprietà CSS, `fontUnico`, `maxAnimazioniContinue`).
`profili-test.mjs` verifica che nessun vincolo estetico scatti se non dichiarato e che i controlli trovino i difetti.

**Il resto, a mano o con un programma del progetto**: senza JavaScript la pagina si legge; da destra a sinistra
(arabo); con «riduci il movimento»; solo con la tastiera (il primo Tab porta al «Vai al contenuto»); con la console
pulita (nessun errore); i caratteri degli altri alfabeti scaricati solo quando servono.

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

## 6. Le foto e la finestra vera

- **Le foto si guardano a grandezza vera.** Per una pagina lunga si taglia in pezzi da guardare uno per uno; per
  confrontare si mettono affiancate (prima e dopo, tre motori, telefono e computer). Le miniature servono solo da
  indice.
- **Per il testo grande** la foto si fa schermata per schermata: la foto «pagina intera» di Playwright rimette il
  carattere a 16 px.
- **A metà gesto**: una foto subito dopo il gesto e una dopo la durata, per vedere che non scatta.
- **Leggere un pixel**: si fotografa l'elemento e si legge un punto che è sicuramente suo (il margine interno), mai un
  angolo arrotondato. Con la controprova (l'elemento scurito apposta deve risultare scuro).
- **La finestra vera** (`mostra.mjs`): Chromium con la finestra sullo schermo di chi guarda, una per il computer e una
  per il telefono, così vede quello che vedi tu e lo prova con le mani. Si chiude da sola dopo tre ore.

## 7. Come si riferiscono i risultati

- Con i numeri e il motore: «105 casi puliti in Chromium, 105 in Firefox, 60 in WebKit (per lui solo lo zoom)».
- Con quello che resta e non è stato toccato, e dove («5 casi uguali in altre pagine, da sistemare con loro»).
- Con quello che non è provato: «sono simulazioni, non telefoni veri»; «Safari su iPhone non passa il testo grande del
  telefono alle pagine».
- Con i propri errori trovati dalla controprova, detti per primi.
- Mai «verificato a campione» come garanzia.
- Anche nel catalogo, non solo nel resoconto: la sezione «Le prove» legge i numeri dall'ultima corsa (`catalogo.md`).
