# writer: progetto della prima versione

Decisioni del proprietario (05/12/2026): nome `writer`; un solo modello, quello della sessione; altri
modelli come giudice solo opzionali e mai bloccanti; le risposte in chat non passano da writer; i difetti
si trattano come insieme, senza un difetto principale; prima versione = due varianti da confrontare in una
prova alla cieca, poi hook e cancelli solo se la misura li giustifica. Ricerca:
`/workspace/RSNNC/documenti/scrittura-ricerca-2026-12-05.md`. Revisione avversaria (Fable) accolta in
gran parte: il difetto nasce dal contenuto prima che dalla forma.

## Che cosa si costruisce

Tutto in `plugin/skills/writer/` più due ruoli. Niente hook, niente cancello, niente modifica al routing
dei prompt in questa versione.

### Variante A (minima)
La skill `writer` caricata nella conversazione principale: brief obbligatorio, conoscenze sui difetti e
sui generi, una bozza scritta dal modello principale, resoconto dello script allegato.

### Variante C (completa)
1. **Brief nel filo principale.** Contiene: genere; pubblico e che cosa sa già; la posizione o la
   decisione in una frase; le parole del proprietario tra virgolette e i percorsi dei file sorgente
   (non parafrasi); fatti con nome, numero o fonte; ciò che resta aperto; lunghezza massima. Se manca la
   posizione o il contenuto, il modello principale lo chiede al proprietario prima di scrivere.
2. **`brief_check.py`**: controllo deterministico del brief (campi presenti, almeno una citazione o un
   percorso esistente, almeno un fatto con cifra/nome/fonte, posizione non vuota). Blocca solo l'avvio
   della scrittura, non il testo.
3. **Ruolo `writer`**: contesto pulito, modello della sessione (nessun modello fissato), legge brief e
   file sorgente, scrive una bozza seguendo il profilo del genere. Non inventa fatti: ciò che manca va
   nell'elenco delle domande aperte.
4. **`conteggi.py`**: resoconto deterministico, italiano e inglese, dei segnali contabili (vedi sotto).
   Solo resoconto con righe citate; nessuna soglia, nessun blocco.
5. **Ruolo `editor`** (il «tagliatore»): contesto pulito, modello della sessione. Compiti verificabili:
   segna ogni affermazione non presente nel brief o nei file; verifica che la posizione sia scritta in
   testa; toglie ciò che si può togliere senza perdita; risolve i punti del resoconto dove ha senso. Non
   giudica il gusto e non riscrive il testo da capo.
6. **Consegna**: testo, elenco dei tagli, affermazioni non verificate, domande aperte.

### Modalità «testo dell'autore»
Se il testo di partenza è del proprietario: correzioni minime proposte come elenco, mai una riscrittura.
`modifiche.py` misura la quota di parole cambiate (diff a parole) e la consegna la riporta; tetto
indicativo del 15%, oltre il quale si chiede.

### Difetti trattati (insieme)
Didascalia e autospiegazione (annunci, meta-commenti, riassunti finali, morale spiegata, parafrasi,
spiegare ciò che il pubblico sa); posizione neutra; tutto in positivo, difetti nascosti; stile nominale;
parole di fiducia ed emozione; autorità generiche; riferimenti vaghi; tutto chiuso e in ordine; parole e
costrutti firma («non solo… ma», «non X, ma Y», terne, trattino a effetto, domande retoriche); calchi
dall'inglese in italiano; allungare il testo.

### `conteggi.py` (solo libreria standard)
Liste per lingua, con riga e frase citate: annunci e meta-commenti; chiusure riassuntive; parafrasi
(«cioè», «in altre parole», «in other words»); parole di fiducia/emozione; autorità generiche («gli
esperti», «studies show»); costrutti firma; calchi lessicali comuni (es. «impattare», «fare la
differenza», «giocare un ruolo»); trattini lunghi; domande retoriche. Indice nominale euristico
(suffissi -zione/-mento/-ità, -tion/-ment/-ness per 100 parole), dichiarato come stima. Nessuna soglia
finché la prova non dice che i numeri seguono le scelte del proprietario.

### Profili di genere nella prima versione
- **Sito/pagina pubblica**: prima ciò che il lettore ottiene, poi come; frasi che il lettore non deve
  rileggere; niente spiegazioni di ciò che vede già; ogni affermazione verificabile nel prodotto.
- **Report/documento**: risposta in testa (piramide); titoli che dicono la tesi; numeri con fonte;
  limiti e decisioni aperte in vista; «so what» una volta sola.
Rinviati: pagina di vendita (serve una scheda distillata dal manuale di vendita), blog, testi lunghi.

### Ruoli e host
- Claude Code: `plugin/agents/writer.md`, `plugin/agents/editor.md` senza `model:` (eredita la sessione).
- Codex: `codex/agents/swissknife_writer.toml.in` e `swissknife_editor.toml.in` con il modello della
  sessione (da verificare a runtime che cosa fa Codex se `model` manca).
- La skill viene copiata nei progetti Codex come `design-system-generator` (`SHARED_SKILLS`).

## Prova alla cieca (prima di qualsiasi hook o cancello)

- 24 compiti veri dai progetti del proprietario (12 testi pubblici, 12 report/documenti; almeno metà in
  italiano), banco in `/workspace/RSNNC/documenti/writer-banco/` fuori dalla repo; progetto-e anonimizzato.
  Per ogni compito un brief costruito una volta sola dal materiale sorgente e uguale per tutti i bracci.
- Bracci: modello normale (stesso brief come richiesta libera, senza skill), A, C. Una generazione per
  braccio, nessuna scelta a mano, tutte le uscite conservate. Claude su 24, Codex su 12.
- Cecità: uno script assegna sigle casuali, mescola l'ordine, uniforma il formato; la chiave resta in un
  file che si apre solo alla fine.
- Il proprietario per ogni coppia: preferenza e voto assoluto (così / con ritocchi / da rifare).
- Criterio deciso prima: writer (C) vince se preferito in almeno 17 coppie su 24 (segni, una coda,
  p≈0,032) e se almeno metà dei suoi testi è «così» o «con ritocchi»; C si tiene solo se batte anche A;
  un fatto inventato boccia quel testo. 6 coppie ripresentate a ordine invertito per la coerenza del
  giudizio (sotto 5 su 6 la prova non decide). Conteggi riportati per i bracci, non usati come criterio.
- Limite: 24 coppie vedono solo effetti grandi (preferenza intorno al 70% o più).

## Correzioni dopo il contraddittorio con Codex (gpt-6-astra, 05/12/2026)

Risposta integrale: `/tmp/claude-1000/s/150600714476/scratchpad/codex-contraddittorio-1/risposta.md`
(effimera; i punti accolti sono qui). Valgono sopra le sezioni precedenti dove le contraddicono.

1. **Pacchetto di contenuti, non brief di C.** Ogni compito del banco ha un pacchetto neutro (richiesta
   vera, pubblico, fonti già preparate, decisioni prese, vincoli), congelato prima delle generazioni.
   Il braccio normale riceve una richiesta competente e naturale con lo stesso pacchetto; A e C ci
   costruiscono il proprio brief. Stesso modello e stesso ragionamento, sessioni nuove, nessuna ricerca
   delegata durante la prova.
2. **Prova preliminare.** 24 compiti non decidono: con preferenza reale 70% la soglia 17/24 riesce nel 56%
   dei casi. Per ogni compito il proprietario ordina i tre testi (pari merito ammessi): da un ordinamento
   escono i confronti C-normale e C-A. Il banco è distribuito per progetto, genere e lingua (12 it, 12 en
   circa). Codex su 12 compiti serve a scoprire problemi di integrazione, non a concludere.
3. **Regole fissate prima.** Pari merito e «nessuno usabile» ammessi e riportati; generazioni fallite e
   richieste di chiarimento conservate e contate; «con ritocchi» = meno di 5 minuti di lavoro del
   proprietario. Al giudizio si mostrano solo i testi, formato esterno uniforme; spiegazioni, tagli e
   conteggi dopo. Le ripetizioni a ordine invertito sono un segnale da esaminare, non un veto.
4. **`brief_check.py` segnala, non blocca.** Campi mancanti e riferimenti illeggibili; non giudica la
   sufficienza del contenuto. Il brief distingue obiettivo, decisioni prese e questioni aperte; la
   posizione non è obbligatoria per testi informativi o esplorativi.
5. **Editor con due controlli simmetrici:** aggiunte senza sostegno e omissioni di ciò che serve (limiti,
   condizioni, controesempi). Distingue fatti documentati, inferenze e proposte. Per ogni intervento:
   passaggio, problema, modifica minima. Può concludere «nessuna modifica utile». Nella prima prova i
   conteggi non entrano nelle sue istruzioni: sono un'osservazione finale.
6. **Ruoli che seguono la sessione.** In Codex l'assenza di `model` non basta (modello allo spawn →
   `agents.default_subagent_model` → modello del padre): il modello si passa allo spawn, e il lanciatore va
   esteso per generare i ruoli writer/editor fuori dalla tabella di design. Da verificare a runtime anche
   in Claude Code.
7. **`conteggi.py` = occorrenze da esaminare**, con posizione e contesto, numero assoluto e per 100 parole;
   esclude codice, URL e citazioni; suffissi con i plurali; nessun voto complessivo.
8. **Testo dell'autore senza soglia.** Interventi puntuali prima/dopo con motivo; correzioni formali
   separate dai cambi di significato, segnalati anche se toccano una parola. Il diff è solo descrittivo.
   La modalità ha casi propri: non si valuta col banco delle bozze.
9. **I profili di genere sono scelte editoriali da provare**, non conseguenze dimostrate dalla ricerca
   (nessuno studio su report o pagine pubbliche in italiano).
10. **Casi di sviluppo separati dal banco finale** (testi di riserva dell'inventario), così le istruzioni
    non si tarano sui testi che poi si giudicano.

## Decisione del 22/12/2026: writer agnostico, con lo stile come scelta (0.59.0)

Vale sopra le sezioni precedenti dove le contraddicono, compresa «il modello non riscrive» del 5-6/12.

- **Conservare le parole di chi scrive non è un obiettivo**, salvo nella correzione: il plugin scrive per chiunque. Restano
  obiettivi i fatti, le opinioni con la loro forza e i motivi. La distanza dalle parole (`distorsione.py`) si guarda solo
  nella correzione.
- **Lo stile è il tono scelto** oppure `mio-stile`, da uno o più testi indicati dall'utente. Gli esempi danno lo stile e mai i
  fatti: `fatti.py` cerca numeri, nomi, link e frasi intere passati dall'esempio al testo.
- **Un testo esistente si corregge o si riscrive**, a scelta dell'utente, che può volerlo diverso perché è scritto male.
- **Prova dal vivo** (Claude Code, una generazione per caso, senza annotatori): riscrittura di un avviso burocratico, correzione
  di appunti, richiesta ambigua, stesso annuncio con lo stile di Jerome K. Jerome e in tono diretto, stessa proposta con lo
  stile di due messaggi di chat e in tono diretto. Nessun numero, nome o link perso o inventato, nessuna frase copiata
  dagli esempi. Non provato in Codex.
