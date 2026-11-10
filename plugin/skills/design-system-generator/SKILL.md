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
Terra/Sonnet, sintesi e costruzione Sol/Sonnet, escalation motivata Astra/Opus. Delega soltanto le attività
necessarie, attendi le evidenze e registra eventuali ruoli/modelli indisponibili senza sostituzioni silenziose.
Se sei già un worker incaricato di una fase, eseguila direttamente senza applicare di nuovo la delega del coordinatore.

Per visitare i riferimenti usa prima **Chrome MCP o un browser interattivo equivalente**, secondo
`references/browser.md`. Un fetch testuale o una pagina bloccata nell'automazione non sono una visita.
Gli script affiancano la visita con misure e prove; i blocchi persistenti e le parti non osservabili si dichiarano.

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
| Chrome MCP, browser equivalente e blocchi di visualizzazione | `references/browser.md` |
| Requisiti tecnici e completezza, prima di costruire | `references/presidi.md` |
| Progetto, persone, percorsi e vincoli | `references/progetto.md` |
| Fasi del lavoro e passaggio dalle evidenze alle scelte | `references/metodo.md` |
| Scelta dei vincitori, visita, scheda individuale | `references/riferimenti.md` |
| Caratteristiche identiche, varianti e peculiarità di ciascun sito | `references/confronto.md` |
| Inventario e analisi dettagliata di ogni effetto e animazione | `references/movimento.md` |
| Elementi, stati, simulazioni e prove visibili nel catalogo | `references/catalogo.md` |
| Tutti i dispositivi, tre motori e controprove | `references/prove.md`, `scripts/dispositivi.mjs` |
| Coordinare più incarichi o correzioni senza ripetere lavoro valido | `references/lavoro-incrementale.md` |
| Testi visibili e comunicazione | `references/scrittura.md`, `references/collaborazione.md` |
| Confronto storico dopo la raccolta indipendente del progetto | `storico/LEGGIMI.md`, `storico/MAPPA.md` |

## Il ciclo

1. Ricostruisci cosa fa il progetto, come e perché. Documenta persone, compiti, superfici, vincoli e lacune.
2. Scegli categorie e vincitori dai compiti. Verifica anno, categoria e riconoscimento. Separa la motivazione
   ufficiale disponibile da osservazione e interpretazione; non dedurre il motivo del premio dallo stile.
3. Visita ogni riferimento con gesti decisi osservando il risultato precedente. Salva evidenze per ogni
   dimensione e un inventario di effetti e animazioni, comprese interruzioni, uscite e varianti sui dispositivi.
4. Metti a fattor comune le caratteristiche realmente identiche in tutti i riferimenti. Conserva insieme tutte
   le varianti e peculiarità, anche singole, con provenienza, valori e contesto. Non sostituirle con medie,
   mediane o le sole ricorrenze. Se l'intersezione è vuota, dichiaralo: non inventare un denominatore comune.
5. Per ogni caratteristica comune e ogni peculiarità indica la destinazione nel sistema, l'adattamento e la
   prova; un conflitto o un'esclusione richiede una motivazione specifica. Confronta direzioni diverse quando
   le evidenze ammettono alternative sostanziali. Le scelte non dimostrate si dichiarano come progettuali.
6. Dopo la direzione, costruisci un percorso completo con contenuti e stati reali e fallo rivedere dal ruolo visivo
   prima di estendere le regole alle altre superfici. Poi amplia token, componenti, composizioni, contenuti, icone,
   effetti e animazioni. Il catalogo cresce insieme e mostra ogni elemento vivo, con stati, varianti e regole,
   senza uno stile parallelo.
7. Deriva le combinazioni delle prove da `references/prove.md`: tutti i dispositivi al 100% nei tre motori;
   testo grande e zoom sulle misure lì previste, con le capacità effettive dei motori. Gli altri controlli seguono
   stati e input pertinenti, senza un prodotto cartesiano implicito. Mostra le simulazioni vive di **tutti** i
   dispositivi, gli esiti dai log e le lacune. Un filtro durante lo sviluppo non è una verifica completa.
8. Guarda tutte le schermate e le sequenze a grandezza utile, prova i gesti e correggi ogni caso dello stesso
   difetto. Le nuove verifiche devono riconoscere anche una copia guastata apposta.
9. Riferisci risultati, limiti e decisioni ancora aperte. Una simulazione non è una prova su hardware reale.
   Salva il lavoro nel progetto; pubblicazione e rilascio seguono le autorizzazioni della sessione.

## Strumenti

Gli script si eseguono dalla cartella del progetto; Playwright viene dal progetto o da `PLAYWRIGHT`.
Per i controlli copia `scripts/config.esempio.mjs` in `metodo.config.mjs`: nessun profilo estetico implicito.

| Strumenti | Scopo e limite |
|---|---|
| `passo.mjs` | Browser persistente, un gesto alla volta, foto e registrazione del movimento; `--fotogrammi` per sequenze; posti con segno e ammessi secondo le risorse della macchina (`browser.md`) |
| `sorveglia.mjs`, `modello-effettivo.mjs` | Per il coordinatore: risorse, posti abbandonati e worker fermi durante il lavoro in parallelo; modello effettivo dei worker dai metadati dell'host |
| `misura-movimento.mjs`, `lib/movimento.mjs` | Misure CSS, WAAPI, GSAP e mutazioni osservabili; arrivo, scroll e hover sono ricognizione, non visita completa |
| `confronta-riferimenti.mjs` | Intersezione esatta, varianti e peculiarità con denominatori e provenienza, senza cancellare i dettagli |
| `controlla-piano.mjs` | Controllo su richiesta di requisiti scoperti, casi duplicati e risultati superati; non genera matrici né esegue prove (`references/lavoro-incrementale.md`) |
| `misura-vincitori.mjs`, `fogli-foto.mjs`, `strisce-copie.mjs` | Misure e foto comparabili; non sostituiscono l'analisi del percorso né quella del motion design |
| `storico.mjs` | Tendenze per edizione; descrittive, non prescrizioni per i progetti |
| `esame-impaginazione.mjs`, `dispositivi-qa.mjs` | Layout, testo e zoom; l'elenco completo dei dispositivi è in `dispositivi.mjs` |
| `sopra-qa.mjs`, `gesti-meta.mjs`, `transizioni-qa.mjs` | Sovrapposizioni, stato a metà gesto e transizioni cancellate |
| `pulsanti-finti-qa.mjs`, `tendine-qa.mjs`, `link-spenti-qa.mjs` | Coerenza con i comandi effettivi del progetto e riconoscibilità |
| `alfabeti-qa.mjs`, `controlla-lingue.mjs` | Copertura dei caratteri e integrità delle traduzioni |
| `controlla-sorgenti.mjs` | Fonte unica dei valori e vincoli dichiarati dal progetto |
| `foto.mjs`, `mostra.mjs` | Foto e finestre reali per la revisione |
| `prepara-motori.sh`, `risolvi-deb.py`, `lib/comune.mjs` | Preparazione e funzioni comuni dei browser |
| `profili-test.mjs`, `storico-test.mjs`, `confronto-test.mjs`, `movimento-test.mjs`, `gesti-test.mjs` | Regressioni e controprove degli strumenti |

Le analisi e il catalogo si salvano nel progetto. I dati di un progetto non si scrivono nelle istruzioni di questa
skill; nello storico si aggiornano solo osservazioni verificabili dei riferimenti, con limiti e provenienza.
