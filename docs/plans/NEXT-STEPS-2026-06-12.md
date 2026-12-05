# Passi successivi — punto di sosta 2026-06-12 (sera)

**Per riprendere: leggere prima la memoria `project_compensation_hypotheses`
(punto di ripresa canonico), poi questo file.**

## Stato al momento della sosta

- Filone misurazione: CHIUSO (sintesi ratificata in `94378ea`).
- H2 variante self-review ("cosa ti è sfuggito?"): misurata su griglia 4
  modelli × 5 task × 3 reps × 2 passaggi — verdetto registrato nella memoria
  di progetto. In sintesi: il pass-2 recupera solo i miss da varianza di
  sampling, non i punti ciechi sistematici; gli unmatched ~raddoppiano a ogni
  passaggio. Nessuna feature swissknife ne discende.
- Analisi per-bug (`report-missed.py`): il discriminante fable-vs-resto è
  concentrato in UN bug (`t1-naive-aware`, classe "stato latente cross-riga").
- Due design pronti e committati (`2298893`), NON eseguiti.
- Su `main` ci sono commit non pushati (push = passo esplicito separato).

## Ordine dei passi (dettato dal calendario, non dall'importanza)

### Passo 1 — VINCOLATO: eseguire i due design (entro 19/06, hard 22/06)
Sessione dedicata. Documenti: `docs/plans/DESIGN-CORPUS-LATENT-STATE.md` e
`docs/plans/DESIGN-FABLE-ARTIFACTS.md`. In breve:
- scrivere 20 bug nuovi (10 latent-state + 10 controlli) + 8 prompt nuovi;
- revisione del maintainer su seed e prompt PRIMA dei run;
- ~216 chiamate totali, **SERIALI** (lezione rate-limit 2026-06-12);
- currency-check (punto 7 Worth-Analysis) a inizio sessione.
Dopo il 22/06 questo passo diventa impossibile: se il 20/06 non è fatto,
scavalca qualunque altra cosa.

### Passo 2 — LIBERO: coda audit swissknife (ore, evidenza già pronta)
Da `project_hooks_audit_2026-06-11`, voci ancora aperte, ognuna col suo gate:
- `claim-without-search`: rimirare sul lato claim ("ho cercato" senza tool
  web) o uccidere;
- `read-honesty-gate`: replay offline sui transcript locali PRIMA che blocchi
  a torto (debito parcheggiato);
- iniezioni incondizionate residue (explanation-gate template + hedge) →
  condizionali o CLAUDE.md.

### Passo 3 — LIBERO: H1, il pezzo nuovo principale
Gate "qual è l'oracolo?" prima di Edit/Write non banali. Percorso: studio
`references/superpowers` (skills `test-driven-development`,
`verification-before-completion`, `executing-plans`) → gate 5-parti →
T0/T1/T2 → costruzione default-OFF → settimane di dogfood. Fondamento: i 3
soffitti (con oracolo+retry i modelli si equivalgono: 36/36, 36/36, 18/18).

### Passo 4 — DIPENDENTE da Passo 1: esperimento lenti + misure artefatti
- Lenti L1-L4 (PRE-dichiarate nel design corpus v2) su opus/sonnet/haiku,
  corpus v2: non scade.
- Misure sugli artefatti raccolti: metodo da scegliere allora (opzioni
  elencate nel design, nessuna scelta ora).

## Dipendenze in una riga

Passo 1 → Passo 4 (rigida). Passi 2 e 3 indipendenti da tutto: se il Passo 1
slitta, swissknife non si ferma.

## Falsificate — NON riproporre

- H2 self-review come feature (misura 2026-06-12);
- preambolo-scaffolding nel prompt (2× overhead misurato);
- quality-layer always-on (v1, 5+ HEADROOM-NULL);
- skill-as-procedure-recipe (v1);
- version-relay (killed dall'utente 2026-06-11).
