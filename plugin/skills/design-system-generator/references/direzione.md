# La direzione: un'idea, una direzione resa con il suo sistema, la scelta del proprietario, il percorso

Una direzione decisa a parole produce un modello generico, con valori sicuri e nessun momento che resti in mente,
oppure un collage di tratti presi da siti diversi. L'aspetto si decide guardandolo: una direzione vera, in movimento,
accanto ai riferimenti, con il suo design system vivo, e la decisione è del proprietario. Prima viene la versione più
bella e viva possibile, purché funzioni per chi la usa; l'ottimizzazione per i dispositivi viene dopo l'approvazione e
non riduce l'idea.

**Una direzione, fatta bene** (decisione del proprietario del 20/11/2026). Le tre direzioni rese in parallelo (13/11)
costavano tempo e token e non lo portavano più vicino a ciò che voleva: su Haku ha chiesto di unirne due, e l'unione
con i rifacimenti che ne sono seguiti, prima che gli piacesse, è costata circa tre volte le tre direzioni; il sito
rifatto su un'idea sua precisa è passato al primo sguardo. Ciò che le tre direzioni dovevano dare, cioè non ricadere sulle abitudini del modello e
avvicinarsi al gusto del proprietario, lo danno ora la base estetica misurata nei riferimenti (`confronto.md`) e la sua
visione, chiesta all'inizio e tenuta fuori dalla ricerca (`progetto.md`). Più direzioni si rendono soltanto se il
proprietario le chiede, o dopo che ha respinto la prima.

## 1. L'idea e l'ambizione

Prima di ogni direzione scrivi almeno un criterio di ambizione **positivo**. Per ognuno:

- **che cosa** il prodotto fa o mostra che nessuno dei riferimenti e dei concorrenti mostra, ricavato da ciò che il
  prodotto fa davvero (`progetto.md`), non da un aggettivo;
- **per chi** conta, cioè le persone e i livelli di `riferimenti.md`;
- **dove** compare: superficie, schermata, momento del percorso;
- **come si riconosce**: che cosa noterebbe e ricorderebbe una persona dopo averlo usato.

La distanza dai concorrenti (colore, carattere, forma diversi) è necessaria ma non basta: un valore qualunque la
soddisfa. Se l'utente ha delegato le scelte, completare i criteri spetta a chi coordina: la delega non abbassa
l'obiettivo.

**Il prodotto si mostra al lavoro.** Dove una pagina presenta un prodotto, lo fa vedere mentre fa ciò che fa: una
dimostrazione viva, l'interfaccia vera in movimento, un video. Una ricostruzione è ammessa se è fedele a ciò che il
prodotto fa oggi e lo dice.

**Una supposizione non diventa una regola.** Ciò che `progetto.md` segna come supposizione di chi scrive non può
vietare, escludere o attenuare nulla finché il proprietario non la conferma. Prima della direzione chi coordina gli
porta, in una volta sola, le supposizioni da cui dipende una scelta.

## 2. Tratti comuni, peculiarità e la direzione resa

- **I tratti comuni sono la base.** Ciò che i riferimenti dello stesso genere hanno in comune si adotta in modo che
  si riconosca nel risultato messo accanto alle fonti. Un tratto «adattato» fino a non vedersi più non è adottato.
- **Ogni peculiarità è candidata.** Riceve una decisione dopo essere stata provata resa dentro una direzione: resta
  se rafforza l'insieme. «Provata, indebolisce l'insieme», con la foto o la sequenza della prova, è una motivazione
  valida. Frequenza e rarità non sono motivi (`confronto.md`).
- **Un tratto passa fra superfici dello stesso tipo.** Ciò che funziona in un sito di presentazione non vale da solo
  per l'interfaccia di un'applicazione, e viceversa: si prende da una superficie dello stesso tipo o si prova reso.
- **Una peculiarità è un tratto, non un'identità.** Da un riferimento si prende un tratto alla volta. Composizione,
  colori e forme dello stesso sito, presi insieme, sono una copia, anche se ricolorata: una direzione «come» un
  riferimento non è una direzione. La composizione nasce dall'idea e dai tratti comuni del genere.

Prepara **una direzione**. Ha un'idea sola, detta in una frase, da cui discende il resto. Parte dai tratti comuni e
dalla base estetica (`base.json`), prende le peculiarità che servono all'idea e tiene conto della visione del
proprietario (`visione.json`): la ricerca dà i materiali, la visione dice che cosa farne. Dove la visione chiede
qualcosa che la ricerca non ha, o il contrario, lo scrive nelle note e lo porta al proprietario con la direzione.
**Prima di rendere, tre abbozzi interni.** Chi rende esplora da sé almeno tre possibilità dell'idea sulla stessa base:
un fotogramma fermo del primo schermo ciascuna, alla misura del computer, in poco tempo. Le mette accanto ai
riferimenti più forti, sceglie la più forte e scrive perché; gli abbozzi restano nelle sue note e non vanno al
proprietario. Esplorare in parallelo dà risultati migliori che inseguire la prima idea (Dow e altri, Stanford, 2012, su
prototipi in parallelo), e gli studi che presentano una proposta sola la scelgono fra molti abbozzi interni: si
risparmia la resa intera di tre direzioni, non la ricerca della migliore.
Se il proprietario ha chiesto più direzioni, al massimo tre: ognuna con la sua idea e un sottoinsieme diverso di
peculiarità, diverse in almeno quattro fra tipografia, colore, composizione, linguaggio grafico e immagini,
movimento, modo di mostrare il prodotto; tre palette sulla stessa pagina non sono tre direzioni.

La direzione si **rende**, non si descrive:

- il primo schermo vero, in HTML e CSS con i contenuti reali, alla misura del computer e a quella del telefono; e
  guardato anche su uno schermo basso (un portatile da 1366×768 lascia alla pagina circa 640 px), dove ciò che deve
  stare nel primo schermo resta intero e niente viene schiacciato o tagliato;
- **in movimento**: ciò che accade all'arrivo e almeno un gesto. Il linguaggio del movimento (che cosa si muove, in
  che ordine, con quali curve e durate) si decide insieme all'impaginazione, non dopo (`movimento.md`);
- con il prodotto mostrato al lavoro, dove la pagina lo presenta;
- **con una regola per gli schermi larghi**, scritta nelle note e guardata a 1920×1080 e a 2560×1440: che cosa cresce,
  quale colonna o contenuto compare, dove il contenuto si ferma e perché. Un `max-width` senza un motivo è un difetto;
  lo è anche togliere il limite e stirare le tabelle, che allontana il nome dall'importo. Il giudice confronta la pagina
  con questa regola (`giudizio.md`, parte F);
- **conforme a WCAG AA se la superficie è un'applicazione o uno strumento di lavoro** (`accessibilita.md`): colori, fuoco,
  aree da toccare e movimento nascono così, perché correggerli dopo cambia l'aspetto approvato. Siti e comunicazione no;
- con le prove: provata in Chrome MCP con l'input di ogni misura, l'arrivo e il gesto registrati nei due versi e
  misurati con `movimento-visibile.mjs` (`browser.md`, «Il prodotto»); `sequenza.mjs` dà le sequenze ripetibili e il
  video per chi decide;
- **scritta sul suo sistema fin dalla prima riga** (decisione del 15/11/2026). I valori della direzione (colori e
  materiali, caratteri e scala del testo, spazi, raggi, ombre, tempi e curve) stanno in un solo file dei token, con
  nomi per ruolo; i pezzi che tornano (un pulsante, una scheda, una bolla) hanno un nome e una regola sola. È un
  modo di scrivere, non un sistema deciso prima dell'aspetto: niente è congelato prima della scelta. Un valore che
  serve entra dal file dei token (`controlla-sorgenti.mjs`) e viene dalla base, dalla visione o da una scelta
  dichiarata (§3). Il sistema è ciò che il proprietario porta via: se nasce dopo, va ricavato da una pagina finita
  (15/11/2026: una pagina resa e completata con i valori nel foglio di stile aveva alla consegna 125 colori, 28
  grandezze di testo e 49 durate scritti a mano, e nessun file dei token);
- **con il suo catalogo vivo** (`catalogo.md`): una pagina HTML costruita con gli stessi token e componenti, dove il
  proprietario vede e tocca ogni elemento della proposta (colori e materiali, caratteri e scala, spazi e forme, ogni
  componente con i suoi stati, ogni movimento con il comando per rivederlo) e da dove viene ciascun valore. Arriva
  con la direzione, non dopo l'approvazione: il proprietario lo ha chiesto il 20/11/2026, dopo un progetto in cui
  aveva visto soltanto i mockup.

Chi rende una direzione la guarda accanto ai riferimenti prima di consegnarla e corregge ciò che stona.

**Unire due direzioni costa: prima un abbozzo.** Se il proprietario chiede di unire due direzioni o di innestare pezzi
dell'una nell'altra, prima della resa intera si fa un abbozzo dell'unione: il primo schermo fermo alle due misure e un
gesto, in un'ora al massimo, con le parti prese da ciascuna dette per nome, accanto alle due direzioni da cui nasce.
Lo guarda il proprietario; solo se gli piace si rende per intero. Così fanno gli studi che lo documentano: abbozzare
l'unione e decidere dopo averla vista, invece di rifiutarla o di renderla subito (Readymag, 2025). Su Haku (17/11/2026) l'innesto reso per intero è costato più delle tre direzioni insieme e
il proprietario l'ha giudicato «sufficiente, un 6 stiracchiato».

## 3. Fonti, invenzione e stile di default

Ogni valore viene dalla base estetica (misurato in un riferimento), dalla visione del proprietario, **oppure** da una
scelta progettuale dichiarata, legata a persona, compito o ambizione. Dove le evidenze non danno un valore che serve
l'ambizione, inventare è legittimo e atteso: si dichiara sulla riga del file dei token, con `/* scelta: … */` (perché,
per chi) o `/* sostituto: … */` (un carattere della base che non si può usare, e quale lo sostituisce). La variante
osservata più prudente non è una scelta di riserva automatica.

```bash
node <skill>/scripts/controlla-valori.mjs <file dei token> --base base.json
```

Il controllo legge colori, caratteri e tempi del file dei token: un colore è tracciato se è lo stesso di uno della base
o della visione, o una sua variante più chiara o più scura della stessa tinta; un carattere se è fra quelli misurati o
voluti. Uscita 1 se restano colori o caratteri senza fonte e senza dichiarazione: si prendono dalla base o si
dichiarano. Nomina anche i tratti dello stile di default (crema, terracotta, grazie, spaziatura fissa) perché il giudice
li guardi. Dice da dove vengono i valori, non se sono belli.

- **Un valore si sceglie guardandolo reso**, mai con una regola sulle misure: non il colore con la croma più alta,
  non la mediana delle dimensioni.
- **Colore.** La tinta viene dalle convenzioni dei vincitori dello stesso genere e dal progetto, quando ha già un
  colore suo (un'icona, un marchio); non dalla palette di un sito solo. Saturazione e luminosità si scelgono
  guardandole rese, perché pesano sull'effetto quanto la tinta. I calcoli si fanno in uno
  spazio percettivo (OKLCH).
- **Stile di default.** Chi genera un'interfaccia ricade su pochi stili fissi (`giudizio.md`, parte E). Un tratto di
  quell'elenco entra in una direzione soltanto se un vincitore dello stesso genere lo usa, e lo si dichiara.

## 4. Il formato e il controllo

`direzione.json` nel progetto raccoglie criteri, regole e decisioni **della direzione scelta**; si scrive dopo il
cancello del §5. Schede, confronto e catalogo lo leggono come fonte, senza copie concorrenti
(`lavoro-incrementale.md`).

```json
{
  "versione": 1,
  "concorrenti": ["R01"],
  "criteri": [{"id": "K1", "testo": "…"}],
  "regole": [{"id": "RG1", "testo": "…", "fonte": "…"}],
  "regole_proposte": [{"id": "RG2", "testo": "…", "fonte": "chi la propone e perché"}],
  "ambizione": [{"id": "A1", "cosa": "…", "persone": ["…"], "dove": "…", "come_si_riconosce": "…", "destinazioni": ["…"]}],
  "decisioni": [{
    "id": "D1", "esito": "trasferita | adattata | esclusa | progettuale",
    "fonti": [{"riferimento": "R03", "caratteristica": "…", "ambito": "…"}],
    "destinazione": "token, componente, composizione, effetto, variante o superficie",
    "persona": "…", "compito": "…", "motivo": "…", "adattamento": "…",
    "motivo_tipo": "compito | vincolo | conflitto (solo per le esclusioni)",
    "requisiti_funzionali": ["senza_js"], "ripiego": "…",
    "ambizione": ["A1"], "regole": ["RG1"], "identita": true, "distinzione": "…",
    "candidati": [{"valore": "…", "fonte": "…", "eliminato_da": "K1"}], "valore": "…",
    "prova": "…", "verifica": "…"
  }]
}
```

`fonti` usa gli stessi `caratteristica` e `ambito` delle osservazioni, così il controllo collega ogni decisione al
confronto. Una peculiarità provata resa e scartata è un'esclusione con `motivo_tipo` «conflitto» (con l'idea della
direzione) e in `prova` la foto o la sequenza della prova. `candidati` è facoltativo: quando l'utente chiede di
decidere senza alternative, l'insieme completo dei candidati con l'eliminazione che lascia un solo valore rende la
scelta ricostruibile.

```bash
node <skill>/scripts/controlla-direzione.mjs direzione.json --confronto confronto.json
```

Errori (uscita 2): manca un'ambizione positiva o non ha destinazioni; un'esclusione per requisito funzionale, per
frequenza o senza tipo di motivo; un requisito funzionale senza ripiego; fonti solo da concorrenti diretti senza
distinzione; regole citate inesistenti; candidati che non lasciano un solo valore; una caratteristica comune, una
variante o una peculiarità del confronto senza decisione. Da rivedere (uscita 1): motivi che sembrano appoggiarsi
alla frequenza, valori d'identità senza candidati, regole proposte non accolte, un concorrente diretto come fonte
principale dell'identità. Il controllo verifica il metodo, non la qualità visiva: quella la giudicano il §5 e il
proprietario.

Chi costruisce e trova una regola nuova la aggiunge a `regole_proposte` con la fonte, senza rinumerare le altre;
chi coordina la accoglie fra le `regole` o la respinge. Gli identificatori non si riusano.

## 5. Il cancello: il giudizio e la scelta del proprietario

1. **Il giudizio.** Un agente che non ha reso la direzione la confronta con i tre riferimenti più forti dello stesso
   tipo di superficie, con la scheda e il metodo a coppie di `giudizio.md`: un design guardato da solo viene giudicato
   più benevolmente che accanto ad altri (Tohidi e altri, CHI 2006), e i riferimenti accanto sono il termine di
   paragone che le altre direzioni non danno più; apre e prova il catalogo, e legge l'esito
   di `controlla-valori.mjs`. Scrive i problemi con la gravità e le prove. Chi ha reso la direzione corregge una volta
   i problemi bloccanti; il giudice riguarda i punti corretti. Con più direzioni controlla anche che siano rimaste
   diverse fra loro: una correzione suggerita a più autori nello stesso modo le fa convergere, a ognuno la sua.
2. **La decisione.** Mostra al proprietario la direzione: il video e la pagina viva, l'idea in una frase, **il suo
   design system** (il catalogo da aprire, i valori e da dove vengono), dove ha seguito la sua visione e dove la
   ricerca l'ha portata altrove, e il riassunto del giudizio, i problemi per primi. `cancello.mjs` compone questa
   pagina e non la compone senza il sistema; la serve; la apre
   sullo schermo soltanto chi coordina. **Se la pagina ha suono, il proprietario deve poterlo sentire prima di
   scegliere:** dove non c'è un'uscita audio (un container) la finestra aperta è muta e lo strumento lo dice; chi
   coordina lo dice al proprietario e gli dà un modo per ascoltare (l'indirizzo aperto nel suo browser), e i video
   registrati non hanno l'audio. Una scelta fatta senza sentire una pagina che parla è una scelta a metà.
   La approva, chiede correzioni o la respinge (con più direzioni ne sceglie una o le respinge tutte). Finché non ha
   approvato non si congelano token, non si estendono regole, non si lancia la matrice delle prove. Con
   l'approvazione, il file dei token e i componenti della direzione diventano la fonte del sistema: da lì in poi si
   aggiunge, non si riscrive. Chi coordina segna la cartella approvata `termine` e quelle respinte `superata` con
   `pulisci.mjs` (`esecuzione.md`, «Le prove che non servono più»).
3. **Se la respinge.** Si rifà il §2 a partire da ciò che ha detto; se lo chiede, con più direzioni. Dopo due giri
   respinti si propone il ripiego: partire dal riferimento più forte dello stesso tipo e adattarlo al progetto,
   dichiarandolo.
4. **Il percorso.** La direzione approvata diventa un percorso completo di una persona, giudicato e mostrato al
   proprietario con il suo sistema, prima di estendere il lavoro alle altre superfici: §6.

Si attende quando il proprietario può rispondere durante la sessione. Se ha delegato espressamente anche questa
scelta (non basta «decidi tu» sulle singole scelte), o se la sessione non ha un utente che possa rispondere, si
prosegue con la direzione resa (o con quella che il giudizio indica come più forte, se ce n'erano più d'una) e
`STATO.md` registra che la decisione non è del proprietario e perché. Una direzione respinta qui costa un primo
schermo e il suo catalogo, non un sistema intero.

Un aspetto curato rende tollerabili i difetti piccoli, non gli ostacoli al compito: la qualità visiva non compensa
un difetto d'uso. E un risultato corretto ma senza un momento che resti in mente non ha superato il cancello.

## 6. Il percorso: dalla direzione scelta alla pagina intera

Il proprietario ha scelto un primo schermo. Sotto, la pagina non è ancora decisa: una direzione resa lascia lì
soltanto l'inizio di ciò che segue, e chi lo completa senza deciderlo torna alle sezioni impilate e ferme dello stile
di default. Il percorso (contenuti reali, stati, errori e recupero, movimento e reazioni, su telefono e computer) è
quindi un lavoro in quattro tempi, con ruoli diversi (`esecuzione.md`), preceduto dall'elenco di ciò che la pagina
deve dire (punto 0).

**Ciò che è stato scelto resta fermo.** La cartella della direzione scelta non si modifica più: è il termine di
confronto di ogni passo successivo, e il lavoro continua su una copia. Nel primo schermo si correggono soltanto i
difetti già noti, dalle note di chi l'ha reso e dal giudizio; tutto il resto resta uguale o migliora, e un
peggioramento è un problema bloccante. `confronta-scelta.mjs` lo misura a ogni passo contro la scelta, non contro la
copia del passo prima, che può avere già il difetto; le differenze volute si dichiarano con il motivo.

**Rimettere in discussione un elemento approvato.** Che resti fermo non vuol dire che nessuno possa più dirne un difetto.
Se il giudice o chi costruisce trova che un elemento della direzione approvata costa più di quanto serve
(`giudizio.md`, F3) o chiede un secondo rattoppo, lo scrive come proposta: che cosa costa, con la foto e la misura, e
che cosa si farebbe al suo posto. La proposta va al proprietario; finché non decide l'elemento resta com'è, e il giro
non si ferma ad aspettarlo. Un incarico che scrive «questo resta» dice se l'ha scelto il proprietario, con le sue parole,
o se viene soltanto dalla direzione (23/12/2026: la colonna delle ore di una chat toglieva circa 80 px a ogni messaggio;
aveva già due rattoppi, gli incarichi ripetevano «resta», e l'ha vista il proprietario).

**Il sistema cresce con la pagina.** La pagina intera si rende e si completa sopra i token e i componenti della
direzione scelta. Un valore nuovo entra dal file dei token con il suo ruolo; un pezzo nuovo che torna diventa un
componente; il catalogo vivo cresce tratto per tratto e mostra ciò che la pagina usa, con stati e varianti
(`catalogo.md`). `controlla-sorgenti.mjs` è verde a ogni consegna, del ruolo di direzione come di quello di
costruzione. Al proprietario, con la pagina, arriva il suo sistema: file dei token, componenti e catalogo, dalla
stessa fonte. Dopo l'approvazione il sistema si estende ad altre pagine e superfici; non si ricava dalla pagina.

0. **Prima, che cosa dice la pagina.** Chi rende la pagina parte dal documento di progetto (`progetto.md`), non da un
   suo riassunto, e ne trascrive in un elenco (`CONTENUTI.md` nella cartella del percorso), una riga per voce: ogni
   funzione e ogni risultato per la persona, ciò che il prodotto non è, ogni cosa esclusa che il progetto vuole
   spiegata e non nascosta, lo stato vero. Accanto a ogni riga, il tratto della pagina in cui sta, con le parole;
   oppure «lasciata fuori», con chi l'ha deciso e perché. Una voce che il documento vuole spiegata non si lascia fuori
   da soli. Una voce su cui il documento è vecchio, incerto o in contrasto con il prodotto com'è oggi si chiede al
   proprietario prima di rendere: una pagina non inventa una funzione e non ne tace una. Tre precisazioni, dalla
   prima volta che il passo è stato fatto (su una pagina già costruita: 65 voci, 15 perse, 8 da chiedere):
   - *quale pagina*: il documento parla di tutto il sito. Ogni riga dice se riguarda questa pagina o un'altra; una
     voce di una pagina ancora da fare resta nell'elenco come «rimandata a» quella pagina, così non si perde quando
     la si farà;
   - *il prodotto di oggi* si guarda dove sta scritto che cosa fa (la sua presentazione, la storia dei cambiamenti)
     e, se si può, aprendolo: dove il documento è più vecchio del prodotto lo si scrive accanto alla riga;
   - *ciò che il proprietario ha deciso dopo* vale quanto il documento, se è scritto con la data e le sue parole
     dove chi lavora può leggerlo: chi coordina lo aggiunge al documento di progetto, non lo lascia negli incarichi
     (`esecuzione.md`). Partire dal documento non cancella quelle decisioni.
   L'elenco arriva al giudice con la pagina (`giudizio.md`, «La pagina intera») e al
   proprietario insieme alla pagina (punto 4): è il solo momento in cui può dire «qui manca una parte» prima che
   tutto sia costruito e provato (15/11/2026: una parte che il progetto voleva spiegata era diventata, nel riassunto
   di chi coordinava, un divieto di una riga; la pagina non ne parlava, tre sguardi del giudice non potevano
   accorgersene, e l'ha trovata il proprietario guardando la pagina finita).
1. **Il ruolo di direzione rende la pagina intera.** Decidere l'aspetto di ciò che sta sotto il primo schermo è
   lavoro di direzione. L'idea continua fino al piede: lo stesso mondo, lo stesso linguaggio di movimento, e in ogni
   tratto qualcosa che accade perché serve a capire, a provare o a decidere (`giudizio.md`, parte D). Ogni contenuto
   ha il suo posto dentro l'idea e nessuno è una scheda uguale alle altre messa in fila; fra un tratto e l'altro c'è
   un cambio di scena, non una fascia vuota. Prima si guarda che cosa fanno i riferimenti sotto il primo schermo,
   nelle loro sequenze di scorrimento, prendendo un tratto alla volta. Chi rende prova la pagina in Chrome MCP, registra
   e
   misura arrivo, scorrimento e gesti alle due misure (`movimento-visibile.mjs`; `sequenza.mjs` per le sequenze
   ripetibili), mette la pagina accanto agli scorrimenti dei tre riferimenti più forti e scrive
   il piano: per ogni tratto che cosa è dentro l'idea, che cosa si muove e a che scopo, la fonte o la motivazione; poi
   l'elenco di ciò che lascia da completare.
2. **Il ruolo di costruzione completa, senza ridisegnare.** Gli stati di ogni comando, gli errori e il recupero,
   senza JavaScript, la tastiera, il movimento ridotto, lo scorrimento veloce, il ritorno, la ricarica e la scheda in
   secondo piano, e tutte le larghezze: quelle dei dispositivi e quelle a cui la pagina cambia (`soglie.mjs`), con
   gli strumenti di `prove.md`. Ogni stato e ogni gesto che completa li prova in Chrome MCP con l'input del
   dispositivo, mouse e tastiera al computer e tocco al telefono (`browser.md`, «Il prodotto»). Nella configurazione
   degli strumenti elenca ogni stato che cambia l'impaginazione
   (una scheda, un menu, un errore aperti) con ciò che il gesto apre: a riposo gli strumenti non li vedono. Le
   differenze volute dalla scelta le dichiara una per una, dicendo quale e perché (`confronta-scelta.mjs`); ciò che
   a una misura la direzione ha deciso di non poter dare lo trascrive nei `limiti`, con il rimando alla decisione,
   così resta a parte dai difetti nuovi. Non
   cambia colori, caratteri, composizione, curve o durate; non toglie e non attenua movimento; non scrive valori
   fuori dal file dei token, e ciò che aggiunge (uno stato, un errore) lo porta nel catalogo. Un difetto d'aspetto
   che non è suo da decidere lo scrive, con la foto. Le prove guardano ciò che vede la persona (`presidi.md`) e
   girano tutte sugli stessi file finali, di cui si registrano le impronte.
3. **Il giudizio.** Chi non ha reso né costruito la pagina la giudica come al §5, ma intera (`giudizio.md`, «La
   pagina intera»): guarda prima di leggere le note, la mette accanto ai riferimenti anche sotto il primo schermo e
   fa da sé il percorso di una persona.
4. **Un giro di correzioni, poi il proprietario.** I problemi bloccanti e importanti si correggono una volta. Quelli
   d'aspetto e di movimento li corregge il ruolo di direzione, rendendoli; poi il ruolo di costruzione completa e
   rifà le prove che la correzione riguarda (`lavoro-incrementale.md`, «Correzioni e integrazione»): ciò che è
   stato toccato e i suoi usi, le larghezze di mezzo di quel tratto (una correzione guardata a due misure le
   rompe) e il confronto del primo schermo con la scelta. Il giudice riguarda ciò che è cambiato (`giudizio.md`,
   «Il secondo sguardo»). Poi si mostra al proprietario la pagina viva, con i video dello
   scorrimento, dell'arrivo e di un gesto e quelli di ogni movimento nuovo o corretto, con la misura accanto a quella
   del riferimento (un movimento si chiude solo dopo che lui l'ha visto a velocità vera), con il riassunto del giudice,
   i problemi rimasti per primi, con
   l'elenco di ciò che la pagina dice e di ciò che lascia fuori (punto 0), detto in chiaro, e con il suo sistema
   (file dei token, componenti, catalogo) (`cancello.mjs`). Se il proprietario chiede altre correzioni, si rifà lo stesso giro.

**Quanto costa un giro** (decisione del 15/11/2026, dopo un giro durato più di cinque ore per poche righe di stile,
con il proprietario in attesa):
- **La pagina arriva al proprietario appena non resta niente di bloccante o di importante.** I difetti minori gli
  arrivano come scelte, con la foto e con ciò che costerebbe correggerli: non si apre un altro giro per inseguirli
  se non lo chiede lui.
- **Le prove seguono la correzione.** Dopo una correzione si rifanno le prove che la riguardano; dove l'impatto non
  si sa dimostrare si allarga. La matrice completa dei dispositivi e dei motori gira una volta sola, sulla pagina
  che il proprietario ha visto, prima di estendere il sistema o di consegnare: non a ogni giro.
- **Dopo il giro finale i file stanno fermi.** Se chi costruisce deve toccarli ancora, rifà le prove per dipendenza
  e scrive nella consegna che cosa è provato sui file di prima e che cosa su quelli di adesso; non ricomincia.
- **Un incarico in corso non si allarga.** Chi coordina non aggiunge matrici o motori a un incarico già partito:
  ciò che manca diventa un incarico a parte, dopo la consegna, se serve ancora.
- **Un incarico che non consegna si chiude.** `sorveglia.mjs` lo segnala come INCARICO LUNGO (`esecuzione.md`, «Un
  incarico ha il tempo di un giro»). Se dopo il tempo di un giro normale non c'è una consegna, chi coordina
  guarda che cosa è su disco e fa chiudere su quello, con il non verificato scritto: non aspetta.

Finché il proprietario non ha approvato l'aspetto del percorso il lavoro non si estende alle altre superfici, e nulla
si toglie o si attenua per i dispositivi lenti: le prestazioni si curano dopo, sul risultato approvato.
