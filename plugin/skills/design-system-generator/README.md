# design-system-generator

Si chiamava `metodo-progetto-a` fino al 25/10/2026: il nome è cambiato perché la skill vale per ogni progetto.

Il metodo per creare, rifare e curare il design system di qualunque progetto, fino a un catalogo con il livello di
dettaglio del sistema progetto-a (direzione «Persone», ottobre 2026). Porta il metodo, il traguardo, i presidi nati dalle
correzioni e, dal 31/10/2026, il repertorio dei meccanismi approvati con il codice di riferimento; non porta i valori di
progetto-a (colori, carattere, durate e curve esatte, forme). Il confine: i meccanismi si portano, i valori no.

## Cosa c'è

| File | Cosa |
|---|---|
| `SKILL.md` | cosa porta e cosa no, i due modi d'uso, il ciclo di lavoro, i presidi in una pagina, gli strumenti, le trappole note |
| `references/catalogo.md` | il traguardo: le sezioni di un design system finito, gli stati, la scheda di ogni elemento, il controllo finale |
| `references/presidi.md` | ogni presidio su tre livelli: il principio, come l'ha risolto progetto-a (con le parole e la data), la verifica |
| `references/progetto.md` | la scheda del progetto: cosa fa, come, perché, prima di ogni scelta visiva |
| `references/metodo.md` | le fasi per esteso, con gli errori che le hanno fatte nascere |
| `references/repertorio.md` | il repertorio dei meccanismi: entrare e uscire, aprire e scegliere, rispondere al gesto, le icone vive, i passaggi, il racconto, i processi in corso, ciò che va sopra, «riduci il movimento»; ognuno con che cosa fa per la persona, se si interrompe, la prova, da dove viene; e ciò che il repertorio non ha ancora |
| `repertorio/` | il codice di riferimento da copiare nel progetto: `movimento.mjs`, `movimento.css`, i ruoli segnaposto in `ruoli.css`, e `prova.html` con ogni meccanismo vivo e l'interruttore del movimento |
| `references/riferimenti.md` | persone e livelli, la scelta dei vincitori Webby, come si visitano, come si contano le ricorrenze, le misure del movimento |
| `storico/` | lo storico delle tendenze dei vincitori Webby, edizione per edizione: `LEGGIMI.md` (regole e procedura annuale), `dimensioni.json`, `edizioni/AAAA.json`, `MAPPA.md` (generata: evergreen, stabili, dell'anno, in uscita) |
| `references/prove.md` | il banco di prova: tre motori (anche senza permessi), quindici dispositivi, ogni prova, la controprova |
| `references/collaborazione.md` | come si chiede, si riferisce, si usa git con chi decide |
| `references/scrittura.md` | i testi che si vedono |
| `references/profilo-progetto-a.md` | il profilo progetto-a: marchio, carattere, colori, persone, superfici; vale solo nei progetti progetto-a |
| `scripts/` | gli strumenti di prova (Playwright, nessuna dipendenza nuova), la visita un gesto alla volta (`passo.mjs`), la misura del movimento (`misura-movimento.mjs`), la misura dei vincitori e lo storico (`misura-vincitori.mjs`, `storico.mjs`), le controprove (`profili-test.mjs`, `repertorio-test.mjs`, `storico-test.mjs`) |
| `evals/` | casi di prova della skill, su progetti che non sono progetto-a |

## Dove vive e come si usa

La copia principale è questa, nel plugin `vibe-next` (`plugin/skills/design-system-generator`), dal 25/10/2026.

- **Claude Code**: con il plugin `vibe-next` installato la skill c'è in ogni progetto (`vibe-next:design-system-generator`);
  Claude la usa da solo quando il lavoro riguarda pagine, siti, app, componenti o prove sui dispositivi, e si può
  chiamare per nome. Dopo un aggiornamento del plugin: `/plugin update`.
- **Codex**: `python3 tools/vibe.py codex --cwd /percorso/del/progetto` copia la skill nel progetto
  (`.agents/skills/design-system-generator/`), come `vibe-explain`; la copia è gestita da vibe-next e si rinnova a ogni avvio.

Le copie che stavano nei progetti (`progetto-a/design-system/skills/metodo-progetto-a`, la copia modificata da Codex in `progetto-l:/metodo-progetto-a`) non
sono più la fonte: le correzioni si portano qui.

## Gli strumenti

Dalla cartella del progetto, con il sito servito in locale:
```
cp <skill>/scripts/config.esempio.mjs metodo.config.mjs   # indirizzo, pagine, e le scelte del progetto
node <skill>/scripts/esame-impaginazione.mjs chromium tutti
node <skill>/scripts/dispositivi-qa.mjs firefox
node <skill>/scripts/sopra-qa.mjs webkit
```
`<skill>` è la cartella di questa skill (nel plugin o nella copia di Codex). Playwright si prende dal progetto
(`node_modules/playwright`) o da `PLAYWRIGHT=/percorso/playwright/index.mjs`. Firefox e WebKit senza permessi di
amministratore: `bash <skill>/scripts/prepara-motori.sh firefox` (e `webkit`), dalla cartella del progetto. Dettagli
in `references/prove.md`.

Le scelte del progetto (come si distingue ciò che sta dietro, la quota di ciò che sale al telefono, le tendine, le
lingue, i vincoli estetici) si dichiarano in `metodo.config.mjs`; quelle non dichiarate non si controllano. Con
`profilo: 'progetto-a'` valgono quelle di progetto-a. `profili-test.mjs` fa fallire apposta ogni strumento per controllare che
trovi i difetti: si rilancia dopo ogni modifica agli strumenti.

## Come si tiene viva

La qualità di progetto-a è venuta dai dettagli corretti uno per uno e poi resi regola. Quando in un progetto una correzione
approvata diventa regola, la soluzione resta nel catalogo di quel progetto; se ne nasce un **principio** valido anche
altrove, si aggiunge a `references/presidi.md` con il progetto, la frase che l'ha fatta nascere, la data, il perché e la
verifica (sezione 10). Un meccanismo approvato che vale anche altrove va nel repertorio (`references/repertorio.md`,
«Come cresce»): la scheda, il codice senza i valori del progetto, una sezione in `repertorio/prova.html`, una prova con
la controprova in `repertorio-test.mjs`. Uno strumento nuovo va in `scripts/` con la sua controprova in `profili-test.mjs`.

Una regola che nessuno potrebbe violare non si aggiunge: è quello che ha svuotato la skill il 24/10 (`references/metodo.md`,
«Da dove viene»).

La skill porta il metodo, i presidi e il repertorio; il giudizio finale resta di chi guarda il risultato.
