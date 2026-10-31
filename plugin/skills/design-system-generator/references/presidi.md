# I presidi

Ogni presidio è nato da una correzione vera, quasi sempre di Davide, sul design system progetto-a fra il 20 e il 25 ottobre
2026. Ognuno ha tre parti:

- **Principio**: ciò che vale in ogni progetto. È la parte da portare.
- **In progetto-a**: come l'ha risolto progetto-a, con le parole da cui è nato. È un esempio di soluzione riuscita, non un
  ordine: in un altro progetto la soluzione si sceglie per le sue persone e si scrive nel suo catalogo
  (`catalogo.md`). Il perché serve a riconoscere i casi nuovi che la regola non nomina.
- **Verifica**: come si controlla, con lo strumento quando c'è.

Accanto al titolo, una di due etichette:
- *(vale com'è)*: un fatto tecnico o percettivo che vale identico ovunque (come si comportano CSS, motori, ingrandimento);
- *(si decide nel progetto)*: il principio vale ovunque, la soluzione no. Il progetto la sceglie, la motiva e la
  scrive nel catalogo; la soluzione di progetto-a è un buon punto di partenza da confrontare, non un valore da copiare.

Se un progetto ha già deciso diversamente (un vetro traslucido, l'accessibilità come vincolo, un carattere suo), vale
la decisione del progetto: il presidio chiede solo che il principio sia rispettato con la sua soluzione.

## Indice

1. [Struttura e spazi](#1-struttura-e-spazi)
2. [Il testo, il testo grande e lo zoom](#2-il-testo-il-testo-grande-e-lo-zoom)
3. [Il movimento](#3-il-movimento)
4. [Ciò che si tocca](#4-ciò-che-si-tocca)
5. [Ciò che va sopra](#5-ciò-che-va-sopra)
6. [Colore, marchio, forme](#6-colore-marchio-forme)
7. [La verità dei contenuti](#7-la-verità-dei-contenuti)
8. [Compatibilità e leggerezza](#8-compatibilità-e-leggerezza)
9. [Come si costruisce il sistema](#9-come-si-costruisce-il-sistema)
10. [Come cresce questo file](#10-come-cresce-questo-file)

---

## 1. Struttura e spazi

### Ogni dispositivo ha il suo modo *(si decide nel progetto)*

**Principio.** Il telefono non è un computer piccolo e il tablet in verticale non è un computer stretto: ogni
famiglia di schermi ha la sua disposizione, pensata per come la si tiene e per cosa ci si fa, non la stessa
schiacciata. Il catalogo dice, per ogni composizione, com'è su ogni famiglia.

**In progetto-a.** Telefono: una cosa sopra l'altra, l'azione sotto il pollice. Tablet in verticale: una fascia larga in
alto, la figura accanto alla frase. Schermo largo: metà e metà, con la parte che spiega ferma. Pieghevole aperto e
telefono girato: due pagine uguali, la piega in mezzo. Schermo basso: solo l'essenziale. Schermo esterno di un
pieghevole (piccolo e quadrato): niente fascia, tutto più fitto. Le soglie sono token (`--telefono`, `--in-colonna`,
`--affiancato`, `--libro`, `--libro-aperto`, `--largo`, `--basso`, `--schermo-esterno`).
Davide, 22/10: «puoi migliorare ancora la gestione degli spazi andando a declinarla al meglio sui vari dispositivi».
Quattro giri sulla webapp (7, 8, «molto bene»).

**Verifica.** `dispositivi-qa.mjs` sui quindici dispositivi, e le foto guardate una per una.

### Ogni spazio ha un compito *(vale com'è)*

**Principio.** Lo spazio libero è di ciò che dice dove sei e cosa succede, o è un respiro voluto che si sa motivare.
Una colonna vuota per gran parte della pagina, un blocco più largo del resto o un pezzo secondario in un posto fisso
sono difetti. Un pezzo secondario diventa un pulsante che apre una finestra.

**In progetto-a.** Lo spazio lo prendono il volto dell'assistente con il conto, la figura del passo, le righe che
aspettano. Il bordo destro è uno solo: riquadri ed elenchi larghi come il testo della pagina.
Davide, 24/10, sulla pagina di stato: «speravo che nell'impaginazione ti accorgessi da solo che gli spazi sono usati in
maniera non ottimale. avere una colonna praticamente vuota occupata con "da te non funziona" e poi sotto niente è
esteticamente brutto». Il primo rimedio, la colonna ferma mentre scorri, lasciava il vuoto dov'era.
Ancora, 24/10 sera, sul trust: «nella pagina "documenti" l'impaginazione di "accesso ai documenti riservati" è
veramente pessima … strano vedere quella roba nella sezione documenti perché il design system dovrebbe indicare come
gestire quelle situazioni». La regola c'era ed era stata dimenticata: il modulo lungo stava accanto al breve «Ho già
l'accesso», con la colonna di destra vuota per tutta la pagina. Rimedio: i pulsanti sotto il titolo, i moduli nelle
finestre (sezione 5).

**Verifica.** Solo con gli occhi, sulle foto a grandezza vera: «c'è una zona vuota per gran parte della pagina?».
Anche nei casi piccoli: un tema che resta solo in fondo a due colonne (si bilanciano); una risposta corta con accanto
mezza pagina vuota (accanto ci va ciò che serve dopo); riquadri più larghi del testo. Le prove automatiche cercano ciò
che si rompe, non ciò che è sprecato.

### La testata sta in una riga dove ci sta *(si decide nel progetto)*

**Principio.** La testata di un sito ha marchio, menu e azione principale; le voci hanno nomi corti, il nome intero è
il titolo della pagina. Quando il menu non ci sta, va sotto e scorre, mai tagliato. La soglia dipende dalle parole
(e dalla lingua), non dalla larghezza di un dispositivo: si misura.

**In progetto-a.** `.testata-sito`: marchio, menu in mezzo, «Accedi»; `testataACapo()` di `base.mjs` misura le voci e
decide; in React lo script sta subito dopo la testata, così decide prima del primo disegno.
Davide, 24/10 sera: «Nell'header, il menu è in una riga sotto rispetto al logo progetto-a ed al pulsante area clienti,
quando secondo me con un po' d'astuzia potrebbe tranquillamente stare in mezzo a quei due elementi … (banalmente,
rinominando "area clienti" con "accedi" risparmi spazio, con "FAQ" al posto di "domande frequenti" anche)».
25/10: con le lingue di prova (parole più lunghe di un terzo) a 1440 il menu restava in una riga tagliata («FA…»).

**Verifica.** Le foto della testata a 1440, 1024, 768 e 390, anche con le voci allungate: in una riga dove ci sta,
sotto e scorrevole dove no, mai una voce tagliata senza che la riga scorra.

### Da un passo all'altro non salta niente *(vale com'è)*

**Principio.** Ciò che resta sta fermo e cambia sul posto; dove il contenuto cambia, l'altezza è fissa; esce ed entra
solo ciò che cambia, tutto insieme.

**In progetto-a.** Logo, tappe e testata fermi nel percorso a passi. Davide, 22/10: da un passo all'altro del primo
incontro il foglio sotto saltava.

**Verifica.** Foto con movimento ridotto prima e dopo, uguali pixel per pixel nelle parti che restano; misura a metà
del passaggio (`gesti-meta.mjs`).

### Accanto al lavoro, una cosa alla volta *(si decide nel progetto)*

**Principio.** Un pannello accanto al lavoro lascia al lavoro lo spazio che gli serve. Se i pannelli sono più d'uno,
uno è aperto e gli altri si riconoscono e si riaprono con un gesto.

**In progetto-a.** Quello che si chiude resta una striscia con colore e nome (`.alterna`, `.striscia`, `alterna()`); le
colonne cambiano solo larghezza. Nato perché la colonna della modifica era troppo stretta accanto all'assistente.

### La spiegazione sta al centro del suo spazio *(si decide nel progetto)*

**Principio.** Un testo che spiega una schermata occupa il suo spazio con decisione: centrato e grande, o con più
spazio, non appoggiato in un angolo di un riquadro vuoto.

**In progetto-a.** Davide, 22/10: «giustificale in centro … oppure prenditi ancora più spazio».

### La conversazione tiene in vista l'ultima domanda *(vale com'è)*

**Principio.** In una conversazione si vede l'inizio dell'ultima risposta, come nelle chat; quando lo spazio cambia
misura ci si torna da soli.

**In progetto-a.** `allUltima()` nel palco dell'assistente; provato sui quindici dispositivi.

### La descrizione accanto al nome dove c'è spazio, sotto dove non c'è *(vale com'è)*

**Principio.** Negli elenchi larghi nome e descrizione stanno sulla stessa riga, in colonne allineate fra le righe;
dove l'elenco è stretto (misurato sull'elenco, che con il testo grande si stringe) la descrizione va sotto. Se il
nome non ci sta accanto allo stato, lo stato va sotto il nome; il nome non si spezza.

**In progetto-a.** «Entrare con e-mail, Google, LinkedIn o Microsoft» su tre righe accanto all'etichetta;
«trust.progetto-a.com» spezzato a metà sul pieghevole chiuso.

### Titoli bilanciati, niente parole sole *(vale com'è)*

**Principio.** `text-wrap: balance` per i titoli, `pretty` per i paragrafi.

---

## 2. Il testo, il testo grande e lo zoom

Davide, 23/10: «testare e fare in modo che tutto sia "armonioso" oltre che leggibile anche in situazioni di
ingrandimento coatto e, se c'è una soluzione software in merito, applicare i presidi al design system». Non è una
regola di accessibilità: è il sistema che regge chi ingrandisce, senza cambiare per chi non lo fa. Vale in ogni
progetto, anche dove l'accessibilità formale è rimandata.

I tre modi in cui si ingrandisce: il testo del telefono o del sistema (Chrome 146+ lo passa alle pagine che hanno
`<meta name="text-scale" content="scale">`), il carattere del browser (crescono i rem), lo zoom della pagina (lo
schermo ha meno px CSS: un telefono da 360 px al 200% è largo 180). Nelle app native valgono le unità della
piattaforma (sp e dp su Android, Dynamic Type su iOS): il principio è lo stesso.

### Le regole del testo grande *(vale com'è)*

1. **Il testo e le soglie in rem.** Il testo ingrandito cambia la disposizione come uno schermo più piccolo: il tablet
   con il testo al 200% è un telefono. Ogni pagina ha la riga `text-scale`.
2. **Il testo cresce, le forme no.** Spazi, tasti, angoli, segni e miniature in px (come i dp di Android accanto agli
   sp del testo). Gli spazi grandi si stringono sotto i 320 px.
3. **I titoli crescono solo dove c'è spazio.** In progetto-a, per un titolo di N px:
   `max(--t-md, min(N/16rem, max(Npx, N/3.6vw), N/3.2vw))`. Al telefono restano com'erano, dallo schermo largo
   crescono con il testo. Le icone crescono anche loro, ma meno. Nessun `font-size` scritto a mano.
4. **Ciò che contiene testo segue il testo**: colonne di cifre, campi corti, etichette, in rem.
5. **Sugli schermi minuscoli in parole (sotto i 20 rem) si va a capo**: niente è più largo del suo spazio, etichette e
   stati vanno a capo, le coppie etichetta-valore una sotto l'altra, le tabelle scorrono di lato, le parole di dieci
   lettere o più vanno a capo con il trattino. Le lingue che uniscono le parole (tedesco, nederlandese, danese,
   svedese, finlandese, estone, ungherese) lo fanno già fino al tablet: hanno parole di venti e trenta lettere
   («Auftragsverarbeitungsvertrag»); dove il browser non ha il dizionario della lingua (Chromium su Linux per il
   finlandese) vanno a capo dove serve. 25/10, con le lingue di prova del trust: 96 cose fuori posto al telefono e sul
   tablet, tutte in tedesco e finlandese; dopo, nessuna.
6. **Ogni pezzo regge da solo**: colonne `minmax(0, 1fr)`, testate che vanno a capo, campi che si stringono, nessuna
   colonna laterale oltre il 52% dello schermo.
7. **Le colonne affiancate partono da una larghezza in rem** (in progetto-a 40 rem): con il testo grande il tablet si
   dispone come un telefono grande invece di stringere due colonne in cui il nome va a capo a metà.
8. **Il testo d'esempio di un campo che non ci sta finisce con i puntini**: si vede che continua.
9. **Le pillole prendono aria solo con il testo ingrandito**, così le lettere non toccano il bordo.
10. **Ciò che si legge come una cosa sola non va a capo nel mezzo**: l'orario dalle–alle, un numero con la sua unità
    («45 minuti»), il giorno con il mese («28 ottobre»), l'ora con la parola prima («entro le 12:15»), la
    percentuale, la parola corta con il trattino («mini-app»). Si avvolge ogni coppia in uno span con
    `white-space: nowrap; hyphens: manual` dopo aver scritto la pagina; per i testi che non diventano HTML (attributi)
    si usa lo spazio che non si spezza e l'unione invisibile (U+2060) attorno al trattino. In ogni lingua: i mesi come
    li scrive la data della lingua («25. Oktober», «25 de octubre», «október 25.») e le unità in ogni forma del plurale
    e del caso («30 Tagen», «5 dni», «30 ημερών») li dà `Intl` per la lingua dell'elemento (in progetto-a `coppieDi()` di
    `base.mjs`). Sugli schermi minuscoli una coppia più lunga di una riga intera («28 Οκτωβρίου» con il testo al 200%)
    scende intera alla riga dopo e, solo se da sola non ci sta, si divide fra le sue parole: mai a metà di una parola né
    dentro un orario. Per questo dentro lo span della coppia lo spazio è quello normale. Quando «non va a capo nel
    mezzo» e «niente esce dal suo posto» si scontrano, vince la seconda, ma solo se la coppia non sta in una riga intera.
    - *Perché (quella parte).* 25/10, la pagina di stato di progetto-a in greco: la coppia, tenuta unita a ogni costo, usciva
      dal riquadro a 180 px (lo zoom al 200% sul telefono).
    - *Perché.* Davide, 23/10: «sistema pure l'orario che si spezza» («22:00–» su una riga, «22:30» sotto). La prova
      ne ha trovati 144 nella sola pagina di stato. 25/10: le coppie conoscevano solo l'italiano e l'inglese.
    - *Trappole.* Firefox conta «28 ottobre» unito dallo spazio che non si spezza come una parola lunga e la sillaba
      («28 ot-tobre»): serve lo span. Lo spazio normale seguito dall'unione invisibile non tiene in nessun motore. In
      una riga flessibile la coppia avvolta diventerebbe un pezzo a sé: la frase intera va in un suo span, con tutti i
      testi vicini (React e i modelli scrivono «Aggiornato {data}» in due pezzi). Gli span aggiunti vengono presi dai
      selettori che scendono: `.fatto span { font-size: piccolo }` ha fatto piccolo «2 dicembre» dentro «2 dicembre
      2027», `td span { display: block }` manderebbe a capo «FZ-LLC»: le regole per uno span preciso si scrivono con
      `>`. In React si avvolge dopo che la pagina è montata, fuori dalle parti che React riscrive; nelle pagine che si
      riscrivono da sole si ripete su ciò che entra (un MutationObserver, una volta per fotogramma, che non ascolta
      mentre avvolge).

**Verifica.** `esame-impaginazione.mjs` nei modi `normale`, `carattere` (125, 150, 200%), `zoom` (125, 150, 200%) e
`sistema` (testo del telefono, serve Chrome 146+): scorre di lato, fuori dallo schermo, tagliato, tagliato sotto,
parola spezzata, a capo nel mezzo, esce dalla scheda, testi sopra, tasti sopra, una parola per riga. In progetto-a prima
delle regole: 1032 cose su 609 casi; dopo: una, già nota. La foto «pagina intera» di Playwright rimette il carattere a
16 px: si fotografa schermata per schermata.

### Due voci di scrittura *(si decide nel progetto)*

**Principio.** Il testo ha almeno due voci, riconoscibili: una grande per il messaggio, una piccola e funzionale per
dati e comandi (Webby 2026: 16 vincitori su 30; l'andamento negli anni è in `storico/MAPPA.md`). Quanti caratteri e quali si decide con uno studio sugli
stessi testi del progetto; un carattere già deciso dal proprietario non si rimette in discussione per «originalità».

**In progetto-a.** Un solo carattere (Atkinson Hyperlegible Next) con due voci: grande e pesante, piccola e maiuscola
(tranne negli alfabeti che non hanno le maiuscole); nelle vetrine il titolo ha due voci anche nel peso, la prima
frase leggera e la seconda piena. Niente monospazio.
Perché: cambiare il carattere (aggiungere un monospazio per le etichette) era cambiare l'unica cosa da tenere, e ha
fatto bocciare la quarta direzione.

### Ogni lettera delle lingue servite la disegna un carattere del sistema *(vale com'è)*

**Principio.** Ogni alfabeto delle lingue servite ha un carattere scelto dal sistema; le lettere che il carattere
principale non ha le prende un carattere compagno limitato con `unicode-range`, scaricato solo quando serve. Prima di
mettere in linea una lingua con un alfabeto nuovo, il suo carattere c'è.

**In progetto-a.** Atkinson ha tutte le lettere delle 22 lingue dell'UE in alfabeto latino; i compagni coprono greco,
cirillico, arabo, devanagari, bengalese. 25/10, preparando le 24 lingue dell'UE del trust: il greco usciva nel
carattere del computer (DejaVu Sans su Linux). Atkinson ha solo Δ Ω μ π come simboli: il compagno greco sta primo
nell'elenco, perché una parola greca non mescoli due caratteri.

**Verifica.** `alfabeti-qa.mjs`: scrive in ogni pagina le lettere delle lingue del progetto (normali e in grassetto) e
chiede a Chromium quale carattere le disegna. Controprova: con il foglio di prima il greco esce in DejaVu Sans.

### Le lingue: ognuna con il suo nome, verso la stessa pagina *(vale com'è; il posto si decide nel progetto)*

**Principio.** Il cambio di lingua mostra ogni lingua con il suo nome nella sua lingua, segna quella di adesso e porta
alla stessa pagina nella lingua scelta (anche a una domanda, a una sotto-pagina), non alla pagina iniziale. Prima delle
traduzioni vere la pagina si prova con lingue di prova: più lunghe di un terzo, con le parole composte, in greco e in
cirillico. Dopo, le traduzioni si controllano contro la lingua di partenza.

**In progetto-a.** Una riga in fondo alla pagina (`.lingue-piede`), quella di adesso in grassetto; le lingue di prova in
`lingue.mjs` (`linguaDiProva()`). 25/10: il trust e la pagina di stato vanno in tutte le 24 lingue dell'UE; due
pulsanti in testata (italiano e inglese) non bastavano più, e con 24 lingue anche una colonna del piede sarebbe stata
lunga quanto tutto il piede. Le pagine dell'Unione europea mettono le lingue in una riga.

**Verifica.** Con le lingue di prova: ogni nome porta alla stessa pagina; `esame-impaginazione.mjs`,
`alfabeti-qa.mjs` e `link-spenti-qa.mjs` puliti in ogni lingua; le traduzioni con `controlla-lingue.mjs` (forma,
chiavi intatte, link, e-mail, funzioni che usano ciò che ricevono).

---

## 3. Il movimento

### Il movimento ha uno scopo e misure prese dai riferimenti *(si decide nel progetto)*

**Principio.** Ogni movimento spiega, conferma, guida l'occhio o riempie l'attesa con il contenuto. Durate e curve si
misurano sui riferimenti del progetto (`riferimenti.md`, «Le misure del movimento»); le scelte non misurate si
dichiarano «scelta nostra». Il ritmo cambia con la persona: chi lavora tutto il giorno vuole rapidità, chi è alla
prima volta un movimento che rassicura, chi scopre il prodotto un racconto. Trattenere il movimento «per mostrare
prima la struttura» è un errore: si progetta insieme al resto.

**In progetto-a.** Da 25 siti vincitori misurati: tocco 100 ms, breve 150, medio 250 (mediana dei vincitori 300, quartili
200 e 450), lungo 450, racconto 1000; curve standard `.4,0,.2,1`, frenata `0,0,.2,1`, frenata lunga `.21,.61,.35,1`,
uscita `.4,0,1,1`, molla `.34,1.56,.64,1` (scelta nostra). Per persona: espressivo per chi è alla prima volta
(250-450 ms), rapido per chi lavora tutto il giorno (100-250), racconto per le vetrine (450-1000), calmo per chi
controlla. Davide, 21/10: «mancano completamente le animazioni, le interazioni ed i suoi effetti, le icone, motion
aesthetics, motion design e motion graphics». Erano state trattenute per prudenza: errore.

### Ogni cosa che entra ha la sua uscita *(vale com'è; la forma si decide nel progetto)*

**Principio.** L'uscita fa il percorso dell'entrata al contrario, più corta e accelerando: chi chiude vuole tornare
subito a quello che faceva. Vale per ogni modo di chiudere (crocetta, «Annulla», clic fuori, Esc, conferma). Quando
una cosa ne sostituisce un'altra, prima esce la vecchia, poi entra la nuova. Se si riapre durante l'uscita, l'uscita
si ferma.

**In progetto-a.** 160 ms contro 250. La finestra scende appena e svanisce col velo; al telefono il foglio scende fuori
dallo schermo; il foglio di lato scivola dal suo lato. Davide, 21/10: nella finestra si vedeva l'entrata ma non
l'uscita.

**Verifica.** Subito dopo il gesto la cosa è ancora lì e sta uscendo; poco dopo è chiusa. Nel codice nessuna finestra
si chiude senza passare dalla sua uscita (ricerca nel sorgente).

### Niente scatti *(vale com'è)*

**Principio.** Ogni cosa che si tocca dà riscontro; niente cambia di scatto. Ciò che si apre scorre; il segno della
scelta scivola dalla voce di prima alla nuova; fra due pagine la testata resta e il contenuto esce ed entra; i salti
dentro la pagina scorrono fino al punto. Fanno eccezione solo le preferenze di movimento ridotto.

**In progetto-a.** La domanda a fisarmonica si apre e si chiude scorrendo (e se si riapre mentre si chiude la chiusura si
ferma); il segno della scheda va subito sulla voce toccata, prima di partire; la vista nuova di una webapp fa lo stesso
passaggio di una pagina nuova; i pannelli accanto al lavoro cambiano solo larghezze; `scroll-behavior: smooth` sulla
radice, non lo scorrimento morbido obbligato. Davide, 22/10, su trust e cv.progetto-a.com: pulsanti del menu senza
riscontro, pagine che cambiano di scatto, la riga sotto una domanda che scatta, l'indice che salta, «diverse
imperfezioni d'impaginazione, se guardi attentamente ogni pagina».

**Verifica.** `gesti-meta.mjs`: a metà gesto la cosa è a metà strada, poco dopo è arrivata. Con «riduci il movimento»
tutto arriva subito.

### Una transizione nuova si aggiunge, non sostituisce *(vale com'è)*

**Principio.** Una regola che scrive `transition: filter …` su un elemento che ha già `transition: block-size …`
gliela cancella. Le regole di sistema che aggiungono una transizione a molti elementi si scrivono con precedenza zero
(`:where(…)`), e chi ha una transizione sua ripete la nuova nella sua lista.

**In progetto-a.** Davide, 24/10: «manca l'animazione di scorrimento (in ingresso ed in uscita) quando si seleziona la
chat»: l'aveva tolta la regola dello spegnersi, scritta un'ora prima.

**Verifica.** `transizioni-qa.mjs`: toglie le regole che danno solo una transizione e guarda se sotto ricompare una
transizione cancellata. Controprova con una regola più forte: deve trovarla.

### Le animazioni continue solo durante un processo *(si decide nel progetto)*

**Principio.** Un'animazione che non finisce dice che qualcosa sta succedendo; usata per decorare, toglie quel
significato e consuma. A riposo la pagina non lavora. Il numero massimo è un valore del progetto.

**In progetto-a.** Al massimo tre nel sistema: l'ascolto della voce, le onde, l'assistente che scrive. A riposo 0 ms di
processore in 5 secondi.

### Le icone dicono cosa succede *(si decide nel progetto)*

**Principio.** Le icone sono del sistema, con un disegno solo, e se si muovono il gesto dice cosa farà l'azione. Le
icone di stato compaiono con lo stato. Icone generiche al posto di quelle dei servizi veri (Telegram, WhatsApp) si
riconoscono come trascuratezza.

**In progetto-a.** Griglia di 24, tratto di 2, angoli tondi. Le icone vive accennano il loro gesto al passaggio e col
fuoco, una volta, intero quando l'azione avviene (la freccia spinge, l'aereo parte, la cornetta squilla, «chiudi»
ruota, «giù» scende). Davide, 22/10: icone ferme e generiche (Telegram e WhatsApp con l'aereo e il fumetto di sistema).

### «Riduci il movimento» rispettato ovunque *(vale com'è)*

**Principio.** Con la preferenza accesa niente altezza che scorre, niente segno che scivola, niente passaggi, niente
uscite: tutto arriva subito, senza perdere contenuto. Ogni pagina di prova ha un interruttore del movimento.

**In progetto-a.** «Movimento: pieno / ridotto» in ogni anteprima.

---

## 4. Ciò che si tocca

### Ciò che sembra un pulsante lo è *(vale com'è; l'aspetto del pulsante si decide nel progetto)*

**Principio.** L'aspetto dei pulsanti del progetto è riservato a ciò che si tocca. Una scritta con quell'aspetto che
non si tocca inganna; un pulsante disegnato dentro una figura (un telefono finto) o diventa vero o perde l'aspetto.

**In progetto-a.** L'aspetto del pulsante è il bordo tutto intorno con gli angoli tondi. Davide, 24/10: togliere il bordo
dalla scritta «progetto-a AI» «perché sembra un pulsante ma non lo è».

**Verifica.** `pulsanti-finti-qa.mjs`: ricava l'aspetto dai pulsanti veri della pagina e cerca le scritte che lo
copiano senza toccarsi (in progetto-a ha trovato «Rispondi su WhatsApp» nell'annuncio della home, reso un pulsante vero).

### Ogni tocco dà riscontro *(vale com'è)*

**Principio.** Al passaggio, al fuoco e alla pressione; i pulsanti di un menu rispondono anche passando dall'uno
all'altro. **In progetto-a** si stringono appena e tornano con un piccolo rimbalzo (`--premi: .97`).

### Il pulsante che riporta a una cosa si chiama come la cosa *(vale com'è)*

**Principio.** «Il tuo CV», non «Il CV finora». Senza miniature né icone che lo alzino: è basso come gli altri della
sua fascia. Se la cosa cambia mentre non si vede, il pulsante lo segnala.

**In progetto-a.** Davide, 24/10: «il pulsante "il cv finora" è bruttino perché troppo alto rispetto al resto con l'icona
che ci sta male». Il pulsante si accende un momento quando il CV cambia.

### Nella stessa fascia i pulsanti hanno la stessa altezza *(vale com'è)*

Un'icona o una miniatura non deve alzarne uno.

### Il linguaggio dell'azione *(si decide nel progetto)*

**Principio.** Chi guarda una schermata riconosce subito ciò che fa andare avanti, ed è una cosa sola per schermata.
Il modo di dirlo (colore, forma, posizione) è una scelta del progetto, scritta nel catalogo e tenuta uguale ovunque.

**In progetto-a.** Un solo colore, l'indaco, per ciò che si tocca e fa andare avanti, che non compare in nessun altro uso;
il pulsante pieno è uno per schermata (Webby 2026: 14 su 30). Tondo per ciò che si tocca, rettangolo per il
contenuto (Webby 2026: 9 su 30).

### L'azione principale sempre nello stesso posto *(si decide nel progetto)*

**Principio.** Chi torna sa dove trovarla (Webby 2026: 16 su 30). **In progetto-a**: sotto il pollice al
telefono, nel pannello al computer, ferma in basso al centro nelle vetrine.

### Pulsanti e link dicono cosa fanno *(vale com'è)*

**Principio.** I pulsanti nominano l'azione effettiva, i link la destinazione («Scarica il PDF» scarica; «Come
scaricare il PDF» spiega). Le conseguenze si vedono prima di premere (**in progetto-a**: al passaggio su «Qualifica» si
accende cosa partirà). Dopo ogni azione: cosa è successo, cosa succede dopo e quando, con i tempi veri del sistema.
Gli avvisi restano abbastanza da leggerli e non spariscono se ci sei sopra.

### Al centro della finestra, non dello spazio che resta *(vale com'è)*

**Principio.** Con la barra di scorrimento classica (Windows, Linux, 15 px) le cose centrate stanno mezza barra a
sinistra del centro: si spostano di mezza barra, misurata. Lo spostamento serve solo a ciò che sta al centro: ciò che
va da bordo a bordo parte dal bordo.

**In progetto-a.** Davide, 22/10: «il menu non mi sembra centrato». E 24/10, sulla finestra a tutta larghezza al
telefono: «viene lasciata una striscia sulla sinistra». Le prove senza finestra non hanno la barra: si finge
(`--barra: 15px`).

### I pulsanti di una finestra al telefono *(vale com'è)*

Si allargano; se due non ci stanno in una riga senza andare a capo dentro («Copia il / risultato»), ognuno prende la
sua riga (`flex: 1 1 auto`).

### Le scelte in fila non vanno a capo con una sola *(vale com'è)*

Se non ci stanno, la riga scorre di lato, con il bordo che sfuma dove continua.

### Le tendine *(si decide nel progetto)*

**Principio.** Le scelte da un elenco hanno lo stesso aspetto e lo stesso comportamento in tutto il prodotto. Se il
progetto disegna le sue tendine, non resta in giro nessun select del sistema operativo, e ognuna si apre con il
mouse, i tasti e la ricerca per lettera, resta in pari con il controllo vero e si chiude con Esc. Dentro una finestra
che scorre l'elenco si apre sopra se sotto non c'è posto: conta lo spazio visibile del corpo della finestra.

**In progetto-a.** Le tendine sono del sistema (role=combobox) con il select vero nascosto. Davide, 24/10 sera: «questo
nel design system c'è perché l'avevamo già sistemato ma vedo che nel contact form della sezione documenti, in
"motivo", non l'hai fatto». Nel sito in React il select era vestito da tendina ma apriva l'elenco del sistema
operativo; poi, nella finestra, l'elenco veniva tagliato dalle azioni ferme in fondo.

**Verifica.** `tendine-qa.mjs`: con `tendine: 'sistema'` nessun select si mostra da sé in tutto il documento (anche
nelle finestre chiuse); ogni tendina del sistema apre l'elenco con la scelta segnata, freccia e Invio scelgono, il
select resta in pari, Esc chiude. Controprova: sul trust di prima trova «r-paese, r-motivo».

### La spunta si disegna *(si decide nel progetto)*

**In progetto-a** la spunta si disegna e si cancella, ma solo dopo un tocco: all'apertura le spunte già messe non si
ridisegnano. Il principio che vale ovunque è l'ultima parte: un'animazione di conferma non si ripete su ciò che era
già fatto.

### I link si riconoscono in ogni stato e ovunque *(vale com'è)*

**Principio.** Sul fondo scuro ogni link resta leggibile in ogni stato (fermo, passaggio, fuoco). Un link dentro una
frase si vede come link ovunque compaia, anche fuori dal corpo del testo (voci di un elenco, estratti, riquadri). Lo
stile lo dà il sistema, non il browser: i reset dei fogli di stile (Tailwind) tolgono la sottolineatura. Le righe che
sono tutte un link (menu, indice, titoli delle voci) sono un'altra cosa.

**In progetto-a.** Colore dell'azione e sottolineatura in `components.css` per i link senza classe dentro paragrafi, voci,
celle ed etichette, più la classe `.collegamento` per i link che un sito compone da sé. 25/10, riscrivendo i testi
del trust: «le trovi tra i documenti» con «documenti» indistinguibile, perché lo stile valeva solo dentro `.prosa`; e
il sistema stesso lasciava la sottolineatura al browser.

**Verifica.** `link-spenti-qa.mjs`: i link in linea dentro un paragrafo o una voce che non hanno né la sottolineatura
né un colore diverso dal testo intorno. Controprove: sul trust di prima ne trova 34; sulle pagine del sistema con un
reset come quello di Tailwind, 18 con il foglio di prima e nessuno con quello di oggi.

---

## 5. Ciò che va sopra

### Chi sta sopra e chi sta dietro si distinguono *(si decide nel progetto)*

**Principio.** Quando una cosa va sopra (finestra modale, foglio di lato che copre il lavoro, pannello che sale al
telefono), si capisce a colpo d'occhio che il resto è sospeso, e torna com'era quando si chiude. Ciò che sta
«accanto» al lavoro senza coprirlo non sospende il lavoro. Il trattamento (velo, scurire, desaturare, sfocare) si
sceglie per il progetto e si verifica sui dispositivi del progetto; le cose fisse non devono spostarsi e la cosa
sopra non deve spegnersi con il resto.

**In progetto-a.** Il resto si spegne: perde il colore e si scurisce appena (`grayscale(1) brightness(.9)`), sotto un velo
del 12% dell'inchiostro, e si riaccende allo stesso modo. Davide, 24/10: «quello che c'è dietro vorrei acquisisse una
lieve tonalità grigia, come se si spegnesse, per poi riaccendersi quando vi si riaccede». Niente `backdrop-filter`,
per scelta di leggerezza di progetto-a.
*Come, e la trappola che vale ovunque:* si spengono i pezzi della pagina al livello dove stanno le cose fisse (in
progetto-a i nipoti di body), mai il contenitore delle cose fisse: un filtro lo farebbe diventare il loro riferimento e le
sposterebbe (il palco saltava di 585 px). Le finestre modali restano accese anche dentro un pezzo spento (provato con i
pixel in Chromium, Firefox e WebKit); i fogli di lato no, quindi stanno fuori dai pezzi.

**Verifica.** `sopra-qa.mjs`: le cose fisse non si spostano, la finestra resta accesa, chiusa la pagina torna
com'era; con `dietro: 'filtro'` controlla anche che il resto si spenga; con `copertura` la quota massima al telefono.

### Quanto copre ciò che sale dal basso *(si decide nel progetto)*

**Principio.** Al telefono ciò che sale dal basso lascia visibile un pezzo della pagina da cui si è partiti, e
toccarlo riporta lì (e basta: non apre ciò che c'è sotto).

**In progetto-a.** Al massimo il 90% dello schermo. Davide, 24/10: «dato che c'è il pulsante "il tuo cv" porterei
l'altezza dell'assistente vocale quando si apre in modalità mobile al 90% della copertura dello schermo».

### Corto subito, lungo a richiesta, senza perdere il posto *(vale com'è)*

**Principio.** La prima cosa è breve; il resto si apre su richiesta (un foglio dal basso, un pannello a lato, una
finestra al posto di una colonna fissa) e chiudendo si torna dove si era (Webby 2026: 18 su 30).

### Un modulo che non è il lavoro della pagina sta in una finestra *(vale com'è; l'anatomia si decide nel progetto)*

**Principio.** Un modulo secondario (chiedere l'accesso, iscriversi agli aggiornamenti) si apre da un pulsante sotto
il titolo (e, se serve, accanto a ogni cosa che lo richiede), non occupa una colonna della pagina. La finestra ha il
titolo fermo in cima, i campi che scorrono, le azioni ferme in fondo. L'alternativa breve («Hai già l'accesso? Entra
con il link») sta subito sotto il titolo. Ciò che il modulo chiede di leggere (le condizioni) ha la sua pagina e si
apre in una scheda nuova, così ciò che è scritto non si perde.

**In progetto-a.** `.dialogo-largo` e `.dialogo-modulo`: titolo con la X, `.dialogo-corpo` che scorre, Annulla e l'invio
fuori dal modulo con `form="…"`; al telefono la finestra è il foglio che sale fino al 90%. Come il «Request access» di
Anthropic e il «Get access» di OpenAI. Nato dalla pagina Documenti del trust (sezione 1).

**Verifica.** Le foto della finestra aperta al computer e al telefono, con la tendina aperta e il corpo scorso fino in
fondo; `sopra-qa.mjs` e `tendine-qa.mjs` con la finestra aperta.

---

## 6. Colore, marchio, forme

### Il colore del marchio ha un ruolo solo *(si decide nel progetto)*

**Principio.** Il colore del marchio identifica il marchio; usato anche per le azioni o gli stati confonde il suo
significato. Il progetto decide dove compare e lo tiene così ovunque.

**In progetto-a.** L'arancione acceso `#FF5A1F` solo su logo e nome, mai nelle sue varianti scure («evitandogli quel suo
tipico colore diarrea»).

### Quando si rifà la direzione, i colori si rifanno da zero *(vale com'è)*

**Principio.** I vincoli sono solo quelli dichiarati dal proprietario. Tenere i colori vecchi «perché del marchio» o
la struttura vecchia con colori nuovi lascia tutto com'era per chi guarda.

**In progetto-a.** Vincoli dichiarati: logo e carattere. Una direzione è stata bocciata per i colori vecchi tenuti, un'altra
(«Pepe e paprika») perché era una palette nuova sulla struttura di sempre. Il contrario vale uguale: ciò che il
proprietario ha dichiarato vincolo (in progetto-a il carattere) non si cambia per sembrare nuovi.

### Un colore pieno per sezione, sempre con il nome *(si decide nel progetto)*

**Principio.** Se il progetto usa colori per dire dove sei (Webby 2026: 18 su 30), gli stessi colori indicano
le stesse cose in tutte le superfici, e c'è sempre anche il nome. **In progetto-a**: sette colori pieni per tappe e
campagne (menta, cielo, limone, rosa, acqua, salvia, argilla).

### Gli stati si dicono con la parola *(vale com'è)*

**Principio.** Ogni stato ha un colore fisso e c'è sempre anche la parola (Webby 2026: 9 su 30). Il colore dello stato dice
il suo peso: «Non in linea» quando lo decide una persona è grigio, non rosso.

### Mai un bordo colorato per dire uno stato *(si decide nel progetto)*

**In progetto-a** il riquadro ha la sua linea chiara; lo stato lo dicono la pillola e il segno. Davide, 23/10: «i bordi
scuri attorno agli elementi con gli avvisi, fanno parte del design system o li stai applicando per WCAG?». Li avevo
messi io, senza una regola. Il principio che vale ovunque: nessun trattamento visivo entra nel sistema senza una
regola scritta.

### Forme che dicono cosa si fa *(si decide nel progetto)*

**In progetto-a** tondo per ciò che si tocca, rettangolo per il contenuto. Il principio: la forma è un segnale coerente
in tutto il prodotto, non decorazione che cambia da pagina a pagina.

### L'accessibilità formale *(si decide nel progetto: chiederlo sempre)*

**Principio.** Se e come i requisiti formali (WCAG, contrasti, AA o AAA) guidano le scelte estetiche lo decide il
proprietario, insieme agli obblighi di legge del progetto. Si chiede prima di applicare una regola. Ciò che non costa
niente all'estetica (tastiera, movimento ridotto, nomi accessibili, testo grande) si fa sempre.

**In progetto-a.** L'accessibilità formale non guida l'estetica: arriverà alla fine come impostazione dedicata che la
persona accende. Davide, 22/10: il vincolo «ci obbliga a fare determinate scelte estetiche che sono obiettivamente
brutte da guardare». Altri progetti hanno deciso diversamente (per esempio uno stile predefinito libero e uno stile
AAA scelto in Aspetto): vale la loro decisione.

### Effetti sì, costruiti bene *(vale com'è; quali effetti si decide nel progetto)*

**Principio.** «Uso oculato delle risorse» non vuol dire «niente effetti». Gli effetti si progettano per costare poco
e si verificano sui motori e sui dispositivi del progetto.

**In progetto-a.** Due direzioni piatte sono state bocciate per aver «ucciso l'effetto wow». Gli effetti usano
trasparenza e trasformazioni, finiti, su livelli isolati; niente sfocature perché la prima bozza, con vetro e macchie
colorate, costava un core intero in Firefox.

---

## 7. La verità dei contenuti

*(vale com'è, tutta la sezione)*

- **Le funzioni che non esistono non si presentano come esistenti.** Le schermate di un design system sono esempi,
  non decisioni di prodotto: le funzioni nuove vanno in un elenco di requisiti accantonati per una revisione
  dedicata. Nelle anteprime si dice cosa è d'esempio («Anteprima: le risposte e i tempi sono d'esempio; i controlli
  del dispositivo sono veri»).
- **Le dimostrazioni si riconoscono**: dati e selezioni d'esempio nominati; un'animazione non si spaccia per una
  registrazione, una modifica locale per un salvataggio, un'anteprima per un invio.
- **Le funzioni si descrivono da come funzionano in produzione**, aperte nell'app e lette nel codice; mai da un
  riassunto.
- **Una pagina pubblica non dà i dettagli che non servono a chi la legge** (in progetto-a: impegni del contratto, nomi dei
  server, fornitori con quello che fa ognuno).
- **Mai dati personali veri o segreti** in prove, anteprime, foto e documenti.

---

## 8. Compatibilità e leggerezza

- **I dispositivi del progetto, pieghevoli compresi** *(vale com'è)*, verticali e orizzontali, con le transizioni di
  posa e le aree sicure (`prove.md`). Simulazioni, non telefoni veri: dirlo.
- **Tre motori** *(vale com'è)*: Chromium, Firefox, WebKit. In progetto-a Firefox ha trovato difetti che Chromium non
  mostrava (cose ferme a metà della loro entrata, campi che uscivano dal margine).
- **Prima il contenuto, poi gli arricchimenti** *(vale com'è)*. HTML leggibile anche senza JavaScript dove la pagina lo
  permette; CSS moderno, script e movimento sono arricchimenti: se mancano, non sparisce niente e non si perdono dati.
- **La leggerezza per costruzione** *(si decide nel progetto)*. In progetto-a: niente sfocature, `backdrop-filter`, ombre
  morbide, gradienti sul testo, animazioni decorative continue. In un altro progetto un effetto costoso si può
  scegliere, con il suo costo misurato e la sua alternativa quando il dispositivo non regge.
- **Destra e sinistra logiche** *(vale com'è)*. Le lingue da destra a sinistra e gli alfabeti senza maiuscole si
  provano; le regole usano `inline-start`, `inline-end`.

---

## 9. Come si costruisce il sistema

*(vale com'è, tutta la sezione)*

- **Un'unica fonte di valori.** Colori, misure, tempi, curve, soglie stanno in un file di token; componenti e pagine
  li consumano. Un controllo automatico ferma i valori scritti a mano (`controlla-sorgenti.mjs`); i vincoli estetici
  del progetto (in progetto-a: niente sfocature, un carattere, tre animazioni continue) si dichiarano nella configurazione.
- **Lo stile di una pagina è solo impaginazione.** Ogni pezzo è un componente del sistema. Se una pagina ritocca un
  componente, o lo ridefinisce con lo stesso nome, è un difetto: si cerca con un programma (in progetto-a
  `ridefinite-qa.mjs`).
- **Prima di un nome nuovo si cerca nel file.** In progetto-a `.mese` e `.gruppo` esistevano già con un altro significato.
- **Il sistema è la base; l'esperienza è un lavoro a parte.** Il design system sono valori, componenti, regole, stati,
  movimento e parole, provati su schermate vere (almeno le principali di ogni persona). Come si muove ogni persona
  fra le schermate è un lavoro a parte; l'effetto wow va ricercato.
- **Unico ma declinato.** Un solo sistema riconoscibile, che si declina per persona, livello, superficie e scopo
  (in progetto-a due registri: strumenti di lavoro e vetrine, con le stesse regole comuni).
- **Il catalogo si scrive mentre si costruisce** e ha la forma di `catalogo.md`: ogni elemento con la sua scheda.
- **Le prove si vedono nel catalogo.** *Principio:* chi giudica il sistema guarda il catalogo, non le cartelle dei log;
  ciò che non si vede lì per lui non è stato provato. Le cornici dei dispositivi sono vive, i numeri si leggono dai log
  (mai a mano, così non invecchiano), e il catalogo dice canale per canale che cosa è simulato. *In progetto-l:* consegnato
  con le prove solo nelle cartelle, il proprietario, 26/10/2026: «non vedo nulla di tutto ciò nel documento del design
  system: se guardi l'html del design system di progetto-a ti accorgi della differenza»; poi, 30/10: «dal file del design
  system non vedo nemmeno i test sui vari dispositivi»: servito in locale il catalogo aveva 29 cornici vive, aperto dal
  disco zero, perché da `file://` i moduli non partono. Risolto con la sezione «Le prove» letta dai log e un solo
  script classico per pagina. *Verifica:* il catalogo aperto servito e dal disco ha lo stesso numero di cornici vive;
  i numeri della sezione cambiano quando cambia il log (controprova: un log con un fallimento apposta deve mostrarlo).
- **Ciò che si corregge diventa regola, con la sua prova** (SKILL.md, fase 8).
- **Prima di consegnare una pagina nuova si ripassano i presidi, uno per uno, sulla pagina.** Non a memoria: questo
  file dall'inizio alla fine con la pagina aperta accanto, più le regole del catalogo del progetto; dove c'è uno
  strumento, lo strumento gira. Davide, 24/10 sera: la struttura nuova del trust aveva due difetti che il sistema già
  regolava (il modulo in una colonna con accanto il vuoto, la tendina del sistema operativo). Le regole c'erano;
  mancava il ripasso. Nel resoconto di consegna: l'elenco dei presidi guardati e degli strumenti fatti girare.

---

## 10. Come cresce questo file

Una correzione approvata, in qualunque progetto, si porta qui solo se ne nasce un **principio** che vale anche
altrove; la soluzione scelta resta nel catalogo del progetto. Si scrive come le altre: titolo con l'etichetta,
principio, come l'ha risolto quel progetto (con il nome del progetto, la frase e la data), verifica. Se è un controllo
automatico, lo strumento va in `scripts/` con la sua controprova (il difetto rimesso apposta deve essere trovato).
Una regola che nessuno potrebbe violare («giudica dal compito») non è un presidio: non si scrive.
