# Swissknife 0.42.3: decisioni e stato degli aggiornamenti

Promemoria salvato su richiesta dell'utente l'8 novembre 2026. Per design system,
instradamento dei modelli e aggiornamenti, queste decisioni prevalgono sulle note
storiche incompatibili. Il processo operativo è descritto in [RELEASING](RELEASING.md).

## Design system

- Skill e plugin sono agnostici rispetto a marchi, stili e soluzioni dei singoli
  progetti. progetto-a era un esempio del livello di completezza del catalogo e delle
  simulazioni: il suo nome e le sue prescrizioni estetiche non appartengono alla
  skill o al plugin, neppure come opzioni da scegliere.
- Ogni sito Webby va analizzato indipendentemente: anno, categoria, motivazioni
  ufficiali disponibili, 21 dimensioni di analisi e peculiarità osservate.
  L'intersezione distingue le caratteristiche presenti in tutti i siti dalle
  ricorrenze parziali; le peculiarità restano tracciabili e il loro trasferimento
  viene motivato rispetto al progetto.
- Il motion design richiede un inventario dettagliato degli effetti osservati:
  trigger, elementi e proprietà animate, durata, ritardi, curve, traiettorie,
  sequenze, entrate e uscite, interruzioni, risposte ai gesti e movimento ridotto.
  Una visita o una misura mancante resta una lacuna esplicita.
- Le visite usano prima Chrome MCP o un browser interattivo equivalente. Un fetch
  bloccato non vale come visita; login e CAPTCHA persistenti richiedono una
  segnalazione o un passaggio manuale, senza inventare osservazioni.
- Il catalogo comprende tutti i dispositivi previsti dalla skill, con verifiche
  dei 15 profili nei tre motori, stati dei componenti, testo grande e accessibilità.

Decisione dettagliata: [design system agnostico](DESIGN-SYSTEM-AGNOSTICO.md).

## Modelli e strumenti dei due host

L'utente ha approvato la suddivisione per attività per contenere il costo mantenendo
la qualità. È una politica operativa, non una parità di risultato dimostrata da un
benchmark. Fable è escluso; per Claude l'escalation massima prevista è Opus.

| Attività | Codex | Claude Code |
|---|---|---|
| Raccolta delle fonti | Luna latest, ruolo `swissknife_research` | Haiku latest, ruolo `swissknife:research` |
| Visite, analisi visiva e motion, visual QA | GPT-6.1 Terra | Sonnet |
| Sintesi, progettazione, codice e verifiche tecniche | GPT-6.1 Sol | Sonnet |
| Problema complesso ancora irrisolto, con evidenze | GPT-6 Astra | Opus |

Codex usa i propri ruoli e `spawn_agent`; Claude Code usa i propri agenti e `Agent`.
L'escalation non è una fase automatica. Il modello principale resta quello scelto
dall'utente. Ruoli, modelli o strumenti indisponibili vanno dichiarati senza
sostituzioni silenziose. La fonte operativa completa è
[`routing.json`](../plugin/skills/design-system-generator/routing.json), con le
tabelle per host in `references/esecuzione*.md` della skill.

## Release e aggiornamenti

- I push su `main` attivano test e validazione dei manifest. Le modifiche al runtime
  richiedono una nuova versione nei due manifest e note tramite `tools/release.py prepare`.
- La CI pubblica tag immutabili e GitHub Release solo dopo controlli riusciti.
  Il ramo di distribuzione `stable` avanza allo stesso commit soltanto dopo la
  pubblicazione. Tutti i commit redatti restano su `main`.
- Le installazioni aggiornabili seguono il marketplace Git sul canale `stable`.
  Checkout, versione dichiarata, release e cache installata sono verifiche distinte.
- Codex usa un aggiornamento esplicitamente abilitato nell'hook `SessionStart`,
  tramite il gestore nativo. Claude Code usa `extraKnownMarketplaces.swissknife.autoUpdate`
  e il proprio meccanismo nativo. Il refresh aggiorna sia catalogo sia plugin.
- La migrazione da `main` a `stable` conserva l'installazione. Su Codex modifica
  il ref tramite l'API nativa di configurazione; su Claude allinea la sorgente
  dichiarata prima dei comandi nativi. La preparazione elimina i vecchi hook
  generati quando cambia il percorso del launcher.
- Questa automazione riguarda il plugin. Restano escluse telemetria, auto-pull
  dei repository dei progetti e memoria aggiuntiva automatica.

## Stato verificato l'8 novembre 2026

- [Release v0.42.3](https://github.com/RSNNC/swissknife/releases/tag/v0.42.3),
  commit `5d51a3293e334297722e32277dce84e01471d240`, pubblicato su `main`.
- [CI riuscita](https://github.com/RSNNC/swissknife/actions/runs/42473719386);
  tag e ramo `stable` puntano allo stesso commit.
- In questo ambiente Codex è installata la cache `0.42.3`, verificata rispetto al
  marketplace. L'aggiornamento automatico è abilitato in
  `~/.config/swissknife/updates.json`. Correzione successiva: «abilitato» non
  significava «approvato». Codex esegue solo gli hook approvati, e dopo
  l'installazione quelli di Swissknife risultavano modificati o non approvati.
  Sono stati approvati e la loro esecuzione è stata verificata in una sessione
  Codex reale (`codex exec`).
- Codex lega l'approvazione all'impronta dell'intero plugin, quindi ogni release
  la invalida. Da 0.42.4 il gestore la rinnovava dopo ogni aggiornamento verificato.
  Correzione del 9/11/2026: Codex aggiorna da solo il marketplace prima che giri
  l'hook del plugin, quindi il rinnovo automatico non avviene; dalla 0.43.1 si
  riapprova una volta per release ([RELEASING](RELEASING.md)).
- Nel progetto `/workspace/RSNNC/swissknife` sono preparati i quattro ruoli Codex. I due
  hook del launcher in `.codex/hooks.json` replicano quelli del plugin: restano
  non approvati, così prompt e controllo finale non girano due volte.
- Claude Code: anche qui l'aggiornamento automatico è abilitato, con sorgente Git
  sul canale `stable` e `autoUpdate` sincronizzato da Claude all'avvio. È stato
  abilitato dopo aver provato la migrazione dallo stato reale (`github` su `main`)
  in una configurazione isolata.
- Per caricare nuove istruzioni serve una nuova sessione; Claude permette anche
  `/reload-plugins`. Quando cambiano i ruoli Codex, prepararli con il launcher aggiornato.

## Comandi da conservare

```bash
python3 tools/update.py codex --enable-auto --prepare /percorso/del/progetto
python3 tools/update.py claude --enable-auto
python3 tools/update.py codex --status
python3 tools/update.py claude --status
```

Per un refresh manuale usare `tools/update.py <host>`; per disabilitare
l'automatismo aggiungere `--disable-auto`. La repo è privata e richiede accesso Git
autorizzato. Dopo un futuro push autorizzato, verificare sempre Actions, Release,
canale `stable` e installazione effettiva prima di dichiarare completato il rilascio.
