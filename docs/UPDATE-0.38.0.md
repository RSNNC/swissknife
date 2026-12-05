# Swissknife 0.38.0 decisioni e aggiornamento

Promemoria salvato su richiesta dell'utente il 2026-10-13, condiviso fra Codex e
Claude Code. Questo file conserva le decisioni della rifondazione e i comandi
per usare la versione corrente; non introduce aggiornamenti automatici di memoria.

## Decisioni da conservare

- Ricerca richiesta anche dentro prompt più ampi: raccolta sempre delegata a
  Haiku latest su Claude Code e Luna latest su Codex. Tutti i ricercatori paralleli
  seguono la stessa politica. La versione viene risolta all'avvio dal launcher.
- Ogni URL unico restituito dalle query richiede apertura ed estrazione dei dati,
  con inventario completo di passaggi, date, versioni e lacune. Gli URL non letti
  o bloccati restano dichiarati. Il principale interpreta le evidenze e risponde.
- Instradamento ibrido: hook locale per richieste comuni in italiano/inglese,
  istruzioni nel turno pertinente e supporto semantico per altre formulazioni.
  Riconoscimento e consegna delle istruzioni sono deterministici; delega,
  estrazione e qualità della risposta restano lavoro del modello.
- Spiegazione su richiesta, ad esempio "non ho capito" o "spiegami meglio":
  il principale chiarisce la risposta precedente introducendo termini,
  prerequisiti ed esempi. Nessun agente aggiuntivo per spiegare.
- Acceptance opzionale: `.swissknife/check.cmd`, con compatibilità per
  `.claude/done-gate.cmd`. Esito visibile, un tentativo di correzione e arresto
  esplicito se il controllo resta irrisolto. Nessun salvataggio di eventi.
- Telemetria rimossa. Planner/executor, stale-edit e vecchio auto-pull sono
  archiviati fuori dal plugin. Git si controlla esplicitamente.
- Il punto 6, memoria o autosave aggiuntivo automatico, è escluso. Promemoria
  manuali come questo si scrivono quando richiesti o necessari al singolo lavoro.

Le decisioni sopra prevalgono su backlog, memorie e specifiche storiche che
descrivono componenti rimossi o vecchi requisiti di formato e telemetria.

## Prima installazione su Codex

Servono Git, Python 3.11 o successivo, Node/npm e accesso autenticato a Codex.
Da un terminale:

```bash
git clone https://github.com/RSNNC/swissknife.git ~/swissknife
npx --yes @openai/codex@latest login
python3 ~/swissknife/tools/swissknife.py codex --cwd /percorso/del/progetto
```

Se la repo è già clonata, usa il suo percorso e aggiorna come indicato sotto.
`--cwd` identifica il progetto su cui lavorare, che può essere diverso dalla
repo di swissknife. Il launcher aggiorna la CLI e seleziona Luna dal catalogo
nativo senza modificare il modello principale scelto dall'utente.

Al primo avvio prepara nel progetto il ricercatore `.codex/agents/swissknife_research.toml`,
gli hook `.codex/hooks.json`, la skill `.agents/skills/swissknife-explain/SKILL.md`,
il blocco di coordinamento in `AGENTS.md` e la configurazione web del principale.
Conserva le impostazioni estranee e abilita il web nel ricercatore. L'avvio affida
solo alle definizioni dei propri hook la fiducia necessaria per quell'invocazione.

Questa versione si usa tramite il launcher CLI. Per preparare soltanto i file:

```bash
python3 ~/swissknife/tools/swissknife.py codex --cwd /percorso/del/progetto --prepare-only
```

Se avvii poi Codex direttamente, rivedi e autorizza gli hook tramite `/hooks`.
La sola copia della skill non installa l'instradamento completo. Le modifiche
diventano attive in una nuova sessione nel progetto preparato.

## Aggiornamento di entrambi gli ambienti

Aggiorna il checkout che usi per il launcher e avvia una nuova sessione:

```bash
git -C ~/swissknife pull --ff-only
python3 ~/swissknife/tools/swissknife.py codex --cwd /percorso/del/progetto
```

Su Claude Code usa lo stesso checkout aggiornato:

```bash
python3 ~/swissknife/tools/swissknife.py claude --cwd /percorso/del/progetto
```

Il percorso Claude carica il plugin locale tramite `--plugin-dir`. Se usi invece
una precedente installazione da marketplace, aggiorna quell'installazione con
`claude plugin update swissknife@swissknife` e riavvia Claude. Il percorso completo
Codex e la risoluzione latest documentati qui sono forniti dal launcher.

## Verifiche e limiti attuali

Passano 9 regressioni acceptance, 12 regressioni routing/preparazione nativa,
5 gruppi di casi del prompt, validazione dei manifest e sintassi. Claude valida
il plugin; Codex riconosce e autorizza gli hook generati. Tre callback native
Codex sono state verificate con un blocco di prova prima della risposta del modello.

Il ciclo completo di correzione Stop con un modello dal vivo non è stato provato
in questa revisione. Le istruzioni di estrazione non sono una certificazione
automatica della qualità o della completezza dei dati raccolti. Le evidenze
locali sono in `docs/evidence/component-cleanup-2026-10-13.json`.
