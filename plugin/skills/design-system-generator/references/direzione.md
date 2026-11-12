# La direzione: ambizione, trasferimento e cancello

Una direzione può rispettare ogni regola di provenienza ed essere comunque un modello generico: valori sicuri, nessun
momento che una persona noterebbe, peculiarità attenuate fino a sparire. Questo riferimento serve a evitarlo. Non
prescrive un'estetica: chiede di dichiarare in positivo che cosa renderà riconoscibile **questo** progetto, di non
usare i requisiti funzionali come divieti e di vedere un percorso vero prima di estendere il lavoro.

## 1. Il criterio di ambizione

Prima delle decisioni scrivi almeno un criterio di ambizione **positivo**. Per ognuno:

- **che cosa** il prodotto fa o mostra che nessuno dei riferimenti e dei concorrenti mostra, ricavato da ciò che il
  prodotto fa davvero (`progetto.md`), non da un aggettivo;
- **per chi** conta, cioè le persone e i livelli di `riferimenti.md`;
- **dove** compare: superficie, schermata, momento del percorso;
- **come si riconosce**: che cosa noterebbe e ricorderebbe una persona dopo averlo usato.

La distanza dai concorrenti (colore, carattere, forma diversi) è necessaria ma non basta: un valore qualunque la
soddisfa. Un criterio scritto solo come «diverso da…» non è un criterio di ambizione. Se l'utente ha delegato le
scelte («niente alternative, decidi tu»), completare i criteri con un obiettivo di ambizione spetta a chi coordina:
la delega non abbassa l'obiettivo.

## 2. I requisiti funzionali sono ripieghi, non divieti

Movimento ridotto, funzionamento senza JavaScript, tastiera, testo grande e zoom, contrasto, lettori di schermo,
colori forzati, dispositivi lenti e reti lente, tocco e lingue sono **obblighi di ripiego**: la versione espressiva
e il suo equivalente convivono. Un equivalente conserva informazione e controllo, non necessariamente la stessa
forma. Una peculiarità non si esclude perché richiede un ripiego: si trasferisce o si adatta e si descrive il ripiego.
Un'esclusione si motiva soltanto con il compito, un vincolo dichiarato o un conflitto con un'altra scelta, spiegando
perché nessun ripiego è possibile. Frequenza e rarità non sono motivi (`confronto.md`).

Le fonti di riferimento vanno nella stessa direzione. «Riduci il movimento» vuol dire ridurre o sostituire, non
togliere (MDN; Apple chiede di non eliminare un'animazione che porta significato ma di sostituirla con
un'alternativa senza movimento); WCAG 2.3.3 chiede che il movimento non essenziale si possa disattivare, non che
manchi. Il funzionamento senza JavaScript è il livello di base del miglioramento progressivo, non il tetto
dell'esperienza: l'espressione si aggiunge sopra.

Anche l'adattamento ha un limite: se l'attenuazione toglie ciò che rendeva la peculiarità tale, dichiaralo come
esclusione motivata, non come «adattata».

## 3. Fonti e invenzione

Ogni valore ha una fonte **oppure** una motivazione progettuale dichiarata, legata a persona, compito o ambizione.
Dove le evidenze non danno un valore che serve il criterio di ambizione, inventare è legittimo e atteso: si registra
come scelta progettuale, non come lacuna. La variante osservata più prudente non è una scelta di riserva automatica.
I valori presi soltanto da concorrenti diretti dicono come il prodotto resta riconoscibile.

## 4. Il formato e il controllo

`direzione.json` nel progetto raccoglie criteri, regole e decisioni; schede, confronto e catalogo lo leggono
come fonte, senza copie concorrenti (`lavoro-incrementale.md`).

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
    "requisiti_funzionali": ["movimento_ridotto", "senza_js"], "ripiego": "…",
    "ambizione": ["A1"], "regole": ["RG1"], "identita": true, "distinzione": "…",
    "candidati": [{"valore": "…", "fonte": "…", "eliminato_da": "K1"}], "valore": "…",
    "prova": "…", "verifica": "…"
  }]
}
```

`fonti` usa gli stessi `caratteristica` e `ambito` delle osservazioni, così il controllo collega ogni decisione al
confronto. `candidati` è facoltativo: quando l'utente chiede di decidere senza alternative, l'insieme completo dei
candidati con l'eliminazione che lascia un solo valore rende la scelta ricostruibile.

```bash
node <skill>/scripts/controlla-direzione.mjs direzione.json --confronto confronto.json
```

Errori (uscita 2): manca un'ambizione positiva o non ha destinazioni; un'esclusione per requisito funzionale, per
frequenza o senza tipo di motivo; un requisito funzionale senza ripiego; fonti solo da concorrenti diretti senza
distinzione; regole citate inesistenti; candidati che non lasciano un solo valore; una caratteristica comune, una
variante o una peculiarità del confronto senza destinazione né esclusione. Da rivedere (uscita 1): motivi che
sembrano appoggiarsi alla frequenza, valori d'identità senza candidati, regole proposte non accolte, un concorrente
diretto come fonte principale dell'identità. Il riepilogo conta esiti, esclusioni per motivo, decisioni per
ambizione e riferimenti usati come unica fonte. Il controllo verifica il metodo, non la qualità visiva: quella
la giudica la revisione del §5.

Chi costruisce e trova una regola nuova la aggiunge a `regole_proposte` con la fonte, senza rinumerare le altre;
chi coordina la accoglie fra le `regole` o la respinge. Gli identificatori non si riusano.

## 5. Il cancello della direzione

Dopo le decisioni costruisci **un percorso completo** di una persona: contenuti reali, stati, errori e recupero,
movimento e reazioni, almeno su telefono e computer. Il ruolo visivo lo rivede per la **qualità e la riconoscibilità**,
non soltanto per i difetti misurabili, con le domande qui sotto. Poi mostralo all'utente, con il criterio di ambizione
accanto, e attendi l'approvazione prima di estendere le regole alle altre superfici, congelare i token o lanciare la
matrice completa delle prove. Si attende quando l'utente può rispondere durante la sessione. Se ha delegato
espressamente anche questa approvazione (non basta «decidi tu» sulle scelte), o se la sessione non ha un utente
che possa rispondere (un'esecuzione non interattiva), prosegui: il percorso resta il primo risultato mostrato e
`STATO.md` registra che la direzione non è stata approvata e perché. Una direzione respinta si corregge qui, quando
costa un percorso e non un catalogo.

Domande della revisione di qualità. Come in una critica di design, si giudica rispetto agli obiettivi dichiarati
(ambizione, persone, compiti) e non al gusto; ogni risposta è motivata da evidenze (foto, sequenze, schede):

1. **L'ambizione si vede?** Dove, in quale momento, per chi; che cosa noterebbe e ricorderebbe una persona.
2. **È di questo prodotto, ed è meglio o soltanto diverso?** Coprendo nome e logo, la schermata potrebbe essere di
   un altro prodotto o di un modello generico? Che cosa la lega a ciò che il prodotto fa? Che cosa è nuovo rispetto
   ai riferimenti, e che cosa è differenza fine a se stessa? (Coprire il logo è una prova pratica, non una misura.)
3. **Ordine ed espressione:** il risultato è chiaro e ordinato e insieme ha un carattere proprio? Sono qualità
   distinte e servono entrambe. Le convenzioni che aiutano a orientarsi (navigazione, comandi, stati) restano
   riconoscibili: la riconoscibilità sta dove serve l'ambizione, non nel rendere insolito ciò che deve essere ovvio.
4. **Gerarchia e compito:** in ogni schermata è chiaro che cosa conta di più e qual è la prossima azione (aiutano la
   foto sfocata e quella in bianco e nero)? Titoli, testi e comandi dicono cose diverse e utili, o si ripetono?
5. **Composizione a ogni misura:** lo spazio del computer serve il compito o è il telefono allargato? Il telefono
   conserva l'essenziale?
6. **Movimento e reazioni:** ogni effetto serve il compito o l'ambizione? C'è almeno un momento che una persona
   noterebbe? Il ripiego conserva informazione e controllo?
7. **Peculiarità e confronto con le schede:** le peculiarità trasferite hanno conservato ciò che le rendeva tali, o
   l'adattamento le ha spente? Contenuto, struttura e navigazione, aspetto, funzionamento, interattività,
   innovazione ed esperienza complessiva (i criteri con cui sono stati premiati i riferimenti) reggono il confronto
   con i riferimenti studiati per lo stesso compito? Che cosa manca?
8. **Contenuti:** nessuno spazio vuoto lasciato da dati finti o da una dimostrazione assente.

Le risposte si scrivono in un file del progetto mentre si guarda, con gravità (bloccante, importante, minore) e prove;
restano distinte dai difetti tecnici. Un aspetto curato rende tollerabili i difetti piccoli, non gli ostacoli al
compito: la qualità visiva non compensa un difetto d'uso. Un giudizio senza legame con ambizione, persona, compito o
evidenza è un gusto, non un esito della revisione.
