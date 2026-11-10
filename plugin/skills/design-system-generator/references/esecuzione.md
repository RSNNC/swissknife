# Esecuzione nativa per ambiente

Questa skill richiede delega per attività. Il coordinatore identifica il lavoro necessario, assegna i ruoli,
attende le evidenze e verifica il risultato. Non riavvia l'intero ciclo per una modifica circoscritta.
La raccolta delle fonti resta su Luna/Haiku; visite e analisi visive, sintesi e implementazione usano i ruoli
specializzati. Questa distinzione è esplicita anche nella policy del plugin.

## Selezionare un solo profilo

Riconosci l'host dagli strumenti e dal contesto della sessione: Codex oppure Claude Code. Non dedurlo dal nome
del modello principale o da `CLAUDE_PLUGIN_ROOT` da sola: Codex può esporre anche quell'alias.
Leggi soltanto la tabella dell'host: [Codex](esecuzione-codex.md) oppure [Claude Code](esecuzione-claude.md).
Le due tabelle sono generate da `../routing.json`, fonte unica usata anche da launcher e hook.

Per ottenere la delega di una fase:

```bash
python3 <skill>/scripts/instradamento.py --runtime codex --activity motion
python3 <skill>/scripts/instradamento.py --runtime claude --activity comparison
```

Lo script restituisce ruolo, modello e strumento nativo; non avvia modelli, non usa chiavi API e non decide
da solo quale attività sia richiesta. Il coordinatore esegue la delega con gli strumenti nativi disponibili.
Se un'attività ha più ruoli, assegna a ciascuno la sua parte: raccolta prima dell'interpretazione, produzione
prima della revisione. Non far rifare a tutti la stessa visita o lo stesso documento.

## Preparazione e disponibilità

- **Codex:** il launcher Vibe Next prepara `vibe_research`, `vibe_design_visual`, `vibe_design_build` e
  `vibe_design_review` in `.codex/agents/`, verificando i modelli nel catalogo nativo. La raccolta segue latest
  Luna; gli altri modelli sono quelli espliciti della tabella. Il riepilogo `.codex/vibe-design-routing.json`
  indica ruoli preparati e indisponibili; non è un log di esecuzione. La sola installazione della skill non
  crea ruoli nativi. Usa `python3 <checkout-vibe-next>/tools/vibe.py codex --cwd <progetto> --prepare-only`
  per prepararli, poi una nuova sessione. Verifica che i ruoli compaiano davvero negli strumenti della sessione.
- **Claude Code:** il plugin distribuisce i subagenti `vibe-next:research`, `vibe-next:design-visual`,
  `vibe-next:design-build` e `vibe-next:design-review`. Frontmatter e hook applicano gli alias della tabella.
  I tool MCP disponibili sono ereditati, con i limiti dell'host. Per visite interattive usa agenti in primo
  piano quando l'host limita i tool MCP in background.
- Un ruolo/modello o un browser mancante si dichiara come impedimento per la relativa attività. Non delegare
  in silenzio al modello principale, a un'altra famiglia o a un altro provider. Le attività indipendenti
  possono continuare. Gli strumenti e le autorizzazioni dell'host restano validi.

## Deleghe, contesto e controllo

In Codex usa `spawn_agent` con `agent_type` della tabella; in Claude usa `Agent` con `subagent_type` e l'alias
`model` previsto. I ruoli configurati determinano il modello: non presumere che una frase nel prompt lo cambi.
Passa un incarico autosufficiente e, quando il tool lo permette, evita di ereditare l'intera conversazione.
I subagenti lavorano direttamente senza creare altri agenti.

Dimensiona l’incarico per un artefatto verificabile e le sue dipendenze, non per un timer: per esempio una scheda
completa o un gruppo coerente di scene. Passa solo regole, fonti e prove pertinenti, con accesso agli originali.
Il brief e l’avanzamento locale esplicito indicano artefatto disponibile, lacune e prossimo passo, così un’attività
può riprendere senza ricostruire tutto dai transcript. Non introdurre memoria o passaggi automatici globali.

Ogni incarico contiene: ID dell'attività, scopo, regole del progetto, percorso della skill, fonti già raccolte,
prove originali pertinenti, percorsi dei risultati, file di cui il worker è responsabile e condizioni di
completezza. Gli altri worker possono essere attivi: non devono annullarne le modifiche. Parallelizza solo
lavori indipendenti, con sessioni browser separate o turni espliciti; due schede non bastano se il tool
mantiene una sola scheda selezionata globale.

### Worker in parallelo: risorse, permessi e attese

Il numero di worker con un browser lo decide la capacità misurata, non il numero dei riferimenti: prima di lanciare
le visite guarda `node <skill>/scripts/passo.mjs stato` (posti che la macchina regge adesso). Mentre le visite
girano non avviare `misura-vincitori.mjs` o `misura-movimento.mjs` (aprono browser propri): falli prima o dopo.
Le regole per chi visita sono in `browser.md`.

Una richiesta di permesso dell'host aperta da un worker (per esempio prima di cancellare file) può arrivare solo
all'utente: il worker resta fermo e al coordinatore non arriva niente. Nell'incarico vale quindi la disciplina dei
ruoli: niente cancellazioni né comandi che chiedono conferma, niente lavori in background che il worker poi aspetta.
Durante il lavoro in parallelo fai girare la sorveglianza con lo strumento di monitoraggio dell'host (in Claude Code:
Monitor), una riga per evento:

```bash
node <skill>/scripts/sorveglia.mjs --claude      # oppure --codex, oppure --cartella=<transcript dei worker>
```

Segnala risorse oltre i limiti, posti abbandonati e worker che non scrivono da 10 minuti senza aver finito. Per un
worker fermo chiedi all'utente di guardare il terminale (può esserci una richiesta di permesso) oppure scrivigli.
Dopo un crash dell'host: `node <skill>/scripts/passo.mjs pulisci`, poi rilancia solo il lavoro non finito.

Misure, intersezioni e controlli ripetibili restano agli script. I modelli interpretano i dati, guidano le
visite e prendono decisioni. Non ridurre le 21 dimensioni, le peculiarità, gli effetti, gli stati o tutti i
15 dispositivi e tre motori per risparmiare token. Riusa le acquisizioni e passa riferimenti alle prove
originali; una sintesi non deve nascondere al modello successivo una peculiarità omessa.
Per coordinare riuso e correzioni fra incarichi usa `lavoro-incrementale.md`. Tempi e token, quando disponibili
localmente, aiutano a diagnosticare le ripetizioni: non sono tetti, scadenze dei worker o ragioni per ridurre
copertura. Non dichiarare risparmi senza un confronto misurato su risultati e copertura equivalenti.

L'escalation è una decisione motivata del coordinatore su un problema concreto, con evidenze e tentativo
precedente o ragione specifica. Non è una fase finale obbligatoria. Per materializzarne il piano:

```bash
python3 <skill>/scripts/instradamento.py --runtime claude --activity escalation --escalation-reason '<problema e prove>'
```

Conserva nei risultati del progetto attività, ruolo, modello configurato/richiesto, ID del worker se disponibile,
strumenti usati, prove, esito e lacune. Il modello effettivo viene dai metadati dell'host:
`node <skill>/scripts/modello-effettivo.mjs <transcript o cartella dei worker>` legge il modello che ha risposto
(Claude Code: le risposte dell'API nei transcript dei subagenti; Codex: i turni dei rollout). Se i metadati non ci
sono scrivi «non verificabile», senza usare l'autodichiarazione del modello come prova. Nessuna telemetria
o registrazione globale. Questi profili sono una scelta iniziale: i test di routing non dimostrano parità
qualitativa o risparmio sul progetto; quelli richiedono confronti sui risultati e consumi reali.
