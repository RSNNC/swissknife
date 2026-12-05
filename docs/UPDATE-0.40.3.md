# Swissknife 0.40.3: hook condivisi fra Claude Code e Codex

Promemoria salvato su richiesta dell'utente il 2026-10-27. Integra le decisioni e
i comandi di [0.38.0](UPDATE-0.38.0.md) e la skill aggiunta in
[0.39.0](UPDATE-0.39.0.md).

## Correzione pubblicata

Un solo plugin serve entrambi gli ambienti. Research usa `swissknife:research` su
Haiku in Claude Code e `swissknife_research` su Luna in Codex, secondo la politica latest
già stabilita. Non occorrono due plugin separati.

Lo script degli hook forzava `--runtime claude` anche quando il plugin era caricato
in Codex: le istruzioni imponevano quindi Haiku in una sessione Codex. Ora riconosce
l'ambiente: `PLUGIN_ROOT` identifica Codex e precede l'alias compatibile
`CLAUDE_PLUGIN_ROOT`; quest'ultimo identifica Claude quando presente da solo.
Fuori dagli hook del plugin viene riconosciuto anche `CODEX_THREAD_ID`. La scelta
esplicita del launcher ha precedenza; un ambiente non identificato produce un
errore invece di scegliere Claude per difetto.

Anche gli hook Stop sono condivisi. Il richiamo alla skill design in un plugin
Codex punta alla copia inclusa nel plugin; il percorso del launcher usa la copia
preparata nel progetto.

Explain è una funzionalità dello stesso plugin. Carica istruzioni comuni e lascia
spiegare all'assistente principale, senza avviare un modello separato: non aveva
il problema della scelta Haiku/Luna. Usa comunque l'ingresso degli hook corretto.

## Stato e verifiche

- Versione `0.40.3` nei due manifest.
- Commit `ef1cbf6db9b84b082b00d03236b94ddb4f98472c`, pubblicato su `origin/main`:
  `fix: route shared plugin hooks correctly on Claude and Codex in v0.40.3`.
- 39 test automatici passati: 9 sui comandi del plugin nei due ambienti, 13 sulla
  ricerca e preparazione, 8 sull'instradamento dei prompt, 9 sui controlli Stop.
  Validati anche manifest, sintassi shell e assenza di errori di whitespace.
- I nuovi test riproducevano sei fallimenti prima della correzione. Le prove dei
  due ambienti eseguono i comandi degli hook con variabili d'ambiente controllate;
  questa revisione non include una nuova prova completa con modelli dal vivo.

## Attivazione

Aggiornare l'installazione del plugin e aprire una nuova sessione. Modificare il
checkout non aggiorna la cache del plugin installato né cancella le istruzioni
già caricate nella conversazione. Per un'installazione marketplace Claude:
`claude plugin update swissknife@swissknife`, poi riavvio.

Su Codex resta necessario il launcher `python3 tools/swissknife.py codex --cwd /percorso/del/progetto`
per preparare il ruolo nativo Luna dal catalogo disponibile. La sola installazione
di hook e skill non svolge questa preparazione. Per l'uso da checkout aggiornare
con `git pull --ff-only` e avviare il launcher dell'ambiente desiderato, come
documentato in [0.38.0](UPDATE-0.38.0.md).
