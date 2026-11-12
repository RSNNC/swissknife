# Dal progetto al sistema

Applica `esecuzione.md` per delegare le attività al ruolo nativo del tuo host. La raccolta delle fonti e la
visita/analisi visiva hanno ruoli distinti. Per i riferimenti usa il browser interattivo di `browser.md`.
Dalla prima attività tieni `STATO.md` nel progetto (`esecuzione.md`): fasi fatte, in corso e da fare, tempi e
consumi misurati, tempo perso e perché, stima di ciò che resta. L'utente deve poter vedere a che punto è il lavoro
senza chiederlo.

## 1. Ricostruire il progetto

Leggi regole e decisioni correnti; apri il prodotto e il codice dei percorsi. Compila `progetto.md` secondo
`references/progetto.md`: persone, compiti, superfici, funzionamento, vincoli e prove disponibili. Non inventare
funzioni per rendere più ricca un'anteprima. Un sistema esistente si estende rispettandone le decisioni autorizzate.

## 2. Selezionare e studiare i riferimenti

Usa i riferimenti indicati dall'utente e seleziona categorie Webby per settore, compito e competenza da studiare.
Verifica vincitori, edizione e tipo di premio nel catalogo ufficiale. Le categorie non si ereditano da altri progetti.
La numerosità dipende dalla copertura dei compiti; le lacune si dichiarano.

Segui `riferimenti.md`: visita un gesto alla volta, conserva foto e misure, completa una scheda per riferimento.
Non fermarti alla home o ai componenti più facili da riprodurre. Analizza l'esperienza, la composizione e il
linguaggio visivo insieme al funzionamento. Per ogni effetto e animazione applica `movimento.md`: il movimento
non è soltanto durata e curva, e non si ricostruisce da una schermata ferma.

Prodotti: schede individuali, percorso fotografato, inventari del movimento, evidenze grezze e lacune.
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

Non promuovere un tratto a comune se una fonte non è osservata. Non scartare una peculiarità perché rara, né
confondere ricorrenza con efficacia o motivo del premio. Lo storico si consulta dopo le schede indipendenti:
aggiunge un confronto temporale, non sceglie lo stile e non sostituisce la matrice del progetto.

## 4. Derivare le scelte

Prima delle decisioni scrivi il criterio di ambizione di `direzione.md`: che cosa questo prodotto fa o mostra che
nessun riferimento o concorrente mostra, per chi e dove compare. La sola distanza dai concorrenti non lo sostituisce.
I requisiti funzionali (movimento ridotto, senza JavaScript, tastiera, testo grande…) sono obblighi di ripiego,
mai ragioni per escludere una peculiarità. Dove le evidenze non bastano all'ambizione, una scelta progettuale
dichiarata è legittima: la variante osservata più prudente non è la scelta di riserva.

Ogni caratteristica comune e ogni peculiarità deve avere una destinazione tracciabile: regola, token,
componente, composizione, effetto, variante o superficie. Per ognuna registra persona e compito, fonte e
osservazione, trasferimento, eventuale adattamento, verifica. Non copiare automaticamente l'intero sito.

Se due peculiarità sono incompatibili nello stesso contesto, esplicita il conflitto: confronta alternative
o distribuiscile in varianti pertinenti. Non fonderle in una media. Una caratteristica non pertinente resta
nella matrice con ragione dell'esclusione, mai scompare dal riepilogo. La rarità non è una ragione per escluderla.

Quando restano scelte sostanziali aperte, confronta direzioni diverse sugli stessi contenuti e compiti reali:
struttura, densità, gerarchia, tipografia, immagini, colore, forme, movimento e tono. Cambiare la sola palette
non dimostra una direzione diversa. Valuta adeguatezza e riconoscibilità usando le evidenze del progetto.
Non introdurre alternative artificiali quando i vincoli e le decisioni autorizzate hanno già risolto la scelta.
Se l'utente chiede di decidere senza alternative, la scelta resta ricostruibile: insieme dei candidati ed
eliminazione che lascia un solo valore (`direzione.md` §4).

Registra criteri, regole e decisioni in `direzione.json` e controllali con
`node <skill>/scripts/controlla-direzione.mjs direzione.json --confronto confronto.json`: ambizione con destinazioni,
esclusioni motivate da compito, vincolo o conflitto, ripieghi dei requisiti funzionali, copertura completa del
confronto, regole citate esistenti. Un controllo superato riguarda il metodo, non la qualità del risultato.

## 5. Costruire e documentare

Costruisci il sistema del progetto senza un modello estetico precompilato. Mantieni una fonte unica dei valori
e componenti riusabili; la forma concreta dei token e dell'implementazione dipende dalla piattaforma.
Componenti, composizioni, contenuti, media, icone e movimento si sviluppano insieme, in tutti gli stati pertinenti.
Il codice di un altro progetto non è il punto di partenza implicito.

Dopo la direzione realizza un percorso completo con contenuti, stati, movimento e recupero reali: è il cancello
di `direzione.md` §5. Il ruolo visivo lo rivede per qualità e riconoscibilità, non solo per i difetti misurabili;
poi lo mostri all'utente e attendi l'approvazione della direzione. Prima di quell'approvazione non estendere le
regole alle altre superfici, non congelare i token e non lanciare la matrice completa delle prove: correggere
una direzione su un percorso costa poco, su un catalogo intero costa il lavoro di giorni. Questa revisione
anticipa, senza sostituirla, la copertura visiva dell'intero risultato.

Segui `catalogo.md`: ogni elemento ha regola, fonte, prova viva, stati, varianti, movimento, comportamento sui
dispositivi e verifica. Le anteprime rappresentano compiti veri di ogni persona. Il catalogo usa il sistema
stesso e mostra anche la ricerca, il confronto completo e le decisioni.

## 6. Verificare e giudicare

Segui le combinazioni di `prove.md`: **tutte** le voci di `scripts/dispositivi.mjs` al 100% nei tre motori;
testo grande e zoom sulle tre misure previste. Includi gesti interrotti, riaperture, movimento ridotto,
tastiera, tocco dove disponibile, lingue e direzioni pertinenti, senza moltiplicare automaticamente ogni fattore.
Il catalogo mostra le simulazioni vive di tutti i dispositivi, i numeri dai log e i limiti: nessuna sostituzione
con tre dimensioni rappresentative. Un caso non eseguibile resta visibile come non verificato, con motivo.

Guarda schermate e sequenze a grandezza utile. Tre passate: qualità e riconoscibilità con le domande di
`direzione.md` §5, composizione, contenuti. La revisione visiva è una fase obbligatoria con copertura dichiarata:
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
