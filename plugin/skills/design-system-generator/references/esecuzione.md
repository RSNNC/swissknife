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

Ogni incarico contiene: ID dell'attività, scopo, regole del progetto, percorso della skill, fonti già raccolte,
prove originali pertinenti, percorsi dei risultati, file di cui il worker è responsabile e condizioni di
completezza. Gli altri worker possono essere attivi: non devono annullarne le modifiche. Parallelizza solo
lavori indipendenti, con sessioni browser separate o turni espliciti; due schede non bastano se il tool
mantiene una sola scheda selezionata globale.

Misure, intersezioni e controlli ripetibili restano agli script. I modelli interpretano i dati, guidano le
visite e prendono decisioni. Non ridurre le 21 dimensioni, le peculiarità, gli effetti, gli stati o tutti i
15 dispositivi e tre motori per risparmiare token. Riusa le acquisizioni e passa riferimenti alle prove
originali; una sintesi non deve nascondere al modello successivo una peculiarità omessa.

L'escalation è una decisione motivata del coordinatore su un problema concreto, con evidenze e tentativo
precedente o ragione specifica. Non è una fase finale obbligatoria. Per materializzarne il piano:

```bash
python3 <skill>/scripts/instradamento.py --runtime claude --activity escalation --escalation-reason '<problema e prove>'
```

Conserva nei risultati del progetto attività, ruolo, modello configurato/richiesto, ID del worker se disponibile,
strumenti usati, prove, esito e lacune. Riporta il modello effettivo solo se esposto dai metadati dell'host;
altrimenti scrivi «non verificabile», senza usare l'autodichiarazione del modello come prova. Nessuna telemetria
o registrazione globale. Questi profili sono una scelta iniziale: i test di routing non dimostrano parità
qualitativa o risparmio sul progetto; quelli richiedono confronti sui risultati e consumi reali.
