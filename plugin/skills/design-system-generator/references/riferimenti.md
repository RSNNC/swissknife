# Per chi si progetta, e da chi si impara

Prima di questo file, la scheda del progetto ([progetto.md](progetto.md)): cosa fa, come, perché. Le persone e i
riferimenti si scelgono a partire da lì, non dall'aspetto attuale del prodotto né da altri progetti.

## 1. Le persone, con i livelli

Un sistema che parla a tutti allo stesso modo non serve a nessuno: né a chi ha poca dimestichezza con il digitale, né
al responsabile della privacy, né all'investitore. Quindi, prima di disegnare:

**Le famiglie di persone.** Chi usa il prodotto e chi gli sta intorno: chi lo usa per lavoro, chi lo usa una volta, chi
decide e compra, chi controlla (privacy, legale, IT, acquisti), chi vende, chi guarda da fuori (investitori, stampa).

**Per ogni famiglia, i livelli**, costruiti dalle prove (documenti, codice, messaggi veri, decisioni), non inventati:
- chi è (mestiere, età, competenza digitale, lingua), da che dispositivo, con quanta fretta;
- quanto conosce già il prodotto (scopre, prova, usa ogni giorno, amministra);
- cosa vuole, cosa misura, cosa teme, con frasi vere quando ci sono;
- come gli si parla oggi, e cosa non funziona.
Le lacune si dichiarano («nessun dato su …»).

**Dove ci incontrano.** Ogni superficie (sito, vetrina, strumento di lavoro, documenti, messaggi, e-mail) con le
persone che la guardano e lo scopo.

**La stessa cosa detta a chi.** Una matrice: una riga per cosa da dire (che cosa fa il prodotto, chi decide, cosa
succede ai dati, quanto costa), una colonna per persona, con il modo di dirla (corto o lungo, tecnico o semplice,
subito o a richiesta, con quale prova).

**I registri.** Ricava dalla ricerca come cambiano linguaggio, densità, gerarchia e movimento fra le superfici.
Non prefissare il numero di registri, di voci tipografiche o di azioni. Collega ogni differenza a persone,
compiti ed evidenze. Un registro condiviso non richiede composizioni identiche.

**Ogni scelta di design dice per chi vale**: «vale per il candidato al primo CV, al telefono, per non avere paura di
sbagliare». Una scelta senza questa riga è un gusto.

## 2. Quali riferimenti: le categorie Webby e i vincitori

1. **Chiedi prima alla persona** i suoi riferimenti (siti, app, premi) e cosa di una versione precedente si
   avvicinava. Ogni riferimento indicato si usa, anche quello che non fa «wow».
2. **Apri il catalogo ufficiale** (`webbyawards.com`, schede di `winners.webbyawards.com`) e usa l'edizione conclusa
   più recente; i nomi delle categorie si leggono lì, non si inventano.
3. **Scegli le categorie dai compiti del progetto**, per tre vie insieme: il settore o il problema affine, il
   meccanismo affine (guidare un compito in pochi passi, confrontare dati, raccontare a chi non conosce il prodotto),
   la competenza da studiare (navigazione, interazione, movimento, visualizzazione dei dati). Uno strumento di lavoro
   impara da chi risolve un compito simile (le app), non dai siti vetrina. Scrivi per ogni categoria perché c'è e quale
   parte del sistema deve informare. Categorie e vincitori non si ereditano da altri progetti.
4. **Verifica ogni vincitore**: categoria, edizione, riconoscimento (Webby o scelta del pubblico; una nomination non è
   una vittoria) e il collegamento al prodotto premiato.
5. **Apri il prodotto**, non la scheda del premio o il sito dell'agenzia. Quanti riferimenti servono lo dice la
   copertura dei compiti, non un numero fisso; se una fonte non si può aprire, si dice e si cerca un altro vincitore per
   lo stesso meccanismo. Una fonte non aperta non è una fonte analizzata.

Le guide di piattaforma (Apple, Huawei, Tencent, Material) aiutano a capire o verificare un meccanismo; non
sostituiscono i vincitori.

## 3. I riferimenti: come si guardano

**Prima la scheda del premio** (se il riferimento è un vincitore): cosa dice la giuria, per cosa ha vinto; se la
scheda non lo dice, non si inventa.

**Poi il sito, come lo usa una persona.** Chi arriva lì e cosa vuole fare; poi farlo davvero: un gesto, si guarda la foto, si
decide il gesto dopo. Il percorso principale fino in fondo (fino al passo prima dell'invio: mai inviare moduli veri,
comprare, iscriversi o lasciare dati veri). Poi le strade laterali: menu, indietro, ricominciare, cosa succede se
sbagli, cosa c'è al passaggio del mouse, la versione da telefono.

**Lo strumento della visita è Chrome MCP sul Chrome della skill**, secondo `browser.md`: si osserva il sito reso
a ogni gesto. Il worker visivo del profilo in `esecuzione.md` conduce la visita; Luna/Haiku raccolgono fonti e
metadati dei premi.

**`scripts/passo.mjs` affianca le misure e le acquisizioni**, senza finestra e in una sessione sua: non sostituisce
la visita. Resta aperto fra un comando e l'altro, così il gesto dopo si decide guardando la foto di quello prima. Si prende un posto
(`prendi leggero|finestra <chi>`, che stampa il posto con il suo segno, es. `l3:9f2c1a7e`, da usare in ogni comando),
si avvia (`avvia desktop|mobile <cartella>`, con `--ridotto`, `--scuro`, `--colori-forzati`, `--carattere=200`,
`--zoom=200` per le varianti), poi `vai`, `clic`, `clic-testo`, `muovi` (il passaggio del mouse), `tieni`, `scorri`,
`trascina` (al telefono con il dito), `scrivi`, `tasto`, `indietro`, `valuta` (letture nella pagina); alla fine
`libera`, sempre. Le regole sulle risorse e sui posti sono in `browser.md`. Ogni comando salva la foto e stampa i comandi in vista con le coordinate della
foto, e **che cosa si è mosso** con quel gesto: durata, ritardo, curva, che cosa cambia e dove, le animazioni GSAP, ciò
che cambia a ogni fotogramma (salvato anche accanto alla foto). Con `--fotogrammi=8,80` fotografa la coreografia mentre
succede: si guarda fotogramma per fotogramma che cosa esce, che cosa entra, che cosa resta fermo. Il movimento
disegnato dentro un canvas (il 3D) non è nel DOM: lo dicono solo i fotogrammi.

**Se il sito ferma lo strumento** (una verifica anti-bot, «Just a moment…», «Verify you are human»), applica
`browser.md`: registra l'esito sul Chrome della skill. Un blocco persistente resta una lacuna;
non dichiarare una visita riuscita o assenza di caratteristiche. Lo stesso vale per chi raccoglie le fonti
come testo: una pagina bloccata o disegnata da JavaScript non è una pagina senza contenuto.

**I siti in 3D** (WebGL), su una macchina senza scheda grafica, girano nel Chrome della skill con la grafica in
software, lentamente: il movimento in scena si dichiara come non osservato o stimato. Al massimo due insieme sulla
stessa macchina.

**Le app** si percorrono quando si può; altrimenti dalle schermate ufficiali dello store
(`itunes.apple.com/lookup?id=…` → `screenshotUrls`), dalla scheda del premio, dall'eventuale video: si ricostruisce il
percorso schermata per schermata, dicendo che viene dalle schermate e non è una prova interattiva.

**Si scrive solo ciò che sta in una foto salvata** (o in una sequenza, o in una misura). Si distingue sempre ciò che
si è visto, ciò che si è misurato, ciò che si è letto e ciò che si deduce. Ciò che non si è visto va in un elenco a
parte, con il motivo.

**Gli elenchi lunghi si dividono fra agenti del ruolo appropriato**, secondo `esecuzione.md`, ognuno con il suo
gruppo di riferimenti e queste istruzioni. Parallelizza le visite solo con sessioni browser isolate; altrimenti
procedi a turni. Chi coordina controlla schede e copertura.

### Cosa si scrive per ogni riferimento

1. **Scheda**: nome, categoria, indirizzo, strumento (Chrome MCP sul Chrome della skill, con schermo, audio e grafica come li stampa `chrome.mjs stato`; le misure con `passo.mjs`), computer o telefono, cosa non si è visto e perché.
2. **Premio**: anno, categoria e riconoscimento; motivazione ufficiale con fonte se pubblicata, altrimenti
   «motivazione individuale non disponibile». Criteri della categoria e interpretazione nostra restano distinti.
3. **Chi lo usa e per fare cosa.**
4. **Il percorso, passo per passo**: cosa vede, cosa fa, cosa succede dopo, con il rimando alla foto.
5. **Come guida la persona**: quante cose chiede per schermata, dov'è la scelta principale, come sa dove si trova e
   quanto manca, come torna indietro, come spiega (corto subito, lungo a richiesta?), che risposta dà a ogni azione,
   cosa succede se sbagli o se non c'è niente, quanto si aspetta.
6. **L'interfaccia al servizio del compito**: caratteri, colori, spazi, movimento, sempre legati a cosa fanno per la
   persona («il viola compare solo su ciò che puoi toccare»), non un elenco di stile.
7. **Cosa insegna**, persona per persona («chi deve … potrebbe …, come qui …»), e cosa **non** prendere e perché.
8. **Il pubblico, con i livelli**, e come il sito parla in modo diverso a ognuno.
9. **Esperienza e sensazioni**: i primi cinque secondi, il ritmo, chi ha il controllo, con che sensazione si esce, tre
   aggettivi, il tono dei testi; perché quella sensazione serve a quel pubblico; che effetto farebbe a chi non è il
   suo pubblico.
10. **La scheda degli elementi**, confrontabile: una riga per elemento osservato, senza un tetto che ne nasconda altri, con le colonne Famiglia ·
    Elemento (con parole semplici: cosa si vede e come si comporta, non il nome di un componente) · Dove e quando ·
    Cosa fa per la persona · Che sensazione dà · Foto.

11. **Cosa serve al sistema**: per ogni sezione del catalogo che il riferimento informa (`catalogo.md`), gli stati
    visti, le varianti, le misure e ciò che non si è potuto vedere. I colori, i caratteri, le forme e i tempi si
    misurano con `pagina/valori.js` in ogni stato che conta (`browser.md`) e restano in `valori/` nella cartella del
    riferimento: sono la base estetica (`confronto.md`).
12. **Immagini in movimento, 3D, video, suono**, se ci sono: a cosa servono nel percorso, chi li controlla, cosa
    succede se non si caricano. Un elenco di tecnologie non è questa analisi.

Le **famiglie** sono sempre queste parole, perché poi si contano su tutti i riferimenti: `struttura`, `navigazione`,
`forma`, `colore`, `tipografia`, `immagine`, `movimento`, `suono`, `testo`, `gesto`, `risposta`, `avanzamento`,
`dati`, `fiducia`, `aiuto`.

13. **Inventario del motion design e degli effetti**, secondo `movimento.md`: ogni effetto, trigger, scena,
    proprietà e valori, keyframe, tempi, curve, coreografia, interruzioni, varianti e prove visive.
14. **Copertura delle 21 dimensioni** di `storico/dimensioni.json`: per ciascuna osservazioni ed evidenze,
    assenza verificata o lacuna. Una voce della tassonomia non prova che sia stata analizzata.
15. **Peculiarità**: che cosa rende questo riferimento specifico, anche se nessun altro lo fa. Registra l'idea,
    la sua realizzazione e il contributo al compito o all'esperienza; non ridurre tutto al nome di un componente.

Prima di chiudere, controlla che ogni affermazione rimandi a un’evidenza e ogni parte non osservata sia dichiarata.
Le osservazioni confrontabili seguono il formato di `confronto.md` (parametri misurati in `valore`, non misurati in
`non_misurati`, prosa in `descrizione`, assenze come `assente`) e si controllano con
`node <skill>/scripts/confronta-riferimenti.mjs --controlla osservazioni.json` prima di consegnare.
File di misure, foto e osservazioni portano l'ID del riferimento nel campione: se un riferimento viene sostituito,
anche i suoi file prendono il nuovo ID.
Una stessa prova può documentare più dimensioni o elementi: collegala senza riacquisirla. Prima di tornare sul
sito identifica la lacuna precisa e controlla foto, sequenze e misure originali. Riapri quando non bastano;
uno stato, un gesto o un dispositivo diverso non diventano equivalenti perché mostrano lo stesso elemento.
Scheda, inventari e copertura sono viste collegate delle osservazioni originali, non trascrizioni indipendenti.

### Il confronto e il trasferimento

Segui `confronto.md`: matrice completa, caratteristiche identiche in tutti i riferimenti, meccanismi comuni
con varianti e peculiarità di ciascun sito. Conserva ogni osservazione; la rarità non è un motivo per scartare.
Un tratto frequente non dimostra efficacia né spiega la vittoria. Le caratteristiche comuni e tutte le peculiarità
hanno una destinazione nel sistema, o un conflitto/esclusione esplicitamente motivati.

### Lo storico

Dopo le schede indipendenti confronta i risultati con `storico/MAPPA.md`. Lo storico descrive ricorrenze negli
anni, con copertura e limiti; non costituisce uno stile predefinito. Confronta categoria, compito e tipo di premio,
non soltanto percentuali aggregate. Non chiamare «comune a tutti» ciò che è soltanto sopra una soglia statistica.
Per aggiornare un'edizione segui `storico/LEGGIMI.md`; mantieni osservazioni e peculiarità fuori dalla sola
classifica di frequenza, senza riscrivere vecchi dati come se fossero stati raccolti con strumenti nuovi.

## 4. Motion design: misure e analisi

Leggi `movimento.md`. `misura-movimento.mjs` raccoglie una ricognizione uniforme (arrivo, scorrimento, hover),
mentre `passo.mjs` serve a percorrere tutti i gesti rilevanti e fotografare le sequenze. Nessuno dei due certifica
da solo che tutti gli effetti siano stati attivati o che il movimento interno a canvas/3D sia stato misurato.

Salva dati grezzi, keyframe e valori, configurazioni e sequenze visive; descrivi la funzione dell'effetto e la
coreografia. Separa misura esatta, stima dai fotogrammi e interpretazione. Le mediane aiutano a confrontare
solo gesti omogenei e non sostituiscono le singole animazioni, le varianti o i valori del sistema da progettare.
