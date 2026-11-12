# Coordinare il lavoro senza duplicarlo

Usa questo riferimento quando più incarichi, runner o cicli di correzione condividono prove e risultati.
Per un intervento semplice bastano le regole pertinenti: non serve una nuova gerarchia di documenti.

## Piano dei casi

Deriva i casi dalle combinazioni di `prove.md` e dai requisiti del progetto, prima di lanciare le matrici.
Collega ogni requisito ai casi e ai controlli che lo verificano: rende visibili omissioni e duplicati, senza
ridurre stati, dispositivi, motori, peculiarità o riferimenti. Identifica la build e la configurazione cui il
piano si applica. Un caso bloccato o non osservato resta distinto da un successo e da una non applicabilità
motivata. Il piano non sostituisce le prove né il giudizio visivo.

Per controllare il piano su richiesta:

```bash
node <skill>/scripts/controlla-piano.mjs piano.json
node <skill>/scripts/controlla-piano.mjs piano.json --risultati risultati.json
```

Il primo comando controlla la coerenza fra requisiti e casi, inclusi duplicati e obblighi scoperti; il secondo
controlla anche risultati, impronte correnti e prove. Genera gli attesi dall'inventario degli obblighi e la
coda dei casi dai runner: derivare entrambi dalla sola lista delle esecuzioni nasconderebbe le omissioni.
Non compilare a mano migliaia di casi. I percorsi sono relativi alla cartella del piano; acquisisci le impronte
degli input prima della prova, con l'helper dello script, non dopo una possibile modifica.

Il validatore non genera matrici, non esegue test né deduce dipendenze; non sa se l'inventario iniziale copra
tutta la skill e non certifica qualità visiva o reale esecuzione della prova. Un esito positivo riguarda il
contratto dichiarato, non sostituisce queste verifiche.

Il piano contiene al primo livello `versione: 1`, `requisiti: [{id, casi: [{controllo, contesto}]}]` e
`casi: [{id, requisiti: [id], controllo, contesto, fonti: {input: [], config: [], dipendenze: []}}]`.
Ogni `contesto` dichiara `scena`, `stato`, `motore`, `viewport: {larghezza, altezza}`, `modo`, `lingua`,
`preferenze: {}` e `dati: {}`; aggiungi i dettagli pertinenti, come l'input. I tre gruppi di fonti elencano
file effettivi, inclusi CSS, font, implementazione del controllo e dipendenze condivise: il solo HTML non basta.
Serve almeno una fonte; i file fonte possono essere vuoti e un gruppo non applicabile può essere vuoto.
Il checker non deduce la completezza delle fonti.
Nei risultati soltanto `esito: 'passato'` è accettato come successo; falliti, bloccati e non osservati restano
lacune. Le prove devono essere file locali non vuoti.

Adattatore minimo da integrare nel runner del progetto, usando il percorso reale della skill:

```js
import {fotografaCaso} from '/percorso/skill/scripts/controlla-piano.mjs';

export async function registraCaso(caso, baseDir, esegui) {
  const prima = fotografaCaso(caso, baseDir);
  const {esito, prove} = await esegui(caso); // Prova reale; percorsi relativi a baseDir.
  return {...prima, esito, prove};
}
// baseDir è la cartella di piano.json. esegui restituisce l'esito reale,
// incluso un fallimento; non assegnare "passato" senza una prova eseguita.
// Salva i record in {versione: 1, risultati: [...]}, separati dal piano.
```

La cattura prima dell'esecuzione impedisce di attribuire a una prova vecchia le impronte di sorgenti appena
cambiati; il controllo successivo confronta quelle impronte con i file correnti. L'adattatore registra il
contratto del runner, non certifica che `esegui` sia corretto. Per far girare insieme molti runner secondo le
risorse della macchina, con una cartella nuova per corsa e la ripresa dei lavori interrotti, usa `coda.mjs`
(`prove.md`); dopo una correzione la coda contiene solo i lavori dei casi invalidati.

## Una fonte, più viste

Mantieni osservazioni, decisioni, casi e risultati una sola volta nel formato adatto al progetto; schede,
confronto e catalogo ne sono viste collegate. Conserva gli originali con identificatori e percorsi delle prove,
contesto, valori e lacune. Non basta una sintesi che perda una peculiarità. Prima di riacquisire identifica
la lacuna e riapri foto, sequenze o misure pertinenti; torna al prodotto se non possono risolverla.

Una prova può sostenere più osservazioni, senza rendere equivalenti scene, stati o dispositivi diversi.
L'uguaglianza di uno screenshot non dimostra uguaglianza di interazione, semantica o movimento.

## Preparazione condivisa, controlli isolati

Controlli compatibili di sola lettura possono condividere navigazione e preparazione della stessa scena.
L'identità del contesto comprende build, configurazione, motore, viewport, input, lingua, dati, stato e
preferenze, compreso il movimento ridotto. Registra nel contesto o nelle dipendenze le versioni effettive di
motore e strumenti e gli input esterni che incidono: il nome della build è provenienza, non prova sufficiente
di validità. Se non puoi accertarla, non riusare. Lo stato deve inoltre rimanere valido durante le letture:
animazioni, timer e dati variabili possono impedirlo.

Un controllo che cambia DOM, stili, dati o stato deve avere un ambiente isolato o ripristinato e verificato
prima del controllo successivo. Controprove e gesti che mutano lo stato non contaminano le altre verifiche.
Gli script esistenti restano eseguibili separatamente: il piano non presume che condividano già una fixture.

## Correzioni e integrazione

Collega le modifiche agli usi e alle dipendenze interessate: un token condiviso può invalidare molte scene,
un componente tutti i suoi usi. Ripeti i controlli invalidati, cerca tutte le occorrenze del difetto e usa
le controprove per i nuovi controlli. Se le dipendenze o l'impatto sono ignoti, allarga la regressione.
Un risultato precedente resta valido solo se la relazione con la build corrente è motivata; non basta
che il file della foto esista o che un vecchio log sia verde.

Esegui una prima verifica finale completa dell'integrazione su una build stabile, come controllo conservativo
dell'invalidazione. Dopo ulteriori correzioni riesegui tutti i dipendenti noti e allarga dove l'impatto non è
dimostrabile. Prima della consegna tutte le combinazioni richieste devono avere risultati correnti e le
schermate e sequenze richieste devono essere state viste.
Un filtro di sviluppo o una revisione anticipata non chiudono la copertura finale. Quando non si può
dimostrare la validità di un risultato, riesegui il caso.

## Unità di incarico e diagnostica

Dividi il lavoro per artefatti coerenti e dipendenze, come descritto in `esecuzione.md`, senza frammentare
il percorso o la coreografia da capire. Registra l'avanzamento nel risultato locale dell'incarico, non
in una memoria globale automatica. Il coordinatore passa al successore gli input pertinenti e i percorsi
originali, evitando la rilettura obbligatoria dell'intera conversazione.

Tempi e token disponibili localmente possono distinguere acquisizione, interpretazione, controlli e lavoro
rifatto. Sono diagnostica, non limiti o criteri di arresto: il completamento dipende dal risultato. Non
dedurre un risparmio dal solo uso di un modello o di un piano; confronta misure e copertura equivalenti.
