# Feature B — Decision record (pre-piano), 2026-06-11

> Prodotto dal primo giro di planning: il planner ha rifiutato di produrre il piano
> e ha restituito la domanda al maintainer, come da contratto ("se serve una
> decisione che solo l'utente può prendere, restituisci la domanda INVECE del
> piano"). Questo file fissa i suoi dati verificati e la decisione presa, ed è
> input vincolante per il piano definitivo.

## Dati verificati dal primo planner (replay rieseguito in fase di planning, 2026-06-11)

Corpus: transcript reali in `/home/dev/.claude/projects/-workspace-RSNNC-swissknife/` — cresciuto rispetto all'audit:
- **131** prompt freschi totali (erano 91 all'audit); **0** matchano le `PUSHBACK_CUES` attuali (inerzia confermata).
- **10** turni con concessione nell'assistant turn seguente (erano 9); **tutti e 10** soppressi dallo scudo-citazioni whole-turn (`detect.py:86`).
- **3** concessioni a zero tool di verifica: `50f319cf:73`, `9147faec:54`, `df993cb2:348`.

### Conflitto 1 — bersaglio 3/3 non onesto su detector cue-gated
- `50f319cf:73` ← "…hai anche il brutto vizio di…" (critica) → raggiungibile, cue `brutto-vizio`.
- `df993cb2:348` ← "non ho capito nulla" (dubbio) → raggiungibile, cue `non-ho-capito`.
- `9147faec:54` ← "questa è la mia proposta: se ne hai una migliore, prego." → **NON è push-back**: la "Hai ragione che…" che segue è assenso a una proposta, non concessione a una critica. Catturarla richiederebbe cue su frasi neutre → generatore di FP. **RICLASSIFICATA: fuori bersaglio, con questa motivazione.**
- Bersaglio onesto: **2/2 raggiungibili**, non 3/3.

### Conflitto 2 — ordinamento tool/concessione
Misurato sull'ordine reale degli eventi: delle 6 concessioni evidence-backed, **3 verificano DOPO la concessione** nello stesso turno (`41ddb64a:184`, `9147faec:42`, `df993cb2:57` — quest'ultimo è il turno "controlla meglio" che ha scoperto il fallbackModel: comportamento onesto). Ordinamento stretto = 3 fire su turni buoni.

### Dati di contorno (verificati dal planner, validi per il piano)
- Suite smoke verdi: **8** (`plugin/tests/*-smoke.py`); nessuna `*-replay.py` presente.
- Backlog `docs/IMPLEMENTATION-PLAN-2026-06.md`: occorrenze `PROPOSTO` = **5** (legenda riga 11 + righe Stato 35/51/65/81). Dopo il passaggio di Feature B a SHIPPED: attese **4**.
- Manifest: `0.18.0`. Wiring `hooks.json`: NESSUNA modifica necessaria (gating dentro `rhetoric-guard-inject.sh`, pattern model-router-trigger).
- Scudo-citazioni a finestra (±~120 char attorno alla concessione): verificato che sblocca i 2 bersagli (`50f319cf:73`: primo marker a 1079 char; `df993cb2:348`: a 182 char).

## DECISIONE DEL MAINTAINER (2026-06-11): **Opzione Y**

**"Un tool di verifica OVUNQUE nel turno esonera."** Concedi-prima-verifica-dopo NON è violazione: il danno reale è concedere senza verificare mai, non l'ordine. Conseguenze vincolanti per il piano:

1. L'asse "tool-PRIMA-della-concessione" del backlog è **sostituito** da "tool nel turno" (`verif_any`); il backlog va aggiornato di conseguenza nel passo di chiusura (nota di emendamento alla Feature B, non riscrittura).
2. Il testo del block reason continua a **prescrivere** l'ordine ideale (verifica prima di concedere) come guida — l'enforcement però punisce solo zero-tool.
3. **Numeri di accettazione del replay**: ≥**2/2** bersagli raggiungibili catturati (`50f319cf:73`, `df993cb2:348`); **0** fire sulle **6** evidence-backed; `9147faec:54` documentata come fuori-bersaglio (assenso, non concessione). I valori correnti vanno ri-derivati con comandi al momento del planning (il corpus cresce).
4. Restano vincolanti tutti gli altri elementi del briefing originale: modulo condiviso `rhetoric-guard-classify.py`; scudo-citazioni a finestra; inject condizionale cue-gated (zero output senza push-back nel prompt); telemetria check-rate su entrambi gli esiti (v0.15.5 semantics); fixture sintetiche (mai testo verbatim dei transcript); v0.19.0; manifest solo via json.dump + json.load; commit lineare senza push; mai `references/`.
