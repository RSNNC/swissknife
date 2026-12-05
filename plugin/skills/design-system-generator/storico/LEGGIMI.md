# Lo storico delle tendenze dei vincitori Webby

Ogni anno i Webby premiano vincitori nuovi, e le categorie stesse cambiano. Ciò che ricorre fra i vincitori di un anno
può non ricorrere più l'anno dopo. Per questo la skill non fissa le ricorrenze di un anno come regola: tiene **ogni
edizione** e la **confronta con quelle prima**, dimensione per dimensione, così si sa sempre che cosa è evergreen, che
cosa è stabile, che cosa è dell'anno e che cosa sta uscendo.

## Che cosa c'è

| File | Cosa |
|---|---|
| `dimensioni.json` | le 21 dimensioni, chiavi fisse (impaginazione, navigazione, avanzamento, colore, materiali, forme, dimensioni, tipografia, immagini, movimento, interazione, risposta, parole, persone, dati, fiducia, aiuto, tecnologie, accessibilità, suono, prestazioni) |
| `edizioni/AAAA.json` | un'edizione: il campione, i metodi, le categorie, le tendenze con quanti siti le usano, le misure, gli errori ricorrenti, le lacune, che cosa cambia |
| `calibrazione.json` | quali meccanismi si possono contare dalle foto: il risultato del confronto con le visite con i gesti |
| `scheda-da-foto.md` | come si compila la scheda degli elementi dalle foto di un sito, per il metodo `schede-da-foto` |
| `MAPPA.md` | la mappa generata: per ogni dimensione le tendenze con la quota anno per anno, lo stato rispetto all'anno prima e la classe; le misure; le categorie; le lacune. **Non si modifica a mano** |

Gli strumenti: `scripts/storico.mjs` (`controlla`, `mappa`, `aggrega`, `meccanismi`, `conta-schede`),
`scripts/storico-test.mjs` (le controprove), `scripts/misura-vincitori.mjs` (la misura uniforme dei siti, anche
dall'archivio), `scripts/fogli-foto.mjs` (i fogli delle foto per le schede), `scripts/strisce-copie.mjs` (le strisce
per guardare le copie una per una).

## Come si usa in un progetto

Prima di scegliere i riferimenti di un progetto si legge `MAPPA.md`:
- **evergreen**: presente in tre edizioni di fila e ancora diffusa. Descrive persistenza nel campione, non una priorità progettuale;
- **stabile**: presente in due edizioni di fila. È una buona ipotesi;
- **dell'anno**: compare solo nell'ultima edizione. È una novità da valutare per le persone del progetto, non da
  seguire per moda;
- **in uscita**: c'era nelle due edizioni prima e nell'ultima no. Va guardata con attenzione prima di adottarla;
- **sotto soglia**: rara nel campione; resta una peculiarità da conservare, non un elemento da escludere.

Una tendenza non prova che qualcosa funzioni: dice che compare in più progetti premiati; non che sia la ragione del premio. La ricerca
del progetto resta (`references/riferimenti.md`): le categorie si scelgono dai suoi compiti e i vincitori si visitano.
Lo storico si consulta dopo le schede indipendenti: confronta il cambiamento negli anni, senza imporre una direzione.
La matrice del progetto (`references/confronto.md`) conserva anche tutti i tratti singolari e le varianti, fuori
dalle soglie di frequenza dello storico. Una soglia non equivale a identità in tutti i siti.

## Il campione di un'edizione

Tutte le categorie dei **gruppi di mestiere** del catalogo ufficiale, Webby Winner della giuria e People's Voice del
pubblico, con ogni progetto contato una volta anche se vince in più categorie. Nel 2026 i gruppi sono Features &
Design e Mobile Features & Design (Websites and Mobile Sites) e App Excellence (Apps, Software & Immersive): 33
categorie, 55 progetti. Il campione segue i gruppi di mestiere, non un elenco fisso di nomi: le categorie nuove entrano,
quelle tolte escono, quelle rinominate si collegano con `era`. Se cambiano i gruppi, si scrive nell'edizione come.

## Come si raccolgono le tendenze

Tre metodi, dichiarati in `metodi` dell'edizione; ogni tendenza dice con quale è stata rilevata (`rilevato`).

1. **La misura uniforme**, per ciò che si misura: `scripts/misura-vincitori.mjs` su tutti i siti del campione (anche
   le pagine web delle app), al computer e al telefono: forme (pillole, raggi), colore (fondo, fondo caldo, colori di
   fondo, accento), materiali (sfocature, fusioni, gradienti, ombre morbide), tipografia (titolo, testo, famiglie
   caricate, il testo breve più grande: da 144 px a 1440 px è la tendenza `testo-gigante`), dimensioni (altezza dei tasti), impaginazione (pezzi fermi, larghezza del testo, azione ferma in basso),
   movimento (durate, animazioni continue, «riduci il movimento»), tecnologie (WebGL, video, librerie, View
   Transitions, animazioni legate allo scorrimento), icone. Con `--finestra` per i siti in WebGL. Poi
   `node scripts/storico.mjs aggrega <cartella dei risultati> <anno>` dà le tendenze misurate e le misure.
2. **La visita con i gesti** con la scheda degli elementi (`references/riferimenti.md`, sezione 3), per ciò che non si
   misura: avanzamento, aiuto, persone, parole, fiducia, risposta, navigazione. Si fa almeno sui vincitori delle
   categorie di interfaccia, esperienza, navigazione e movimento; le visite si dividono fra agenti in parallelo. Le
   righe delle schede si raggruppano per **meccanismo** sugli id dello storico:
   - lo stesso meccanismo, anche con uno stile diverso, tiene lo stesso id;
   - lo stesso meccanismo con una forma o valori cambiati tiene l'id e ha `aggiornata: "che cosa è cambiato"`;
   - un meccanismo che prende il posto di un altro ha un id nuovo e `sostituisce: "id di prima"`;
   - un meccanismo nuovo ha un id nuovo.
3. **La scheda dalle foto** (`schede-da-foto`), per confrontare le edizioni con lo stesso metodo anche dove la visita con
   i gesti non c'è, **solo per i meccanismi che si vedono senza gesti** (`calibrazione.json`: cinque su 34 nelle prove
   del 25/10/2026). I meccanismi che vivono nei gesti si confrontano solo fra edizioni con visite con i gesti: `misura-vincitori.mjs --foto` fotografa ogni sito durante la misura, e la scheda si compila dalle
   foto secondo `scheda-da-foto.md`, meccanismo per meccanismo (`si`, `no`, `non si vede`), con
   `node scripts/storico.mjs meccanismi` per l'elenco e `node scripts/storico.mjs conta-schede` per il conteggio. Le
   schede si possono dividere fra agenti, una per sito, con le stesse istruzioni.
4. **Le app** dalle schermate ufficiali dello store, dichiarato come tale: non è un uso dell'app.

Come si comporta la misura, uguale per ogni edizione:
- **le finestre dei cookie** si accettano con il pulsante «accetta» (in più lingue), come farebbe una persona, prima
  delle foto e delle misure; dove «accetta» non c'è si chiudono con il rifiuto; il risultato dice che cosa è stato
  premuto. Ciò che resta sopra la pagina (finestre del consenso, dialoghi fissi) sta fuori dalla misura e il risultato
  lo dice (`copertura`);
- **la pagina dentro un riquadro**: se un iframe riempie lo schermo, si misura lì dentro (`riquadro`);
- **il fondo** è il colore più frequente in venti punti della prima schermata, saltando quelli coperti da immagini,
  video e canvas (`puntiSuMedia`); un gradiente conta come superficie (`fondoGradiente`);
- **le pagine che non sono il sito** (verifica anti-bot, controllo dell'età) si segnano come `bloccato` e restano
  fuori dal campione di quel lato (computer o telefono);
- **le intro**: se dopo l'attesa la pagina è ancora quasi vuota, si aspetta ancora; poi si aspetta che smetta di
  cambiare, fino a 12 s (`assestamento`);
- **le versioni dello strumento**: `strumento` dice con quale versione è stata misurata ogni pagina. La versione 5
  (8/11/2026) ha cambiato consenso, riquadri, fondo e attesa: un'edizione misurata con la 4 si rimisura con `--rifai`
  prima di confrontarla con una misurata con la 5 (`storico.mjs aggrega` avverte se in una cartella si mescolano);
- **le verifiche anti-bot**: se la pagina ferma il browser senza finestra, la visita si rifà da sola con il browser con
  la finestra (serve uno schermo) e il risultato lo dice (`riprova`); solo se resta bloccata esce dal campione;
- **le edizioni passate** si misurano dalla copia dell'archivio del web più vicina alla data del premio
  (`--archivio=AAAAMMGG`), perché i siti cambiano: misurare oggi un vincitore del 2024 vorrebbe dire misurare il suo
  design di oggi. Se la copia non si apre (non c'è, o il sito è un'app che non riconosce l'indirizzo dell'archivio) si
  misura il sito vivo e il risultato lo dice (`pagina`). Nell'archivio script, caratteri e 3D a volte non si caricano:
  per sapere quanto questo sposta i numeri si misura anche l'ultima edizione dall'archivio e si confronta con la misura
  dal vivo degli stessi siti.

Le prove (foto, schede, risultati grezzi) stanno fuori dalla skill, nel repository di chi ha fatto la ricerca o in una
cartella dedicata; `fonte` dice dove.

## Le regole del confronto

Sono in `REGOLE` di `scripts/storico.mjs` e valgono uguali ogni anno. Se si cambiano, si ricalcola tutto lo storico e
si scrive qui la data e il perché.

- **Presente**: almeno il 10% del campione e almeno 3 siti.
- **Stato rispetto all'anno prima**: *aggiunta* (non c'era); *confermata* (c'era, quota simile); *in crescita* o *in
  calo* (la quota cambia di più di un terzo e di più di 12 punti; con un terzo ma non 12 punti: *confermata,
  differenza entro il margine*. I 12 punti vengono dalla taratura del 25/10/2026, vedi «Le edizioni passate»); *aggiornata* (stesso meccanismo, forma o valori cambiati, dichiarato);
  *cambiata* (un'altra ne ha preso il posto); *scomparsa* (c'era, ora no); *prima misura* (rilevata con un metodo che
  l'anno prima non c'era: non è una novità della tendenza). Se lo stesso id è rilevato con un altro metodo, lo stato
  dice «metodo cambiato».
- **Misure**: *confermata* entro il 15% del valore dell'anno prima **o** entro un minimo assoluto (4 px, 50 ms, una
  famiglia, un colore: il 15% di un raggio da 2 px non dice niente) **o** se la nuova mediana cade fra il primo e il
  terzo quartile dell'anno prima (con 15–30 siti la mediana oscilla: il titolo h1 al computer è passato da 57,5 a 41 a
  69 px restando sempre nella metà centrale dell'anno prima); *aggiornata* oltre, con la differenza. Una misura
  che la taratura dice poco affidabile dall'archivio (archivio e vivo coincidono entro il 15% in meno del 70% degli
  stessi siti) porta un'`avvertenza`, che la mappa stampa sotto la tabella: il suo cambiamento non si legge come
  tendenza. Nel 2026: larghezza dei paragrafi, raggi di pulsanti e schede, colori di fondo.
- **Categorie**: *confermata*, *nuova*, *rinominata* (con `era`), assente.
- **Classe**: *evergreen* se presente in almeno tre edizioni di fila fino all'ultima e nell'ultima almeno al 20%;
  *stabile* se in due di fila (o in tre ma sotto il 20% nell'ultima); *dell'anno* se solo nell'ultima; *in uscita* se
  c'era nelle due edizioni prima e nell'ultima no; *sotto soglia* altrimenti.

Un cambio di campione o di metodo cambia i numeri anche quando la tendenza non cambia: per questo ogni tendenza porta
il suo campione e il suo metodo, e la mappa lo dice.

## Ogni anno, quando escono i vincitori

1. **Il catalogo.** Dal catalogo ufficiale le categorie dei gruppi di mestiere, i Webby Winner e i People's Voice, la
   scheda di ogni vincitore. Nella galleria (`winners.webbyawards.com/winners/<tipo>/<gruppo>/<categoria>`) l'edizione
   si sceglie con `?years=N`: 0 l'ultima, 1 quella prima, 2 due edizioni fa (verificato il 25/10/2026: `?years=2` è il
   2024). `?year=2024` o `?years=2024` non funzionano e mostrano l'ultima edizione: è l'errore che ha lasciato incompleto
   il primo catalogo app del 2024. Gli indirizzi con l'anno (`/2024/...`) funzionano solo per le schede dei vincitori.
   I tipi e i gruppi cambiano nome negli anni (le app: «Apps & Software › App Features» nel 2024 e 2025, «Apps,
   Software & Immersive › App Excellence» nel 2026): nella galleria compaiono con il nome dell'ultima edizione. Si scrivono le `categorie` (con `era` dove una è rinominata) e l'elenco dei siti per la
   misura.
2. **La misura.** `misura-vincitori.mjs <siti.json> <cartella> --archivio=AAAAMMGG --foto --paralleli=1`, con la data
   del comunicato dei vincitori, e la stessa misura dal vivo per la taratura. Poi `fogli-foto.mjs` e
   `strisce-copie.mjs` sulla cartella, e si guarda ogni riga delle strisce: `qualita` di ogni copia nell'elenco dei siti.
3. **Le schede dalle foto.** Per i meccanismi affidabili, con i criteri di `scheda-da-foto.md`; gli agenti ricevono
   siti di questa edizione e delle due prima mescolati, così un modo di giudicare non diventa una differenza fra anni.
   Una parte dei siti si fa leggere due volte: il kappa per meccanismo va in `calibrazione.json`.
4. **Le visite.** Schede degli elementi dalla visita con i gesti e raggruppamento sugli id dello storico, almeno per le categorie di
   interfaccia, esperienza, navigazione e movimento.
5. **Le tarature.** Archivio contro vivo sull'ultima edizione: se il margine misurato supera i 12 punti, o una misura
   non regge, si cambiano le regole e si ricalcola tutto.
6. **L'edizione.** `edizioni/AAAA.json` con campione, metodi, categorie, tendenze, misure, errori ricorrenti, lacune e
   `cosa_cambia`: le cose che cambiano di più rispetto all'anno prima, in parole semplici.
7. **Il controllo.** `node scripts/storico.mjs controlla`, `node scripts/storico.mjs mappa`,
   `node scripts/storico-test.mjs`.
8. **La lettura.** Si legge `MAPPA.md`. Se una tendenza citata da un presidio (`references/presidi.md`) è in calo o in
   uscita, si rilegge il presidio: il principio può restare, l'esempio va aggiornato.

## Le edizioni passate

Si ricostruiscono con il catalogo di quell'anno (galleria con `?years=N`) e con la copia dell'archivio del web alla data
del premio, misurata e fotografata con `misura-vincitori.mjs --archivio=AAAAMMGG --foto --paralleli=1` (l'archivio
rifiuta le visite in parallelo). La data è quella del **comunicato ufficiale dei vincitori** dell'edizione
(webbyawards.com, «… Announce … Winners»), letta sul comunicato: 23 aprile 2024, 22 aprile 2025, 21 aprile 2026. Non la
cerimonia, non una data stimata: con date diverse da un anno all'altro il confronto misura anche il tempo passato. Poi:
1. **si guardano le copie**, una per una, sulle foto: nell'archivio molti siti in WebGL o tutti in JavaScript restano
   neri, bianchi o fermi sul caricamento. Nell'elenco dei siti ogni copia ha `qualita`: `buona`, `parziale` (si vede,
   ma qualcosa copre una parte: una finestra, un muro dell'email) o `rotta` (non si vede il sito). Le rotte restano
   fuori da misure e schede;
2. **le schede dalle foto** solo per i meccanismi affidabili;
3. **lo stesso metodo per tutte le edizioni del confronto**: anche l'ultima si misura e si fotografa dall'archivio, e
   la misura dal vivo resta come taratura (`calibrazione/archivio-contro-vivo-AAAA.json` nelle prove): dice quanto
   l'archivio sposta ogni numero. Un numero che l'archivio sposta molto non si legge come tendenza.

Quanto pesa l'archivio, dalla taratura del 25/10/2026 sul 2026 (21 siti con la copia sana, misurati anche dal vivo):
- **sulle copie che si aprono** archivio e vivo dicono quasi le stesse cose: per ogni tendenza misurata concordano sull'84–100%
  dei siti, e le mediane di corpi, durate e famiglie coincidono; la larghezza del testo no (364 contro 470 px);
- **le copie rotte** sono tante (2024: 7 su 37; 2025: 8 su 31; 2026: 15 su 36) e non sono a caso, ma non sono i siti
  in WebGL o con video, come si poteva pensare (WebGL 34% su tutti, 38% sui siti con la copia sana; video 43% e 43%).
  Spostano altre quote, fino a 12 punti (pulsanti a pillola 31% → 43%, regole per «riduci il movimento» 34% → 43%).

Per questo una tendenza è *in crescita* o *in calo* solo se la quota cambia di più di un terzo **e** di più di 12 punti
(`REGOLE.margine`); sotto, la mappa dice «confermata, differenza entro il margine». La taratura si rifà a ogni edizione
nuova (`calibrazione/archivio-contro-vivo.py` nelle prove): se il margine misurato cambia, si cambia la regola e si
ricalcola tutto. Finché non ci sono almeno tre edizioni, nessuna tendenza può essere evergreen.

## Lo stato oggi

Tre edizioni, **2024, 2025 e 2026**, ricostruite il 25/10/2026 con lo stesso metodo: catalogo dalla galleria, siti dei
gruppi di mestiere misurati e fotografati dalla copia d'archivio del giorno dell'annuncio dei vincitori, copie guardate
una per una, schede dalle foto per i 5 meccanismi affidabili con i criteri scritti e agenti con gli anni mescolati. Nel
confronto restano 28, 20 e 19 siti. Nel 2026 ci sono anche i 29 meccanismi delle visite con i gesti dei riferimenti, che
diventano confrontabili quando ci sarà una seconda edizione con le visite. La parola gigante, che dalle foto non si
contava, si confronta fra gli anni come testo gigante misurato (`scheda-da-foto.md`, «Il testo gigante, misurato»).

Le prove (cataloghi, misure, foto, schede, tarature e lo script che scrive le edizioni) sono in swissknife,
`docs/evidence/design-system-generator/storico/`: `costruisci-edizioni.py` riscrive le tre edizioni da quei materiali,
`calibrazione/archivio-contro-vivo.py` e `calibrazione/accordo-letture.py` rifanno le tarature. Le lacune sono in ogni
edizione e in fondo a `MAPPA.md`.
