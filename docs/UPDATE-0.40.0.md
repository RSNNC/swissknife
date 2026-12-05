# Swissknife 0.40.0: lo storico delle tendenze Webby, 2024–2026

Promemoria del 2026-10-25. Le decisioni di [0.38.0](UPDATE-0.38.0.md) e [0.39.0](UPDATE-0.39.0.md) restano valide;
questa versione cambia solo la skill `design-system-generator` e le sue prove.

## Che cosa cambia

- **Tre edizioni con lo stesso metodo.** Lo storico (`plugin/skills/design-system-generator/storico/`) ha ora il 2024,
  il 2025 e il 2026. Per ogni anno: il catalogo dalla galleria dei Webby (`?years=N`), i siti dei gruppi di mestiere
  misurati e fotografati dalla copia della Wayback Machine del giorno del comunicato dei vincitori (23 aprile 2024, 22
  aprile 2025, 21 aprile 2026, letti su webbyawards.com), le copie guardate una per una, le schede dalle foto per i 6
  meccanismi che si giudicano senza gesti. Nel confronto restano 28, 20 e 19 siti. La mappa (`storico/MAPPA.md`) ha 16
  tendenze evergreen.
- **Criteri scritti per le schede dalle foto** (`storico/scheda-da-foto.md`): senza, agenti diversi giudicavano in modo
  diverso gli stessi casi. Gli agenti ricevono siti di tutti gli anni mescolati, così un modo di giudicare non diventa
  una differenza fra anni.
- **Regole nuove, dalle tarature** (`storico/LEGGIMI.md`, `REGOLE` in `scripts/storico.mjs`):
  - una tendenza cresce o cala solo se la quota cambia di più di un terzo **e** di più di 12 punti: la sola scelta
    delle copie d'archivio sane sposta alcune quote fino a 12 punti;
  - una misura è aggiornata solo oltre il 15%, oltre un minimo assoluto (4 px, 50 ms, una famiglia, un colore) e fuori
    dalla metà centrale dei siti dell'anno prima; le misure poco affidabili dall'archivio hanno un'avvertenza;
  - una copia d'archivio vale per l'edizione se è fra un anno prima e 90 giorni dopo la data chiesta;
  - un meccanismo si conta dalle foto se due letture con gli stessi criteri hanno un kappa di Cohen di almeno 0,6
    (`storico/calibrazione.json`).
- **Strumenti**: `misura-vincitori.mjs` riconosce la pagina «Temporarily Offline» dell'archivio e le pagine d'errore
  archiviate e passa al sito vivo dicendolo; `fogli-foto.mjs` (i fogli per le schede) e `strisce-copie.mjs` (le strisce
  per guardare le copie) sono nuovi; `storico.mjs` conta le schede per gruppo, esclude le copie rotte e quelle fuori
  dalla finestra, scrive i cambiamenti di ogni edizione.

## Che cosa hanno trovato le tarature

- Archivio contro vivo (21 siti del 2026): sulle copie che si aprono concordano sull'84–100% dei siti per ogni
  tendenza. Le copie rotte non sono i siti in WebGL o con video, come si poteva pensare (WebGL 34% su tutti, 38% sui siti
  con la copia sana).
- Accordo fra letture: senza criteri, tondo, parola gigante e due voci si fermavano a kappa 0,36–0,50; con i criteri
  scritti una terza lettura su 30 siti ha dato 0,83, 0,65 e 0,92.

## Prove

In `docs/evidence/design-system-generator/storico/`: cataloghi, elenchi dei siti con la qualità di ogni copia, misure,
schede delle tre letture, strisce per guardare le copie, le tarature (`calibrazione/`) e `costruisci-edizioni.py`, che
riscrive le tre edizioni da quei materiali. Le foto restano in locale (escluse da git).

## Verifiche

- `node plugin/skills/design-system-generator/scripts/storico-test.mjs`: 16 controprove dello storico (margine,
  misure piccole e dentro la metà centrale, finestra delle copie, schede senza niente da giudicare).
- `PLAYWRIGHT=… node plugin/skills/design-system-generator/scripts/profili-test.mjs`: 23 controprove degli strumenti.
- `node plugin/skills/design-system-generator/scripts/storico.mjs controlla`: 3 edizioni, 106 tendenze.
- `plugin/tests/prompt-routing-smoke.py` e `plugin/tests/research-policy-smoke.py`: invariati, passano.

## Che cosa resta aperto

- Il confronto delle schede dalle foto con le visite con i gesti è stato fatto prima dei criteri scritti: va rifatto.
- I 28 meccanismi che vivono nei gesti ci sono solo nel 2026 (visite per progetto-a): diventano confrontabili con una
  seconda edizione visitata con i gesti.
- Con 19–28 siti per anno le differenze sono direzioni, non prove: la mappa lo dice con i margini.
