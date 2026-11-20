# Dal progetto al sistema

Applica `esecuzione.md` per delegare le attività al ruolo nativo del tuo host. La raccolta delle fonti e la
visita/analisi visiva hanno ruoli distinti. Per i riferimenti usa Chrome MCP sul Chrome della skill, secondo `browser.md`.
Dalla prima attività tieni `STATO.md` nel progetto (`esecuzione.md`): fasi fatte, in corso e da fare, tempi e
consumi misurati, tempo perso e perché, stima di ciò che resta. L'utente deve poter vedere a che punto è il lavoro
senza chiederlo.

## 1. Ricostruire il progetto

Leggi regole e decisioni correnti; apri il prodotto e il codice dei percorsi. Compila `progetto.md` secondo
`references/progetto.md`: persone, compiti, superfici, funzionamento, vincoli e prove disponibili. Non inventare
funzioni per rendere più ricca un'anteprima. Un sistema esistente si estende rispettandone le decisioni autorizzate.
Chiedi al proprietario che cosa si immagina e scrivilo in `visione.json` con le sue parole: resta fuori dalla ricerca
e dagli incarichi di visita e di confronto, ed entra quando si rende l'aspetto (`progetto.md`, «La visione del
proprietario»).

## 2. Selezionare e studiare i riferimenti

Usa i riferimenti indicati dall'utente e seleziona categorie Webby per settore, compito e competenza da studiare.
Verifica vincitori, edizione e tipo di premio nel catalogo ufficiale. Le categorie non si ereditano da altri progetti.
La numerosità dipende dalla copertura dei compiti; le lacune si dichiarano.

Segui `riferimenti.md`: visita un gesto alla volta, conserva foto e misure, completa una scheda per riferimento.
Non fermarti alla home o ai componenti più facili da riprodurre. Analizza l'esperienza, la composizione e il
linguaggio visivo insieme al funzionamento. Per ogni effetto e animazione applica `movimento.md`: il movimento
non è soltanto durata e curva, e non si ricostruisce da una schermata ferma.

Prodotti: schede individuali, percorso fotografato, inventari del movimento, valori misurati (`valori/`, con
`pagina/valori.js`), evidenze grezze e lacune.
Le viste delle stesse osservazioni condividono una fonte: non ricopiare la ricerca per ogni consegna.
Le liste lunghe di riferimenti si dividono fra ricercatori secondo le regole del progetto; il coordinatore
controlla copertura e qualità, non sostituisce le schede con il solo riepilogo.

## 3. Mettere a fattor comune senza perdere differenze

Applica `confronto.md`. Confronta le caratteristiche sulla stessa unità (elemento, compito, gesto, stato e
dispositivo), esplicitando quando contesti diversi impediscono il confronto. Produci:

- caratteristiche identiche in tutti i siti del campione, con prove e valori;
- meccanismi condivisi con realizzazioni differenti, conservando tutte le varianti;
- peculiarità di ciascun sito, anche presenti in un solo riferimento;
- assenze verificate e osservazioni mancanti, distinte e con il motivo.

Poi riunisci i valori misurati nella base estetica (`base-estetica.mjs`, `confronto.md`): colori, caratteri, forme e
tempi con la fonte di ciascuno, e la visione del proprietario a parte.

Non promuovere un tratto a comune se una fonte non è osservata. Non scartare una peculiarità perché rara, né
confondere ricorrenza con efficacia o motivo del premio. Lo storico si consulta dopo le schede indipendenti:
aggiunge un confronto temporale, non sceglie lo stile e non sostituisce la matrice del progetto.

## 4. Derivare le scelte

Prima delle decisioni scrivi il criterio di ambizione di `direzione.md`: che cosa questo prodotto fa o mostra che
nessun riferimento o concorrente mostra, per chi e dove compare. La sola distanza dai concorrenti non lo sostituisce.
I requisiti funzionali (movimento ridotto, senza JavaScript, tastiera, testo grande…) sono obblighi di ripiego,
mai ragioni per escludere una peculiarità. Dove le evidenze non bastano all'ambizione, una scelta progettuale
dichiarata è legittima: la variante osservata più prudente non è la scelta di riserva.

I tratti comuni del genere sono la base e si adottano in modo che si riconoscano. Ogni peculiarità è candidata e
riceve una decisione dopo essere stata provata resa: resta se rafforza l'insieme, e «provata, indebolisce l'insieme»,
con la prova, è un motivo valido. Ogni decisione è tracciabile: destinazione (regola, token, componente,
composizione, effetto, variante o superficie), persona e compito, fonte e osservazione, eventuale adattamento,
verifica. Da un riferimento si prende un tratto alla volta, non l'intero sito.

Se due peculiarità sono incompatibili nello stesso contesto, esplicita il conflitto: confronta alternative
o distribuiscile in varianti pertinenti. Non fonderle in una media. Una caratteristica non pertinente resta
nella matrice con ragione dell'esclusione, mai scompare dal riepilogo. La rarità non è una ragione per escluderla.

L'aspetto si decide guardando (`direzione.md` §2 e §5): una direzione sui contenuti reali, resa come primo schermo
vero, in movimento, con il prodotto al lavoro, costruita sulla base estetica e sulla visione del proprietario, con il
suo catalogo vivo. Ogni colore, carattere e tempo viene dalla base, dalla visione o da una scelta dichiarata
(`controlla-valori.mjs`). Chi non l'ha resa la giudica a coppie con i riferimenti più forti (`giudizio.md`); il
proprietario guarda la direzione e il suo sistema, e la approva, chiede correzioni o la respinge. Più direzioni, al
massimo tre, solo se le chiede o dopo una direzione respinta; un'unione di due direzioni passa prima da un abbozzo. Un sistema esistente con decisioni autorizzate non riapre ciò che è già
deciso. Se l'utente chiede di decidere senza alternative, la scelta resta ricostruibile: insieme dei candidati ed
eliminazione che lascia un solo valore (`direzione.md` §4).

Dopo la scelta registra criteri, regole e decisioni della direzione scelta in `direzione.json` e controllali con
`node <skill>/scripts/controlla-direzione.mjs direzione.json --confronto confronto.json`: ambizione con destinazioni,
esclusioni motivate da compito, vincolo o conflitto, ripieghi dei requisiti funzionali, copertura completa del
confronto, regole citate esistenti. Un controllo superato riguarda il metodo, non la qualità del risultato.

## 5. Costruire e documentare

Costruisci il sistema del progetto senza un modello estetico precompilato. Mantieni una fonte unica dei valori
e componenti riusabili; la forma concreta dei token e dell'implementazione dipende dalla piattaforma.
Componenti, composizioni, contenuti, media, icone e movimento si sviluppano insieme, in tutti gli stati pertinenti.
Il codice di un altro progetto non è il punto di partenza implicito.

Nella direzione approvata realizza prima un percorso completo, con contenuti, stati, movimento e recupero reali
(`direzione.md` §6). L'aspetto e il movimento della pagina intera li decide rendendoli il ruolo di direzione; il
ruolo di costruzione completa stati, errori, larghezze e prove senza ridisegnare; chi non ha reso né costruito la
giudica intera, accanto ai riferimenti; si corregge una volta e la si mostra al proprietario. Ciò che il proprietario
ha scelto resta il termine di confronto di ogni passo. Prima della sua approvazione non estendere le regole alle
altre superfici, non congelare i token e non lanciare la matrice completa delle prove: correggere una direzione su
un percorso costa poco, su un catalogo intero costa il lavoro di giorni. Token e componenti però esistono dal primo
schermo reso (`direzione.md` §2 e §6): ogni direzione è scritta sui suoi, la pagina intera è costruita sopra quelli
della direzione scelta e il catalogo cresce con lei. Si congela e si estende dopo l'approvazione; non si ricava il
sistema da una pagina finita. Le prestazioni sui dispositivi lenti si
curano dopo l'approvazione dell'aspetto, sul risultato approvato. Questa revisione anticipa, senza sostituirla, la
copertura visiva dell'intero risultato.

Segui `catalogo.md`: ogni elemento ha regola, fonte, prova viva, stati, varianti, movimento, comportamento sui
dispositivi e verifica. Le anteprime rappresentano compiti veri di ogni persona. Il catalogo usa il sistema
stesso e mostra anche la ricerca, il confronto completo e le decisioni.

## 6. Verificare e giudicare

Segui le combinazioni di `prove.md`: **tutte** le voci di `scripts/dispositivi.mjs` al 100% nei tre motori;
testo grande e zoom sulle tre misure previste. Includi gesti interrotti, riaperture, movimento ridotto,
tastiera, tocco dove disponibile, lingue e direzioni pertinenti, senza moltiplicare automaticamente ogni fattore.
Aggiungi le larghezze a cui la pagina cambia impaginazione (`soglie.mjs`): i difetti nascono lì e nel mezzo.
Il catalogo mostra le simulazioni vive di tutti i dispositivi, i numeri dai log e i limiti: nessuna sostituzione
con tre dimensioni rappresentative. Un caso non eseguibile resta visibile come non verificato, con motivo.

Guarda schermate e sequenze a grandezza utile. Tre passate: qualità e riconoscibilità con la scheda di
`giudizio.md`, composizione, contenuti. La revisione visiva è una fase obbligatoria con copertura dichiarata:
ogni stato richiesto almeno una volta nei motori su cui il prodotto gira davvero, a gruppi abbastanza piccoli da
restare sotto i limiti di lettura delle immagini dell'host, con i risultati scritti su file mentre si procede.
Una matrice automatica senza fallimenti non dimostra composizione, gerarchia né il contrasto del testo reso:
per questo servono anche `contrasto-qa.mjs` e l'esame dei contenitori stretti (`prove.md`). Lo spazio libero,
le animazioni continue o una forma insolita non sono difetti di per sé: valuta compito, intenzione ed effetto
osservato. Cerca invece perdita di contenuto, ambiguità, ostacoli al compito e incoerenze rispetto alle scelte.
Prova i gesti, cerca ogni occorrenza dei difetti e verifica che le nuove prove falliscano sulle controprove.
Per più incarichi o cicli di correzione, `lavoro-incrementale.md` descrive piano dei casi, riuso e invalidazione:
si ripete il lavoro reso non valido dalle modifiche, conservando la verifica finale completa.

## 7. Consegnare e aggiornare

Mostra il catalogo e le anteprime funzionanti. Riferisci copertura, esiti, simulazioni e prove reali separatamente,
errori corretti e questioni irrisolte. La correzione approvata aggiorna il sistema di quel progetto e tutti i suoi
casi pertinenti. Nella skill entrano miglioramenti del metodo o degli strumenti, non preferenze estetiche,
marchi o repertori di soluzioni del progetto. Git e pubblicazione seguono le autorizzazioni della sessione.
