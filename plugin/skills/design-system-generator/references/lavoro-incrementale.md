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

## Build condivisa fra incarichi

Prima di una build controlla se il progetto ha già una cache nativa: per esempio Nx o Turborepo. Preferiscila
quando una prova reale dimostra che il task dichiara tutti gli input (anche dipendenze, runtime e ambiente),
conserva/ripristina tutti gli output e invalida dopo una modifica fatta da un altro worker. La sola presenza
di una cache, un messaggio «hit» o l'identità del commit non bastano. Riferimenti del contratto:
[input Nx](https://nx.dev/docs/kb/configure-inputs), [output Nx](https://nx.dev/docs/kb/configure-outputs),
[cache Turborepo](https://turborepo.dev/docs/crafting-your-repository/caching).
Non sovrapporre una seconda cache a una nativa già verificata. Per un server di sviluppo mantieni l'istanza
condivisa e usa la ricompilazione nativa; una richiesta di foto non comporta una build di produzione.

Quando manca un riuso nativo verificato, `scripts/build.mjs` evita di rieseguire il comando solo con un
contratto esplicito del progetto. Chi coordina lo prepara una volta; **tutti i worker usano lo stesso file,
radice, output e cartella di stato**, anche quando il proprio incarico ha modificato solo un file. Nessuno
decide dal proprio diff o da «non ho cambiato nulla»: la ricevuta considera i file correnti di tutti.
Prima di usarlo verifica un'esecuzione reale invariata, una modifica sorgente e un output guastato, con gli
artefatti effettivi del progetto. La ricevuta non prova la qualità o la completezza delle verifiche sulla UI.

Esempio di `build.config.json` nella radice del progetto (argv, senza shell):

```json
{
  "versione": 1,
  "radice": ".",
  "comando": ["npm", "run", "build"],
  "output": ["dist"],
  "stato": ".swissknife-build",
  "dipendenzeEsterne": [],
  "inputCompleti": false,
  "outputCompleti": false,
  "ambienteCompleto": false
}
```

```bash
node <skill>/scripts/build.mjs /percorso/progetto/build.config.json
node <skill>/scripts/build-test.mjs
```

I tre flag partono falsi: il comando gira normalmente, senza saltare la build. Portali a `true` soltanto
dopo aver verificato il contratto concreto. `inputCompleti` significa che ogni input è nella radice o in
`dipendenzeEsterne`, compresi i tool invocati indirettamente, le loro dipendenze e i dati locali. Lo script
non deduce il grafo di `npm run`. Non esclude automaticamente `.git`, `node_modules`, lockfile, configurazioni,
file nascosti o file non tracciati. Segue e fotografa i target reali dei link di input, anche esterni;
link circolari, rotti, collegati a stato/output o file speciali impediscono il riuso. Le dipendenze esterne
sono percorsi di file o directory, relativi alla radice o assoluti; anche il contratto e l'eseguibile risolto
sono sempre input. Non elencare solo i file modificati dal proprio incarico.

`outputCompleti` dichiara directory/file che contengono **tutti e soli** gli artefatti generati: non possono
contenere sorgenti, contratto o stato. Il comando non deve leggere i vecchi output o la cartella di stato
per determinare il nuovo risultato. Directory vuote sono ammesse; output assenti, link di output, file
alterati o mancanti invalidano la ricevuta. Non vengono ripristinati: si esegue nuovamente la build.
Non dichiarare come output un'intera cartella che contiene input per rendere più veloce l'impronta.

`ambienteCompleto` richiede una build deterministica rispetto agli input dichiarati e all'ambiente effettivo.
Tutte le variabili ereditate vengono incluse nell'hash, senza salvarne nomi o valori nella ricevuta; anche
comando, radice, piattaforma, architettura, Node e implementazione del wrapper partecipano all'identità.
Questo non scopre una risposta di rete, un database, l'ora, casualità, un servizio, tool globali indiretti,
file di sistema, metadati come la data dei file o cache lette dal compilatore. Se incidono e non sono rappresentabili con file immutabili
fotografati, lascia un flag falso ed esegui sempre; non inventare una chiave stabile. Una cache del compilatore
scritta sotto la radice ma fuori dagli output rende conservativamente non riutilizzabile quella corsa.

Il wrapper calcola impronte SHA-256 di contenuto, percorsi, tipi e permessi prima e dopo il comando, e
osserva le directory di input durante l'esecuzione. Una modifica, anche ripristinata nel frattempo, una
nuova directory o un errore dell'osservatore impediscono di registrare una ricevuta valida. Usa questo
riuso soltanto su filesystem locali con notifiche affidabili, verificati nel progetto: mount remoti,
notifiche non affidabili o mutazioni esterne non osservabili richiedono i flag falsi. Ogni verifica ha
un istante: dopo un riuso e prima di acquisire prove il coordinatore deve mantenere stabile la build e
fermare le scritture dei worker, come per qualsiasi build. Il lock serializza i comandi che usano lo
stesso stato; non blocca gli editor e non rende il filesystem transazionale.

La ricevuta precedente è invalidata **prima** di lanciare il comando. Un fallimento restituisce il suo
codice. Chi arriva durante una build attende sullo stesso lock fino al rilascio e ricontrolla la ricevuta.
Il wrapper e il compilatore condividono il descrittore: se il wrapper cade, la build già avviata mantiene il lock
fino alla propria uscita. Il sistema operativo rilascia il lock senza intervento sui file di stato. Il progetto
deve usare un filesystem che supporta `flock` e avere il comando `flock` o Python 3 con `fcntl`.
Tutti i comandi che scrivono gli stessi output devono passare dallo stesso stato.

L'ultima riga JSON distingue `eseguita`, `riusata`, `fallita`, con durata e, se eseguito, tempo del comando.
Conserva questi risultati nel progetto quando misuri il processo. Il wrapper legge e osserva tutto il grafo
dichiarato: per build minuscole può costare più del comando stesso. Confronta il tempo totale su copertura
equivalente, non il solo numero di build evitate; se non conviene, usa il comando nativo. Non è una cache
remota, un task runner, una nuova gerarchia di piani né una ragione per ridurre la matrice delle prove.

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

Una correzione di movimento si prova come il resto del prodotto: in Chrome MCP con l'input del dispositivo, nei due
versi, con la misura di `movimento-visibile.mjs` prima e dopo (`--accanto`) e accanto al riferimento; si chiude dopo
che il proprietario ne ha visto il video (`browser.md`, «Il prodotto»).

## Unità di incarico e diagnostica

Dividi il lavoro per artefatti coerenti e dipendenze, come descritto in `esecuzione.md`, senza frammentare
il percorso o la coreografia da capire. Registra l'avanzamento nel risultato locale dell'incarico, non
in una memoria globale automatica. Il coordinatore passa al successore gli input pertinenti e i percorsi
originali, evitando la rilettura obbligatoria dell'intera conversazione.

Tempi e token disponibili localmente possono distinguere acquisizione, interpretazione, controlli e lavoro
rifatto. Sono diagnostica, non limiti o criteri di arresto: il completamento dipende dal risultato. Non
dedurre un risparmio dal solo uso di un modello o di un piano; confronta misure e copertura equivalenti.
