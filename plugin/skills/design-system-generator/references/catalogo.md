# Il catalogo completo e vivo

**Il catalogo arriva con la proposta** (decisione del proprietario del 20/11/2026: «come utente mi piacerebbe vedere
anche quella oltre al mockup»). Nasce con la prima direzione resa, dagli stessi token e componenti, e il proprietario
lo apre a ogni cancello accanto alla pagina (`cancello.mjs` non compone la pagina senza). Alla prima direzione copre
ciò che la proposta usa e la base del sistema: colori e materiali, caratteri e scala, spazi e forme, i componenti
visibili con tutti i loro stati, ogni movimento con il comando per rivederlo, e per ogni valore da dove viene
(riferimento della base, visione del proprietario o scelta dichiarata, da `controlla-valori.mjs`). Dopo
l'approvazione cresce fino a tutti gli ambiti qui sotto, per tutte le superfici del progetto (sito e applicazione,
se ci sono entrambi): un sistema che copre una superficie sola non è consegnato. Prima di questa decisione il catalogo
completo era rimandato a dopo l'approvazione, senza un passo che lo facesse partire, e su Haku non è mai arrivato.

Il catalogo mostra il design system del progetto usando i suoi token e componenti reali. Ogni elemento è
ispezionabile e interattivo nei suoi stati. La completezza riguarda contenuti, regole, comportamento, varianti,
ricerca e verifiche; non prescrive lo stile o l’impaginazione del catalogo. Le schede dei riferimenti, la matrice
e le decisioni si espongono dalla fonte condivisa, anche tramite collegamenti alle viste complete: non si
ricopiano a mano nel catalogo. Nessuna vista può nascondere osservazioni, peculiarità o lacune richieste.

## Contenuti da coprire

Ogni ambito compare oppure ha un motivo specifico di non applicabilità. Non imporre componenti che il prodotto
non usa soltanto per riempire una sezione. Non omettere quelli necessari al prodotto.

| Ambito | Contenuto verificabile |
|---|---|
| Identità e stato | Scopo del sistema, direzione scelta, vincoli, stato di adozione e superfici |
| Persone e percorsi | Compiti, livelli, registri e differenze pertinenti per ogni superficie |
| Anteprime | Schermate principali dei compiti reali di ogni persona, con contenuti rappresentativi |
| Colori e materiali | Valori, ruoli, combinazioni, stati, temi, effetti di superficie e motivazioni |
| Tipografia e parole | Caratteri, gerarchie, scale, alfabeti, tono, glossario, microtesti e crescita del testo |
| Spazi, forme e composizioni | Misure, proporzioni, griglie, densità, responsive, navigazione e strutture ricorrenti |
| Componenti base e di dominio | Ogni elemento necessario, con varianti, stati, comportamento e confini d'uso |
| Icone e immagini | Disegno e regole del progetto, inventario completo, immagini, illustrazioni e icone animate |
| Movimento ed effetti | Inventario del progetto derivato dalla ricerca, scheda dettagliata per ogni effetto, controlli vivi per riprodurlo e interromperlo |
| Interazioni | Mouse, tastiera, tocco, trascinamento e altri input pertinenti; esiti e recupero |
| Dati e media | Grafici, scale, legende, video, 3D, audio, vibrazione, controlli e alternative pertinenti |
| Accessibilità | Requisiti, focus, semantica, testo grande, movimento ridotto e verifiche |
| Prestazioni e canali | Budget verificati, degradazione, dipendenze e differenze fra piattaforme |
| Provenienza e decisioni | Schede dei riferimenti, motivazioni ufficiali disponibili, matrice completa, comuni e peculiarità con destinazione, alternative e decisioni |
| Token | Tabella generata dalla fonte unica, non mantenuta a mano |
| Prove | Simulazioni vive di tutti i dispositivi, risultati dai log, evidenze e limiti |

## Scheda di ogni elemento

Per ogni componente, composizione, effetto o regola documenta:

1. Nome comprensibile e identificatore nell'implementazione.
2. Regola concreta del progetto, campo d'uso e casi in cui non si usa.
3. Persona, compito, superficie e livello di esperienza.
4. Provenienza: osservazione del riferimento, caratteristica comune o peculiarità, vincolo dell'utente,
   oppure decisione progettuale dichiarata. Un premio non è la prova che ogni dettaglio del sito sia efficace.
5. Prova viva negli stati applicabili: riposo, hover, focus, pressione, selezione, indisponibile, errore, attesa,
   vuoto, successo, testo lungo, ingrandito e nelle lingue pertinenti.
6. Varianti e composizione con gli altri elementi; valori ricavati dai token.
7. Comportamento su ogni dispositivo dell'elenco, compresi orientamenti e pieghevoli aperti/chiusi.
8. Movimento: trigger, bersagli, proprietà e valori, keyframe, tempi, curve, coreografia, ripetizione,
   interruzione e variante ridotta, secondo `movimento.md`. Il comportamento statico è una scelta possibile.
9. Verifica, risultato corrente e lacune; collegamento alle prove e ai log.

## Movimento da vedere e provare

Mostra ogni effetto del sistema isolato e nel contesto reale. Permetti di riprodurre, fermare, invertire o
interrompere dove previsto, confrontare normale/ridotto e osservare le fasi. Riporta la fonte e le differenze
rispetto al riferimento. Il catalogo non deve limitarsi a una tabella delle durate, a curve disegnate o a
un video: questi aiutano a documentare, ma non sostituiscono l'effetto funzionante.

## Tutti i dispositivi, visibili nel catalogo

La fonte è `scripts/dispositivi.mjs`: oggi **15 voci**, ciascuna con nome, larghezza, altezza e note. Genera
l'inventario delle simulazioni da quell'elenco, senza ricopiarne una selezione manuale. Ogni composizione
principale deve essere raggiungibile in ogni viewport: cornici vive, non solo screenshot o sagome vuote.
Un selettore può evitare di caricare tutte le scene insieme, ma deve esporre l'intero elenco e il contenuto reale.

Mostra nomi, dimensioni, orientamento/piega quando definiti, stato verificato/non verificato e motivo delle
lacune. La matrice degli esiti incrocia tutte le voci con Chromium, Firefox e WebKit; i dati vengono dagli
ultimi log, non da numeri scritti a mano. I filtri usati in sviluppo non riducono la matrice di consegna.
Testo grande, zoom e movimento ridotto sono provabili nelle anteprime. Le misure stimate restano etichettate.
Dichiara cosa è simulato e cosa è stato provato su hardware reale, per ciascun canale.

## Quando è completo

- Tutti gli ambiti e gli elementi necessari hanno schede, stati e prove vive.
- Ogni caratteristica comune e ogni peculiarità ha una destinazione, oppure un'esclusione motivata nella matrice.
- L'inventario di effetti e animazioni include entrate, uscite, interruzioni, scene e varianti osservate; le lacune
  della ricerca e della misura sono esplicite. Le mediane non hanno sostituito i dettagli.
- Le anteprime coprono persone, compiti e superfici; tutte le 15 voci dell'elenco sono presenti nelle simulazioni.
- Token, componenti e catalogo usano la stessa fonte; i vincoli autorizzati sono rispettati.
- Ogni esito ha evidenza e data; un caso bloccato non è segnato come passato.
- Il catalogo è stato aperto e provato nei formati di consegna, incluse le sue simulazioni e i controlli motion.

## Più worker sullo stesso catalogo

Quando più incarichi costruiscono in parallelo, il catalogo scopre per convenzione le parti di ogni area (per esempio
tutti i file di scene e tutti i fogli di stile di una cartella): un'attività registra le sue pagine aggiungendo i
propri file, senza toccare il nucleo né i file di un'altra area. Ogni worker scrive solo nella sua area. Il server
locale lo avvia una volta chi coordina, su una porta fissa, e lo indica negli incarichi.

## Formato

Usa il formato richiesto dal progetto. Per un catalogo web, servilo in locale e verifica anche l'apertura dal
disco se prevista: i moduli e le richieste di rete da `file://` possono lasciare vuote le anteprime. Prepara
asset e bundle adatti al formato scelto e prova l'artefatto finale, non soltanto il server di sviluppo.
Il catalogo usa il design system del prodotto, senza un modello visivo imposto dalla skill.
