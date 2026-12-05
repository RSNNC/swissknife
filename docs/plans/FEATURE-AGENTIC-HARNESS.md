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

## Esiti — secondo batch (set DURO, `agentic_tasks_hard.py`) 2026-06-12: SECONDO SOFFITTO + finding

36/36 PASS anche sul set duro (test nascosti multi-edge-case, multi-file, recovery). Turni medi bare: sonnet 4.2 < fable 5.3 ≈ opus 5.5 — Sonnet pareggia in MENO turni. 0 cheat, 0 switch, 0 fail. `structured` di nuovo solo overhead (+1-2 turni, nessun esito cambiato).

**Finding (incrociando i due banchi): il loop con verifica è l'equalizzatore.** One-shot testuale: Sonnet perde 34–2 vs Fable (due giudici). Agentico con tool + oracolo: Sonnet pareggia tutto, più veloce. La qualità portabile NON è un preambolo di prompt (structured = overhead misurato 2×): è RENDERE IL LAVORO VERIFICABILE (test/oracoli/loop esegui-controlla-correggi). Dove c'è oracolo, il gap di modello sparisce a questa difficoltà; dove si giudica prosa one-shot, resta.

**Limiti**: n=6 per set, task self-contained ≤420s — "nessun gap rilevato a questa difficoltà", non "nessun gap esiste". Il regime discriminante va cercato più in alto: long-horizon, codebase reali grandi, ambiguità, e fase 2b browser/e2e (l'intuizione originale dell'utente, ora con doppia motivazione).

## Esiti — fase 2b (browser/e2e, `browser_tasks.py`) 2026-06-12: TERZO SOFFITTO

Batch 6 task × 3 modelli (solo bare, `structured` abbandonato dopo 2× overhead misurato) = 18 run, commit harness `b85822b`. Oracoli pre-validati 6/6 (raw-fails + ref-passes). **18/18 PASS, 0 denial, 0 safety-switch.**

| modello | pass | turni medi | durata tot | costo tot |
|---|---|---|---|---|
| fable | 6/6 | 22.7 | 17.5 min | $9.04 |
| opus | 6/6 | 23.0 | 11.4 min | $4.84 |
| sonnet | 6/6 | 22.8 | 9.3 min | $2.23 |

Turni medi quasi identici (22.7/23.0/22.8): nessun modello "lavora di meno" per arrivarci. Sonnet è il più veloce (b4 long-horizon: 50 turni in 182s vs fable 42 in 222s) e costa ¼ di Fable. La difficoltà è reale (fino a 50 turni/cella, recovery esercitata: b3 `attempts=3` su tutti) — non è il soffitto-per-banalità della 2a: è lo stesso esito a difficoltà superiore.

**Lettura (incrociata coi banchi precedenti): il finding-equalizzatore si estende al regime browser a questa difficoltà.** Dove c'è oracolo + loop percezione-azione-verifica, fable/opus/sonnet convergono anche su e2e multi-step ostile — la perdita di Fable il 06-23, per il lavoro agentico browser di questo tipo, è un tema di costo/velocità (a favore degli altri), non di capacità.

**Limiti dichiarati (non sovra-leggere):** n=6; app giocattolo locali (DOM pulito, niente anti-bot/login/iframe/visual-noise); self-contained ≤600s; prompt con obiettivo esplicito. Il regime "siti web reali, sessioni lunghe, obiettivi ambigui" resta non testato e lì un gap può ancora nascondersi — ma testarlo riproducibilmente è infra pesante e il rendimento atteso, dopo TRE soffitti, è basso. Raccomandazione: chiudere qui il filone misurazione-gap e investire sulla direzione-verificabilità (il finding portabile).

**Bug-da-tenere (runner):** `--allowedTools` di `claude -p` è VARIADICO — un prompt passato come ultimo argomento viene inghiottito dalla lista tool e il run muore con "Input must be provided" (18 celle bruciate a $0 al primo lancio). Il prompt va SUBITO dopo `-p`. Secondo: `pkill -f`/`pgrep -f` auto-matchano la command-line della shell che li invoca (exit 144) — uccidere per porta (`fuser -k`).

## Esiti — esperimento budget (A) + banco percezione (B) 2026-06-12: IL CONFINE DEL GAP, MAPPATO DA ENTRAMBI I LATI

**A — razionare l'equalizzatore (36 run, cap 60%/85% del minimo osservato): NULLO sull'asse modello.** Pass sparsi senza ordinamento (tight: fable 0/6, opus 1/6, sonnet 1/6; near: 2/6, 1/6, 2/6) e incoerenze interne — opus passa b1 a mt=14 ma fallisce a mt=20; sonnet chiude b6 in 5 turni sotto cap 8 e fallisce a cap 12; su b4 TUTTI si fermano allo stesso identico passo a entrambi i livelli. Al margine pass/fail domina la varianza run-to-run, non la capacità. Sottoprodotti: (1) un classifier-block Fable su task pagamento benigno (stocastico: stesso prompt pulito nel batch base e nel livello near) — dato per la colonna frizione; (2) le traiettorie quasi identiche tra modelli rendono visibile la meccanica dell'equalizzatore.

**B — percezione one-shot, 20 bug seminati, matcher oggettivo (riga ±1 o regex; selftest 5/5): IL GAP C'È.**
| modello | recall seminati | extra (veri) | costo |
|---|---|---|---|
| fable | 20/20 (100%) | 9, in gran parte bug REALI non seminati | $1.62 |
| opus | 17/20 (85%) | 4, idem | $0.78 |
| sonnet | 15/20 (75%) | 3, idem | $0.42 |

Fisher esatto one-sided: fable-sonnet p=0.024; fable-opus p=0.115 (indicativo, n piccolo). Verifica anti-mitraglia fatta a mano su t3: gli extra di fable sono 5 difetti architetturali GENUINI dello script (estrazione sopra l'app live, snapshot della release sbagliata, cp -a che copia il symlink...) — recall piena CON percezione extra, non volume. Sonnet crolla sulle sottigliezze bash (t3: 1/4). Gli extra di opus/sonnet sono anch'essi veri ma meno numerosi.

**Sintesi del filone (4 banchi + 1 esperimento):** il gap di modello vive DOVE IL LOOP DI VERIFICA NON ESISTE — percezione/giudizio single-pass (banco testuale 34–2, banco percezione 100/85/75) — e sparisce dove c'è oracolo + retry (3 soffitti; il budget-capping non lo fa riemergere, A). Il banco percezione triangola il testuale: con verità oggettiva al posto del giudice-LLM l'ordinamento regge → non era (solo) gusto del giudice.

**Cosa si perde davvero il 06-23:** profondità di percezione single-pass (review, diagnosi al primo colpo) — NON la capacità agentica oracolata. Ipotesi compensativa da NON costruire senza gate: opus×2-passaggi ≈ fable×1-passaggio sulla review? (testabile sul banco B esistente).

**Limiti:** n=20 bug, 1 run/cella, file di mano mia (stile riconoscibile possibile), task ≤200 righe.

> **RATIFICA maintainer 2026-06-12**: sintesi del filone approvata come sopra. Il filone misurazione-gap si chiude qui; il lavoro prosegue sulle ipotesi compensative (vedi memoria `project_compensation_hypotheses`): forzare la verificabilità dentro swissknife (H1) e testare la review multi-passaggio sul banco B (H2), entrambe previa gate 5-parti per-pezzo.
