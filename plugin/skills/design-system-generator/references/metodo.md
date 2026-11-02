# Il metodo, fase per fase

Ogni fase dice cosa fare, cosa produce e quale errore l'ha fatta nascere. Gli errori sono la parte più utile: sono
quelli che si ripetono quando si va di fretta.

## Da dove viene (in breve)

Fra il 20 e il 21 ottobre 2026 quattro direzioni del design system progetto-a sono state bocciate:
1. una bozza generica («aislop», vetro e macchie colorate che costavano un core intero in Firefox);
2. «A chiare lettere»: elegante ma piatta, «ha completamente ucciso l'effetto wow»;
3. «Pepe e paprika»: palette nuova sulla struttura di sempre (barra in alto, hero a due colonne, sezioni, FAQ, piede;
   backoffice con binario, card e tabella): per chi guarda non era cambiato niente;
4. «Scena»: stessi colori, carattere cambiato (proprio l'unica cosa da tenere), meccanismi da sito vetrina messi su
   uno strumento di lavoro («mi devi spiegare come un utente recruiter possa interfacciarsi su quella roba»).

La quinta, «Persone», è nata rifacendo tutto con il metodo qui sotto: 7 e 8 su 10 sulla base, 9,5 sulla vetrina
rifatta da zero, poi le correzioni diventate regole fino a «straordinario».

Il 24/10 la skill è stata usata su un altro progetto, con due esiti sbagliati di segno opposto. Prima ha portato
l'aspetto di progetto-a (il proprietario: troppa dipendenza dall'estetica progetto-a), perché i presidi mescolavano i principi
con le soluzioni di progetto-a. Poi, resa «agnostica» togliendo i casi e i perché, ha prodotto una ricerca lunga e un
catalogo corto: 27 riferimenti elencati, sei decisioni di due righe, tre durate non misurate, e il carattere deciso dal
proprietario cambiato come se fosse un'eredità. Da qui i presidi su tre livelli (principio, come l'ha risolto progetto-a,
verifica) e il traguardo scritto in `catalogo.md`.

---

## Fase 1 — Prima di toccare

**Fai.**
- Leggi le regole del progetto (`AGENTS.md`, `CLAUDE.md`, memoria) e le decisioni più recenti: commenti, issue più
  nuove sullo stesso tema, documenti di decisione. Scrivi da dove viene ogni decisione che segui.
- Apri la funzione nell'app vera (produzione, come la persona che la usa) e leggi il codice che va in produzione.
  Distingui «in produzione fa X, nel ramo fa Y» e i dati di prova dal comportamento del codice.
- Cerca se il sistema ha già il pezzo; se ce l'ha con un altro nome, usa quello.
- Separa ciò che è design system da ciò che è prodotto: le funzioni che non esistono vanno nell'elenco dei requisiti
  accantonati, non nelle schermate come se esistessero.
- Per un sistema nuovo o un rifacimento, scrivi la scheda del progetto (`progetto.md`): cosa fa, come, perché, i
  percorsi principali. Senza parlare di colori, caratteri o forme.

**Produce.** L'elenco di ciò che c'è, ciò che è deciso (con fonte e data) e ciò che è aperto; per un sistema nuovo, la
scheda del progetto. Le decisioni del proprietario (carattere, logo, accessibilità, canali) sono vincoli: si citano,
non si riaprono di iniziativa.

**Errori che l'hanno fatta nascere.** «Nel menu non c'è nessun filtro» ripetuto da un riassunto (i filtri erano 14).
Una «decisione» proposta su un testo che in produzione era già giusto (sbagliato era solo il nome del tenant di
prova). Funzioni nuove presentate nelle anteprime come se esistessero. Il carattere scelto dal proprietario cambiato di
iniziativa perché «ereditato» dalle proposte precedenti (24/10, su un altro progetto); in progetto-a cambiare il carattere,
l'unica cosa da tenere, aveva fatto bocciare la quarta direzione.

---

## Fase 2 — Per chi, dove, per cosa

**Fai.**
- Costruisci le personas con i **livelli** (non «il recruiter»: chi seleziona tutto il giorno, il responsabile di sede,
  l'HR saltuario, il collaboratore invitato) dai fatti dei repository, con le lacune dichiarate.
- Per ogni persona: mestiere, età, competenza digitale, dispositivo, fretta, cosa sa già del prodotto, cosa teme.
- Una matrice «la stessa cosa detta a chi, dove, per cosa».
- Decidi il **registro** della superficie: strumento di lavoro (conta il prossimo gesto, movimento rapido) o vetrina
  (conta farsi capire da chi non conosce il prodotto, ritmo da racconto).

**Produce.** Le personas con i livelli e, per ogni scelta di design, la riga «vale per … su … per …».

**Errore.** Le personas non c'erano: il recruiter trattato come una persona sola, cinque interlocutori in una riga.
Davide: «dovrebbe essere OVVIO ma ho preferito ripetertelo».

Dettagli in `references/riferimenti.md`.

---

## Fase 3 — Riferimenti visitati davvero

**Fai.**
- Chiedi alla persona i suoi riferimenti (siti, app, premi) prima di proporre una direzione nuova, e cosa di una
  versione precedente si avvicinava.
- Scegli le categorie Webby dai compiti del progetto e verifica i vincitori (`riferimenti.md`, sezione 2).
- Ogni riferimento indicato si usa, anche quello che non fa «wow» (spesso insegna come si lavora).
- Si percorre come una persona: un gesto, si guarda la foto, si decide il gesto dopo, con `scripts/passo.mjs` (il
  browser resta aperto fra un gesto e l'altro; dopo ogni gesto dice che cosa si è mosso, con durata e curva; con
  `--fotogrammi` fotografa la coreografia mentre succede). Mai liste di clic scritte prima e guardate dopo, né foto
  automatiche al posto della visita. Mai inviare moduli veri o lasciare dati veri.
- Il movimento si misura, non si guarda dalle foto: `scripts/misura-movimento.mjs` sui riferimenti, poi `--riepilogo`
  (`riferimenti.md`, sezione 4).
- I siti in 3D si guardano con la finestra e la grafica in software; «non visibile» non si scrive senza averci
  provato.
- Le app: le schermate ufficiali dello store (`itunes.apple.com/lookup?id=…` → `screenshotUrls`) e la scheda del
  premio; si dice che il percorso viene dalle schermate.
- Si scrive solo ciò che sta in una foto salvata; ciò che non si è visto va in un elenco a parte, con il motivo.
- Per ogni riferimento: il percorso passo per passo, come guida la persona, l'esperienza e le sensazioni per il suo
  pubblico, e la scheda degli elementi con famiglie fisse (così si contano le ricorrenze).
- Gli elenchi lunghi si dividono fra agenti in parallelo; si controlla e si porta un riepilogo solo.

**Produce.** Un file per riferimento, il riepilogo per categoria, le ricorrenze contate da un programma (confrontate
con la mappa dello storico, `storico/MAPPA.md`: confermate, adattate, scartate, nuove; e lo storico aggiornato se la
ricerca porta un'edizione nuova), le misure del movimento, e per ogni scelta la riga
«meccanismo del riferimento → scelta». La ricerca è un mezzo: si ferma quando ogni sezione del catalogo ha da dove
prendere le sue scelte, non quando l'elenco è lungo.

**Errori.** I siti attraversati con clic scritti prima e guardati dalle foto; pezzi da vedere presi al posto dei
percorsi («del sito di Metropolis non c'è niente»); vincitori scartati perché poco memorabili; app descritte dai loro
siti di marketing («era ovvio che avresti dovuto visitare il sito vincitore»).

---

## Fase 4 — Costruire

**Fai.**
- Parti dai meccanismi scelti e dai compiti della persona; per gli strumenti di lavoro prendi i riferimenti da chi
  risolve un compito simile (le app), non dai siti vetrina.
- Parti dal repertorio (`repertorio.md`), non da zero: per ogni componente e schermata, famiglia per famiglia, ogni
  meccanismo è adottato con i valori del progetto, adattato o «non serve» con il perché; il codice di `repertorio/` si
  copia e si adatta, i ruoli prendono i valori misurati nella fase 3.
- Tutti i valori nel file dei token; i componenti li consumano; la pagina fa solo impaginazione.
- Ogni componente ha i suoi stati (fermo, passaggio, fuoco, premuto, spento, errore, attesa, vuoto), la sua entrata e
  la sua uscita, il suo riscontro.
- Movimento, interazioni, icone vive e grafica in movimento fanno parte di ogni passo, tarati per persona, con
  «riduci il movimento» e un budget (la pagina ferma non lavora).
- Il testo regge l'ingrandimento fin dal primo componente (rem per il testo, px per le forme, titoli con il tetto).
- Lavora su schermate vere della persona (almeno le principali), con i dati e i testi del prodotto vero.

**Produce.** Componenti e regole nel sistema, schermate di prova, e il catalogo con la forma di `catalogo.md`: ogni
sezione, ogni componente in tutti gli stati, ogni elemento con la sua scheda. Prima di dire finito, il controllo di
`catalogo.md`, «Quando è finito», con i numeri.

**Errori.** Movimento e icone trattenuti «per mostrare prima la struttura»: «non ci sono perché volevi prima mostrarmi
questo o perché li hai scartati?». Un sistema corretto ma vuoto, costruito dalle sole correzioni senza il lavoro
approvato: «nei design system che produci non c'è NULLA di quello che hai fatto su progetto-a» (31/10/2026). Il colore del marchio usato fuori da logo e nome. Una pagina con testata, piede e
schede sue accanto a quelle del sistema («non sono sicuro tu abbia applicato nella sua interezza il design system»).
Regole che nessuno potrebbe violare («giudica gli spazi dal compito»), al posto di regole vere: non guidano niente.

---

## Fase 5 — Guardare e giudicare

**Fai.**
- Foto a grandezza vera di ogni pagina a più misure (1440, 1024, 820, 390, 360, il pieghevole chiuso), in ogni stato
  e scena, in ogni lingua prevista; guardale tutte. La griglia di miniature serve solo da indice.
- Due passate: occhio da grafico (spazi, allineamenti, proporzioni, pesi, vuoti) e occhio da lettore (ogni frase letta
  come la legge la persona).
- Gli spazi: nessuna zona vuota per gran parte della pagina; blocchi larghi come il resto; un pezzo secondario non
  occupa un posto fisso.
- I gesti: clicca ogni pulsante, scheda, link, domanda, indice; prova da utente maldestro (doppio clic, clic fuori,
  indietro e avanti del browser, ricarica a metà, campi vuoti o sbagliati, solo tastiera, telefono e zoom).
- La domanda severa: *se me lo presentasse un altro, lo boccerei?* E: *è da lode o solo «funziona»?*

**Produce.** Un elenco di problemi diviso in prodotto, processo, funzionalità, esperienza e interfaccia, prima di
mostrare.

**Errori.** «Ma tu VEDI quello che fai o ti accontenti di averlo fatto?»: un giudizio indulgente su foto guardate. La
colonna vuota vista e «sistemata» lasciandola vuota. Due slide su undici guardate «a campione».

---

## Fase 6 — Provare

**Fai.** Vedi `references/prove.md`. In sintesi: tre motori, quindici dispositivi, testo grande e zoom, gesti a metà,
barra di scorrimento finta, tocco, movimento ridotto, destra a sinistra; una controprova per ogni prova nuova; per ogni
difetto trovato, un controllo automatico che cerca tutti i casi uguali.

**Produce.** I risultati con i numeri («105 casi puliti in Chromium, 105 in Firefox, 60 in WebKit»), le foto, e cosa
non è stato provato.

**Errori.** Un difetto corretto solo nell'esempio indicato («gli hyperlink devi correggerli tutti»). Prove che
passavano senza controllare (la regola delle coppie che non teneva, la ricerca che saltava il primo caso). Prove
invalidate ricostruendo il sito mentre giravano.

---

## Fase 7 — Mostrare

**Fai.**
- Apri il risultato in finestre vere sullo schermo della persona (computer e telefono), oltre alle foto.
- Racconta cosa è cambiato in parole semplici: cosa vede, cosa succede quando tocca. Niente nomi di file, classi o
  librerie, salvo che servano.
- Una domanda alla volta, solo se cambia il risultato, con la raccomandazione. Se la persona propone una cosa «sempre
  che serva», porta i fatti per decidere (chi altro lo fa, come) invece di darla per decisa o scartarla.
- Ciò che la persona vuole vedere prima di approvare resta nella pagina di prova finché non approva.

**Errori.** Tre proposte mostrate insieme invece di una. Domande tecniche su meccanismi invece che su cosa vede la
persona («non ho capito che cavolo mi stai chiedendo»).

---

## Fase 8 — Generalizzare dopo il sì

**Fai.**
1. Porta la correzione nel sistema come regola generale (token, componenti, comportamento), non nella pagina.
2. Cerca con un programma ogni elemento uguale o simile nelle altre pagine e applicala.
3. Scrivi la prova automatica e la sua controprova.
4. Documenta: la frase della persona, la data, il perché, dove sta la regola, come si prova.
5. Togli dal sistema ciò che la regola ha reso inutile (componenti non più usati).

**Esempio (24/10).** Dalla webapp: «progetto-a AI» con il carattere del logo, senza bordo → regola «ciò che sembra un
pulsante lo è» → prova che cerca le scritte con l'aspetto di un pulsante → trovata «Rispondi su WhatsApp» in un'altra
pagina, resa vera. Lo spegnersi dietro il palco → regola per finestre, fogli e pannelli → prova che apre una finestra
in ogni pagina e controlla pezzi spenti, cose fisse ferme, finestra accesa, transizioni intatte.

---

## Fase 9 — Salvare e riferire

**Fai.**
- Salva man mano in file del repository; carica i rami (copia di sicurezza) dicendo che non cambia niente altro.
- Non unire, non aprire PR, non pubblicare senza un comando esplicito per quella cosa.
- Nel resoconto: cosa hai fatto, i risultati delle prove con i numeri, cosa non è provato e perché (simulazioni, non
  telefoni veri), i tuoi errori per primi con la correzione, ciò che resta aperto.
- Aggiorna la documentazione del sistema e la memoria con ciò che è stato deciso.

**Errori.** «Pubblicato» detto per un caricamento («COME PUBBLICATO SENZA PR??????»). Un'analisi lasciata solo in chat
e persa. Un'affermazione sbagliata fatta passare in silenzio invece di correggerla.
