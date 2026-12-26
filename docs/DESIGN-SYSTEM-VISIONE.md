# Design system: visione e priorità, decisione del 13 novembre 2026

Il proprietario ha rimesso per iscritto come deve funzionare `design-system-generator`, dopo aver bocciato a vista
i risultati della 0.45.0 su due progetti reali e le quattro versioni di una prova alla cieca sulla stessa pagina
(tre varianti di metodo e di modello, più la pagina esistente): tutte ferme, nessuna convincente. Questa decisione
si aggiunge a quella del 7 novembre ([agnostico](DESIGN-SYSTEM-AGNOSTICO.md)), che resta valida dove non è
contraddetta qui.

## Come deve funzionare

1. Un modello guarda la tipologia del progetto per cui deve fare il design system e la capisce.
2. In base al progetto sceglie le categorie di vincitori dei Webby da analizzare e ne prende gli indirizzi.
3. Visita i siti e guarda come sono fatti su N caratteristiche: non solo come sono fatti tecnicamente, anche la
   sensazione, l'estetica e l'esperienza d'uso.
4. Decide come costruire prendendo tutte le caratteristiche comuni e ciascuna delle peculiarità. Esempio del
   proprietario: se tutte le app di un genere hanno due colori in comune, si usano anche qui, «perché ci sarà un
   motivo».
5. Su questa base costruisce il design system dell'applicazione, che vale per il sito e per l'interfaccia
   dell'applicativo se esistono entrambi; altrimenti per la superficie per cui la skill è stata lanciata.

## Priorità

- **WCAG: superato in parte il 26/12/2026.** Il proprietario ha deciso che le interfacce di backoffice, SaaS, ERP e le
  applicazioni (webapp, miniapp, app mobile) rispettano WCAG AA al 100%, ultima versione
  (`references/accessibilita.md`). Quanto segue resta valido solo per siti e materiali di comunicazione; per i video in
  motion graphics si deciderà dopo uno studio (#27).
- **Niente WCAG.** «Niente wcag perché il risultato deve prediligere l'estetica e la performance per watt.» Prima:
  «wcag aaa deve sparire totalmente dal design system. Non lo voglio più. Ma proprio mai.» WCAG non è un obiettivo,
  una soglia predefinita né una motivazione per escludere o attenuare, a nessun livello, nella skill, nelle regole
  del repository, negli incarichi e nelle revisioni.
- **Performance per watt.** La skill deve produrre la cosa più bella e accattivante possibile, ma funzionale dal
  punto di vista di UX e UI; **poi** lavorare perché ciò che ha costruito, così com'è, giri su qualunque macchina o
  dispositivo, anche il più datato, senza perdere nulla dell'effetto. L'ottimizzazione viene dopo l'idea e non la
  riduce.
- **Vivo.** Tutto ciò che la skill produce è «VIVO, armonioso ma anche pragmatico e mai fine a se stesso». Il
  movimento e la grafica in movimento fanno parte del risultato, non sono un'aggiunta.

## Che cosa supera

- La regola del repository «ogni interfaccia conforme a WCAG AAA» e il «test WCAG AAA» sulle modifiche di
  interfaccia: tolti da `CLAUDE.md`.
- Il minimo di contrasto predefinito di `contrasto-qa.mjs` (7:1 e 4,5:1): lo strumento non ha più una soglia sua.
  Confronta con i minimi che il progetto dichiara; senza, misura, riporta i valori e mostra i più bassi da guardare.
- L'ordine del metodo attuale, in cui i requisiti funzionali e i vincoli vengono prima dell'idea. Nella prova, una
  supposizione mai confermata dal proprietario («nessun movimento imposto») era diventata una regola della direzione
  e aveva escluso quasi tutto il movimento dei riferimenti.

I bisogni che un progetto dichiara per le sue persone restano dati di quel progetto e fanno parte della sua
esperienza d'uso: la skill non li impone e non li toglie.

## Decisioni del 13 novembre sui punti che erano aperti

Prese dal proprietario sulla proposta del nuovo metodo, dopo cinque ricerche sullo stato dell'arte (colore, giudizio
di estetica ed esperienza d'uso, prestazioni sui dispositivi lenti, metodo degli studi premiati, modelli per scopo).

- **Peculiarità.** Ognuna è candidata e riceve una decisione: resta se, provata resa dentro il design, rafforza
  l'insieme. «Provata, indebolisce l'insieme», con la prova, è una motivazione valida. Sostituisce «ogni peculiarità
  ha una destinazione» della decisione del 7 novembre; i tratti comuni restano la base e si adottano in modo che si
  riconoscano.
- **L'aspetto si decide guardando.** Tre direzioni rese in movimento, con il prodotto mostrato al lavoro; un agente
  diverso dall'autore le confronta a coppie con i riferimenti più forti; sceglie il proprietario
  (`references/direzione.md`, `references/giudizio.md`). Il giudizio di gusto non è più vietato.
- **Modelli per scopo**, per Claude Code e Codex: il modello più forte dove si decide l'idea e dove si giudica
  (Opus, Astra), quello economico con più ragionamento dove si visita e si costruisce (Sonnet, Terra e
  Sol). Fable resta escluso ([esecuzione](DESIGN-SYSTEM-ESECUZIONE.md)).
- **Colore.** Una base di colorimetria e di associazioni colore-emozione, senza cromoterapia né fototerapia (la
  prima non ha prove, la seconda non riguarda gli schermi), da costruire dopo la prova. Le convenzioni di un genere
  si misurano sui vincitori visitati, non su tabelle per settore.
- **Performance per watt.** Viene dopo l'approvazione dell'aspetto: si fissa il riferimento in video e fotogrammi, si
  ottimizza, si confronta sul profilo lento. Non si promette in anticipo «niente perso su qualunque dispositivo»:
  nessuna fonte lo documenta. Il metodo dice dove il riferimento non regge e lì decide il proprietario.

## Stato al 13 novembre 2026

Nel checkout, non rilasciato (la versione installata resta la 0.45.0):

- WCAG tolto da `CLAUDE.md`, da `contrasto-qa.mjs` e dalle sue controprove, da `references/prove.md`,
  `references/direzione.md`, `scripts/config.esempio.mjs` e dal progetto inventato `evals/catalogo-progetto-nuovo`.
- Ciò che serve alla prova dell'aspetto: `references/direzione.md` riscritto, `references/giudizio.md`,
  `scripts/sequenza.mjs` (fotogrammi per chi giudica, video per chi decide) e `scripts/affianca.mjs` (fogli a
  coppie) con le controprove, i ruoli `design-direction` e `design-judge` e il livello di ragionamento per ruolo in
  `routing.json`, negli agenti e nelle tabelle dei due host.

## Stato al 15 novembre 2026

La prova del nuovo metodo su un progetto vero ha superato il cancello: il proprietario ha scelto una delle tre
direzioni rese («questo sì che è un ottimo lavoro»), la pagina intera in quella direzione è stata resa, completata,
giudicata, corretta e mostrata, e ha chiesto un secondo giro di correzioni e di portare nella skill ciò che la prova
ha insegnato. Nel checkout, non rilasciato:

- **Il percorso** (`references/direzione.md` §6). Sotto il primo schermo la direzione resa era ferma: l'aspetto e il
  movimento della pagina intera li decide rendendoli il ruolo di direzione, il ruolo di costruzione completa senza
  ridisegnare, il giudice guarda la pagina intera e la riguarda dopo un giro di correzioni, poi decide il
  proprietario. Ruoli, attività (`path-look`, `path-build`) e tabelle dei due host seguono.
- **Ciò che il proprietario ha scelto è il termine di confronto.** Un difetto bloccante (la barra spostata di 235 px)
  era sfuggito perché chi costruiva confrontava con la copia del passo prima: `confronta-scelta.mjs`.
- **Le prove guardano ciò che vede la persona** e un comando non esce dall'ordine di Tab per un tempo
  (`references/presidi.md`); le larghezze di mezzo si provano tutte (`soglie.mjs`); l'esame dell'impaginazione vede
  un testo coperto da una scatola che non lo contiene (COPERTO). Sulla pagina della prova gli strumenti che la skill
  aveva già, e che gli incarichi non facevano usare, hanno trovato difetti che nessuno aveva visto.
- **Dal secondo giro di correzioni.** Uno stato aperto (una scheda, un menu, un errore) è una pagina della
  configurazione degli strumenti, e ciò che il gesto apre deve vedersi dove il gesto lo lascia: a riposo
  l'esame non vedeva una scheda finita sotto il bordo su uno schermo basso né uscita di lato a 320 px. Una
  differenza voluta rispetto alla scelta si dichiara dicendo quale: una posizione dichiarata copriva anche un
  colore cambiato per sbaglio. Il ritratto di un'altra interfaccia si dichiara, e resta da guardare.
- **Dal terzo giro di correzioni.** Ciò che un gesto apre si dichiara con la scena in cui si vede il suo effetto,
  non solo con il comando: una prova che guarda il comando passava mentre la bolla con le parole finiva sotto la
  barra. Con gli stati elencati così gli strumenti hanno trovato sette difetti che le prove sul comando non vedevano.
  Una scheda dipinta con una sfumatura è una scheda. Uno stato può non esistere a una misura, e lo dice. Un limite
  che la direzione ha deciso (sul telefono girato non ci sta tutto) si dichiara e resta a parte, così non nasconde
  un difetto nuovo. Il contrasto si misura su una pagina ferma: ciò che cambia fra la raccolta e le foto si rimisura.
  Un rosso che compare una volta su venti si riproduce in serie: era un difetto della pagina, non dello strumento.
- **La pagina per chi decide** la compone `cancello.mjs`; il riassunto del giudice ha una forma (`giudizio.md`).
- **Il sistema nasce con la direzione** (decisione del proprietario del 15/11): alla consegna della pagina intera
  il file del design system non esisteva, perché il metodo lo metteva dopo la pagina, e i valori stavano scritti a
  mano nel foglio di stile (125 colori, 28 grandezze di testo, 49 durate). Ora ogni direzione è scritta sui suoi
  token e componenti, la pagina è costruita sopra quelli della direzione scelta, il catalogo cresce con lei, e il
  giudice controlla che il sistema ci sia (`direzione.md` §2, §5, §6; `giudizio.md`; `SKILL.md` passi 5, 7 e 8).
  Resta il presidio del 13/11: è un modo di scrivere, non un sistema deciso prima dell'aspetto. **Non ancora
  provato sul campo**: nella prova le direzioni erano già rese; il sistema della pagina scelta si sta ricavando a
  posteriori, e la prossima prova dirà se scrivere sui token rallenta o appiattisce le direzioni.
- **Quanto costa un giro** (decisione del proprietario del 15/11): la pagina arriva al proprietario appena non
  resta nulla di bloccante o importante e i difetti minori gli arrivano come scelte; dopo una correzione si rifanno
  le prove che la riguardano e la matrice completa gira una volta sola; dopo il giro finale i file stanno fermi; un
  incarico in corso non si allarga e uno che non consegna si chiude su ciò che c'è (`direzione.md` §6).
- **Che cosa dice la pagina** (dal 15/11, dopo che al proprietario è mancata una parte a pagina finita): prima di
  rendere la pagina intera chi rende trascrive dal documento di progetto l'elenco di ciò che la pagina dice e di ciò
  che lascia fuori, con chi l'ha deciso; il giudice lo controlla sul documento, non sull'incarico; il proprietario
  lo vede insieme alla pagina. Gli incarichi rimandano al documento di progetto e non lo riassumono
  (`direzione.md` §6, `giudizio.md`, `esecuzione.md`).
- **Suono e video** (dal 15/11): i motori preparati dalla skill portano i decodificatori e `motori-test.mjs` lo
  controprova; dove non c'è un'uscita audio la finestra aperta a chi decide è muta, lo strumento lo dice, e una
  pagina che ha suono va fatta ascoltare prima di chiedere una scelta (`prove.md`, `direzione.md` §5).
- Il ciclo di `SKILL.md` e `metodo.md` segue il nuovo ordine; i bisogni che un progetto dichiara per le sue persone
  sono trattati come esperienza d'uso (`presidi.md`).

Da decidere con il proprietario: mostrare l'elenco dei contenuti dentro la pagina del cancello (oggi lo accompagna
chi coordina) e un server audio a vuoto per provare il suono vero in Firefox senza finestra.

Da fare: la fase delle prestazioni, da scrivere dopo averla provata sul risultato approvato (con l'attività
`accessibility-performance` di `routing.json`, da ridefinire lì); il controllo del cancello in
`controlla-direzione.mjs`, quando una prova arriverà a scrivere `direzione.json`; la base sul colore; i token per
l'applicazione; le valutazioni; la verifica dei ruoli su Codex; poi il rilascio, con autorizzazione.

## Decisioni del 20 novembre 2026: una direzione fatta bene, il sistema con la proposta, la visione

Prese dal proprietario dopo Haku, il primo progetto nuovo fatto da capo con il metodo del 13/11 («procedi e rilascia.
Il test verrà fatto dopo il rilascio per tutti così ho più feedback su cui lavorare»).

- **Una direzione, fatta bene, invece di tre.** «Vedo che la skill design fa sempre tre proposte e sono uno spreco di
  tempo e token.» Su Haku le tre direzioni sono costate circa 340 dollari ai prezzi delle API, un decimo del lavoro
  dei worker; il proprietario ne ha chiesto l'unione di due, e unione e rifacimenti, prima che gli piacesse, sono
  costati circa tre volte tanto. Il sito rifatto su un'idea sua precisa è passato al primo sguardo. Più direzioni, al
  massimo tre, solo se il proprietario le chiede o dopo una direzione respinta; un'unione passa prima da un abbozzo.
  Supera la tripla direzione del 13/11.
- **Il design system arriva con la proposta.** «Il risultato tende ad essere una proposta estetica (mockup) ma priva
  del suo design system in html che racchiude una proposta per tutti gli elementi […] come utente mi piacerebbe
  vedere anche quella oltre al mockup.» Il catalogo vivo nasce con la prima direzione e sta a ogni cancello accanto
  alla pagina; alla consegna copre tutte le superfici. Su Haku esisteva solo una pagina dei pezzi del prodotto,
  arrivata dopo una richiesta del proprietario, senza colori, scala, spazi, movimento con i comandi e sito.
- **La ricerca dà valori, non descrizioni.** «Se ricerche diverse producono lo stesso risultato, c'è un problema a
  monte.» Dal 13/11 le direzioni di progetti diversi sono uscite diverse, ma dove la ricerca lascia spazio il modello
  riempie con le sue abitudini (su Haku una direzione aveva le grazie e le etichette in monospazio; il sito pubblicato
  «grida AI slop»). Le visite misurano i valori (`pagina/valori.js`), il confronto li riunisce nella base estetica
  (`base-estetica.mjs`), e ogni colore, carattere e tempo della direzione viene dalla base, dalla visione o da una
  scelta dichiarata (`controlla-valori.mjs`).
- **La visione del proprietario, dopo la ricerca.** «La ricerca è unbiased rispetto all'idea dell'utente (perché
  scientifica) ma la realizzazione del mockup tiene in considerazione i suoi desiderata, solo dopo aver costruito la
  base degli elementi estetici con il metodo scientifico della ricerca sui webby.» Si chiede all'inizio
  (`visione.json`), sta fuori dagli incarichi di ricerca, visita e confronto, ed entra nella resa dell'aspetto; i
  conflitti fra visione e ricerca si scrivono e decide il proprietario. La base estetica è un inventario di valori
  misurati, non un sistema congelato prima dell'aspetto: il presidio del 13/11 resta.

## Decisione del 20 novembre 2026: il prodotto si prova come lo usa il proprietario

Dai riscontri sul campo della 0.52.0 (#83, #84). In un progetto, per due giorni, aspetto, interazioni e movimento del
prodotto sono stati guardati solo da fogli di fotogrammi presi senza finestra: 860 immagini lette, nessuna prova con
Chrome MCP. Il giudice ha promosso entrate, uscite e calendario; il proprietario, con il mouse, non vedeva l'uscita del
calendario né il passaggio di tema, e le foto si sfogliavano solo trascinando. L'uscita c'era (380 ms nel CSS, 240
visibili, il pannello tagliato senza dissolversi): nel foglio sembrava pulita, a velocità vera era un lampo. Il guaio
non era la finestra ma tre cose: il modello legge fotogrammi fermi, il tocco emulato al computer nasconde ciò che il
mouse non sa fare, e il primo a guardare il movimento a velocità vera era il proprietario.

- **Gesti veri con l'input del dispositivo**, in Chrome MCP sul Chrome della skill, su tutto ciò che il progetto
  produce; la configurazione del proprietario si prova per prima (`references/browser.md`, «Il prodotto»).
- **Misure di ciò che si vede** al posto del «sembra morbido»: `movimento-visibile.mjs` dà durata visibile, come cambia
  ciò che c'era, in quanto passa ogni punto, ritmo e una striscia sola per tratto, da mettere accanto agli stessi gesti
  misurati sui riferimenti e alla scelta del proprietario. Nessuna soglia (`references/movimento.md`).
- **Il giudice prova la pagina dal vivo** e non promuove un movimento senza misure: senza, la voce è «da guardare per il
  proprietario» (`references/giudizio.md`).
- **Il video a velocità vera al proprietario** prima di chiudere un movimento nuovo o corretto.
- **«Senza finestra» voleva dire «non sullo schermo del proprietario»** (`references/esecuzione.md`): la regola, letta
  come «nessuna finestra», aveva tolto Chrome MCP dal prodotto.
