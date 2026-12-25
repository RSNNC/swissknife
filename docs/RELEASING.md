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

Il comando aggiorna insieme `plugin/.claude-plugin/plugin.json`, `plugin/.lumo-plugin/plugin.json`, la voce in `.claude-plugin/marketplace.json`
e `docs/releases/v0.43.0.md`. Una versione uguale o inferiore è rifiutata. Il normale commit e push su `main`
attiva test, tag e GitHub Release; non occorre crearli manualmente. I cambiamenti del runtime richiedono
un nuovo numero: la CI segnala l'errore se il push lascia la versione precedente.

Il workflow è rieseguibile dalla pagina Actions o con `workflow_dispatch`. `tools/release.py publish` è
l'operazione usata dalla CI su un checkout pulito: richiede autenticazione Git e `gh`, e non forza tag.
Un errore di rete, autenticazione o pubblicazione resta un errore; non è trattato come release già presente.

## Aggiornare le installazioni

Il plugin va registrato dal marketplace Git `RSNNC/swissknife` sul ramo `stable`, non da un checkout locale se si vogliono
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

- **Codex:** dalla versione 0.167 Codex aggiorna da solo tutti i marketplace Git configurati a ogni avvio,
  prima che giri qualunque hook del plugin, e non offre un'impostazione per disattivarlo (sorgente
  `core-plugins/src/manager.rs`, verificato il 9/11/2026). Codex lega l'approvazione degli hook
  all'impronta dell'intero plugin: dopo ogni release gli hook di Swissknife risultano modificati e, finché
  non vengono riapprovati, ogni loro esecuzione mostra «Hook failed — plugin contents changed; hook approval
  required». Un hook del plugin non può rinnovare l'approvazione, perché fa già parte del contenuto
  cambiato; per questo dalla 0.43.1 il plugin non ha più un hook di aggiornamento all'avvio. Si riapprova
  una volta per release: in `/hooks` con `t` (approva tutti; gli hook di Swissknife hanno nomi che iniziano
  con «Swissknife»), con «Trust all and continue» all'avvio successivo, oppure con
  `python3 tools/update.py codex`. Il comando confronta la cache con `stable` e rinnova, tramite l'API di
  configurazione nativa, solo gli hook di Swissknife caricati da quella cache; non tocca altri plugin, gli
  hook di progetto né le scelte di abilitazione, e se l'approvazione non risulta applicata riporta
  l'aggiornamento come incompleto. Una sorgente cambiata dall'utente, un plugin rimosso o disabilitato non
  vengono corretti silenziosamente. Le nuove istruzioni richiedono una nuova sessione. I ruoli li aggiorna l'hook di avvio
  del plugin, una volta approvato: un ruolo già presente cambia subito, uno nuovo vale dalla sessione successiva. `--prepare` prepara
  esplicitamente il progetto indicato.
- **Claude Code:** `extraKnownMarketplaces.swissknife.autoUpdate` abilita il meccanismo nativo. Il comando
  aggiorna sia marketplace sia plugin, perché il refresh del solo catalogo non basta. Le altre impostazioni
  vengono conservate. L'aggiornamento automatico avviene secondo i tempi di Claude Code; applicalo con
  `/reload-plugins` o nella sessione successiva.

Per controllare l'impostazione: `python3 tools/update.py <host> --status`. Per un refresh manuale:
`python3 tools/update.py <host>`. Per disattivare l'automatismo su Claude Code: `--disable-auto`; su Codex
il comando rifiuta e lo spiega, perché l'aggiornamento è di Codex stesso. `--cli /percorso/cli`
consente di usare un eseguibile nativo esplicito; normalmente viene usata la CLI corrente tramite `npx`.

Questo aggiornamento riguarda soltanto l'installazione di Swissknife. Non ripristina il vecchio auto-pull
dei repository dei progetti, non cambia il modello principale e non introduce telemetria.

Fonti: [Codex plugin e cache](https://developers.openai.com/plugins/build/plugins),
[comandi Codex](https://learn.chatgpt.com/docs/developer-commands),
[Claude auto-update](https://code.claude.com/docs/en/plugins/loading).
