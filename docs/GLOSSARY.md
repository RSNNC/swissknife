# Swissknife — Vocabolario comune (a prova di stupido)

Questo documento esiste perché stavamo parlando lingue diverse. Niente termini
non spiegati. Esempi presi da cose che hai già visto in questa sessione.

---

## I 4 mattoni di Claude Code

Claude Code (la CLI) si può estendere in **quattro** modi diversi. Sono cose
diverse, non sinonimi.

### 1. HOOK — il guardiano automatico

**Cos'è:** un comando che **la macchina di Claude Code esegue da sola**, in un
momento preciso e fisso (prima di lanciare un comando, quando provo a fermarmi,
all'avvio sessione, ecc.). Non decido io se eseguirlo: scatta sempre.

**Potere:** può **bloccare** un'azione o **iniettare un messaggio**. È
*deterministico*: non dipende dal fatto che il modello "abbia voglia".

**Esempi che hai visto adesso, in questa sessione:**
- Lo `scope-guard` che mi ha **impedito** di leggere `/references` finché non ho
  cambiato approccio. Io non l'ho scelto: è scattato.
- Il `RHETORIC-GUARD` che mi ha **fermato** mentre stavo concedendo senza prove,
  obbligandomi a citare evidenza. Anche quello scattato da solo.

**Frase da ricordare:** l'hook è l'unico mattone che *forza* un comportamento.
Gli altri tre possono essere ignorati dal modello; l'hook no.

### 2. SKILL — il foglio di istruzioni opzionale

**Cos'è:** un foglio di istruzioni (un file markdown) che **il modello sceglie**
se caricare e seguire, quando giudica il compito pertinente o quando l'utente
scrive `/nome`.

**Limite:** è un *consiglio*, non un obbligo. Il modello può non seguirlo. Lo
dicono i documenti di Anthropic stessi. E finché è "in mente" costa token a ogni
turno.

**Esempio:** `/vibe:spec`, `vibe:heimdall`. Sono istruzioni, non controlli.

### 3. AGENT (subagent) — il secondo Claude usa-e-getta

**Cos'è:** un *altro* Claude separato che il Claude principale fa partire per un
sotto-lavoro, con la sua memoria isolata; finito il compito, restituisce un
risultato e sparisce.

**Limite:** non vede il contesto del genitore — perde le convenzioni del
progetto (è un problema noto e documentato). Buono per lavoro in parallelo,
rischioso quando le regole devono sopravvivere.

**Esempio:** l'audit di VIBE che apre più agenti specialisti in parallelo.

### 4. MCP (Model Context Protocol) — la presa per il mondo esterno

**Cos'è:** un programma **esterno** che espone strumenti o dati al modello con
un protocollo standard. Serve a far uscire il modello dalla conversazione: una
base dati, un crawler web, l'indice di un codebase.

**Esempio:** il server `vibe-research` di VIBE; oppure `repowise` (indicizza un
codebase e lo serve al modello).

---

## E allora il "Pezzo #1" che abbiamo costruito cos'è?

**Nessuno dei quattro.** Non è un hook, non è una skill, non è un agent, non è
un MCP.

È un **banco di prova** (in inglese: *harness*). Uno strumento da officina, che
usi **tu manutentore**, offline, per decidere quali hook meritano di entrare in
Swissknife.

- **Non** viene spedito agli utenti.
- **Non** gira nella sessione di nessun utente.
- **Non** è caricato nel modello.
- Vive in `swissknife/harness/`, stessa categoria della cartella `tests/`.

**Analogia:** è la centralina del meccanico che mette un motore al banco e
misura quanto consuma. La centralina non è un pezzo dell'auto. Serve a decidere
se quel pezzo va montato sull'auto che riceverà il cliente.

### Cosa fa, in concreto, il Pezzo #1

1. Prende un compito di prova.
2. Lo fa eseguire **due volte**: una con VIBE acceso, una con VIBE spento.
3. Conta i token nei due casi.
4. Ti stampa: "acceso costa X in più/in meno".

Serve a una cosa sola: dare a te un **numero**, non un'opinione, per decidere se
un hook va tenuto. Il numero non lo vede mai l'utente finale.

### Perché esistono anche un Pezzo #2 e un #3

- **Pezzo #2:** lo stesso banco di prova, ma misura anche **se il lavoro è venuto
  giusto** (non solo quanto è costato). Senza, il banco può solo bocciare per
  costo, mai approvare.
- **Pezzo #3:** miglioria del banco — poter spegnere **un hook solo** invece di
  tutto VIBE, così misuri il singolo pezzo.

Tutti e tre sono *il banco di prova*. Nessuno dei tre è un hook che l'utente
riceve. Gli hook veri (quello che ti piace — "forza Claude a testare prima di
dire fatto") sono i **candidati** che passano *attraverso* il banco.

---

## Le parole che continuavo a usare senza spiegarle

- **D4:** la regola di accettazione. Un pezzo si accende di default solo se,
  misurato acceso-contro-spento: (1) fa risparmiare più token di quanti ne costa
  **e** (2) non peggiora la qualità. Servono entrambe. Non misurato = non
  spedito.
- **Banco di prova / harness / strumento / instrument:** sempre la stessa cosa —
  il Pezzo #1/#2/#3. Officina, non auto.
- **Conjunct (metà di D4):** una delle due condizioni qui sopra. "Metà-costo" =
  la (1). "Metà-qualità" = la (2).
- **Always-on / layer ambient:** roba di VIBE che è caricata *sempre*, a ogni
  turno, anche quando non serve — quindi costa token in continuazione.
- **Ceiling / rappresentatività:** un verdetto di qualità vale solo sui pochi
  compiti che hai messo nel banco; non si estende automaticamente a tutto.
