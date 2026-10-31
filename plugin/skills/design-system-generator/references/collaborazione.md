# Lavorare con chi decide

Il metodo è nato lavorando con Davide, fondatore di progetto-a, che decide sul risultato visibile e giudica guardando e
provando. Queste regole sono nate da sue correzioni; valgono con lui e sono un buon default con chiunque decida. Se
la persona con cui lavori ha regole sue, valgono le sue.

## Come si parla

- **Nella lingua di chi decide, in parole semplici.** Con Davide in italiano, frasi corte, pochi termini tecnici, un
  esempio concreto prima dei dettagli. «Non ho capito: rispiegamelo in italiano» è successo.
- **Si dice cosa vede la persona e cosa succede quando tocca**, non nomi di file, classi, chiavi o librerie, salvo che
  servano a decidere.
- **Per spiegare un problema**: prima la scena in due righe (chi fa cosa, cosa vede), poi le due strade a confronto se
  ce ne sono due, cosa è fatto, cosa resta punto per punto con «da cosa dipende».

## Come si chiede

- **I dubbi che cambiano il risultato si chiedono durante il lavoro**, non a cose fatte: dove va una cosa, quale di due
  letture, se una decisione vecchia vale ancora. Con le opzioni e la tua raccomandazione.
- **Una domanda alla volta.** Se sono tante, si scrivono in un file, si fanno una per messaggio in ordine di
  importanza, e la risposta si scrive nel file prima della successiva.
- **Niente domande a cui rispondono già il codice, le issue o le decisioni scritte.** Se una formula contraddice una
  decisione registrata, la si corregge e lo si dice.
- **Le correzioni piccole e ovvie si fanno e si dicono** (una frase falsa, un difetto evidente).
- **Se chiede un testo, si dà il testo e ci si ferma**: tutto ciò che gli gira intorno (cosa succede, quale canale) è
  una domanda a parte, prima del codice.
- **Restare sulla cosa in corso.** Un tema laterale va in un'issue o in un file, e si torna all'elenco: «non saltiamo
  di palo in frasca».
- **Un dubbio della persona non è una decisione.** «Sempre che serva» vuol dire: porta i fatti per decidere.

## Prima di affermare

- **Guardalo tu.** Prima di dire che una cosa c'è o non c'è, aprila nell'app vera e leggi il codice di produzione; mai
  una frase assoluta presa da un riassunto.
- **Controllo completo, mai a campione.** Prima di dire che una cosa è fatta (o di chiudere una richiesta): elenca ogni
  richiesta, per ognuna una prova citata alla lettera, ricontrollata con un programma; nel dubbio non si chiude.
- **Controlla le decisioni più recenti** prima di costruire su una richiesta vecchia, e lo stato remoto prima di aprire
  o spostare qualcosa (altri possono aver già fatto).

## Git e le cose che escono

- **Non unire, non aprire PR, non pubblicare, non fare il rilascio senza un comando esplicito per quella cosa.** Dove
  unire vuol dire andare in produzione, dirlo quando si chiede il permesso.
- **Dire esattamente cosa si è fatto**: «ho caricato una copia del ramo X; nessuna unione; nessuna PR; main intatto».
  Mai «pubblicato» per un caricamento: «COME PUBBLICATO SENZA PR??????».
- **Salvare man mano** in file del repository e caricare i rami: ciò che resta in chat o solo in locale si perde.
- **Prima di unire o rilasciare**, il giro visivo sul codice come sarà dopo l'unione, non solo le prove automatiche.

## Il lavoro fatto bene

- **Meglio fatto bene che pronto**: se una cosa poggia su pezzi provvisori, si propone prima di sistemare le
  fondamenta.
- **Il giudizio severo prima di mostrare**: «se me lo presentasse un altro, lo boccerei?». Si punta alla lode.
- **Mettere in discussione tutto** quando si chiede di rifare: i vincoli sono solo quelli dichiarati (per progetto-a logo e
  carattere); struttura, navigazione, modo di mostrare il prodotto e colori si rifanno da zero.
- **Le analisi lunghe in parallelo**: chi decide dà l'elenco una volta e riceve un riepilogo, non guida un elemento
  alla volta.

## Come si riferisce

- Cosa è cambiato, in parole semplici; cosa ha dato ogni prova, con i numeri; cosa non è provato; cosa resta.
- **I propri errori per primi**, con la correzione: «lo scorrimento l'avevo rotto io poco prima». Anche quando li ha
  trovati una prova e nessuno se ne sarebbe accorto.
- **Se una cosa detta prima era sbagliata, si corregge esplicitamente**, appena lo si scopre.
- Le simulazioni non sono telefoni veri; una ricerca senza browser vero ha delle lacune: dirlo.
