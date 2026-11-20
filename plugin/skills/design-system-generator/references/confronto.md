# Caratteristiche comuni e peculiarità

Conserva due risultati insieme: l'intersezione delle caratteristiche identiche in **tutti** i riferimenti del
campione e l'unione completa di ciò che hai osservato in ciascuno, con varianti e peculiarità. L'intersezione può
essere vuota. Non si forza e non si sostituisce con la maggioranza, una mediana o una lista di tendenze.

## Unità e matrice

Una riga è una caratteristica confrontabile in un ambito esplicito: compito, elemento, gesto, stato, dispositivo.
Separare desktop/mobile o entrata/uscita evita di chiamare identiche cose diverse. Per ogni sito registra:

- `presente`: valore/realizzazione descritti e prove;
- `assente`: hai osservato quel contesto e verificato che il tratto non c'è, con prova;
- `non_osservato`: contesto non percorso, sito bloccato, dato non misurabile o non pertinente; motivo esplicito.

Una riga mancante è non osservata, mai assente. Ogni confronto conserva il campione completo e i denominatori.
Se scegli un sottogruppo per categoria, compito o tipo di premio, chiamalo tale: non estendere la conclusione a
ogni vincitore. Un meccanismo condiviso con valori diversi resta un meccanismo con varianti, non un'identità visiva.

## Formato eseguibile

`scripts/confronta-riferimenti.mjs ricerca.json confronto.json` accetta un oggetto con `riferimenti`, ciascuno
con `id` univoco, metadati di fonte (URL, categoria, anno, premio) e `osservazioni`. Ogni osservazione contiene
`caratteristica`, `ambito`, `stato`, `evidenze` (lista di file/URL con eventuali tempi), `valore` se presente e
`motivo` se non osservata. Altri dettagli vengono conservati. Non mettere nei valori i nomi del sito o i percorsi
alle prove: questi stanno nei metadati, per non creare differenze artificiali.

`valore` è un dato JSON: testo, numero, elenco ordinato o oggetto di parametri. Contiene soltanto parametri misurati
o categorie: i parametri non misurati vanno per nome in `non_misurati` (mai `null` dentro il valore), la descrizione
a parole in `descrizione`. Un'assenza è `stato: "assente"` con la sua prova, non un valore come «nessuno». Non
assegnare un valore a un parametro non misurato per ottenere uguaglianza. Confronta separatamente le caratteristiche
note. L'uguaglianza è esatta (ordine delle chiavi degli oggetti escluso); unità e definizioni si normalizzano prima
con una regola scritta, senza arrotondare o eliminare particolari per farli coincidere.

```json
{"caratteristica": "apertura del pannello", "ambito": "menu telefono", "stato": "presente",
 "valore": {"durata_ms": 320, "direzione": "dal basso"}, "non_misurati": ["curva"],
 "descrizione": "il pannello sale e la lista entra dopo, una riga alla volta", "evidenze": ["foto/014-clic.jpg"]}
```

Chi compila le osservazioni le controlla prima di consegnare, con tutti gli errori e gli avvisi in un giro:
`node <skill>/scripts/confronta-riferimenti.mjs --controlla osservazioni.json` (uscita 2 con errori, 1 con avvisi
come assenze travestite o prosa nel valore). Così il confronto non richiede un passaggio di normalizzazione.

L'output conserva le schede originali e, per ogni riga, presenti/assenti/non osservati, varianti con i siti e le
prove, `comune_identica` soltanto con copertura completa e una variante, `meccanismo_comune` con copertura completa,
e le peculiarità singole. Con un solo riferimento non si dichiara una caratteristica comune fra siti.
Una peculiarità con fonti non osservate è «singolare fra le osservazioni disponibili», non unicità dimostrata.

## La base estetica

I colori, i caratteri, le forme dei pulsanti e il movimento misurati durante le visite (`browser.md`, «I valori si
misurano») si riuniscono in `base.json`, con la fonte di ogni valore e in quanti riferimenti compare:

```bash
node <skill>/scripts/base-estetica.mjs <cartella dei riferimenti> --visione visione.json --uscita base.json
```

Due colori a meno di 0,035 in OKLab sono lo stesso colore. La visione del proprietario (`progetto.md`) entra nella
base a parte, sotto `visione`, e non cambia i valori misurati. Chi rende la direzione prende da qui i suoi colori, i
suoi caratteri e i suoi tempi; `controlla-valori.mjs` verifica poi che ogni valore dei token venga dalla base, dalla
visione o da una scelta dichiarata (`direzione.md` §3). Senza questo passaggio la ricerca resta descrizione, e dove
lascia spazio chi rende riempie con le abitudini del modello (`giudizio.md`, parte E): il 19/11/2026 una direzione
aveva un carattere con le grazie e le etichette in monospazio, e il sito pubblicato «gridava AI slop» a detta del
proprietario. Un riferimento senza misure si dichiara e resta fuori dalla base. Le prove esterne vanno nella stessa
direzione, con i loro limiti: le pagine generate da un modello senza riferimenti tendono a un aspetto molto
specifico, ed estrarre prima gli attributi da pagine vere ne aumenta molto la varietà (Triaridis e altri, «Mine,
Sample, Render», 2026); dare i valori in forma strutturata rende il risultato più fedele (Hsieh e Wang, 2026, su un
caso solo). La guida frontend di OpenAI chiede di partire da palette e caratteri fissati e di controllare i colori del
CSS prima di consegnare.

## Dal confronto al sistema

Compila per ogni caratteristica comune e per ogni variante/peculiarità una riga di trasferimento:

**fonti e caratteristiche → persona/compito → destinazione nel sistema → adattamento e valori → prova viva → verifica**.

La destinazione può essere un token, un componente, una composizione, un contenuto, un effetto, un'animazione o
una variante per una superficie specifica. Conserva la peculiarità che dà senso alla soluzione, non soltanto
il suo nome generico. Due effetti diversi non diventano uno solo perché entrambi muovono un'immagine.

Le incompatibilità si esplicitano e si confrontano sul progetto; le esclusioni richiedono un motivo legato a
compito, vincolo o conflitto, mai alla scarsa frequenza. Un requisito funzionale (movimento ridotto, senza
JavaScript, tastiera, testo grande…) non esclude: chiede un ripiego che conservi informazione e controllo.
Una caratteristica senza destinazione o motivo è una lacuna da risolvere, non un dettaglio che può sparire.
Formato delle decisioni, criterio di ambizione e controllo eseguibile sono in `direzione.md`. Tutta la matrice e i collegamenti sono accessibili dal catalogo.
Schede, confronto e catalogo leggono le stesse osservazioni e decisioni tramite identificatori e collegamenti:
non mantenere copie manuali concorrenti. Le viste conservano contesto, dettagli, peculiarità e prove originali.

La frequenza descrive il campione. Non dimostra efficacia, qualità o ragione della vittoria. Le motivazioni
ufficiali disponibili, le osservazioni e il giudizio progettuale restano campi distinti.
