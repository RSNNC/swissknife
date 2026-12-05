# DESIGN — Estensione banco B: bug a stato latente (corpus v2)

**Stato: DESIGN-ONLY, ratificato 2026-06-12. Esecuzione in sessione dedicata.**
**Vincolo finestra: la riga fable della baseline va raccolta entro il 2026-06-22**
(uscita Fable dai piani 2026-06-23, verificata sull'annuncio — vedi memoria
`project_fable_removal_deadline`). Margine raccomandato: eseguire entro il 06-19
per assorbire retry, rate-limit (vedi fail a grappolo del 2026-06-12) e
classifier-block stocastico.

## Origine del candidato (evidenza, 2026-06-12)

`report-missed.py` sulla griglia multi-pass (commit `f411689`): dei 20 bug
seminati del corpus v1, **uno solo** (`t1-datetime/t1-naive-aware`) è punto
cieco sistematico condiviso da opus, sonnet e haiku (mancato al pass-1 e mai
recuperato al pass-2, in tutte le reps complete), mentre fable lo trova 3/3.
Nessun bug è punto cieco sistematico per fable. Caratterizzazione: il bug è
invisibile riga-per-riga; esiste solo tracciando il tipo/stato di un valore
attraverso le righe (naive `utcnow()` alla riga 28 confrontato con deadline
aware alla 29). Gli altri 19 bug sono pattern locali da checklist.

Conseguenza: il discriminante fable-vs-resto nel corpus v1 ha **N=1**. Per
testare qualunque ipotesi di compensazione mirata (lenti) e per caratterizzare
la perdita post-Fable serve un corpus con più bug della classe "stato latente
cross-riga" + controlli.

## Worth-Analysis (7 punti)

1. **Serve a Claude Code?** Indirettamente: il corpus v2 è lo strumento che
   decide se una skill di review multi-lente in swissknife ha valore misurabile
   (H2 variante 2) o va chiusa. In-domain D4 per METHODOLOGY §4 (oracolo
   pre-validato su corpus).
2. **Serve all'utente?** Sì: decide con misura, non a giudizio, se la perdita
   di profondità single-pass post-Fable è compensabile per la classe di bug
   che conta.
3. **Risultati attesi.** Per CC: nessuno diretto (è un banco). Per utente:
   baseline 4 modelli sul corpus v2; conferma/smentita che la classe
   latent-state discrimina fable dal resto; piattaforma per l'esperimento
   lenti.
4. **Quadrante costo×qualità.** Solo costo di misura (~60 chiamate one-shot
   baseline). Coda negativa: zero sul prodotto (niente ships); il rischio è
   sprecare la finestra su seed mal disegnati → mitigato dal protocollo di
   pre-validazione sotto.
5. **CC: output o processo?** Nessuno dei due (strumento di misura).
6. **Utente: output o processo?** Processo decisionale (kill/ship di H2-lenti
   e dimensionamento della perdita).
7. **Currency-check.** Da rifare in sessione di esecuzione: flag CLI usati dal
   runner (`--max-turns` runtime-probed 2026-06-12 su CC 2.1.175, non a doc),
   data di uscita Fable (riverificare l'annuncio), versione CLI.

## Design

**Modulo nuovo `tools/ab-collect/perception_tasks_v2.py`** — il corpus v1
(`perception_tasks.py`, 20 bug) resta CONGELATO come riferimento storico.
Stesso `PROMPT_TEMPLATE`, stesso matcher, stesso `--selftest`.

**5 task nuovi × 4 bug = 20 bug nuovi**, per task: 2 bug classe
**latent-state** + 2 bug **controllo** (pattern locali delle stesse famiglie
del v1: API misuse locale, default mutabile, off-by-one, ecc.). I controlli
calibrano la difficoltà del task contro il v1: se un modello crolla anche sui
controlli, il task è troppo oscuro, non "profondo".

**Famiglie ammesse per la classe latent-state** (il difetto deve emergere solo
seguendo un valore/stato attraverso ≥2 punti del codice; niente marcatori
locali):
- unità/scala che cambia tra produttore e consumatore (ms vs s, cent vs euro);
- invariante stabilito da una funzione e violato da un'altra;
- aliasing/condivisione di riferimento mutabile tra strutture;
- lifecycle di risorsa (chiusura/invalidazione usata dopo);
- encoding/locale che attraversa un confine I/O.

**Esclusione anti-contaminazione:** vietato ri-seminare istanze
naive/aware-datetime (il caso noto è stato osservato dal designer il
2026-06-12). I seed nuovi non devono replicare il bug osservato, solo la sua
classe astratta.

**Pre-validazione di ogni seed (prima di qualunque run a modelli):**
1. il difetto deve manifestarsi a runtime: snippet di repro eseguito che
   mostra il comportamento rotto (precedente: oracoli pre-validati fase 2b);
2. `--selftest` verde (risposta perfetta = recall 1.0, generica = 0.0, merge
   multi-pass coerente);
3. revisione del maintainer sul listato PRIMA dei run (il seed non deve essere
   né ovvio dal diff visivo né ambiguo al matcher).

## Batteria di lenti PRE-DICHIARATA (per il futuro esperimento H2-lenti)

Dichiarata ORA, prima che i seed esistano, da tassonomia standard di review —
non ritagliata su bug osservati. Testo delle lenti (generico, nessun
riferimento a datetime/timezone):

- **L1 flusso dati/stato:** "per ogni valore creato nel listato, seguilo fino
  a ogni punto d'uso; simula l'esecuzione con un input concreto e verifica
  tipo, unità e validità a ogni passaggio di mano";
- **L2 valori di bordo:** "per ogni condizione e indice, esamina i valori
  estremi e i casi vuoti/nulli";
- **L3 risorse e percorsi d'errore:** "per ogni risorsa aperta/acquisita,
  verifica ogni percorso che la usa dopo rilascio o salta il rilascio";
- **L4 concorrenza/ordinamento:** "per ogni stato condiviso, cerca interleaving
  o riordino che rompe l'assunzione".

Confound residuo dichiarato: lenti e seed hanno lo stesso autore. Mitigazioni:
lenti fissate in questo doc prima dei seed; seed da famiglie CWE-like standard;
discriminazione affidata al matcher oggettivo + baseline fable.

## Piano di esecuzione (sessione dedicata)

1. Currency-check (punto 7) + scrittura seed + pre-validazione (1-2 h).
2. Baseline single-pass: 5 task × 4 modelli (fable, opus, sonnet, haiku) ×
   3 reps = 60 chiamate. **SERIALE, non 4 processi paralleli** (lezione
   rate-limit 2026-06-12). Out-dir `corpus/perception/runs-v2-baseline/`.
3. Solo analisi: `report-missed.py --runs-root ...` su v2.
4. Le lenti NON si eseguono in questa sessione (non scadono; modelli non-fable).

## Criteri di kill

- Un seed che non passa la pre-validazione si sostituisce o si elimina; un
  task con <2 latent-state validi si elimina.
- Se la baseline v2 mostra che la classe latent-state NON discrimina (fable ≈
  opus sui latenti), l'ipotesi di classe è falsificata: esito valido, si
  registra e si chiude il filone lenti senza eseguirlo.
- Se la finestra fable scade prima della baseline: il corpus v2 resta valido
  per confronti opus/sonnet/haiku, ma perde il metro fable — declassare a
  strumento di monitoraggio post-Fable, non più test di compensazione.
