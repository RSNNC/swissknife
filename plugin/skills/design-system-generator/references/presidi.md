# Requisiti e verifiche senza uno stile predefinito

Questi presidi riguardano correttezza, completezza e tracciabilità. Non stabiliscono una palette, una forma,
una composizione, una gerarchia tipografica o un comportamento animato da ripetere fra progetti.
Le scelte visive del progetto si documentano nel suo catalogo con fonte, campo di applicazione e verifica.

## Contenuti, struttura e comandi

- I contenuti, le funzioni e gli stati mostrati devono corrispondere al prodotto o essere dichiarati come esempi.
  Un prototipo non dimostra un invio, un salvataggio o una registrazione reale.
- Ogni comando deve funzionare come promette. Un elemento informativo non deve risultare indistinguibile dai
  comandi effettivi del progetto. `pulsanti-finti-qa.mjs` apprende dai pulsanti presenti: senza esempi dichiara
  il limite e richiede revisione visiva, senza inventare un aspetto standard.
- Collegamenti nel testo, focus, etichette e stati devono essere riconoscibili. Colore, posizione e forma
  si decidono nel progetto; non c'è un colore esclusivo del marchio o un'unica forma ammessa per le azioni.
- Navigazione, moduli, pannelli, spazi vuoti e densità si giudicano rispetto ai compiti. Non è prescritto un
  menu in una riga, un modulo in una finestra, un solo bordo allineato o un contenuto centrato e grande.
- Verifica errori, attese, vuoti, ripresa e ritorno. Non inventare tempi, percentuali o conferme.
- Una prova di stato guarda ciò che vede la persona, non il testo nel documento. Un messaggio di errore sta per
  intero nello schermo senza scorrere, vicino al comando che l'ha causato; la scena intorno non mostra un esito che
  non c'è stato; il fuoco non cade nel vuoto quando un comando sparisce. Una prova che legge soltanto il testo del
  messaggio passa anche quando il messaggio è fuori dallo schermo. Vale per tutto ciò che un gesto apre (una scheda,
  un menu) e per la scena in cui si vede il suo effetto: restano in vista insieme, lì dove il gesto li lascia, anche
  sugli schermi bassi e stretti. Una prova che misura solo il comando passa mentre la scena è coperta.
  `esame-impaginazione.mjs` lo guarda negli stati elencati con `inVista` (`prove.md` §3).
- Un comando resta raggiungibile per tutto il tempo: non esce dall'ordine di Tab mentre una scena gira per tornarci
  a scena finita. Lo deve trovare chi avanza piano (un interruttore, lo sguardo) e chi avanza in fretta: il giro di
  tastiera si prova a due ritmi, quello di una persona, più lento della più lunga entrata, e uno rapido. Il fuoco che
  entra in un tratto non ancora rivelato lo rivela.

## Testo, lingue e dispositivi

- Il testo deve poter crescere senza perdita di contenuto o sovrapposizioni. Usa unità e tecniche adatte alla
  piattaforma; verifica testo al 125, 150 e 200%, zoom e impostazioni di sistema supportate. Per il web valuta
  `text-scale` quando supportato. Le dimensioni non testate non si dichiarano coperte.
- Orari, quantità e unità devono rimanere comprensibili; prova testi lunghi e alfabeti serviti. Nessuna regola
  di non-interruzione deve far sparire contenuto su schermi stretti.
- La copertura è l'intero elenco di `scripts/dispositivi.mjs`, non soltanto le famiglie. Ogni voce compare nelle
  simulazioni vive del catalogo e nella matrice degli esiti, anche se bloccata. Conserva nomi, misure e note
  che distinguono dati noti e stime; non attribuire a una viewport le capacità dell'hardware reale.
- Le lingue e i caratteri sono quelli dichiarati dal progetto. Il cambio lingua mantiene la destinazione
  quando esiste; prova espansione dei testi e direzione di scrittura pertinente.

## Movimento ed effetti

- Analizza ogni effetto e animazione osservati seguendo `movimento.md`, prima di scegliere quelli del progetto.
  Non limitarti alle entrate o a una lista di tempi: conserva valori, fasi, composizione temporale e interruzioni.
- Verifica entrata, uscita, annullamento, riapertura, gesti ripetuti e navigazione durante il movimento. Il risultato
  deve restare coerente; non è imposto che ogni uscita inverta l'entrata o abbia una durata prestabilita.
- Rispetta le preferenze di movimento ridotto con una soluzione che conservi informazioni e controllo; prova
  la variante reale, senza dedurla dall'assenza di animazioni CSS.
- Le animazioni continue, gli effetti grafici, il 3D, le sfocature e il suono non sono vietati o obbligatori.
  La loro pertinenza, controllabilità e costo vanno osservati e motivati per il progetto.

## Sovrapposizioni e stato

- Chiudi e riapri pannelli e finestre: stato, focus, scroll e contenuto devono rispettare il contratto del progetto.
  La modalità deve essere comprensibile. Velo, filtri, copertura e forma non hanno valori predefiniti.
- Prova che un `filter`, `transform` o `contain` non sposti elementi `position: fixed` cambiandone il riferimento.
  Una finestra nel top layer e un pannello ordinario non si comportano allo stesso modo.
- Tendine native e personalizzate sono scelte del progetto. Se personalizzate, prova tastiera, scelta, chiusura,
  sincronizzazione e sovrapposizioni. Non vietare quelle native senza un vincolo esplicito.

## Sorgenti, prestazioni e bisogni delle persone

- Mantieni una fonte autorevole dei valori e componenti condivisi. I vincoli estetici espliciti sono configurabili,
  mai attivati dal nome di un progetto. Una pagina non deve ridefinire casualmente i componenti del sistema.
- Misura caricamento, risposta, lavoro a riposo e fluidità nel contesto dei dispositivi. Distingui costo del sito
  dal costo della registrazione. I budget vengono dai requisiti del progetto, non da numeri ereditati.
- Registra i bisogni che il progetto dichiara per le sue persone (chi non usa il mouse, chi ingrandisce il testo,
  chi riduce il movimento) e gli obblighi che dichiara di avere: sono dati del progetto e fanno parte della sua
  esperienza d'uso. Si verificano come uso: tastiera, fuoco che si vede, nomi dei comandi, movimento ridotto, testo
  grande. La skill non li impone, non li toglie e non li rimanda a una modalità separata; una norma non è un
  obiettivo né un motivo per escludere o attenuare (`direzione.md`).
- Prova Chromium, Firefox e WebKit. Una simulazione browser non certifica un'app nativa o un dispositivo reale.

## Trappole tecniche da verificare quando pertinenti

- Una nuova dichiarazione `transition` sostituisce la precedente: controlla le proprietà perse con
  `transizioni-qa.mjs`. Una regola responsive può perdere per specificità o ordine, anche con `:has()`.
- Reset CSS possono togliere centratura delle finestre e riconoscibilità dei link; verifica il CSS realmente servito.
- Prima di fotografare aspetta font e assestamento. Per testo grande e scene legate allo scroll fotografa
  schermata per schermata: una foto intera può alterare o perdere lo stato osservato.
- Prova anche la barra di scorrimento classica. Nei browser senza finestra può mancare.
- Uno spazio non separabile e la sillabazione possono interagire diversamente fra motori; verifica la resa reale,
  incluse coppie più lunghe della riga. In contenitori flessibili il testo deve conservare spazi e ordine.
- `RegExp.test()` con `g` conserva `lastIndex`: una verifica ripetuta può saltare casi.
- Non ricostruire gli asset mentre li stai verificando. Una copia di WebKit incompatibile con Playwright può
  restare ferma: verifica versione e attività, non aspettare indefinitamente.
- Per leggere un pixel scegli un punto interno certamente appartenente all'elemento, non un angolo arrotondato.
- Una segnalazione che compare una volta su venti non si scarta come capriccio dello strumento: si riproduce in
  serie, anche con più pagine aperte insieme, finché si sa da dove viene. Una misura presa mentre una transizione
  parte, o prima che arrivino i caratteri, cambia da un giro all'altro, ed è un difetto della pagina.
- Una misura confronta cose dello stesso momento. Se la pagina va avanti da sola fra una lettura e la foto, il
  valore è falso: controlla che ciò che hai letto stia ancora dov'era prima di credere al numero.

## Come aggiornare i presidi

Una correzione di stile resta nel progetto. Aggiungi qui soltanto un requisito di correttezza o un metodo di
verifica generalizzabile, senza brand, valori estetici o composizioni d'esempio. Un nuovo controllo eseguibile
si accompagna a un caso valido e a una controprova che deve fallire per il difetto previsto.
