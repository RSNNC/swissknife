# Release e aggiornamenti

Il codice su `main`, il numero di versione, la GitHub Release e la cache installata sono verifiche distinte.
Da 0.42.0, `.github/workflows/release.yml` esegue i controlli a ogni push su `main` e pubblica la versione
dei manifest soltanto quando passano. Sono verificati anche i pull request; il job di pubblicazione ha
`contents: write` solo su `main`. I tag esistenti non vengono riscritti e una release già pubblicata viene
riutilizzata soltanto se il contenuto distribuibile coincide.

Dopo la pubblicazione riuscita, la CI avanza il ramo di distribuzione `stable` allo stesso commit del tag,
senza force push. Non contiene commit autonomi: segue i commit di `main` che hanno superato il rilascio.
Le installazioni seguono questo ramo, così un commit con CI fallita o versione dimenticata non viene distribuito.

## Preparare una versione

Scrivi le note concrete in un file e usa:

```bash
python3 tools/release.py prepare 0.43.0 --notes /percorso/note.md
python3 tools/release.py check
```

Il comando aggiorna insieme `plugin/.claude-plugin/plugin.json`, la voce in `.claude-plugin/marketplace.json`
e `docs/releases/v0.43.0.md`. Una versione uguale o inferiore è rifiutata. Il normale commit e push su `main`
attiva test, tag e GitHub Release; non occorre crearli manualmente. I cambiamenti del runtime richiedono
un nuovo numero: la CI segnala l'errore se il push lascia la versione precedente.

Il workflow è rieseguibile dalla pagina Actions o con `workflow_dispatch`. `tools/release.py publish` è
l'operazione usata dalla CI su un checkout pulito: richiede autenticazione Git e `gh`, e non forza tag.
Un errore di rete, autenticazione o pubblicazione resta un errore; non è trattato come release già presente.

## Aggiornare le installazioni

Il plugin va registrato dal marketplace Git `org-j/vibe-next` sul ramo `stable`, non da un checkout locale se si vogliono
ricevere gli aggiornamenti distribuiti. La preparazione iniziale è esplicita:

```bash
python3 tools/update.py codex --enable-auto --prepare /percorso/del/progetto
python3 tools/update.py claude --enable-auto
```

Entrambi i comandi usano i gestori nativi e l'autenticazione già configurata. La repo è privata: occorre
accesso Git autorizzato. Il comando non copia o modifica direttamente la cache del plugin.
L'abilitazione migra anche le registrazioni precedenti da `main` a `stable`, conservando l'installazione:
Codex modifica il solo ref tramite la propria API di configurazione; Claude allinea la sorgente dichiarata
nelle impostazioni prima del refresh nativo. Non occorre rimuovere e reinstallare il marketplace.

- **Codex:** l'abilitazione è conservata in `~/.config/vibe-next/updates.json`. Il solo hook `SessionStart`
  del plugin controlla il marketplace Git e aggiorna la cache tramite i comandi nativi, con tempo limitato
  e mutua esclusione. Nessun polling durante i turni. I worker non eseguono l'aggiornamento. Una sorgente
  cambiata dall'utente, un plugin rimosso/disabilitato o un errore non vengono corretti silenziosamente.
  Codex lega la fiducia negli hook all'impronta dell'intero plugin: ogni release li segnerebbe come
  modificati e li salterebbe, compreso l'aggiornamento. Dopo aver confrontato la cache con `stable`,
  il gestore rinnova quindi la fiducia, tramite l'API di configurazione nativa, solo per gli hook di
  Vibe Next caricati da quella cache. Non tocca altri plugin, gli hook di progetto né le scelte di
  abilitazione; se la fiducia non risulta applicata, l'aggiornamento è riportato come incompleto.
  Per applicare nuove istruzioni e nuovi ruoli occorre una nuova sessione e, quando cambiano i ruoli,
  la preparazione tramite il launcher aggiornato. `--prepare` prepara esplicitamente il progetto indicato.
- **Claude Code:** `extraKnownMarketplaces.vibe-next.autoUpdate` abilita il meccanismo nativo. Il comando
  aggiorna sia marketplace sia plugin, perché il refresh del solo catalogo non basta. Le altre impostazioni
  vengono conservate. L'aggiornamento automatico avviene secondo i tempi di Claude Code; applicalo con
  `/reload-plugins` o nella sessione successiva.

Per controllare l'impostazione: `python3 tools/update.py <host> --status`. Per un refresh manuale:
`python3 tools/update.py <host>`. Per disattivare l'automatismo: `--disable-auto`. `--cli /percorso/cli`
consente di usare un eseguibile nativo esplicito; normalmente viene usata la CLI corrente tramite `npx`.

Questo aggiornamento riguarda soltanto l'installazione di Vibe Next. Non ripristina il vecchio auto-pull
dei repository dei progetti, non cambia il modello principale e non introduce telemetria.

Fonti: [Codex plugin e cache](https://developers.openai.com/plugins/build/plugins),
[comandi Codex](https://learn.chatgpt.com/docs/developer-commands),
[Claude auto-update](https://code.claude.com/docs/en/plugins/loading).
