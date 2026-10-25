# La scheda degli elementi fatta dalle foto

Il metodo `schede-da-foto` dello storico: la stessa scheda per ogni vincitore di ogni edizione, fatta guardando le foto
e i testi raccolti da `scripts/misura-vincitori.mjs --foto`. Serve a confrontare le edizioni con lo stesso metodo. Non
sostituisce la visita da persona (`references/riferimenti.md`, sezione 3), che prova i gesti e vede di più: per questo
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
- **parola-gigante-come-cartello** — `si` se una parola o un nome breve (al massimo tre parole) è alto almeno un
  quinto della foto o largo almeno metà, e fa da insegna del posto: il nome del sito, della sezione, del prodotto, della
  storia. Una frase o un titolo di più di tre parole non conta, anche se grande.
- **due-voci-di-scrittura** — `si` se si vedono due famiglie di caratteri chiaramente diverse (per esempio con le
  grazie e senza, oppure espressiva e monospaziata), una grande per il messaggio e una piccola per dati, etichette o
  comandi. La sola differenza di grandezza, di peso o di maiuscolo nella stessa famiglia non basta.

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

## Quanto ci si può fidare (confronto del 25/10/2026)

Le schede da foto del 2026 sono state confrontate con le schede fatte da persona per progetto-a sugli stessi 23 siti web.
In tutto le foto ritrovano 89 dei 250 meccanismi visti da persona (36%) e ne aggiungono 86. Il motivo è chiaro:
- **si riconoscono** i meccanismi che si vedono senza toccare: azione principale ferma (9 su 10), fondo color carta
  (5 su 6), segno fatto a mano (4 su 5), parola gigante (4 su 6), due voci di scrittura (9 su 14), tondo per ciò che
  si tocca (4 su 6, ma con 8 «si» in più);
- **non si riconoscono** quelli che vivono nei gesti: tornare indietro senza perdere il posto (0 su 9), che cosa
  succede dopo un'azione (0 su 5), corto subito e lungo a richiesta (1 su 15), filtri (0 su 6), e alcuni visivi che si
  capiscono solo percorrendo il sito (un colore pieno per sezione, 4 su 15).

Per questo dalle foto **si contano solo i meccanismi affidabili**, elencati in `calibrazione.json` (almeno 5 casi visti
da persona e almeno il 60% ritrovato). Gli altri si rilevano solo con la visita da persona, con i gesti.

Una seconda prova, lo stesso giorno: **due letture indipendenti delle stesse foto**. La prima lettura (un agente per
anno, senza criteri scritti) e la seconda (criteri scritti, agenti con gli anni mescolati) si accordavano bene su azione
ferma, fondo caldo e segno a mano (kappa di Cohen 0,70–0,86), poco su tondo, parola gigante e due voci (0,36–0,50): ogni
agente li intendeva a modo suo. Una terza lettura con gli stessi criteri della seconda, su 30 siti, ha dato 0,83 per il
tondo, 0,65 per la parola gigante e 0,92 per le due voci: con i criteri scritti tutti e sei si giudicano in modo costante.
Regola: un meccanismo si conta dalle foto se il kappa fra due letture con gli stessi criteri è almeno 0,6
(`calibrazione.json`, `accordo_stessi_criteri`). La prova foto contro persona è stata fatta prima dei criteri scritti:
va rifatta con i criteri, sui siti vivi del 2026. Il confronto si
rifà quando cambiano il modello che compila le schede o il modo di fotografare.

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
