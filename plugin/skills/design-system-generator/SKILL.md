---
name: design-system-generator
description: >-
  Il metodo per creare, rifare o curare il design system di qualunque progetto (siti, webapp, app, backoffice, Mini
  App) fino a un catalogo completo con lo stesso livello di dettaglio del sistema progetto-a: progetto e persone, vincitori
  Webby visitati davvero, token in una fonte sola, componenti in tutti gli stati, movimento, icone, ogni dispositivo,
  testo grande, prove con la controprova. Tiene lo storico delle tendenze dei vincitori anno per anno (che cosa è
  evergreen, che cosa cambia, per impaginazione, colore, forme, movimento, tecnologie, parole e altro). Porta il metodo,
  i presidi nati dalle correzioni e il repertorio dei meccanismi con il codice (entrate e uscite, risposte ai gesti,
  icone vive), non i valori di progetto-a.
  Usala anche per il lavoro di ogni giorno sulle interfacce, pure senza la parola «design»: «sistema l'impaginazione»,
  «aggiungi un popup», «controlla su tutti i device», «manca l'animazione», «rendilo più elegante», UI, UX, CSS,
  responsive, visual QA.
---

# Il generatore di design system

Il metodo per arrivare, in qualunque progetto, a un design system completo e suo. È nato lavorando al design system
progetto-a, portato da quattro direzioni bocciate a «il lavoro fatto sul design system lo reputo straordinario» (Davide,
24/10/2026); fino al 25/10/2026 la skill si chiamava `metodo-progetto-a`.

## Cosa porta e cosa no

La skill porta cinque cose, e una no:

1. **Il metodo**: come si capisce il progetto e le sue persone, come si studiano i riferimenti, come si costruisce, si
   guarda, si prova, si mostra, e come una correzione diventa regola.
2. **Il traguardo**: com'è fatto un design system finito, sezione per sezione, con una scheda completa per ogni
   elemento (`references/catalogo.md`). Il livello di dettaglio di progetto-a è la misura.
3. **I presidi**: i principi nati dalle correzioni, ognuno con come l'ha risolto progetto-a e come si verifica
   (`references/presidi.md`). Il principio vale ovunque; la soluzione di progetto-a è un esempio da confrontare.
4. **Il repertorio dei meccanismi**: il lavoro approvato di progetto-a, non solo le sue correzioni. Come entrano ed escono
   le cose, come rispondono ai gesti, le icone vive, i passaggi, il racconto, ciò che va sopra, «riduci il movimento»,
   ognuno con che cosa fa per la persona e la sua prova (`references/repertorio.md`), e il codice di riferimento da
   copiare nel progetto (`repertorio/`: `movimento.mjs`, `movimento.css`, i ruoli in `ruoli.css`, la prova viva in
   `prova.html`).
5. **Lo storico delle tendenze** dei vincitori Webby, edizione per edizione, con che cosa è evergreen, stabile, dell'anno
   o in uscita in ogni dimensione (`storico/`). Le tendenze di un anno non diventano regole fisse.
6. **Non si portano i valori di progetto-a**: colori, carattere, durate e curve esatte, forme e composizioni sono del
   progetto e nascono dalla sua ricerca e dalle decisioni del suo proprietario. Il confine (Davide, 31/10/2026): i
   meccanismi si portano, i valori no. Il profilo di progetto-a è in `references/profilo-progetto-a.md` e vale solo nei progetti
   progetto-a.

Le regole del progetto (`AGENTS.md`, `CLAUDE.md`, memoria, decisioni scritte) vengono prima. Una decisione del
proprietario (un carattere, un logo, una regola di accessibilità, un canale) è un vincolo da citare nel catalogo, non
un'«eredità» da rimettere in discussione per sembrare nuovi.

## Due modi d'uso

- **Creare o rifare un design system**: tutte le fasi, dalla scheda del progetto al catalogo finito. Si legge
  `references/metodo.md` e si tiene aperto `references/catalogo.md` dall'inizio: il catalogo si scrive mentre si
  costruisce.
- **Lavorare su un'interfaccia che ha già il suo sistema** (una pagina, un popup, un difetto, una prova): si leggono le
  regole e il catalogo del progetto, poi `references/presidi.md` e, per ciò che entra, esce, si muove o risponde a un
  gesto, `references/repertorio.md`; si costruisce sul sistema, si guarda, si prova, e se
  la correzione approvata è una regola nuova si porta nel sistema (fase 8). Non serve rifare la ricerca.

## Dove leggere cosa

| Quando | Leggi |
|---|---|
| Sempre, all'inizio di un lavoro su interfacce | questo file, poi `references/presidi.md` |
| Prima di creare o rifare un sistema | `references/progetto.md` (cosa fa il progetto, come, perché), `references/metodo.md` (le fasi), `references/riferimenti.md` (persone, vincitori Webby, ricorrenze, misure del movimento) |
| Per sapere che cosa ricorre fra i vincitori, che cosa è evergreen e che cosa cambia di anno in anno | `storico/MAPPA.md`; per aggiornarlo con un'edizione nuova, `storico/LEGGIMI.md` |
| Prima di costruire un componente o una schermata: entrate e uscite, gesti, icone, passaggi, racconto | `references/repertorio.md`; il codice in `repertorio/` si copia nel progetto, non si legge tutto |
| Per sapere quando il sistema è finito | `references/catalogo.md` (sezioni, stati, scheda di un elemento, controllo finale) |
| Prima di provare, o quando qualcosa «non si vede» nelle prove | `references/prove.md` e gli strumenti in `scripts/` |
| Prima di scrivere testi visibili | `references/scrittura.md` |
| Prima di chiedere, riferire, caricare su git | `references/collaborazione.md` |
| Nei progetti progetto-a | `references/profilo-progetto-a.md` |
| Quando un errore sembra strano | «Le trappole note», qui sotto, e `references/prove.md` |

Il lavoro del progetto (scheda, analisi dei riferimenti, catalogo, prove) si salva nelle cartelle del progetto. I file
di questa skill sono istruzioni: non si riscrivono con i dati di un progetto.

## Il ciclo di lavoro

Le fasi sono queste, in quest'ordine. Le scorciatoie (saltare i riferimenti, provare solo in Chromium, guardare solo
le miniature, correggere solo l'esempio segnalato) sono esattamente gli errori da cui è nato il metodo. Ogni fase per
esteso, con gli errori che l'hanno fatta nascere, in `references/metodo.md`.

1. **Prima di toccare.** Leggi le regole e le decisioni più recenti; apri il prodotto vero e il codice di produzione;
   cerca se il sistema ha già il pezzo. Per un sistema nuovo scrivi la scheda del progetto (`progetto.md`): cosa fa,
   come, perché, senza parlare di colori o caratteri. Le funzioni che non esistono vanno nei requisiti accantonati.
2. **Per chi, dove, per cosa.** Le persone con i loro livelli, le superfici, la tabella «la stessa cosa detta a chi».
   Ogni scelta dice per chi vale; una scelta senza questa riga è un gusto.
3. **Riferimenti visitati davvero.** Categorie Webby scelte dai compiti del progetto, vincitori verificati e aperti,
   percorsi come li fa una persona, un gesto alla volta (`passo.mjs`), schede degli elementi, ricorrenze contate,
   movimento misurato (`misura-movimento.mjs`). Si prende il
   meccanismo, non il componente. Si parte dalla mappa dello storico (`storico/MAPPA.md`): che cosa è evergreen, che
   cosa è dell'anno, che cosa sta uscendo; ciò che la ricerca trova su un'edizione nuova aggiorna lo storico.
4. **Costruire sul sistema.** Si parte dal repertorio, meccanismo per meccanismo: adottato, adattato o «non serve» con
   il perché. Una fonte sola di valori; componenti con tutti gli stati, l'entrata e l'uscita; il movimento tarato per
   persona; il testo che regge l'ingrandimento; schermate vere delle persone. Il catalogo cresce
   insieme, scheda per scheda.
5. **Guardare, e giudicare con severità.** Foto a grandezza vera a ogni misura, guardate tutte; due passate, da
   grafico e da lettore; gesti provati cliccando. Domanda severa: *se me lo presentasse un altro, lo boccerei?* Si punta
   alla lode, non al «funziona». Un rimedio che lascia il difetto dov'è non è un rimedio.
6. **Provare su tutto, con la controprova.** Tre motori, i dispositivi del progetto (pieghevoli compresi), testo grande
   e zoom, gesti a metà, barra di scorrimento classica, tocco, movimento ridotto, destra a sinistra. Ogni prova nuova
   si fa fallire apposta. Ogni difetto trovato si cerca ovunque con un programma. Le simulazioni non sono telefoni veri:
   dirlo. Le prove si vedono nel catalogo, non solo nelle cartelle (`references/catalogo.md`, sezione 16).
7. **Mostrare, e chiedere bene.** Una cosa alla volta, in una finestra vera oltre alle foto, in parole semplici. I
   dubbi che cambiano il risultato si chiedono durante il lavoro, con la tua raccomandazione.
8. **Dopo il sì: generalizzare.** La correzione approvata diventa regola del sistema (token e componenti, non la
   pagina), applicata a ogni caso uguale trovato con un programma, con una prova e la sua controprova, scritta nel
   catalogo con la frase della persona, la data e il perché. Se ne nasce un principio valido anche altrove, va in
   `references/presidi.md` (sezione 10).
9. **Salvare e riferire.** Salva man mano nel repository; su git dì esattamente cosa hai fatto; non unire, non aprire
   PR, non pubblicare senza un comando esplicito. Riferisci i numeri, ciò che non è provato e i tuoi errori per primi.

## I presidi in una pagina

I principi che più spesso si dimenticano. Fra parentesi come li ha risolti progetto-a: un esempio, non un ordine. Il
perché e la verifica di ognuno sono in `references/presidi.md`; prima di consegnare una pagina nuova si ripassano tutti,
sulla pagina, non a memoria.

- Ogni dispositivo ha il suo modo; il telefono non è un computer piccolo.
- Ogni spazio ha un compito: niente colonne vuote, un bordo destro solo; un pezzo secondario diventa un pulsante che
  apre una finestra.
- Un modulo che non è il lavoro della pagina sta in una finestra, con titolo fermo, corpo che scorre, azioni ferme.
- La testata sta in una riga dove ci sta, con voci corte; dove non ci sta il menu va sotto e scorre, mai tagliato.
- Da un passo all'altro non salta niente: ciò che resta sta fermo, ciò che cambia esce ed entra insieme.
- Ogni cosa che entra ha la sua uscita, più corta e che accelera; se si riapre durante l'uscita, l'uscita si ferma.
- Una transizione nuova si aggiunge a quelle di un elemento, non le sostituisce.
- Chi sta sopra e chi sta dietro si distinguono, e chiudendo tutto torna com'era (progetto-a: il resto si spegne in grigio).
- Al telefono ciò che sale dal basso lascia vedere la pagina di partenza, e toccarla riporta lì (progetto-a: 90%).
- Ciò che ha l'aspetto dei pulsanti del progetto si tocca; il pulsante che riporta a una cosa si chiama come la cosa.
- L'azione che fa andare avanti si riconosce subito ed è una per schermata (progetto-a: un solo colore, l'indaco).
- Le tendine hanno lo stesso aspetto e comportamento in tutto il prodotto, anche nelle finestre.
- Un link dentro una frase si vede come link ovunque compaia; lo stile lo dà il sistema.
- Ciò che si legge come una cosa sola non va a capo nel mezzo (orari, numero e unità, giorno e mese).
- Il testo e le soglie in rem, le forme in px, i titoli con il tetto, la riga `text-scale` in ogni pagina.
- Ogni lettera delle lingue servite la disegna un carattere del sistema.
- Il cambio di lingua: ogni lingua con il suo nome, verso la stessa pagina; prima le lingue di prova, poi le traduzioni
  controllate (progetto-a: una riga in fondo alla pagina).
- Gli stati sempre con la parola; nessun trattamento visivo entra nel sistema senza una regola scritta.
- Dopo ogni azione: cosa è successo, cosa succede dopo e quando, con i tempi veri.
- L'accessibilità formale la decide il proprietario: chiedila prima di applicarla (progetto-a l'ha rimandata a
  un'impostazione dedicata); tastiera, movimento ridotto e testo grande si fanno sempre.

## Gli strumenti

In `scripts/`, tutti con Playwright e senza dipendenze nuove nel progetto. Si lanciano dalla cartella del progetto,
con il sito servito in locale e un file `metodo.config.mjs` copiato da `scripts/config.esempio.mjs` (indirizzo, pagine,
cose da escludere, pezzi della pagina, gesti, e le scelte del progetto: `dietro`, `copertura`, `tendine`, `lingue`,
`sorgenti.vincoli`; con `profilo: 'progetto-a'` valgono quelle di progetto-a). Playwright si prende dal progetto o da
`PLAYWRIGHT=…`.

| Strumento | Cosa fa |
|---|---|
| `esame-impaginazione.mjs` | ogni pagina a più misure, con testo grande, zoom e testo di sistema, in tre motori: scorre di lato, fuori, tagliato, parole spezzate, a capo nel mezzo, esce dalla scheda, testi o tasti uno sopra l'altro, una parola per riga |
| `dispositivi-qa.mjs` | le pagine sui quindici dispositivi (pieghevoli compresi), con le stesse prove |
| `sopra-qa.mjs` | una finestra aperta: cose fisse ferme, finestra accesa, chiusa la pagina torna com'era; con `dietro: 'filtro'` il resto si spegne, con `copertura` la quota massima al telefono |
| `pulsanti-finti-qa.mjs` | le scritte che hanno l'aspetto dei pulsanti veri della pagina e non si toccano |
| `tendine-qa.mjs` | le tendine del sistema: si aprono, scelgono con i tasti, restano in pari, si chiudono con Esc; con `tendine: 'sistema'` nessun select del sistema operativo in vista |
| `link-spenti-qa.mjs` | i link dentro una frase che non si distinguono dal testo |
| `alfabeti-qa.mjs` | le lettere delle lingue servite disegnate da un carattere che non è del sistema (solo Chromium) |
| `controlla-lingue.mjs` | le traduzioni di una cartella di dizionari contro la lingua di partenza: forma, chiavi intatte, link, e-mail, funzioni che usano ciò che ricevono (senza browser) |
| `transizioni-qa.mjs` | le transizioni cancellate da una regola che ne scrive un'altra al posto loro |
| `gesti-meta.mjs` | modello per misurare un gesto a metà (apre, scorre, chiude) e la sua controprova |
| `foto.mjs` | foto schermata per schermata a ogni misura, per guardarle a grandezza vera |
| `mostra.mjs` | apre finestre vere (computer e telefono) sullo schermo di chi guarda |
| `controlla-sorgenti.mjs` | valori solo nei token, caratteri dai token, nessun `font-size` a mano, la riga `text-scale` in ogni pagina; i vincoli estetici del progetto se dichiarati |
| `passo.mjs` | la visita con i gesti: un browser che resta aperto, un gesto alla volta, la foto e i comandi in vista con le coordinate, e dopo ogni gesto che cosa si è mosso (durata, curva, GSAP, a fotogrammi); `--fotogrammi` fotografa la coreografia mentre succede |
| `misura-movimento.mjs` | come si muovono i riferimenti, sempre con gli stessi tre gesti (arrivo, scorrimento, passaggio del mouse): ogni movimento con durata, ritardo, curva e che cosa cambia, GSAP e Lenis, ciò che cambia a ogni fotogramma, «riduci il movimento»; `--riepilogo` dà le mediane e le curve da cui il progetto prende i suoi valori |
| `misura-vincitori.mjs` | misura i vincitori di un'edizione sempre allo stesso modo, al computer e al telefono: forme, colore, materiali, tipografia (anche il testo breve più grande, per il testo gigante), dimensioni, impaginazione, movimento, tecnologie, icone; con `--foto` salva anche le foto e i testi per la scheda |
| `fogli-foto.mjs`, `strisce-copie.mjs` | dalle foto di `misura-vincitori.mjs --foto`: i fogli di ogni sito per compilare la scheda, e le strisce per guardare le copie d'archivio una per una prima di contarle |
| `storico.mjs` | lo storico delle tendenze: `controlla` le edizioni, `mappa` scrive `storico/MAPPA.md`, `aggrega` trasforma le misure dei siti in tendenze e misure di un'edizione, `meccanismi` e `conta-schede` servono alla scheda dalle foto |
| `storico-test.mjs` | controprove dello storico (17): aggiunta, confermata, in crescita, in calo, aggiornata, cambiata, scomparsa, rinominata, evergreen solo dopo tre edizioni, il margine di 12 punti, le misure piccole e dentro la metà centrale, la finestra delle copie d'archivio, le schede senza niente da giudicare |
| `repertorio-test.mjs` | il repertorio in tre motori, a metà gesto e dopo (uscite, riaperture, fisarmoniche, il segno della scelta, le spunte, le icone vive, i passaggi, ciò che sta dietro, «riduci il movimento»), e la controprova su sei copie guastate apposta |
| `profili-test.mjs` | controprove degli strumenti (30): le scelte di progetto-a non scattano fuori da progetto-a; la fonte unica, il ritorno com'era, le traduzioni, la misura dei vincitori sì; la misura del movimento (anche la risposta da 90 ms che a intervalli si perde) e la visita un gesto alla volta |
| `lib/comune.mjs`, `prepara-motori.sh`, `risolvi-deb.py` | avviare Chromium, Firefox e WebKit, anche senza permessi di amministratore |
| `lib/movimento.mjs` | il registratore del movimento che usano `passo.mjs` e `misura-movimento.mjs`: annota dagli eventi del browser, da `Element.animate`, da GSAP e da ciò che cambia a ogni fotogramma |
| `dispositivi.mjs`, `config.esempio.mjs` | l'elenco dei quindici dispositivi; il modello della configurazione del progetto |

## Le trappole note

Ognuna è costata almeno un giro sbagliato:
- La foto «pagina intera» di Playwright rimette il carattere a 16 px e mostra vuote le sezioni legate allo scorrimento:
  si fotografa schermata per schermata.
- Le prove senza finestra non hanno la barra di scorrimento: ciò che si sposta di «mezza barra» per stare al centro
  non si vede sbagliato lì, ma sul computer vero sì. Si finge la barra (`--barra: 15px`) o si prova con la finestra.
- Un `filter` (anche `grayscale(0)`), un `transform` o un `contain` su un contenitore diventano il riferimento delle
  cose `position: fixed` che contiene: le spostano. Le finestre modali invece stanno sopra a tutto e non si spengono
  con chi le contiene.
- Una regola `transition: filter …` scritta dopo cancella `transition: block-size …` dello stesso elemento: si
  ripetono tutte nella stessa lista.
- Con lo spazio che non si spezza, Firefox conta «28 ottobre» come una parola lunga e la spezza col trattino; per
  tenere unita una coppia serve uno span con `white-space: nowrap; hyphens: manual`. In una riga flessibile la frase
  intera va in un suo span, o la coppia diventa un pezzo a sé.
- `:has()` alza la precedenza: la regola del telefono va scritta con lo stesso selettore.
- Due regole con la stessa forma: vince l'ultima, ma `dialog.dialogo` batte `.dialogo-largo` (pesa di più). Le
  varianti si scrivono con lo stesso peso della base.
- Una regola dentro `@media` messa prima di quella che vuole sostituire perde per ordine.
- `RegExp.test()` con la bandiera `g` sposta `lastIndex`: la ricerca successiva salta il primo caso.
- Ricostruire il sito mentre le prove girano invalida le prove: si aspetta la fine.
- Un reset dei fogli di stile (Tailwind: `* { margin: 0 }`) toglie il `margin: auto` con cui il browser centra le
  finestre, e la sottolineatura ai link: il sistema scrive l'uno e l'altra da sé.
- Il server di sviluppo di Next (Turbopack) può servire un foglio di stile vecchio anche dopo il riavvio: prima di
  giudicare una correzione, cerca la regola nel CSS servito; se non c'è, sposta la cartella `.next/dev` e riavvia.
- Uno strumento che guarda la pagina subito dopo averla cambiata può non vedere il cambio: si aspettano i caratteri e
  due fotogrammi (`assesta()` in `lib/comune.mjs`). Un difetto messo apposta e non trovato è servito a scoprirlo.
- Un NO su un progetto nuovo va prima capito: su cv e trust tre segnalazioni erano dello strumento (la pagina che si
  apre con la sua finestra, la 404 voluta, il link che allarga apposta l'area del tocco), non del sito.
- Una prova che non finisce non è una prova lenta: se dopo qualche minuto non c'è un risultato, si guarda se il
  browser lavora (CPU dei processi). Una copia di WebKit di un'altra versione di Playwright resta ferma senza errore.
- Le verifiche anti-bot (Cloudflare e simili) fermano spesso il browser senza finestra e lasciano passare quello con la
  finestra: follow.art, 25/10/2026, bloccato senza, passato in un secondo con. Prima di dire «il sito blocca» si
  riprova con la finestra (`misura-vincitori.mjs` lo fa da solo); se resta bloccato, lo si dichiara.
- `pkill -f` con una parola che compare nella riga di comando uccide anche la shell che lo lancia: si usano i PID.
- Per leggere un pixel si fotografa l'elemento e si legge un punto sicuramente suo (il margine interno), non un angolo
  arrotondato: una lettura sbagliata ha fatto dire una cosa falsa sui motori.
