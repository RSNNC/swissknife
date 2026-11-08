# design-system-generator

Metodo agnostico per progettare, documentare e verificare design system completi. L'ingresso è `SKILL.md`.
Le soluzioni derivano dal progetto corrente e dalla ricerca: la skill non include un'identità visiva o un
repertorio estetico da copiare.

La ricerca conserva le schede individuali, l'intersezione delle caratteristiche identiche, tutte le varianti
e peculiarità, e l'inventario dettagliato del motion design. Il catalogo mostra elementi vivi, tutti gli stati
e simulazioni di ogni voce di `scripts/dispositivi.mjs` (15), con esiti nei tre motori e limiti dichiarati.

## Strumenti e verifiche

I profili nativi sono in `references/esecuzione-codex.md` e `references/esecuzione-claude.md`, generati da
`routing.json`. `references/esecuzione.md` spiega deleghe e preparazione; `references/browser.md` richiede
Chrome MCP o un equivalente interattivo come prima scelta per visitare i siti, con blocchi e limiti dichiarati.

Dalla cartella del progetto, copia `scripts/config.esempio.mjs` in `metodo.config.mjs` e compila pagine e
vincoli effettivi. Playwright viene dal progetto o da `PLAYWRIGHT=/percorso/playwright/index.mjs`.

```
node <skill>/scripts/esame-impaginazione.mjs chromium tutti
node <skill>/scripts/dispositivi-qa.mjs firefox
node <skill>/scripts/confronta-riferimenti.mjs ricerca.json confronto.json
```

Dettagli in `references/prove.md`, `references/confronto.md` e `references/movimento.md`.
Gli script `profili-test.mjs`, `storico-test.mjs`, `confronto-test.mjs`, `movimento-test.mjs` e `gesti-test.mjs` verificano gli
strumenti e i casi di errore. Le valutazioni del comportamento della skill sono in `evals/`.

La sorgente è `plugin/skills/design-system-generator` in Vibe Next. Claude usa la skill del plugin;
il launcher Codex `tools/vibe.py codex --cwd …` prepara la copia gestita nel progetto. Modificare il checkout
non aggiorna la cache di un plugin installato o le istruzioni già caricate in una sessione.
