# Swissknife 0.41.0: il repertorio dei meccanismi, la visita con i gesti e la misura del movimento

> Per la skill design-system-generator, le indicazioni su esempi, profili e repertori sono superate dalla
> [decisione di agnosticità del 7 novembre 2026](DESIGN-SYSTEM-AGNOSTICO.md). Il testo seguente resta storico.

Promemoria del 2026-10-31. Segue [0.40.4](UPDATE-0.40.4.md); niente cambia fuori dalla skill `design-system-generator`,
salvo la versione.

## Perché

Il proprietario, 31/10/2026: «nei design system che produci non c'è NULLA di quello che hai fatto su progetto-a e sulla repo
design system». La misura lo conferma. Il confronto è fra `progetto-a/design-system` e i tre lavori in cui la skill è
stata caricata dopo il 25/10: progetto-d, il design system di `reasonance-build` e il mockup della dashboard progetto-e.

| | progetto-a | progetto-d | reasonance-build | progetto-e |
|---|---|---|---|---|
| righe di codice | 12.763 | 1.088 | 2.464 | 515 |
| animazioni definite (`@keyframes`) | 57 | 21 | 3 | 0 |
| uscite e chiusure | 82 | 6 | 7 | 0 |
| movimento guidato da JS | 23 | 1 | 3 | 0 |
| gesti (puntatore, trascinamento) | 30 | 0 | 1 | 0 |

Tre cause, trovate nei file:
- **Il repertorio di progetto-a era stato buttato via insieme all'aspetto.** La skill diceva «non si porta l'aspetto di
  progetto-a: colori, carattere, forme, tempi e composizioni». Ma i comportamenti non sono aspetto: l'uscita di ogni cosa,
  le icone vive, i passaggi.
- **Si erano portate le correzioni, non il lavoro approvato.** I presidi sono ciò che il proprietario ha bocciato,
  trasformato in regole che impediscono errori.
- **Gli strumenti della ricerca erano peggiorati nel passaggio:**
  - la visita un gesto alla volta (`passo.mjs` di progetto-a) non c'era;
  - la misura del movimento di progetto-a (animazioni in corso con durata, curva, ritardo e ripetizioni, il passaggio del
    mouse, GSAP) era diventata, in `misura-vincitori.mjs`, la sola durata delle transizioni CSS.

## La decisione del proprietario (2026-10-31)

Il confine: **i meccanismi si portano, i valori no**. I valori restano del progetto: colori, carattere, durate e curve
esatte, forme, composizioni. Si portano i meccanismi: che cosa si muove, come entra ed esce, che cosa succede se si
riapre a metà, come risponde a un gesto. «Sì, va bene quel confine: parti da A e B».

## Che cosa cambia

**A. Il repertorio dei meccanismi.**
- **`references/repertorio.md`**: nove famiglie:
  1. entrare e uscire;
  2. aprire e scegliere;
  3. rispondere al gesto;
  4. le icone vive;
  5. da un passo all'altro;
  6. raccontare;
  7. i processi in corso;
  8. ciò che va sopra;
  9. «riduci il movimento».

  Ogni meccanismo dice che cosa fa per la persona, come si muove, che cosa succede se si interrompe, che cosa fa con
  «riduci», come si prova e da dove viene, con la frase e la data. C'è anche una sezione di lacune dichiarate, «Ciò che
  il repertorio non ha ancora»: 3D, gesto diretto, cursore, scene legate allo scorrimento, grafica illustrativa,
  suono e vibrazione. progetto-a non le ha mai usate.
- **`repertorio/`**: il codice di riferimento da copiare nel progetto.
  - `movimento.mjs`: le funzioni di `base.mjs`, `backoffice.mjs` e `vetrina.mjs` di progetto-a, senza i valori;
  - `movimento.css`: solo meccanismi, con i valori presi dai ruoli;
  - `ruoli.css`: i ruoli e le loro relazioni; i valori sono segnaposto, da sostituire con le misure del progetto;
  - `prova.html`: ogni meccanismo vivo, con l'interruttore del movimento.

  «Ciò che sta dietro si spegne» resta una scelta del progetto (`data-dietro="spento"`).
- `SKILL.md`, `metodo.md` (fasi 3 e 4) e `catalogo.md` (sezione Movimento): si parte dal repertorio. Per ogni
  meccanismo si decide adottato, adattato o «non serve», e per chi.

**B. Gli strumenti della ricerca.**
- **`scripts/passo.mjs`**: la visita con i gesti, ripresa da progetto-a e resa indipendente da quella macchina.
  - Trova Chromium e la sua shell senza finestra da Playwright; i posti stanno in `METODO_POSTI`; la finestra usa
    Wayland o X11.
  - Novità: dopo ogni gesto dice che cosa si è mosso e lo salva accanto alla foto.
  - Novità: `--fotogrammi=N,ms` fotografa la coreografia mentre succede.
- **`scripts/misura-movimento.mjs`**: la misura uniforme del movimento, ripresa da `misura-motion.mjs` e
  `misura-gsap.mjs` di progetto-a.
  - Tre gesti sempre uguali: arrivo, scorrimento, passaggio del mouse. Con `--telefono`, anche al telefono con il dito.
  - Misura anche GSAP e Lenis, ciò che cambia a ogni fotogramma e «riduci il movimento».
  - `--riepilogo` dà le mediane per gesto, le curve, che cosa si muove, gli sfalsamenti.
- **`scripts/lib/movimento.mjs`**: il registratore comune. Annota dagli eventi del browser, da `Element.animate`,
  da GSAP e dagli stili in linea che cambiano. Così non perde più le risposte brevi: la misura di progetto-a guardava
  `getAnimations()` dopo 120 ms, e una risposta da 90 ms era già finita (lo dimostra una controprova).
- La finestra dei cookie (`chiudiConsenso`) passa da `misura-vincitori.mjs` a `lib/comune.mjs`, per usarla in due
  strumenti. Il comportamento non cambia: la sua prova passa.

## La Worth-Analysis (7 punti)

1. **Serve a Claude Code?** Sì. Oggi, per un'interfaccia nuova, il modello deve inventare entrate, uscite e risposte a
   ogni giro; con il repertorio parte da meccanismi già approvati e provati, e la misura gli dà valori invece di gusti.
2. **Serve all'utente?** Sì: è la mancanza che ha segnalato, con la misura sopra.
3. **Risultati attesi.** Per Claude Code: componenti con entrata, uscita e risposta al gesto dal primo giro, ricerca
   con il movimento misurato. Per l'utente: design system che portano il mestiere di progetto-a con i valori del progetto.
4. **Costo e qualità.**
   - Per Claude Code, più token quando la skill lavora e qualità migliore: un file di riferimento in più (265
     righe), letto solo quando si costruisce, e il codice da copiare, non da leggere.
   - Per l'utente, meno giri di correzione.
   - **Coda negativa**: il repertorio può diventare un nuovo stampo (tutti i progetti con le stesse uscite), o lo si
     può copiare con i segnaposto. Contro lo stampo: la decisione «adottato, adattato, non serve» per persona. Contro
     i segnaposto: i valori che vengono dalla misura. Non è provato che basti: lo dirà la prova sul campo (sotto).
5. **Claude Code: output o processo?** Entrambi: l'output (il sistema) e il processo (la ricerca con gli strumenti
   giusti).
6. **Utente: output o processo?** L'output.
7. **Verifica alla fonte** (ricerca del 31/10/2026 sulle pagine ufficiali di Claude Code, della piattaforma e di
   Codex):
   - `SKILL.md` sotto le 500 righe (ora 213);
   - i riferimenti a un livello da `SKILL.md`;
   - un indice in cima ai file di riferimento oltre le 100 righe (`repertorio.md` ce l'ha);
   - dire se un file si esegue o si legge: il codice del repertorio è dichiarato «si copia, non si legge tutto»;
   - descrizione sotto i 1.024 caratteri (ora 981);
   - dopo una compattazione resta l'inizio di `SKILL.md`, quindi il repertorio sta fra le prime voci.

## Le prove

- **`scripts/repertorio-test.mjs`, nuovo: 57 su 57.**
  - 17 prove in Chromium, Firefox e WebKit, a metà gesto e dopo: uscite, riaperture durante l'uscita, Esc e clic
    fuori, scambi, menu, fisarmoniche, il segno della scelta, le spunte, le icone vive, i passaggi, ciò che sta
    dietro, il foglio dal basso, «riduci il movimento» (del sistema e con l'interruttore).
  - 6 controprove su copie guastate apposta: l'uscita tolta, il segno che non scivola, la fisarmonica che scatta,
    l'icona ferma, «riduci» ignorato, il resto sempre spento. Ognuna trova il suo guasto.
  - Una prova sbagliata è stata corretta strada facendo: guardava `main` invece dei pezzi che si spengono, e la
    controprova passava per il motivo sbagliato.
- **`scripts/profili-test.mjs`: 30 su 30 (prima 23).** Le 7 nuove:
  - `misura-movimento`: valori noti; la pagina ferma come controprova; la controprova che a intervalli la risposta
    da 90 ms si perde; il riepilogo;
  - `passo`: la foto e i comandi; che cosa si è mosso e i fotogrammi; il posto liberato.
- `storico-test.mjs` 17 su 17; i cinque test di `plugin/tests/`, manifest validi.
- Firefox e WebKit preparati qui con `prepara-motori.sh`.

## Che cosa non è fatto

- **La prova sul campo.** Non è ancora misurato che un design system fatto con la 0.41 sia più ricco. La misura
  della tabella sopra, rifatta su un progetto nuovo con la skill nuova, è il modo di saperlo.
- **Il controllo di completezza misurato** (il «C» della proposta): è un pezzo a parte, non deciso.
- **`misura-vincitori.mjs` non è cambiata**: la durata dello storico resta quella delle sole transizioni CSS, così le
  edizioni restano confrontabili. Passare alla misura nuova vuol dire rimisurare tutto lo storico: da decidere.
- **Le lacune del repertorio** (3D, gesto diretto, suono e vibrazione) restano lacune finché un progetto non le
  studia e il proprietario non le approva.
- **Il codice viene da un repository privato di un'altra organizzazione** (`progetto-a/design-system`) ed entra in
  `RSNNC/swissknife`, privato anche lui. Con il push lo vede chi vede swissknife.

## Aggiornare

`claude plugin update swissknife@swissknife` e riavvia Claude. Con Codex, `tools/swissknife.py codex` rinnova la copia della
skill a ogni avvio.
