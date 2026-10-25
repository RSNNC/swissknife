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
| `MAPPA.md` | la mappa generata: per ogni dimensione le tendenze con la quota anno per anno, lo stato rispetto all'anno prima e la classe; le misure; le categorie; le lacune. **Non si modifica a mano** |

Gli strumenti: `scripts/storico.mjs` (`controlla`, `mappa`, `aggrega`), `scripts/storico-test.mjs` (le controprove),
`scripts/misura-vincitori.mjs` (la misura uniforme dei siti).

## Come si usa in un progetto

Prima di scegliere i riferimenti di un progetto si legge `MAPPA.md`:
- **evergreen**: presente in tre edizioni di fila e ancora diffusa. È il punto di partenza più solido;
- **stabile**: presente in due edizioni di fila. È una buona ipotesi;
- **dell'anno**: compare solo nell'ultima edizione. È una novità da valutare per le persone del progetto, non da
  seguire per moda;
- **in uscita**: c'era nelle due edizioni prima e nell'ultima no. Va guardata con attenzione prima di adottarla;
- **sotto soglia**: troppo rara per contare.

Una tendenza non prova che qualcosa funzioni: dice che giurie e pubblico la premiano su molti siti diversi. La ricerca
del progetto resta (`references/riferimenti.md`): le categorie si scelgono dai suoi compiti e i vincitori si visitano.
Lo storico dice da dove partire e che cosa è cambiato; il progetto decide.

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
   caricate), dimensioni (altezza dei tasti), impaginazione (pezzi fermi, larghezza del testo, azione ferma in basso),
   movimento (durate, animazioni continue, «riduci il movimento»), tecnologie (WebGL, video, librerie, View
   Transitions, animazioni legate allo scorrimento), icone. Con `--finestra` per i siti in WebGL. Poi
   `node scripts/storico.mjs aggrega <cartella dei risultati> <anno>` dà le tendenze misurate e le misure.
2. **La visita da persona** con la scheda degli elementi (`references/riferimenti.md`, sezione 3), per ciò che non si
   misura: avanzamento, aiuto, persone, parole, fiducia, risposta, navigazione. Si fa almeno sui vincitori delle
   categorie di interfaccia, esperienza, navigazione e movimento; le visite si dividono fra agenti in parallelo. Le
   righe delle schede si raggruppano per **meccanismo** sugli id dello storico:
   - lo stesso meccanismo, anche con uno stile diverso, tiene lo stesso id;
   - lo stesso meccanismo con una forma o valori cambiati tiene l'id e ha `aggiornata: "che cosa è cambiato"`;
   - un meccanismo che prende il posto di un altro ha un id nuovo e `sostituisce: "id di prima"`;
   - un meccanismo nuovo ha un id nuovo.
3. **Le app** dalle schermate ufficiali dello store, dichiarato come tale: non è un uso dell'app.

Le prove (foto, schede, risultati grezzi) stanno fuori dalla skill, nel repository di chi ha fatto la ricerca o in una
cartella dedicata; `fonte` dice dove.

## Le regole del confronto

Sono in `REGOLE` di `scripts/storico.mjs` e valgono uguali ogni anno. Se si cambiano, si ricalcola tutto lo storico e
si scrive qui la data e il perché.

- **Presente**: almeno il 10% del campione e almeno 3 siti.
- **Stato rispetto all'anno prima**: *aggiunta* (non c'era); *confermata* (c'era, quota simile); *in crescita* o *in
  calo* (la quota cambia di più di un terzo); *aggiornata* (stesso meccanismo, forma o valori cambiati, dichiarato);
  *cambiata* (un'altra ne ha preso il posto); *scomparsa* (c'era, ora no); *prima misura* (rilevata con un metodo che
  l'anno prima non c'era: non è una novità della tendenza). Se lo stesso id è rilevato con un altro metodo, lo stato
  dice «metodo cambiato».
- **Misure**: *confermata* entro il 15% del valore dell'anno prima, *aggiornata* oltre, con la differenza.
- **Categorie**: *confermata*, *nuova*, *rinominata* (con `era`), assente.
- **Classe**: *evergreen* se presente in almeno tre edizioni di fila fino all'ultima e nell'ultima almeno al 20%;
  *stabile* se in due di fila (o in tre ma sotto il 20% nell'ultima); *dell'anno* se solo nell'ultima; *in uscita* se
  c'era nelle due edizioni prima e nell'ultima no; *sotto soglia* altrimenti.

Un cambio di campione o di metodo cambia i numeri anche quando la tendenza non cambia: per questo ogni tendenza porta
il suo campione e il suo metodo, e la mappa lo dice.

## Ogni anno, quando escono i vincitori

1. **Il catalogo.** Dal catalogo ufficiale le categorie dei gruppi di mestiere, i Webby Winner e i People's Voice, la
   scheda di ogni vincitore. Si scrivono le `categorie` (con `era` dove una è rinominata) e l'elenco dei siti per la
   misura.
2. **La misura.** `misura-vincitori.mjs` su tutti i siti, poi `storico.mjs aggrega`.
3. **Le visite.** Schede degli elementi e raggruppamento sugli id dello storico.
4. **L'edizione.** `edizioni/AAAA.json` con campione, metodi, categorie, tendenze, misure, errori ricorrenti, lacune e
   `cosa_cambia`: le cose che cambiano di più rispetto all'anno prima, in parole semplici.
5. **Il controllo.** `node scripts/storico.mjs controlla`, `node scripts/storico.mjs mappa`,
   `node scripts/storico-test.mjs`.
6. **La lettura.** Si legge `MAPPA.md`. Se una tendenza citata da un presidio (`references/presidi.md`) è in calo o in
   uscita, si rilegge il presidio: il principio può restare, l'esempio va aggiornato.

## Le edizioni passate

Si possono ricostruire con le schede dei vincitori di quell'anno e, per i siti cambiati, con un archivio del web
(Wayback Machine), dichiarato con un metodo a parte (`archivio`): script, caratteri e video spesso non si caricano
dall'archivio, quindi quelle misure valgono meno e la mappa lo deve dire. Finché non ci sono almeno tre edizioni,
nessuna tendenza può essere evergreen.

## Lo stato oggi

Lo storico parte dall'edizione **2026**, raccolta per il design system progetto-a il 20 e 21 ottobre 2026 e ricalcolata il
25 ottobre: 33 categorie, 55 progetti, 34 meccanismi dalle schede di 30 progetti e 15 tendenze misurate da due
strumenti di progetto-a (27 pagine, 29 siti). Raggi, colori, gradienti, ombre e altezza dei tasti non erano misurati in
modo uniforme: si misurano dal 2027 con `misura-vincitori.mjs`, oppure rimisurando il 2026. Le lacune sono
nell'edizione e in fondo a `MAPPA.md`.
