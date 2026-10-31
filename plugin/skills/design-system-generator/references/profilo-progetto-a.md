# Il profilo progetto-a

Vale nei progetti dell'organizzazione `progetto-a` (progetto-a, ALFERCOM SRL), o quando il proprietario di un progetto
decide esplicitamente di adottare il sistema progetto-a. Fuori da lì non si porta l'aspetto di progetto-a: si porta il metodo,
e questo file serve come esempio compilato di cosa decide un progetto. Negli strumenti si attiva con
`profilo: 'progetto-a'` in `metodo.config.mjs`.

La skill vive in `org-j/vibe-next` (`plugin/skills/design-system-generator`), la copia principale dal 25/10/2026. Una
correzione approvata in progetto-a resta nel design system di progetto-a (token, componenti, catalogo, `docs/`); se ne nasce un
principio valido anche altrove, si aggiunge anche a `references/presidi.md` della skill in vibe-next.

## Dove vive il sistema, e quando si può adottare

- **Il design system** è il repository `progetto-a/design-system` (ramo `main`), direzione «Persone». I valori sono in
  `src/styles/tokens.css` (l'unica fonte), i componenti in `src/styles/components.css`, i comportamenti in
  `src/client/base.mjs` e `backoffice.mjs`, il catalogo in `src/pages/index.html`, le schermate di prova in
  `src/pages/anteprime/`. La storia, le regole e le prove sono in `docs/direzione-persone.md`, `docs/movimento.md`,
  `docs/typography.md`, `docs/writing.md`, `docs/personas/README.md`, `docs/analisi-interazione/`.
- **Adottarlo in un altro repository solo quando il proprietario (Davide) lo decide esplicitamente**, e solo nei
  progetti che nomina. Un lavoro sul design system non autorizza migrazioni, installazioni, PR di adozione o modifiche
  agli altri progetti; niente sincronizzazioni automatiche. Le copie già fatte (cv.progetto-a.com, trust.progetto-a.com) si
  aggiornano solo su richiesta.
- **Prima di toccare il sistema** si legge il suo `AGENTS.md` e `MEMORY.md`; dopo una modifica: `npm run build`,
  `npm test`, `npm run check` (o `node scripts/check.mjs`), e le prove del sistema (`ingrandimento-qa.mjs`,
  `webapp-dispositivi-qa.mjs`, `passaggi-qa.mjs`, `spento-qa.mjs`, `pulsanti-finti-qa.mjs`, `uscite-qa.mjs`,
  `contrasti-pagine-qa.mjs`, `icone-qa.mjs`, `ridefinite-qa.mjs`), con il server su `:4175`.
- **Le schermate del sistema sono esempi, non decisioni di prodotto**: le funzioni che non esistono vanno in
  `docs/requisiti-accantonati.md`. Le funzioni del backoffice mostrate sono quelle in produzione
  (`docs/analisi-interazione/recruiter/COMPITI.md` e il codice su `origin/main` del backoffice).

## Il marchio

- **Il logo è solo progetto-a, simbolo e scritta**, dall'asset ufficiale (`public/assets/logo.svg`), senza ridisegnarlo né
  cambiarne le proporzioni; niente suffissi di prodotto.
- **Unica eccezione**, decisa da Davide il 24/10/2026: il nome dell'assistente, **«progetto-a AI»**, si scrive nel carattere
  del logo (Manrope ExtraBold) dai suoi tracciati (`public/assets/progetto-a-ai.svg`, `<!-- @nome-ia -->`, `.nome-ia`), senza
  bordo; arancione sul chiaro, chiaro sullo scuro; alto come le maiuscole del testo intorno. Sostituisce «Assistente
  progetto-a» ovunque.
- **L'arancione acceso `#FF5A1F` (`--marchio`) solo per logo e nome.** Mai i bruni del marchio vecchio (`#E65123`,
  `#C2410C`, `#9A3412`): «evitandogli però quel suo tipico colore diarrea».

## Il carattere

- **Atkinson Hyperlegible Next per tutti i testi**: titoli, prosa, campi, controlli, codice, tabelle, documenti. Si
  verifica il carattere davvero disegnato, non solo la dichiarazione.
- **Caratteri compagni** solo per gli alfabeti che Atkinson non ha (greco, primo nell'elenco; arabo, cirillico,
  devanagari, bengalese; il cinese da preparare), dopo Atkinson nello stesso stack, limitati con `unicode-range`, scaricati solo quando servono.
- **Niente monospazio, niente altri caratteri.** La scritta del logo e «progetto-a AI» sono tracciati, non caratteri.

## I colori

| Token | Valore | Uso |
|---|---|---|
| `--gesso` | `#F1F2F4` | il fondo delle pagine (grigio freddo) |
| `--foglio` | `#FFFFFF` | il foglio per leggere e scrivere |
| `--ink` | `#15171D` | l'inchiostro |
| `--azione` | `#3D33E6` | l'indaco: solo ciò che si tocca e fa andare avanti |
| `--ok` / `--attenzione` / `--errore` / `--attesa` | | i quattro stati, ognuno con il suo fondo, sempre con la parola |
| `--tappa-1…7` | menta, cielo, limone, rosa, acqua, salvia, argilla | un colore pieno per tappa o sezione, con il nome |
| `--velo`, `--spento` | | ciò che sta dietro quando una cosa va sopra |

Il contrasto è misurato, non imposto: **l'accessibilità non è un vincolo del sistema** (Davide, 22/10/2026); arriverà
alla fine come impostazione dedicata, e ciò che le servirebbe si annota in `docs/direzione-persone.md`.

## Le persone

Sei famiglie (`docs/personas/README.md`), ognuna con i suoi livelli:
1. **Chi cerca lavoro** (C1…C4): spesso solo dal telefono, a volte poca dimestichezza con il digitale, quindici lingue;
   il primo CV fatto parlando con l'assistente; teme di sbagliare e di non ricevere risposta.
2. **Chi lavora nel backoffice** (R1 chi seleziona tutto il giorno, R2 il responsabile di sede, R3 l'HR saltuario, R4
   il collaboratore invitato): ore al computer, il prossimo gesto conta.
3. **Chi decide e compra** (titolari, direttori HR e di filiale, soci di agenzie, uffici acquisti): `progetto-a.com`.
4. **Chi controlla** (DPO, legale, IT, acquisti): `trust.progetto-a.com`, documenti lunghi, fonti.
5. **Chi vende** (dal telefono e dal tablet): biz-sales, il listino, la demo.
6. **Chi guarda da fuori** (investitori, stampa): guardano tutte le superfici.

## Le superfici e i registri

| | Candidato (telefono) | Recruiter (computer) | cv.progetto-a.com | progetto-a.com |
|---|---|---|---|---|
| Per | fare il primo CV | decidere chi incontrare | capire che il CV si fa parlando, e provarlo | capire come cambia la selezione, chiedere una demo |
| Per schermata | una domanda | tre liste e un candidato in primo piano | un capitolo, con la prova dal vivo | una fascia per capitolo |
| Gesto | tenere premuto e parlare, toccare una risposta | clic, frecce, selezione multipla | provare | guardare i quattro passi, chiedere una demo |
| Movimento | espressivo (250-450 ms) | rapido (100-250 ms) | racconto (450-1000 ms) | racconto calmo, poi fermo |
| Azione | il tasto della voce sotto il pollice | il pulsante principale nel pannello | «Fai il tuo CV», ferma in basso | «Chiedi una demo», ferma in basso |
| Il seme del logo | fa un cenno quando l'assistente parla | solo nel logo | grande: è il personaggio | solo nel logo |

Trust e la pagina di stato usano il registro degli strumenti (gesso, riquadri bianchi, stati con la parola) con la
testata e il piede dei siti (`.marca`, `.luogo`, `.piede-sito` con società, sede, partita IVA).

## I giudizi che hanno tarato il sistema

- 20-21/10: quattro direzioni bocciate (generica; piatta; stessa struttura; stessi colori e carattere cambiato).
- 21/10: «Persone», «finalmente una direzione»: vetrina 7, home 8, backoffice 8 su 10; vetrina rifatta da zero
  («Prova, non leggere») 9,5.
- 22/10: niente scatti; le icone del sistema; gli spazi per dispositivo; l'accessibilità non è un vincolo.
- 23/10: il testo grande e lo zoom; la pagina di stato con tutto il sistema; ciò che si legge come una cosa sola.
- 24/10: gli spazi senza vuoti; ciò che va sopra spegne il resto; il 90%; «progetto-a AI»; ciò che sembra un pulsante lo
  è; «Il tuo CV»; «il lavoro fatto sul design system lo reputo straordinario».

## Regole dell'organizzazione che toccano le interfacce

- Le certificazioni ISO 27001 e SOC 2 sono dei sub-fornitori, non di ALFERCOM: mai presentarle come proprie.
- Nessuna casella di posta pubblica nei siti: un modulo di contatto unico.
- Il backoffice: non si unisce e non si carica su `main` (lo decide Costa; un hook lo impedisce); niente PR o
  rilasci senza comando esplicito di Davide.
- I testi e le pagine pubbliche: niente numeri del contratto, niente nomi dei server, i fornitori nel trust center.
- Mai dati personali veri o segreti in prove, anteprime e documenti.
