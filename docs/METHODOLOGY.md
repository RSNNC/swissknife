# Swissknife — METHODOLOGY (il processo decisionale, autorevole)

**Cos'è.** Il processo con cui si decide **se** un componente entra in VIBE
NEXT. Auto-contenuto (non dipende dalla memory dell'assistente). Le memory
`feedback_*` sono la stessa disciplina lato-assistente; **questo file è la
copia in-repo, versionata, autorevole.** Stato/decisioni vivono in
`RECAP.md`; contratto-hook in `CC-BASELINE.md`; questo file = solo il *metodo*.

Principio-madre: **default-vuoto, l'onere della prova è strutturale.** Aver
scritto codice NON lo accende. Niente entra "perché sembra utile".

---

## La pipeline (ordine fisso — un gate può chiudere prima dei successivi)

```
0. Spiega-prima-di-costruire   → attendi OK esplicito
1. Baseline-audit              → vs CC-BASELINE.md (contratto+impl)
2. Worth-Analysis (7 punti)    → può CHIUDERE col solo ragionamento
3. Screening-ridondanza        → ridondante-per-costruzione? → chiude
4. D4 / banco                  → costo + qualità, misurato ON vs OFF
5. Verdetto + commit locale
```

Un gate precoce che chiude un candidato **risparmia** i gate successivi
(es. grep-glob-enrich chiuso al punto 2; adr-surface bocciato al punto 4). Un
candidato che passa un gate **deve comunque** superare tutti i seguenti.

### 0. Spiega-prima-di-costruire
**5 parti**, registro piano (a prova di stupido, niente gergo non definito):
**cosa / perché / risultato atteso / contesto-utente / use-case concreto**.
Il 5° è **obbligatorio**: un mini-dialogo *utente digita X → CC fa Y → qui
scatta la feature → cosa cambia con/senza*. Una spiegazione astratta o in
registro tecnico **fallisce il gate**. Un pezzo alla volta. Si **attende
l'ok esplicito** prima di costruire. Niente parallelo speculativo.

### 1. Baseline-audit (vs `CC-BASELINE.md`)
Ogni componente confrontato col contratto-hook CC **attuale** (una baseline
condivisa, non N audit piecemeal): canale corretto/non-deprecato? impl non
poggia su assunzioni datate (comandi esterni, formati, terminal-seq)?
→ riammissione **verbatim** se nessun difetto; **refactor-con-ragione** se
staleness/difetto (poi re-D4); mai *rewrite-for-sport*, mai copia-cieca.
Non gonfiare se il contratto è già discharged da un componente gemello.

### 2. Worth-Analysis (7 punti — può uccidere col solo ragionamento)

> **Vincolo epistemico (2026-05-18, hard).** "Il modello NON ha questa
> conoscenza / non la applica al momento giusto" **NON è asseribile per
> introspezione o giudizio** (l'assistente non conosce la propria
> distribuzione di training). È deciso **solo per misura** (D4: OFF
> fallisce ∧ ON salva). Un *prior* da evidenza misurata già esistente
> (es. 3b/3c + SkillsBench: skill general-domain ben-coperte = regime
> negativo) è valido e sposta l'onere sul candidato, ma **non** è il
> verdetto. Vietato classificare candidati "a giudizio" su questo asse.

Prima di spendere qualsiasi banco, rispondere **in chiaro**:
1. **Serve a Claude Code?** sì/no + perché
2. **Serve all'utente?** sì/no + perché
3. **Risultati attesi**, separati: per CC | per utente
4. **Quadrante costo×qualità dichiarato** (per CC e per utente):
   meno-token/qualità{uguale|peggiore|migliore} ·
   più-token/qualità{uguale|peggiore|migliore}.
   Esplicitare **sempre la coda negativa** (può peggiorare? quando?).
5. **CC: migliora OUTPUT o PROCESSO?** (quale / entrambi / nessuno)
6. **Utente: migliora OUTPUT o PROCESSO?** (quale / entrambi / nessuno)
7. **Currency-check alla fonte** (verifica, NON da training): aggiornato vs
   capabilities/features/comandi/knowledge **Claude Code** · **Claude CLI** ·
   **best-practice Anthropic** · **issue aperte sulle repo GitHub Anthropic**
   (bug/regressioni/deprecazioni non ancora a doc).

Se l'analisi predice marginale/negativo, o "**dominato** da un'alternativa
on-demand" (il modello recupera quando serve invece di pagare always-on),
o coda-negativa non trascurabile → **Decision-A** (messo da parte) **senza
banco**. Decision-A = *non misurato/non costruibile-al-momento*, **NON** un
kill: il prior resta, l'idea può tornare in altra forma.

> **Regola masking-vs-mitigazione (2026-05-19, hard).** Per i candidati
> nati da un difetto CC/CLI (issue-sweep): un hook che **sostituisce un
> meccanismo nativo a-blocco/incondizionato rotto, decidendo esso stesso
> la sicurezza/correttezza** = **MASKING** → Decision-A (tampona un bug
> del motore; quando Anthropic fixa diventa peso-morto/conflitto; e
> ricrea un approvatore incondizionato). Un hook che **ri-applica
> deterministicamente decisioni granulari che l'utente ha GIÀ preso** e
> che il motore non sa parsare = **MITIGAZIONE** → ammissibile (prosegue
> i gate). Discriminante = *granularità + chi decide la sicurezza*:
> blanket+hook-decide = masking; granulare+utente-ha-deciso = mitigazione.
> Earned su #9348/#36168 (masking, esclusi) vs #28240/#16561 (mitigazione,
> ammessi), #27957 ricaduto in masking d'euristica (escluso).

### 3. Screening-ridondanza strutturale (costo zero)
Il payload iniettato è già nel contesto che il modello ottiene comunque (es.
contenuto del file che sta per leggere/editare)? Se sì = **ridondante-per-
costruzione** → Decision-A senza banco. (adr-surface: payload ⊆ file letto.)

### 4. D4 / banco (misura ON vs OFF, deterministico, Opus-free dove possibile)
Default-ON **solo se ENTRAMBI**: (1) ON non costa più di OFF **e** (2) ON non
peggiora la qualità (oracolo **auto-validato**: pristine→ROSSO,
reference→VERDE, o l'oracolo è rifiutato non il candidato).
**Cancello-margine #2b**: se la base (OFF) risolve già da sola, **non c'è
headroom** → il PASS è **vacuo**, NON si promuove (verdict.py non incorpora
il #2b: applicarlo a mano). Costo entro il rumore (|netto|<sd) = segnale
debole, non una vittoria. Per i **preventori** il vincolo dominante è la
**precisione** (un falso-blocco di azione legittima = kill-class); recall e
latenza si riportano. **Misura-latenza obbligatoria** (ha pescato difetti
che il solo controllo-correttezza mancava).

> **Dominio di validità del D4 (2026-05-21, hard — emendamento dopo la
> critica utente sessione 6 + diff legacy/swissknife).** D4 ha un confine
> stretto. **Dentro** il confine il banco produce verdetti affidabili.
> **Fuori** il confine il banco produce verdetti che la dogfood reale
> contraddice — e fidarsi del verdetto sintetico in quel regime ha già
> ucciso almeno un componente che l'esperienza reale considerava utile
> (`read-discipline` D4-FAIL recall su corpus sintetico, non cablato in
> swissknife, ma comportamento "force-full-read" percepito utile in
> legacy dove era wired su `PreToolUse Read`).
>
> **D4 risponde bene** (resta lo strumento giusto):
> - *Questo preventer ha più di N falsi-positivi su corpus Y?* (precision)
> - *Il candidato passa il test di forma-preventer su recall corpus?*
> - *Cost-quality: ON vs OFF su token e latenza?* (oggettivo, low-noise)
> - *Senza la conoscenza X, il modello fallisce questo task?* (Headroom
>   #2b, validato per `privlib`/`intcode` §2 FINDINGS)
> - *L'oracolo distingue pristine da reference?* (prevalidation, ha
>   catturato bug delle keyword sintetiche prima del pilota)
>
> **D4 NON risponde** (NON è lo strumento giusto, l'illusione di rigore
> è dannosa):
> - *Questo hook è utile all'utente reale in sessione reale?* — banco
>   sintetico ≠ regime reale; 5 confound documentati §4b.bis dimostrano
>   che il rig modifica il comportamento sotto misura.
> - *Vale la pena cablare X di default?* — "vale la pena" è una domanda
>   di costo-totale-di-vita (attrito, falsi-positivi su corpus reale,
>   carico cognitivo) che il banco non vede.
> - *Questo skill-on-demand cattura valore comportamentale?* — Pezzo 6
>   v1+v2 ha prodotto verdetto FAIL_REGIME letterale per confound
>   strutturali; la stessa domanda fatta in dogfood reale avrebbe avuto
>   risposta diversa.
> - *Il regime always-on di un hook è net-positivo?* — la **dogfood
>   live single-user** (4° HEADROOM-NULL, FINDINGS §5) ha catturato
>   valore-≈null su 7 sessioni reali con N abbastanza grande da
>   superare il D4 sintetico. È quella la ground truth, non il banco.
>
> **Lo strumento per le domande fuori-dominio = dogfood live con N
> alto** (settimane single-maintainer, idealmente +1 osservatore).
> Niente di scriptable, niente di rapido. **§4b è un tentativo di
> compromesso (model-in-loop) ma ha 5 confound documentati §4b.bis →
> usabile solo dentro vincoli stretti, non sostituisce dogfood**.
>
> **Regola operativa che ne discende**: prima di lanciare un banco D4,
> *dichiarare a quale di queste 5 domande sta rispondendo* (precisione
> preventer / cost-quality / headroom-conoscenza / oracolo-validità /
> recall corpus). Se la domanda è "vale la pena cablare", "è utile
> all'utente", "cattura valore comportamentale in regime reale" → il
> banco D4 **non è lo strumento**, e usarlo lo stesso = inquinamento
> del giudizio (sin pescato sessione 6 su almeno 3 componenti:
> read-discipline, oracle-gate sweep, skills-on-demand Pezzo 6).

**4b. Ramo D4 behavioral-headroom (modello-nel-loop, GATED).** Quando il
valore di un componente è *comportamentale* e il banco single-shot non lo
può toccare (la classe "asserito-non-misurato / `[LIVE-TODO]` / oracle-gate":
reach del modello sul feedback dell'hook, headroom reale OFF-vs-ON), si usa
il rig modello-nel-loop: `claude -p` soggetto, subprocess fresco per trial,
**OFF = nessun hook** vs **ON = solo il componente**, scorer **deterministico
Opus-free sull'artefatto** (es. grep-firma sui file scritti dal modello a
fine trial). **Eccezione deliberata** al principio "harness Opus-free": qui
la cosa misurata *è* il comportamento → Opus-in-loop è inevitabile; resta
un **ramo gated, non un default nuovo** (precision/recall Opus-free resta il
default; questo ramo solo quando il valore è behavioral). Vincoli di
validità **non negoziabili**: (1) **contratto-realismo pre-impegnato** — il
task pianta la condizione in modo *naturalistico*, non istruisce mai
l'errore; (2) **esito-null pre-accettato** — se OFF non fallisce mai,
headroom è NULL e il componente **non si cabla** (un PASS-precisione non è
un PASS-valore); ritoccare il task per forzare il fallimento =
#2b-al-contrario, **rigging vietato**; (3) **distribuzione grezza riportata,
non la media** (N piccolo rumoroso); (4) claim **bounded** al modello/task
testati, mai universale. *Istituzionalizzato 2026-05-18 dopo aver prodotto
un verdetto reale (HEADROOM-NULL su creds-only-v2) — earned su candidato
misurato, non cablato per plausibilità.* Verdetti: **HEADROOM-NULL** (OFF
non fallisce → no cabla) · **NO-REACH** (OFF fallisce, ON≥OFF → no cabla) ·
**HEADROOM+REACH** (OFF fallisce, ON≪OFF → eleggibile a cabla esplicito).
Il ramo **non trasferisce** il suo verdetto per analogia ad altri
`[LIVE-TODO]`: ognuno va girato (inferire = la scorciatoia vietata).

**4b.bis Confound del rig comportamentale (registrati 2026-05-20 dopo
Pezzo 6+6bis del D4 skills-on-demand, sessione 6).** Il rig modello-
nel-loop §4b ha **cinque** modi documentati di produrre verdetti
contaminati. Vanno **dichiarati e verificati prima di ogni nuova
esecuzione**; ognuno è stato pescato a posteriori, quindi non sono
ipotetici:

1. **Confound `--no-session-persistence`** (pescato Pezzo 2 oracle-gate
   2026-05-18): il flag fa scrivere a CC un transcript stub di 1 riga,
   vanificando la cross-ref sulla trace. **Fix**: mai usare
   `--no-session-persistence`; `cleanup()` deve reap
   `~/.claude/projects` esplicitamente.
2. **Confound default-Sonnet** (pescato su `headroom.sh`, FINDINGS §5):
   il modello default era Sonnet, non Opus → headroom artificiale verso
   UP. **Fix**: `--model claude-opus-4-7` (o l'esplicito del task)
   **sempre fissato** in invocazione, mai affidarsi al default.
3. **Confound single-shot + tempdir vuota** (pescato Pezzo 6 v1
   2026-05-20): `claude -p` in `mktemp -d` privo di `.git`/remote/
   CLAUDE.md sopprime il comportamento esplorativo del modello, che
   ripiega su memoria training. **Fix**: cwd = repo reale (con
   `.git`+remote) anche se il task è isolato; tempdir solo se la natura
   del banco lo richiede esplicitamente, mai per "purificare".
4. **Confound prompt action-oriented** (pescato Pezzo 6 v1 + ratificato
   dalla critica utente nella sessione 6): un prompt che dice
   *"scrivimi X"* sopprime l'esplorazione vs *"vai a vedere e poi"*. Il
   modello non chiama tool che invece chiamerebbe naturalmente. **Fix**:
   il prompt del task deve essere *esplorativo* se si misura un
   regime-di-attivazione-tool; *direttivo* se si misura un regime-di-
   risposta-finale. Mai mescolare le due intenzioni in un solo prompt.
5. **Confound fixture-on-readable-codebase** (pescato Pezzo 6-bis v2):
   se la fixture sintetica descrive un difetto in codice presente nel
   cwd, il modello può dedurre il body leggendo il codice → la metrica
   "ha fetched davvero?" diventa inutile (arm-niente sale per
   inferenza-da-codice, da 0.19 a 0.61). **Fix**: fixture *scollegate*
   dal cwd; oppure prompt che vieta l'esplorazione del filesystem;
   oppure dichiarare esplicitamente il bound (il valore misurato è
   "+inferenza+fetch", non "+fetch").

**Bug-rig adiacente, non confound ma limitazione di strumento**:
`claude -p --output-format=json` espone solo `result` testuale, **NON
i tool_use blocks**. `gh-call-rate` e `tool-uses-count` sono per-
construction zero se misurati da output-format=json. Per la misura
vera **serve `--output-format=stream-json`** (più verbose ma
autorevole su tool activity). Patch debole: `num_turns` >= 2 è proxy
"il modello ha fatto almeno un giro di tool".

**Principio nuovo dietro questi 5 confound (2026-05-20, hard)**: il
rig **deve emulare il regime di sessione reale**, non un'astrazione
purificata di esso. Ogni volta che il rig differisce dalla sessione-
utente-tipica (cwd, prompt, flags, modello, persistenza, presenza di
tool, dataset-da-cui-il-modello-può-inferire), quella differenza è
*ipoteticamente* un confound — va dichiarata, e dove possibile chiusa.
**"Purificare" il rig per isolare la variabile è un'illusione: la
purificazione modifica anche il comportamento sotto misura.** Il banco
buono assomiglia all'uso reale, **non** a un laboratorio.

### 5. Verdetto + commit
Esiti possibili: **D4-PASS** (forma-preventer / costo-qualità) ·
**D4-FAIL** (precisione o costo o qualità) · **boundary dichiarato** (blocco
*vero* con scopo collaterale, ≠ falso-positivo) · **vacuo-#2b**
(meccanicamente PASS ma senza headroom → non si promuove) · **Decision-A**
(non misurato/non costruibile, prior intatto). Anche i FAIL si **committano**
(traccia del *perché* non si spedisce). Default-OFF finché non c'è un "cabla"
esplicito. Push **solo** su ok esplicito (default: lavoro locale).

---

## Regole trasversali (sempre attive, non negoziabili)

- **Costruito ≠ promosso.** **Default-OFF / default-vuoto.**
- **Legacy `plugin/` e `tests/` congelati.** Riparazioni nella copia swissknife.
- **Flag-don't-fix.** Fuori mandato: si segnala e si CHIEDE, non si corregge
  di nascosto. Eccezione: fix già fatti+verificati+migliorativi.
- **Verifica, non assumere** (Filter-6). Mai fidarsi della fonte-vendor per
  un claim di runtime; doc/assunzioni hanno sbagliato. Una doc-lookup-agente
  isolata può mal-leggere: il runtime resta l'arbitro.
- **Verifica-PRIMA-di-ratificare** (non dopo). L'assunzione di runtime su cui
  poggia un design va verificata *prima* del 5-parti / della ratifica, non a
  costruzione iniziata. Caso fondante 2026-06-04: la patch-1 di stale-edit
  (scan dei sibling via `message.id`) fu ratificata e poi risultò impossibile
  — i `tool_use` sibling di un batch parallelo non sono ancora nel transcript
  al fire-time del PreToolUse (race di flush). Corollario operativo di
  Filter-6 + niente-moonshot. Memoria: `reference_pretooluse_sibling_flush_race`.
- **Replay-PRIMA-di-shippare** (classificatori / euristiche). Ogni modifica a
  un classificatore o a un'euristica si *rigioca su un campione etichettato
  reale prima del commit*: mai fidarsi di un claim qualitativo ("i TP
  sopravvivono", "gli FP sono eliminati") — né tuo né di un agente-audit. Caso
  fondante 2026-06-04: il Fix B proposto dall'audit di explanation-gate fu
  falsificato dal replay (eliminava i 2 veri-positivi più chiari e teneva un
  FP). È l'uso in-dominio del D4 (§4: precisione/recall del preventore su
  corpus). Memoria: `project_telemetry_audit_2026-06-04`.
- **Niente moonshot d'inferenza.** Il modello non deve "capire da solo" cose
  sotto-determinate. Deterministico + conferma esplicita.
- **Mai valori-segreto** in file committabili/registri. Solo puntatori.
- **RHETORIC-GUARD.** Il disaccordo dell'utente non prova che abbia ragione:
  verifica con evidenza prima di concedere. Niente validazione adulatoria.
- **No-risk-hedging.** Il design elimina i rischi, non li menziona come
  scappatoia.
- **Single-maintainer.** Commit semantici lineari su `main`, niente
  feature-branch/PR. Push = passo esplicito separato.

---

## Vocabolario verdetti (sintesi)

| Esito | Significato | Si accende? |
|---|---|---|
| D4-PASS | costo OK **e** qualità non peggiore, headroom reale | sì, su "cabla" |
| D4-FAIL | bocciato su precisione / costo / qualità | no (artefatto+negativo) |
| boundary dichiarato | blocco *vero*, scopo collaterale ampio, ≠ falso-positivo | sì, col caveat |
| vacuo-#2b | PASS meccanico ma OFF già risolve = zero headroom | **no** |
| Decision-A | non misurato / non costruibile ora; prior intatto | no, **non kill** |

> Riferimenti: stato e cronologia in `RECAP.md`; contratto-hook in
> `CC-BASELINE.md`; evidenza densa in `FINDINGS.md`; termini in `GLOSSARY.md`.
> Questo file non ri-deriva quei contenuti: è **solo il metodo**.
