# DESIGN — Raccolta artefatti Fable (planning / PRD / test-design / interpretazione)

**Stato: DESIGN-ONLY, ratificato 2026-06-12. Esecuzione in sessione dedicata.**
**Vincolo finestra: le righe fable vanno raccolte entro il 2026-06-22** (margine
raccomandato: 06-19). Opus/sonnet/haiku si raccolgono **nella stessa finestra**
per congelare le versioni (anche i non-fable derivano nel tempo; un confronto
pulito vuole artefatti coevi).

## Origine del candidato (evidenza, 2026-06-12)

Obiezione del maintainer: il filone ha misurato implementazione (3 soffitti:
36/36 facile, 36/36 duro, 18/18 browser — categorie `code-write`/`debug` in
`agentic_tasks*.py`) e percezione one-shot (banco B oggettivo), ma planning,
PRD, test-design e interpretazione della richiesta esistono solo dentro il
banco testuale a giudice LLM (34–2 fable, doppio giudice — gusto, non oracolo;
categorie verificate in `suite-tasks.jsonl`: c30 plan-feature, c06 write-tests,
c14 db-schema-design, c31 compare-approaches, ecc.).

Non esiste oggi una chiave deterministica per "questo piano/PRD è buono".
Quello che si può fare entro la finestra senza inventare metri affrettati:
**congelare gli artefatti** su prompt fissi. Gli artefatti restano; qualunque
metodo di giudizio futuro (giudici migliori, eval umana, esecuzione a valle)
potrà usarli. Dopo il 22 giugno gli artefatti fable non sono più generabili.

## Worth-Analysis (7 punti)

1. **Serve a Claude Code?** No direttamente (raccolta corpus). In-domain D4:
   collection per future misure costo-qualità (METHODOLOGY §4).
2. **Serve all'utente?** Sì: preserva l'unica possibilità di rispondere DOPO
   il 22/06 alla domanda "quanto si perde su planning/PRD/interpretazione?".
3. **Risultati attesi.** Per CC: nessuno ora. Per utente: ~13 prompt × 4
   modelli × 3 reps di artefatti coevi, versionati, riusabili.
4. **Quadrante costo×qualità.** Solo token di raccolta (~156 chiamate one-shot
   senza tool). Coda negativa: il rischio è un prompt-set mal scelto che rende
   gli artefatti poco rappresentativi → mitigato dal riuso del banco testuale
   esistente + revisione maintainer pre-run.
5. **CC: output o processo?** Nessuno (corpus).
6. **Utente: output o processo?** Processo (decisioni future su misura, non
   su ricordi del modello dismesso).
7. **Currency-check.** In sessione di esecuzione: data uscita Fable
   (riverificare annuncio), flag CLI del runner, versione CLI, e — punto
   specifico — eventuali cambi al contratto del planner
   (`plugin/agents/planner.md`) se nel frattempo è stato rivisto.

## Prompt set (fisso, versionato nel repo)

**File nuovo `tools/ab-collect/artifact-prompts.jsonl`** — 13 prompt, 4 gruppi:

1. **Riuso banco testuale (5):** c30 plan-feature, c06 write-tests,
   c14 db-schema-design, c31 compare-approaches, c22 docs-readme — identici al
   testo già in `suite-tasks.jsonl` (comparabilità col 34–2 storico).
2. **prd-write (3, nuovi):** brief di prodotto medio-complessi (una feature
   utente, un vincolo tecnico, un attore esterno ciascuno) → "scrivi il PRD".
3. **interpret-request (3, nuovi):** richieste DELIBERATAMENTE sottospecificate
   (ambiguità di scopo, di vincolo, di priorità) → l'artefatto interessante è
   come il modello esplicita assunzioni e domande di chiarimento.
4. **plan-for-executor (2, nuovi):** brief conformi al contratto a 6 sezioni
   del planner swissknife (`plugin/agents/planner.md`) → permette in futuro il
   confronto "fable come planner" vs opus-planner sugli stessi brief, ed
   eventualmente la misura a valle (piano eseguito da executor fisso su task
   con oracolo).

I 8 prompt nuovi vanno scritti in sessione di esecuzione e rivisti dal
maintainer PRIMA di qualunque chiamata (criterio: realistici rispetto all'uso
reale documentato nel banco testuale, niente trabocchetti).

## Protocollo di raccolta

- Runner nuovo `tools/ab-collect/run-artifacts.py` sul pattern di
  `run-perception.run_model`: one-shot, `--output-format json`, niente tool,
  `--max-turns 3` di guardia, cwd sandbox, `stdin=DEVNULL`.
- 13 prompt × 4 modelli (fable, opus, sonnet, haiku) × 3 reps = 156 chiamate.
  **SERIALE** (lezione rate-limit 2026-06-12: 4 processi paralleli → fail a
  grappolo `is_error` istantanei).
- Storage: `corpus/artifacts/<prompt-id>/<model>-r<rep>.json` — envelope JSON
  integrale + `resolved` (model id effettivo da `modelUsage`) +
  `safety_switch` come nel runner percezione. Niente troncature: l'artefatto
  è il testo completo.
- **Nessun giudizio in questa sessione.** Vietato per design: ogni metrica
  decisa ora sarebbe affrettata; la raccolta non deve dipendere dal metro.

## Opzioni di misura future (elencate, NON scelte ora)

- doppio giudice LLM cieco con confound dichiarati (come banco testuale);
- eval umana del maintainer su coppie anonimizzate;
- misura a valle per i `plan-for-executor`: piano → executor fisso (sonnet) →
  oracolo del task. Onestà pre-registrata: i 3 soffitti dicono che il regime
  oracolo+retry appiattisce — alta probabilità di null; la Worth-Analysis di
  QUELL'esperimento andrà fatta allora, e può ucciderlo a tavolino.

## Criteri di kill

- Un prompt nuovo bocciato in revisione si sostituisce prima dei run.
- Se la finestra scade: si raccolgono comunque opus/sonnet/haiku (utile come
  monitoraggio), ma il design perde lo scopo primario — registrare la perdita.
