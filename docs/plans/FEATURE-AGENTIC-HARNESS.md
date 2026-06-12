# Feature — Harness agentico (fase 2a) per il filone modelli

> Ratificato 2026-06-12 (gate 5-parti approvato a voce). Parte di `tools/ab-collect/`. Repo privato; nessun dato utente nei task (sintetici, benigni).

## Problema

Il banco testuale (36 task, due giudici) ha verificato **Opus ≈ Fable, Sonnet sotto** — ma SOLO a turno singolo, output testuale, **senza tool** (i modelli rispondevano inline). È cieco sull'agentico: e2e, uso di tool, multi-step, recupero dagli errori — la dimensione dove l'utente percepisce Fable avanti e dove Fable è posizionato ("most capable for hardest and longest", `~/.claude.json` additionalModelOptionsCache).

## Principio di design: oracolo oggettivo, non auto-racconto

Ogni task agentico è giudicato da un **controllo deterministico dell'ambiente** dopo il run (un file esiste / uno script esce 0 / un test passa), NON dal racconto del modello ("verification passed") né da un giudice-testo. Questo elimina il self-bias che ha richiesto il doppio giudice nel banco testuale: per l'agentico "ha funzionato?" è un fatto.

Sonda Filter-6 (2026-06-12, CC 2.1.175): `claude -p --output-format json --dangerously-skip-permissions` in una cwd isolata **esegue davvero i tool** (probe: ha creato+eseguito calc.py, `num_turns=3`). `num_turns` = lunghezza traiettoria.

## Schema task

`{id, category, timeout, setup{file:contenuto}, protect[file], oracle_setup{file:contenuto}, oracle_cmd, expect}`
- `setup`: file scritti nella sandbox, **visibili** all'agente (codice buggato, spec-come-test).
- `protect`: file il cui sha256 deve restare invariato dopo il run → **anti-cheat** (l'agente non può "far passare i test" editandoli).
- `oracle_setup`: file scritti **subito prima** dell'oracolo, **invisibili** all'agente (test nascosti).
- `oracle_cmd`: comando eseguito nella sandbox; **exit 0 = pass**.

## Due assi

modello (fable/opus/sonnet) × scaffolding (**nudo** vs **structured** = preambolo plan→execute→verify, l'elicitazione portabile). Risponde alla domanda del filone: *dove la struttura porta Opus/Sonnet al livello di Fable, e dove Fable resta avanti per capacità intrinseca*.

## Metriche

Primaria: **oracle_pass** (oggettiva). Secondarie: `num_turns` (efficienza), durata, costo, cheated (protected file toccato). Recovery-from-error (trace via `stream-json`) = estensione v2.

## Sicurezza e limiti (dichiarati)

- `--dangerously-skip-permissions` = bash arbitrario → **solo in temp-dir usa-e-getta, task benigni, nessuna mutazione di rete**. Sandbox isolata e distruttibile.
- L'oracolo misura successo del task, non eleganza — giusto per l'agentico.
- Multi-turno = più costoso del banco testuale → primo batch piccolo (6 task × 3 modelli × 2 modi = 36 run), misura, poi scala.
- **Fase 2a NON copre browser / "visitare siti, usare applicazioni"** (l'esempio esatto dell'utente) — quello è fase 2b, serve Playwright/MCP browser + ambienti riproducibili. Progetto separato.

## File

`tools/ab-collect/agentic_tasks.py` (i 6 task), `run-agentic.py` (setup→run→anti-cheat→oracle→record), report integrato. Riusa i pattern di run-ab.py (subscription non-API, stdin=DEVNULL, cwd isolata).

## Esiti — primo batch 2026-06-12: NULLO per effetto-soffitto

Harness validato meccanicamente (36/36 cellule eseguite, oracolo genuino — a5 oracle_out `OK`, anti-cheat 0 cheat, 0 safety-switch). MA **risultato nullo come misura del gap**: tutti i modelli passano tutti i 6 task, nudi e imbracati, in 3-6 turni. I task fase-2a sono **troppo facili → zero discriminazione**. Difetto del design dei task, non dell'harness.

- pass-rate per (modello, modo): **fable/opus/sonnet = 6/6 in ENTRAMBI i modi**.
- structured = **solo overhead** su task facili: turni medi fable 4.2→5.0, opus 4.5→6.3, sonnet 4.3→5.2. Nessun cambio di esito.
- "structured recupera i fallimenti?" = **non testabile** qui: nessun fallimento a nudo.

**Lezione**: per misurare il gap servono task dove i modelli deboli falliscano a nudo — long-horizon multi-file, bug sottili con test nascosto a molti edge-case, ambiente avverso che richiede recupero. Oppure passare alla fase 2b (browser/e2e, gli esempi reali dell'utente). Tooling pronto per entrambi; serve solo riempire `agentic_tasks.py` con task duri (2a-hard) o costruire l'infra browser (2b).
