# WCAG AA: dove è obbligatorio e come entra senza ridurre l'estetica

Decisione del proprietario del 26/12/2026. Sostituisce, per le superfici qui sotto, quella del 13/11/2026 che
escludeva WCAG ovunque.

## Dove vale

| Superficie | WCAG AA |
|---|---|
| Backoffice, pannelli di amministrazione e interfacce di lavoro di SaaS, ERP e simili | **Obbligatorio, tutti i criteri A e AA** |
| Applicazioni: webapp, miniapp (anche dentro un'altra app), app mobile e desktop | **Obbligatorio, tutti i criteri A e AA** |
| Siti web e materiali di comunicazione (vetrine, pagine di lancio, presentazioni, post) | Non richiesto: non è un obiettivo, una soglia né un motivo per attenuare |
| Video in motion graphics e motion design | Non deciso: non si applica e non si propone una regola |

Le animazioni dell'interfaccia di un'applicazione fanno parte dell'applicazione. Un video dentro un'applicazione resta
fra le cose da decidere, ma WCAG vale per pagine intere: finché i criteri sui video (1.2.x, 2.2.2, 2.3.1) non sono
soddisfatti, quella pagina non si dichiara conforme e lo si dice al proprietario. Se sito e applicazione condividono
un sistema, l'obbligo riguarda i token e i componenti come li usa l'applicazione; il sito può avere varianti sue. Accesso,
registrazione e pagamento che portano dentro l'applicazione seguono l'applicazione. Una superficie che non rientra
chiaramente in una riga si chiede al proprietario. Un progetto può dichiarare di più, mai di meno senza una sua decisione.

La classificazione di ogni superficie si scrive in `progetto.md`, alla riga «Superfici», all'inizio del lavoro.

**La versione è l'ultima Raccomandazione pubblicata dal W3C**, non una bozza: a dicembre 2026 è la **2.2** (WCAG 3.0 è ancora una bozza). All'inizio del lavoro si
controlla su `https://www.w3.org/TR/WCAG/` se ne è uscita un'altra, e si scrive quale si è usata.

## Quando entra nel lavoro

**Non cambia la ricerca.** L'analisi del progetto, le categorie, i vincitori, le visite e i tratti comuni restano gli
stessi: un riferimento non si scarta e non si declassa perché non rispetta WCAG. Le sue misure si riportano come sono.

**Entra quando si rende la prima direzione**, non alla fine: correggere i colori di un sistema già approvato cambia
l'aspetto che il proprietario ha scelto. Chi rende parte dalla base estetica e trova la forma conforme che conserva
l'effetto. Un colore che non regge come testo può reggere come fondo, area, tratto spesso o accento accanto a un testo leggibile; un
movimento resta, con il comando o la variante che il criterio chiede. In `direzione.json` è una decisione «adattata», con
ciò che cambia rispetto al riferimento: non «esclusa».

**Non è una scusa per un risultato timido.** La scheda di giudizio e il confronto con i riferimenti restano gli stessi.
Conforme e spento è respinto quanto bello e non conforme. Se un effetto importante non ha una forma conforme, chi rende
lo mostra al proprietario con le alternative provate: non lo toglie in silenzio e non lascia la violazione.

## Come si verifica

Il W3C chiede prove automatiche e valutazione umana insieme: gli strumenti vedono solo una parte dei criteri.

1. **Contrasto reso.** In `metodo.config.mjs` si dichiara `contrasto: {normale: 4.5, grande: 3}` e gira
   `contrasto-qa.mjs`, in ogni tema e stato. Riguarda i testi: bordi dei campi, icone, stati e fuoco (almeno 3:1 contro
   ciò che hanno accanto, quando servono a capire) si misurano a parte. Ciò che esce «da guardare» si guarda.
2. **Esame automatico.** `lighthouse_audit` di Chrome MCP, o `axe-core` se il progetto lo ha già, sulle pagine e sui
   loro stati aperti (menu, finestre, errori). Zero errori è l'inizio, non la prova; il punteggio non si
   riporta come conformità. In axe la regola `target-size` (criterio 2.5.8) è spenta di serie: si accende o si misura a mano.
3. **A mano, un percorso intero alla volta:** solo tastiera, con il fuoco sempre visibile e mai coperto; nome, ruolo e
   stato di ogni comando nell'albero di accessibilità; testo al 200%, pagina larga 320 px senza scorrere di lato, spaziatura
   del testo aumentata; errori spiegati con parole e non solo con il colore; aree da toccare; alternative al
   trascinamento; movimento che si può fermare; accesso senza prove di memoria.
4. **L'elenco dei criteri.** `wcag.md` nella cartella del metodo: una riga per ogni criterio A e AA della versione usata,
   con esito (sì, no, non applicabile) e prova. «Non applicabile» dice perché. Un criterio senza prova è «non
   verificato», non «sì».

Per le app native si usano gli strumenti della piattaforma e la guida del W3C su come leggere i criteri fuori dal
web; ciò che si è provato solo in un browser si dichiara.

**Alla consegna** si scrive «WCAG AA» solo se ogni criterio applicabile è «sì», su pagine intere, percorsi completi e
tutte le larghezze previste. Altrimenti si dice quali mancano. Un criterio non rispettato in una superficie obbligata è un
problema importante; è bloccante se impedisce a qualcuno di completare un compito.
Una prova con un vero lettore di schermo o con persone che lo usano, se non c'è stata, si dichiara.

## I criteri della 2.2 (31 A, 24 AA)

**A:** 1.1.1 alternative testuali · 1.2.1 solo audio o solo video · 1.2.2 sottotitoli · 1.2.3 audiodescrizione o testo ·
1.3.1 informazioni e relazioni · 1.3.2 sequenza · 1.3.3 caratteristiche sensoriali · 1.4.1 uso del colore · 1.4.2 controllo
dell'audio · 2.1.1 tastiera · 2.1.2 nessuna trappola · 2.1.4 scorciatoie a un tasto · 2.2.1 tempi regolabili · 2.2.2 pausa,
stop, nascondi · 2.3.1 lampeggi · 2.4.1 salto di blocchi · 2.4.2 titolo della pagina · 2.4.3 ordine del fuoco · 2.4.4 scopo del
link · 2.5.1 gesti · 2.5.2 annullamento del puntatore · 2.5.3 etichetta nel nome · 2.5.4 azioni con il movimento · 3.1.1 lingua
della pagina · 3.2.1 al fuoco · 3.2.2 all'immissione · 3.2.6 aiuto coerente · 3.3.1 identificazione degli errori · 3.3.2 etichette
o istruzioni · 3.3.7 dati non richiesti due volte · 4.1.2 nome, ruolo, valore.

**AA:** 1.2.4 sottotitoli in diretta · 1.2.5 audiodescrizione · 1.3.4 orientamento · 1.3.5 scopo dei campi · 1.4.3 contrasto ·
1.4.4 testo ingrandito · 1.4.5 immagini di testo · 1.4.10 riflusso · 1.4.11 contrasto di ciò che non è testo · 1.4.12 spaziatura
del testo · 1.4.13 contenuti al passaggio o al fuoco · 2.4.5 più percorsi · 2.4.6 titoli ed etichette · 2.4.7 fuoco visibile ·
2.4.11 fuoco non coperto · 2.5.7 trascinamento · 2.5.8 dimensione delle aree · 3.1.2 lingua delle parti · 3.2.3 navigazione
coerente · 3.2.4 identificazione coerente · 3.3.3 suggerimenti sugli errori · 3.3.4 prevenzione degli errori legali,
finanziari e sui dati · 3.3.8 accesso accessibile · 4.1.3 messaggi di stato.

Il 4.1.1 è stato tolto dalla 2.2. I nomi qui sono riassunti: per giudicare si apre il testo del criterio.

Fonti: [WCAG 2.2](https://www.w3.org/TR/WCAG22/),
[conformità](https://www.w3.org/WAI/WCAG22/Understanding/conformance.html),
[WCAG2ICT](https://www.w3.org/TR/wcag2ict-22/) per il software fuori dal web e
[WCAG2Mobile](https://www.w3.org/TR/wcag2mobile-22/), ancora in bozza;
[regole di axe](https://github.com/dequelabs/axe-core/blob/develop/doc/rule-descriptions.md). Lette il 26/12/2026.
