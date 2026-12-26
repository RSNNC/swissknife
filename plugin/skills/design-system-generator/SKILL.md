---
name: design-system-generator
description: >-
  Crea, rifà e cura design system agnostici rispetto a marchi, stili e soluzioni di altri progetti.
  Ricerca i vincitori Webby pertinenti, confronta caratteristiche comuni e peculiarità, analizza in dettaglio
  effetti e motion design, costruisce un catalogo vivo completo e verifica tutti i dispositivi contemplati.
  Si usa anche per UI, UX, layout, componenti, responsive, animazioni e visual QA di sistemi esistenti.
---

# Design system a partire dal progetto e dalle evidenze

Questa skill definisce il metodo, la completezza del risultato e gli strumenti di analisi e verifica.
Non contiene identità visive di riferimento, profili di marchio, composizioni prescritte o un repertorio estetico
da copiare. Colori, caratteri, forme, spazi, navigazione, comportamenti, effetti e animazioni nascono dalle
evidenze del progetto corrente e dai riferimenti analizzati. Anche i meccanismi possono portare un'identità:
non si ereditano da un progetto precedente cambiandone soltanto i valori.

Le istruzioni e le decisioni del progetto vengono prima. Le correzioni di un progetto restano nel suo sistema:
non diventano preferenze universali nella skill o nel plugin. La completezza si misura dalla copertura di
elementi, stati, percorsi, effetti e dispositivi, non dalla somiglianza con un altro catalogo.

## Modelli e browser

Prima di assegnare il lavoro leggi `references/esecuzione.md` e la sola tabella del tuo host: Codex oppure
Claude Code. Applica i ruoli nativi previsti da `routing.json`: raccolta Luna/Haiku, visita e analisi visiva
Terra/Sonnet, idea e direzioni rese Astra/Opus, giudizio accanto ai riferimenti Astra/Opus (mai chi ha costruito),
sintesi e costruzione Sol/Sonnet, escalation motivata Astra/Opus. Delega soltanto le attività
necessarie, attendi le evidenze e registra eventuali ruoli/modelli indisponibili senza sostituzioni silenziose.
Se sei già un worker incaricato di una fase, eseguila direttamente senza applicare di nuovo la delega del coordinatore.

I riferimenti si visitano con **Chrome MCP sul Chrome della skill** (`scripts/chrome.mjs`), secondo
`references/browser.md`: prima delle visite chi coordina controlla e accende il browser. Un fetch testuale, una
pagina bloccata o Playwright senza finestra non sono una visita. Gli script affiancano la visita con misure e prove;
i blocchi persistenti e le parti non osservabili si dichiarano.

**Anche il prodotto si prova con Chrome MCP** (decisione del 20/11/2026): la direzione resa, la pagina intera, le
correzioni e il catalogo, un gesto alla volta con l'input del dispositivo (mouse e tastiera al computer, tocco al
telefono). Ogni movimento si registra nei due versi e si misura con `scripts/movimento-visibile.mjs`, perché un modello
legge fotogrammi fermi e non vede la velocità vera; le misure stanno accanto a quelle dei riferimenti, e un movimento
nuovo o corretto si chiude solo dopo che il proprietario ne ha visto il video. Playwright resta per misure e
regressioni (`references/browser.md`, «Il prodotto»).

## Due modi d'uso

- **Creare o rifare un sistema:** scheda del progetto, ricerca, confronto, decisioni, costruzione e catalogo vivo,
  prove e revisione. Leggi `references/metodo.md`, `references/progetto.md` e `references/catalogo.md`.
- **Intervenire su un sistema esistente:** leggi regole e catalogo del progetto, `references/presidi.md` e le
  istruzioni pertinenti alla modifica. Per effetti e animazioni leggi `references/movimento.md`. Conserva le
  decisioni autorizzate; ricerca solo le lacune che incidono sul lavoro richiesto.

## Dove leggere cosa

| Lavoro | Riferimento |
|---|---|
| Delega per attività e profilo dell'host | `references/esecuzione.md`, `routing.json` |
| Il Chrome della skill, Chrome MCP, suono e blocchi di visualizzazione | `references/browser.md` |
| Requisiti tecnici e completezza, prima di costruire | `references/presidi.md` |
| WCAG AA: superfici obbligate (applicazioni, backoffice, SaaS, ERP), come entra e come si verifica | `references/accessibilita.md` |
| Progetto, persone, percorsi e vincoli | `references/progetto.md` |
| Fasi del lavoro e passaggio dalle evidenze alle scelte | `references/metodo.md` |
| Scelta dei vincitori, visita, scheda individuale | `references/riferimenti.md` |
| Caratteristiche identiche, varianti e peculiarità di ciascun sito | `references/confronto.md` |
| Idea, la direzione resa con il suo sistema, cancello, percorso e formato delle decisioni | `references/direzione.md` |
| Scheda di giudizio, giudizio a coppie, pagina intera, secondo sguardo e riassunto per il proprietario | `references/giudizio.md` |
| Inventario e analisi dettagliata di ogni effetto e animazione | `references/movimento.md` |
| Elementi, stati, simulazioni e prove visibili nel catalogo | `references/catalogo.md` |
| Tutti i dispositivi, tre motori e controprove | `references/prove.md`, `scripts/dispositivi.mjs` |
| Coordinare più incarichi o correzioni senza ripetere lavoro valido | `references/lavoro-incrementale.md` |
| Testi visibili e comunicazione | `references/scrittura.md`, `references/collaborazione.md` |
| Confronto storico dopo la raccolta indipendente del progetto | `storico/LEGGIMI.md`, `storico/MAPPA.md` |

## Il ciclo

1. Ricostruisci cosa fa il progetto, come e perché. Documenta persone, compiti, superfici, vincoli e lacune, e per ogni
   superficie se WCAG AA è obbligatorio (applicazioni, backoffice, SaaS, ERP) o no (siti, comunicazione). Chiedi
   al proprietario che cosa si immagina e scrivilo in `visione.json`: non entra negli incarichi di ricerca, di visita
   e di confronto, ma nella resa dell'aspetto (`references/progetto.md`).
2. Scegli categorie e vincitori dai compiti. Verifica anno, categoria e riconoscimento. Separa la motivazione
   ufficiale disponibile da osservazione e interpretazione; non dedurre il motivo del premio dallo stile.
3. Visita ogni riferimento con gesti decisi osservando il risultato precedente. Salva evidenze per ogni
   dimensione e un inventario di effetti e animazioni, comprese interruzioni, uscite e varianti sui dispositivi.
   Misura i valori in ogni stato che conta con `pagina/valori.js` (`references/browser.md`).
4. Metti a fattor comune le caratteristiche realmente identiche in tutti i riferimenti. Conserva insieme tutte
   le varianti e peculiarità, anche singole, con provenienza, valori e contesto. Non sostituirle con medie,
   mediane o le sole ricorrenze. Se l'intersezione è vuota, dichiaralo: non inventare un denominatore comune.
   Riunisci i valori misurati nella base estetica (`base-estetica.mjs`), con la visione del proprietario a parte.
5. Scrivi l'idea e il criterio di ambizione: che cosa questo prodotto fa o mostra che nessun riferimento mostra, per
   chi e dove (`references/direzione.md`). I tratti comuni del genere sono la base e si adottano in modo che si
   riconoscano; ogni peculiarità è candidata e resta se, provata resa, rafforza l'insieme. Prepara una direzione e
   rendila: il primo schermo vero, in movimento, con il prodotto al lavoro, sulla base estetica e sulla visione del
   proprietario, scritta sui suoi token e componenti (niente congelato) e con il suo catalogo vivo; ogni valore viene
   dalla base, dalla visione o da una scelta dichiarata (`controlla-valori.mjs`). Più direzioni, al massimo tre, solo
   se il proprietario le chiede o dopo una direzione respinta. Movimento ridotto, senza
   JavaScript, tastiera e testo grande chiedono un ripiego, non escludono. Dove WCAG AA è obbligatorio la direzione
   nasce conforme, senza perdere effetto (`references/accessibilita.md`). Le scelte non dimostrate si dichiarano
   come progettuali; dove l'ambizione lo chiede, inventare è legittimo.
6. Il cancello: chi non ha reso la direzione la giudica a coppie con i riferimenti più forti
   (`references/giudizio.md`); il proprietario la guarda in video e dal vivo insieme al suo design system
   (`cancello.mjs`, che non compone la pagina senza il catalogo) e la approva, chiede correzioni o la respinge.
   Un'unione di due direzioni passa prima da un abbozzo. Prima dell'approvazione non si congelano token, non si
   estendono regole e non si lancia la matrice delle prove.
7. Il percorso (`references/direzione.md` §6): nella direzione approvata il ruolo di direzione rende la pagina intera,
   il ruolo di costruzione completa stati, errori, larghezze e prove senza ridisegnare, il giudice la guarda intera,
   si corregge una volta e la si mostra al proprietario. La pagina è costruita sopra i token e i componenti della
   direzione scelta e il catalogo cresce con lei: al proprietario arrivano insieme la pagina e il suo sistema
   (`controlla-sorgenti.mjs` verde a ogni consegna). Dopo una correzione si rifanno le prove che la riguardano; la
   matrice completa gira una volta sola; i difetti minori arrivano al proprietario come scelte. Ciò che ha scelto resta il termine di confronto di ogni
   passo (`confronta-scelta.mjs`). Le prestazioni sui dispositivi lenti si curano dopo che ha approvato l'aspetto,
   senza togliere nulla dell'effetto.
8. Poi registra le decisioni della direzione scelta in `direzione.json`: ogni caratteristica comune e ogni
   peculiarità ha una decisione con la sua prova, e un'esclusione ha una motivazione di compito, vincolo o conflitto;
   `controlla-direzione.mjs` verifica il metodo. Estendi il sistema, che esiste dal passo 5, alle altre pagine e
   superfici, sito e applicazione se ci sono entrambi: token, componenti, composizioni, contenuti, icone, effetti e
   animazioni. Il catalogo cresce insieme fino a tutti gli ambiti di `references/catalogo.md` e mostra ogni elemento
   vivo, con stati, varianti, regole e provenienza, senza uno stile parallelo.
9. Deriva le combinazioni delle prove da `references/prove.md`, partendo dai motori su cui il prodotto gira e con
   il parallelo misurato da `capacita.mjs` in una coda sola (`coda.mjs`): tutti i dispositivi al 100% nei tre motori;
   testo grande e zoom sulle misure lì previste, con le capacità effettive dei motori. Gli altri controlli seguono
   stati e input pertinenti, senza un prodotto cartesiano implicito. Mostra le simulazioni vive di **tutti** i
   dispositivi, gli esiti dai log e le lacune. Un filtro durante lo sviluppo non è una verifica completa.
10. Guarda tutte le schermate e le sequenze a grandezza utile: la revisione visiva è obbligatoria, con copertura
    dichiarata e risultati scritti mentre si procede. Una matrice senza fallimenti non vede composizione, gerarchia,
    menu stretti o contrasto reso: usa anche `contrasto-qa.mjs` e STRETTO. Prova i gesti in Chrome MCP con l'input
    del dispositivo, misura ogni movimento con `movimento-visibile.mjs` e correggi ogni caso dello stesso difetto. Sulle
    superfici obbligate compila l'elenco dei criteri WCAG A e AA, ognuno con la prova (`references/accessibilita.md`). Le
    nuove verifiche devono riconoscere anche una copia guastata apposta.
11. Riferisci risultati, limiti e decisioni ancora aperte; `STATO.md` dice in ogni momento fasi, tempi, consumi e
    ciò che resta. Una simulazione non è una prova su hardware reale.
    Salva il lavoro nel progetto; pubblicazione e rilascio seguono le autorizzazioni della sessione.

## Strumenti

Gli script si eseguono dalla cartella del progetto; Playwright viene dal progetto o da `PLAYWRIGHT`.
Per i controlli copia `scripts/config.esempio.mjs` in `metodo.config.mjs`: nessun profilo estetico implicito.

| Strumenti | Scopo e limite |
|---|---|
| `chrome.mjs` | Il Chrome della skill per le visite con Chrome MCP: `stato`, `prepara` (installa ciò che manca), `avvia` (schermo e audio virtuali dove mancano), `ferma`, `suono` (registra ciò che suona il Chrome di un posto e dice il livello), `schede` (le schede aperte, di chi sono e da quanto sono ferme); `mcp` è il server che il plugin registra per Claude Code e Codex: manda le pagine di ogni posto al suo Chrome (uno per posto finché la macchina regge, acceso al primo uso e spento quando nessun posto lo usa), fa partire Chrome MCP solo al primo uso e chiude le schede di un posto Chrome quando il posto si libera |
| `passo.mjs` | Misure e acquisizioni in una sessione Playwright sua (non è la visita), un gesto alla volta, foto e registrazione del movimento; `--fotogrammi` per sequenze; posti con segno e ammessi secondo le risorse della macchina (`browser.md`) |
| `sorveglia.mjs`, `modello-effettivo.mjs` | Per il coordinatore: risorse, posti abbandonati, worker fermi, incarichi che durano più di un giro senza consegnare (INCARICO LUNGO), schede ferme, avanzamento dai file dei worker (`--progresso`) e pause del sistema durante il lavoro in parallelo; modello effettivo e consumi dei worker dai metadati dell'host |
| `capacita.mjs`, `coda.mjs` | Prenotazione prima del lancio dei worker Chrome e build, condivisa tra progetti: un Chrome per worker finché la macchina regge, poi fino a due per Chrome; in attesa dice perché e chi sta usando la macchina. Costo misurato di un browser per motore; una coda sola per le matrici lunghe, ammessa secondo le risorse, con cartella nuova per corsa, piano, stima e ripresa |
| `misura-movimento.mjs`, `lib/movimento.mjs` | Misure CSS, WAAPI, GSAP e mutazioni osservabili; arrivo, scroll e hover sono ricognizione, non visita completa |
| `confronta-riferimenti.mjs` | Intersezione esatta, varianti e peculiarità con denominatori e provenienza, senza cancellare i dettagli; `--controlla` per chi compila le osservazioni |
| `controlla-direzione.mjs` | Metodo della direzione: ambizione positiva, esclusioni motivate, ripieghi, concorrenti, regole, copertura del confronto; non giudica la qualità visiva |
| `pagina/valori.js`, `base-estetica.mjs`, `controlla-valori.mjs` | La base estetica: la misura nella pagina durante la visita (colori per superficie, caratteri, forme, tempi; con Chrome MCP `evaluate_script` e `sourcePath`), la base con la fonte di ogni valore e la visione del proprietario a parte, il controllo che colori, caratteri e tempi dei token vengano dalla base, dalla visione o da una scelta dichiarata, con i tratti dello stile di default nominati |
| `build.mjs` | Riuso locale di una build deterministica quando contratto, input e output sono verificabili. Configurazione ed esempi in `references/lavoro-incrementale.md` |
| `controlla-piano.mjs` | Controllo su richiesta di requisiti scoperti, casi duplicati e risultati superati; non genera matrici né esegue prove (`references/lavoro-incrementale.md`) |
| `misura-vincitori.mjs`, `fogli-foto.mjs`, `strisce-copie.mjs` | Misure e foto comparabili; non sostituiscono l'analisi del percorso né quella del motion design |
| `storico.mjs` | Tendenze per edizione; descrittive, non prescrizioni per i progetti |
| `esame-impaginazione.mjs`, `dispositivi-qa.mjs` | Layout, testo, zoom, contenitori troppo stretti, testi coperti da una scatola che non li contiene e composizione decisa dal progetto; larghezza occupata e vuoto nelle righe fino a 2560 px, come dati; ogni stato elencato nella configurazione (una scheda, un menu, un errore aperti) e se ciò che il gesto apre resta in vista; i limiti già decisi dal progetto, dichiarati, stanno a parte; l'elenco completo dei dispositivi è in `dispositivi.mjs` |
| `soglie.mjs` | Le larghezze a cui la pagina cambia impaginazione (`@media`, `@container`) e le misure da provare: ogni soglia, il pixel prima e il mezzo di ogni intervallo; non vede i cambi decisi da uno script |
| `contrasto-qa.mjs` | Contrasto del testo come è reso, contro i pixel che ha dietro, in ogni tema; ciò che cambia mentre si misura è rimisurato |
| `sopra-qa.mjs`, `gesti-meta.mjs`, `transizioni-qa.mjs` | Sovrapposizioni, stato a metà gesto e transizioni cancellate |
| `pulsanti-finti-qa.mjs`, `tendine-qa.mjs`, `link-spenti-qa.mjs` | Coerenza con i comandi effettivi del progetto e riconoscibilità |
| `alfabeti-qa.mjs`, `controlla-lingue.mjs` | Copertura dei caratteri e integrità delle traduzioni |
| `controlla-sorgenti.mjs` | Fonte unica dei valori e vincoli dichiarati dal progetto |
| `foto.mjs`, `mostra.mjs` | Foto e finestre reali per la revisione. Con `foto.mjs --matrice` si provano le lingue, le scritture e le larghezze configurate nel progetto (vedi `references/prove.md`) |
| `movimento-visibile.mjs` | Da uno screencast (o da un video di `sequenza.mjs`) che cosa si vede di un movimento: per quanto lo schermo cambia davvero, quanta parte e dove, se ciò che c'era sfuma, salta o è coperto, in quanto passa ogni punto, quando avviene metà del cambiamento, e una striscia sola per tratto; `--zona` per un pezzo, `--accanto` per la misura di un riferimento. Non ha soglie e non giudica la sensazione: quella è del proprietario, sul video |
| `sequenza.mjs` | I primi secondi di una pagina o un gesto, ripetibili e senza finestra: fotogrammi, foglio e video per chi decide; i tempi sono quelli della macchina. Con `--lento` la stessa sequenza a processore rallentato; con `--fluidita` i fotogrammi disegnati al secondo, il tempo a scatti e che cosa lo causa. Non sostituisce la prova con Chrome MCP né la misura di ciò che si vede |
| `affianca.mjs` | Due foto affiancate alla stessa larghezza, in due fogli con le posizioni scambiate, per il giudizio a coppie |
| `confronta-scelta.mjs` | La stessa schermata nella direzione scelta dal proprietario e nella pagina di adesso: che cosa si è spostato, è cambiato, manca o è in più, e i pixel diversi; ogni differenza voluta si dichiara dicendo quale è e perché |
| `cancello.mjs` | La pagina per chi decide: per la direzione (o le direzioni chieste) o per il percorso l'idea, la pagina viva, i video con un fotogramma fermo, il design system (catalogo da aprire, colori, caratteri e tempi dei token e da dove vengono, con `base`) e il riassunto del giudice; senza il sistema non si compone; la serve su questa macchina e, per chi coordina, la apre sullo schermo |
| `pulisci.mjs` | Le prove che non servono più: `segna` scrive lo stato di una cartella di lavoro (aperta, termine di confronto, superata), poi elenca o, con `--applica`, sposta in un cestino le immagini delle fasi superate, tenendo quelle citate, tracciate e una per vista (`references/esecuzione.md`) |
| `prepara-motori.sh`, `risolvi-deb.py`, `lib/comune.mjs`, `lib/servi.mjs` | Preparazione e funzioni comuni dei browser (con l'uscita audio virtuale del Chrome della skill, se è accesa); il server locale di una cartella |
| `chrome-test.mjs`, `profili-test.mjs`, `storico-test.mjs`, `confronto-test.mjs`, `direzione-test.mjs`, `coda-test.mjs`, `sorveglia-test.mjs`, `qa-test.mjs`, `sequenza-test.mjs`, `movimento-visibile-test.mjs`, `soglie-test.mjs`, `scelta-test.mjs`, `cancello-test.mjs`, `pulisci-test.mjs`, `valori-test.mjs`, `movimento-test.mjs`, `gesti-test.mjs`, `motori-test.mjs` | Regressioni e controprove degli strumenti; l'ultimo dice se i tre motori preparati sanno far suonare un suono e partire un video |

Le analisi e il catalogo si salvano nel progetto. I dati di un progetto non si scrivono nelle istruzioni di questa
skill; nello storico si aggiornano solo osservazioni verificabili dei riferimenti, con limiti e provenienza.
