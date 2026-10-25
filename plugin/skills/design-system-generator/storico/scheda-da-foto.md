# La scheda degli elementi fatta dalle foto

Il metodo `schede-da-foto` dello storico: la stessa scheda per ogni vincitore di ogni edizione, fatta guardando le foto
e i testi raccolti da `scripts/misura-vincitori.mjs --foto`. Serve a confrontare le edizioni con lo stesso metodo. Non
sostituisce la visita con i gesti (`references/riferimenti.md`, sezione 3), che prova i gesti e vede di più: per questo
le due cose hanno metodi diversi nello storico.

## Che cosa si riceve, per ogni sito

- `c-01.jpg` la pagina appena caricata al computer (1440×900), `c-02.jpg` con il mouse passato sopra, `c-03.jpg`…
  `c-08.jpg` scorrendo verso il basso;
- `t-01.jpg`… le schermate al telefono (390×844), appena caricata e scorrendo;
- accanto a ogni foto, un `.txt` con i testi che si vedevano: titoli, pulsanti (segnati «si tocca»), voci di menu,
  etichette;
- l'elenco dei meccanismi già noti, con il loro id: `node scripts/storico.mjs meccanismi`;
- nel file di misura del sito: se la finestra dei cookie è stata accettata (`consenso`), se la pagina era un blocco
  (`bloccato`: allora quel lato non si analizza) e se viene dall'archivio o dal sito vivo (`pagina`).

## Che cosa si fa

1. Si guardano **tutte** le foto, in ordine, a grandezza piena, e si leggono i testi. Prima di scrivere si sa che
   cosa fa il sito e per chi.
2. Per **ogni meccanismo** dell'elenco si dà uno di tre esiti:
   - `si`: si vede in almeno una foto; si dice quale foto e che cosa si vede, in una frase;
   - `no`: le foto mostrano abbastanza della pagina e il meccanismo non c'è;
   - `non si vede`: per saperlo servirebbe un gesto che le foto non hanno (aprire, scegliere, sbagliare, finire un
     percorso).
   Un meccanismo si riconosce anche con uno stile diverso: l'anello che si consuma e l'arco da 0 a 100 sono lo stesso
   meccanismo.
3. Si scrivono gli **elementi nuovi** che non stanno in nessun id, se ricorrono nella pagina o sembrano un modo
   preciso di guidare la persona: famiglia (`struttura`, `navigazione`, `forma`, `colore`, `tipografia`, `immagine`,
   `movimento`, `suono`, `testo`, `gesto`, `risposta`, `avanzamento`, `dati`, `fiducia`, `aiuto`), elemento con parole
   semplici, cosa fa per la persona, foto.
4. Regole: solo ciò che sta in una foto o in un testo raccolto; niente dal nome del sito, dalla sua fama o dalla
   memoria; nel dubbio fra `si` e `no`, `non si vede`.

## I meccanismi affidabili, come si giudicano

Criteri scritti il 25/10/2026, dopo che le schede di agenti diversi avevano giudicato in modo diverso gli stessi casi
(una frase grande contata o no come «parola gigante», la sola differenza di grandezza contata o no come «due voci»).
Valgono per tutte le edizioni; se cambiano, si rifanno le schede di tutte le edizioni del confronto.
I criteri della parola gigante e delle due voci sono stati riscritti la sera del 25/10/2026 sulla definizione della
visita con i gesti: nella prima stesura (un nome di al massimo tre parole; due famiglie diverse) erano più stretti di
come li intendeva la visita. Le due voci così reggono; la parola gigante no, in nessuna delle due stesure, e non si
conta dalle foto («Quanto ci si può fidare», sotto): al suo posto si misura il testo gigante. Il suo criterio resta qui
perché le prove si possano rifare.

- **azione-principale-ferma** — `si` se un comando che porta all'azione principale del sito (comprare, iscriversi,
  scaricare, prenotare, donare, cominciare, contattare: «Sign up», «Get started», «Buy», «Donate», «Let's talk») resta
  visibile nello stesso punto in almeno due foto prese a scorrimento diverso: in una barra fissa, in un tasto fisso in
  basso, in una linguetta fissa sul bordo. Una barra fissa con solo logo, voci di menu o «Menu» non basta. `no` se la
  pagina scorre in almeno due foto e nessun comando d'azione resta fermo.
- **fondo-caldo-color-carta** — `si` se il fondo pieno dietro un testo da leggere, in almeno una foto, è crema, avorio,
  beige o color carta (chiaro e tendente al giallo o all'arancio: non bianco, non grigio freddo). Una foto o
  un'illustrazione calda non conta: conta il fondo dietro il testo.
- **segno-fatto-a-mano** — `si` se nell'interfaccia o nella grafica del sito c'è un segno disegnato a mano: tratto
  irregolare, pennellata, scarabocchio, scrittura a mano, disegno a linea unica. Conta anche un titolo in scrittura a
  mano. Non contano le foto di oggetti dipinti né un carattere tipografico regolare con le grazie.
- **tondo-si-tocca-rettangolo-contenuto** — `si` se le due forme si dividono i ruoli: i comandi che si toccano
  (pulsanti, filtri, etichette cliccabili) sono tondi o a pillola **e** i contenuti (immagini, schede, riquadri) sono
  rettangoli con angoli vivi o appena arrotondati. `no` se pulsanti e contenuti hanno la stessa forma (tutto tondo o
  tutto squadrato) o se i pulsanti sono rettangoli. Servono almeno un pulsante e un contenuto visibili.
- **parola-gigante-come-cartello** — `si` se una parola o una frase breve (al massimo cinque parole) è così grande da
  dominare la foto (alta almeno un quinto della foto o larga almeno metà) e segna il posto: il nome del sito, della
  sezione, del prodotto, oppure lo slogan che fa da titolo di quella parte (per esempio una sola parola enorme al
  centro della pagina, o il titolo di ogni sezione largo quanto lo schermo). Un titolo normale, anche grande, che non
  domina la foto non conta; una frase di più di cinque parole non conta. **Criterio bocciato**: al telefono quasi ogni
  titolo è largo metà dello schermo, e così risulta «si» nel 70–83% dei siti contro il 20% della visita. Al suo posto
  c'è la tendenza misurata `testo-gigante` (sotto).
- **due-voci-di-scrittura** — `si` se il testo grande del messaggio e il testo piccolo di dati, etichette o comandi
  hanno due voci ben distinte, e ognuna tiene il suo compito: due famiglie diverse (con le grazie e senza, espressiva e
  monospaziata) **oppure** la stessa famiglia con un taglio che cambia carattere (stretta contro larga, nerissima contro
  leggera, maiuscolo spaziato contro testo normale): per esempio un bastone larghissimo e nero per titoli e numeri e
  uno piccolo e leggero per la frase che spiega, o maiuscole strette per le etichette e un tondo largo per i testi. `no` se titoli ed etichette sono lo stesso testo, solo più grande o più piccolo.

## Che cosa si restituisce

Un file JSON per sito, nella cartella delle schede dell'edizione:

```json
{
  "sito": "nome-del-sito",
  "foto_guardate": 12,
  "cosa_fa": "una frase: che cosa fa il sito e per chi",
  "meccanismi": {
    "dove-sei-quanto-manca": {"esito": "si", "foto": "c-04", "nota": "passi numerati 1/4 in cima al modulo"},
    "filtri-visibili": {"esito": "no"},
    "dopo-ogni-azione-cosa-succede": {"esito": "non si vede"}
  },
  "nuovi": [
    {"famiglia": "movimento", "elemento": "le immagini si allargano a tutto schermo scorrendo", "per_la_persona": "porta dentro il racconto", "foto": "c-05"}
  ]
}
```

## Quanto ci si può fidare (prove del 25/10/2026)

Due prove, tutte e due con i criteri scritti sopra; numeri e file in `calibrazione.json`.

**Le foto contro la visita con i gesti.** Sugli stessi 23 siti web del 2026, le schede dalle foto dal vivo contro le
schede della visita fatta per progetto-a, che apriva, scorreva e sceglieva. Un meccanismo si conta dalle foto se la visita
l'ha visto in almeno 5 siti e le foto ne ritrovano almeno il 60%:
- **si contano**: azione principale ferma (7 su 10), due voci di scrittura (9 su 14, con il criterio riscritto), tondo
  per ciò che si tocca (4 su 6), fondo color carta (4 su 6), segno fatto a mano (3 su 5, al limite);
- **non si conta**: la parola gigante. Con la prima stesura del criterio (un nome di al massimo tre parole) le foto
  ritrovano 2 dei 6 siti della visita; con la seconda (fino a cinque parole, slogan compresi, alta un quinto o larga
  metà della foto) 3 su 6, ma dicono «si» quasi ovunque. Al suo posto si misura (sotto, «Il testo gigante, misurato»);
- tutti gli altri meccanismi vivono nei gesti (tornare indietro senza perdere il posto, che cosa succede dopo
  un'azione, corto subito e lungo a richiesta, filtri…) e dalle foto non si vedono: si rilevano solo con la visita.

**Due letture con gli stessi criteri.** Agenti diversi, con gli anni mescolati, sulle stesse foto: azione ferma, fondo
caldo e segno a mano si accordano con kappa di Cohen 0,70–0,86; tondo 0,83; due voci 0,93 con il criterio riscritto.
Un meccanismo si conta solo se il kappa è almeno 0,6. Un kappa alto non basta da solo: con la seconda stesura la parola
gigante ha kappa 1,0 perché quasi tutto è «si».

Le prove si rifanno quando cambiano il modello che compila le schede, il modo di fotografare o i criteri.

**Il testo gigante, misurato.** Al posto della parola gigante dalle foto, `misura-vincitori.mjs` (versione 4) registra
il testo breve più grande della pagina al computer (`tipografia.grande`: il testo visibile più alto in px, se il suo
blocco ha al massimo cinque parole), e la tendenza `testo-gigante` conta i siti con almeno 144 px a 1440 px. La soglia
(un decimo della larghezza della finestra) è stata fissata prima di guardare i risultati. Due prove:
- contro la visita con i gesti, sugli stessi 23 siti web del 2026 dal vivo: ritrova 4 dei 6 siti della visita, con 3
  «si» in più (7 su 23 in tutto). Conta perché la regola è la stessa delle foto (almeno 5 siti nella visita, almeno il
  60% ritrovato) e la misura non ha bisogno di un secondo lettore;
- archivio contro vivo, sugli stessi 19 siti del 2026: lo stesso «si» o «no» in tutti, e l'altezza entro il 15% in 17.

Non è la stessa cosa della parola gigante della visita: conta un testo gigante qualunque, anche una cifra o una lettera
decorativa (un anno enorme sullo sfondo), e non chiede che segni il posto. Quando un sito divide un titolo in lettere per
animarlo, il testo registrato è una lettera sola, ma l'altezza è quella del titolo e decide quella.

## Il conteggio

`node scripts/storico.mjs conta-schede <cartella delle schede> <anno> [siti.json gruppo]` conta i `si` dei soli
meccanismi affidabili (gli altri finiscono in `non_contati_dalle_foto`) e dà le tendenze dell'edizione con
`rilevato: "schede-da-foto"`, da copiare nel file dell'edizione. Con l'elenco dei siti e un gruppo («sito») contano solo
i siti di quel gruppo, senza le copie d'archivio segnate `qualita: "rotta"`, come per le misure. I `non si vede` restano
nel campione; una scheda in cui nessun meccanismo contato ha `si` o `no` (pagina d'errore, solo la finestra dei cookie)
esce dal campione ed è elencata in `senza_niente_da_giudicare`.

Per le edizioni passate le istruzioni chiedono solo i meccanismi affidabili e avvertono che le foto vengono
dall'archivio. Per confrontare gli anni con lo stesso metodo, tutte le edizioni del confronto si fotografano dalla copia
d'archivio alla data del premio, anche l'ultima: la visita dal vivo resta come taratura.

Gli elementi nuovi si raggruppano a mano per meccanismo: quelli che compaiono in almeno 3 siti diventano un id nuovo,
aggiunto all'elenco per le edizioni dopo.
