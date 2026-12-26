# design-system-generator

Metodo agnostico per progettare, documentare e verificare design system completi. L'ingresso è `SKILL.md`.
Le soluzioni derivano dal progetto corrente e dalla ricerca: la skill non include un'identità visiva o un
repertorio estetico da copiare.

La ricerca conserva le schede individuali, l'intersezione delle caratteristiche identiche, tutte le varianti
e peculiarità, e l'inventario dettagliato del motion design. Il catalogo mostra elementi vivi, tutti gli stati
e simulazioni di ogni voce di `scripts/dispositivi.mjs` (17), con esiti nei tre motori e limiti dichiarati.

## Strumenti e verifiche

I profili nativi sono in `references/esecuzione-codex.md` e `references/esecuzione-claude.md`, generati da
`routing.json`. `references/esecuzione.md` spiega deleghe e preparazione; `references/browser.md` richiede
le visite con Chrome MCP sul Chrome della skill (`scripts/chrome.mjs`, registrato dal plugin per Claude Code e Codex), con blocchi e limiti dichiarati.

Dalla cartella del progetto, copia `scripts/config.esempio.mjs` in `metodo.config.mjs` e compila pagine e
vincoli effettivi. Playwright viene dal progetto o da `PLAYWRIGHT=/percorso/playwright/index.mjs`.

```
node <skill>/scripts/esame-impaginazione.mjs chromium tutti
node <skill>/scripts/dispositivi-qa.mjs firefox
node <skill>/scripts/confronta-riferimenti.mjs ricerca.json confronto.json
```

La direzione si controlla con `node <skill>/scripts/controlla-direzione.mjs direzione.json --confronto confronto.json`
(ambizione positiva, esclusioni motivate, ripieghi dei requisiti funzionali, copertura del confronto). L'aspetto si
decide guardando: una direzione resa in movimento sulla base estetica misurata nei riferimenti (`base-estetica.mjs`) e
sulla visione del proprietario, con i valori controllati (`controlla-valori.mjs`) e il suo catalogo vivo, giudicata da
chi non l'ha resa e decisa dal proprietario (`cancello.mjs`); poi la pagina intera nella direzione approvata, con ciò che ha scelto come termine di confronto
(`confronta-scelta.mjs`), prima di estendere il lavoro (`references/direzione.md`). Il contrasto reso si
misura con `contrasto-qa.mjs`; le matrici lunghe girano in `coda.mjs` con il parallelo misurato da `capacita.mjs`.

Se il lavoro usa un piano di casi, `node <skill>/scripts/controlla-piano.mjs piano.json` ne controlla la coerenza;
aggiungi `--risultati risultati.json` per verificare anche attualità e prove dei risultati. È un controllo su
richiesta, non un generatore di matrici o un sostituto dei runner.

Dettagli in `references/prove.md`, `references/confronto.md` e `references/movimento.md`.
Per coordinare più incarichi o correzioni, `references/lavoro-incrementale.md` descrive piano dei casi, riuso
delle prove e invalidazione. La copertura resta completa: dispositivi al 100%, testo grande sulle misure
previste, revisione visiva anticipata e integrazione finale; nessun tetto di tempo, token o riferimenti.
Gli script `profili-test.mjs`, `storico-test.mjs`, `confronto-test.mjs`, `direzione-test.mjs`, `coda-test.mjs`, `sorveglia-test.mjs`,
`qa-test.mjs`, `movimento-test.mjs`, `gesti-test.mjs` e `piano-test.mjs` verificano gli strumenti e i casi di errore. Le valutazioni del comportamento della skill sono in `evals/`.

La sorgente è `plugin/skills/design-system-generator` in Swissknife. Claude usa la skill del plugin;
il launcher Codex `tools/swissknife.py codex --cwd …` prepara la copia gestita nel progetto. Modificare il checkout
non aggiorna la cache di un plugin installato o le istruzioni già caricate in una sessione.
