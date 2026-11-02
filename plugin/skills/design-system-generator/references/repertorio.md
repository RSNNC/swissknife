# Il repertorio dei meccanismi

I meccanismi che il design system progetto-a ha costruito e che il proprietario ha approvato: come entrano ed escono le
cose, come rispondono ai gesti, come si muovono le icone, come si racconta, che cosa succede dietro ciò che va sopra.
Ognuno con che cosa fa per la persona, come si muove, che cosa succede se il gesto si interrompe, che cosa fa «riduci il
movimento», come si prova e dov'è il codice. Il codice di riferimento è in `repertorio/` e si **copia** nel progetto:
non serve leggerlo tutto per capire che cosa fa, lo dicono le schede qui sotto.

## Indice

- [Il confine: i meccanismi si portano, i valori no](#il-confine-i-meccanismi-si-portano-i-valori-no)
- [Come si usa](#come-si-usa)
- [I ruoli del movimento](#i-ruoli-del-movimento)
- [1. Entrare e uscire](#1-entrare-e-uscire)
- [2. Aprire e scegliere](#2-aprire-e-scegliere)
- [3. Rispondere al gesto](#3-rispondere-al-gesto)
- [4. Le icone vive](#4-le-icone-vive)
- [5. Da un passo all'altro](#5-da-un-passo-allaltro)
- [6. Raccontare](#6-raccontare)
- [7. I processi in corso](#7-i-processi-in-corso)
- [8. Ciò che va sopra e ciò che sta dietro](#8-ciò-che-va-sopra-e-ciò-che-sta-dietro)
- [9. «Riduci il movimento» e l'interruttore](#9-riduci-il-movimento-e-linterruttore)
- [Ciò che il repertorio non ha ancora](#ciò-che-il-repertorio-non-ha-ancora)
- [Come cresce](#come-cresce)

## Il confine: i meccanismi si portano, i valori no

Decisione del proprietario, 31/10/2026: «sì, va bene quel confine». I **valori** (colori, carattere, durate e curve
esatte, forme, composizioni) sono del progetto e nascono dalla sua ricerca. I **meccanismi** (che cosa si muove, come
entra ed esce, che cosa succede se si riapre a metà, come risponde a un gesto, che cosa resta fermo) si portano da un
progetto all'altro.

Perché: fino alla 0.40 la skill portava le correzioni (i presidi) e il catalogo di progetto-a come misura, ma non il lavoro
approvato. Il 31/10/2026 tre design system fatti con la skill avevano 21, 3 e 0 animazioni definite contro le 57 di
progetto-a, 6, 7 e 0 uscite contro 82, nessun gesto contro 30: corretti e vuoti. Il proprietario: «nei design system che
produci non c'è NULLA di quello che hai fatto su progetto-a e sulla repo design system».

## Come si usa

1. **Costruendo (fase 4)**, per ogni componente e ogni schermata si passa il repertorio famiglia per famiglia. Per ogni
   meccanismo si decide: **adottato** (con i valori del progetto), **adattato** (come e perché), **non serve** (per
   quale persona, perché). La decisione va nel catalogo, sezione Movimento, con la riga «per chi vale». Un componente
   senza entrata, uscita e risposta al gesto non è finito.
2. **Il codice** (`repertorio/movimento.mjs`, `repertorio/movimento.css`) si copia nel progetto e si adatta ai suoi
   componenti: i nomi delle classi sono gli stessi nei due file. I ruoli (`repertorio/ruoli.css`) vanno nella fonte unica
   dei valori del progetto, **con i suoi valori**: quelli del file sono segnaposto per far girare la prova.
3. **I valori** si misurano sui riferimenti del progetto: `scripts/misura-movimento.mjs` sui siti e `--riepilogo` per le
   mediane, gesto per gesto (fase 3, `riferimenti.md` sezione 4). Ciò che non viene da una misura si scrive «scelta
   nostra, non misurata».
4. **Mostrarlo** prima di scegliere: `repertorio/prova.html` è ogni meccanismo vivo su una pagina, con l'interruttore
   del movimento. Si serve in locale (i moduli non partono da `file://`) e si apre in una finestra vera (`mostra.mjs`).
5. **Provarlo**: `scripts/repertorio-test.mjs` prova il codice di riferimento in tre motori, a metà gesto e dopo, con la
   controprova. Nel progetto ogni meccanismo adottato ha la sua prova a metà gesto (`gesti-meta.mjs`) e la sua
   controprova (fase 6).

## I ruoli del movimento

Il repertorio usa ruoli, non numeri. Le relazioni fra i ruoli fanno parte del meccanismo; i valori no.

| Ruolo | A che cosa serve | Relazione |
|---|---|---|
| `--d-tocco` | la risposta del dito: ciò che tocchi reagisce subito | il più corto |
| `--d-breve` | gli strumenti, i menu | |
| `--d-medio` | i passaggi, ciò che si apre | |
| `--d-lungo` | le cose che arrivano, le colonne che cambiano | |
| `--d-racconto` | copertine, racconti, numeri che salgono | il più lungo |
| `--d-uscita` | ogni uscita | più corta dell'entrata che chiude |
| `--d-sfalsa`, `--d-parola`, `--d-passo` | fra una cosa e la successiva, fra le parole, fra le righe che si compilano | il totale ha un tetto (la domanda intera in meno di un secondo) |
| `--d-copertina`, `--d-ascolto` | la copertina di un passo; il respiro di un processo | |
| `--curva`, `--curva-entra`, `--curva-esce`, `--curva-racconto`, `--curva-molla` | dentro lo schermo; arriva e si posa; accelera e se ne va; la frenata lunga; il piccolo rimbalzo di «preso» | la molla mai su ciò che arriva da lontano |
| `--sale`, `--scivola`, `--spinta`, `--premi`, `--premi-forte` | quanto sale ciò che entra, quanto scivola di lato, quanto accenna un'icona, quanto si stringe ciò che premi (le cose piccole di più) | |
| `--copertura`, `--velo`, `--spento` | quanto copre ciò che sale dal basso; il velo; come si spegne ciò che sta dietro | |

Il ritmo cambia con la persona e con il registro (`riferimenti.md`, sezione 1): rapido per chi lavora tutto il giorno,
espressivo e rassicurante per chi è alla prima volta, racconto per chi scopre il prodotto, calmo per chi controlla.
progetto-a ne ha fatti quattro; i suoi valori sono in `profilo-progetto-a.md` e in `presidi.md` (sezione 3), come esempio.

## 1. Entrare e uscire

**Entra.** Una cosa nuova o cambiata sale appena e compare, una volta. *Per la persona*: vede che cosa è arrivato.
*Codice*: `entra(el)`, classe `.entra`; fra le pagine `[data-pagina]` (solo `backwards`: finita l'entrata il contenuto
non resta trasformato, così le cose fisse che contiene restano fisse).

**Esce.** Ogni cosa che entra ha la sua uscita: il percorso dell'entrata al contrario, più corto (`--d-uscita`) e che
accelera (`--curva-esce`), perché chi chiude vuole tornare subito a quello che faceva. Vale per ogni modo di chiudere
(crocetta, «Annulla», clic fuori, Esc, conferma). *Se si riapre durante l'uscita*, l'uscita si ferma e la cosa resta
aperta. *Con «riduci»*: si chiude subito. *Codice*: `uscita(el, poi)` mette `data-uscita`, aspetta la fine
dell'animazione, poi chiude; `annullaUscita(el)`, `nascondi(el)`. *Prova*: subito dopo il gesto la cosa è ancora lì e
sta uscendo, poco dopo è chiusa. *Da dove*: Davide, 21/10/2026, «nella finestra si vedeva l'entrata ma non l'uscita».

**Al posto di.** Quando una cosa ne sostituisce un'altra, prima esce la vecchia, poi entra la nuova (i passi di una
prova, il campo dell'e-mail che lascia il posto a «Controlla la posta»). *Codice*: `scambia(vecchio, nuovo)`.

**Ogni componente ha la sua forma di uscita.** La finestra scende appena e svanisce con il velo che si schiarisce; al
telefono è un foglio che sale dal basso e scende fuori dallo schermo. Il foglio di lato scivola via dal suo lato (da
destra a sinistra al contrario). Il menu entra breve e svanisce scendendo appena. L'avviso sale ed esce di lato, e
resta finché ci si sta sopra con il mouse o con il fuoco. La voce fatta esce dalla lista di lato: si vede che è sparita
perché è fatta, non perché si è persa (`data-esce`). *Codice*: `apriFinestra`/`chiudiFinestra`/`finestre()`,
`apriMenu`/`chiudiMenu`/`menu()`, `avvisa(titolo, dettaglio)`; le forme in `movimento.css`, «Uscire».

## 2. Aprire e scegliere

**La fisarmonica si apre scorrendo.** L'altezza segue, la riga sotto scende e risale, la risposta entra ed esce;
aprendo una domanda dello stesso gruppo (`<details name>`) la prima esce mentre la seconda entra. *Se si riapre mentre si
chiude*, la chiusura si ferma. *Per la persona*: non perde il segno, la pagina non salta. *Codice*: `fisarmoniche()`.
*Da dove*: Davide, 22/10, su trust e cv.progetto-a.com: «la riga sotto una domanda scatta».

**Il segno della scelta scivola.** Nelle schede e nei segmenti il fondo della scelta scorre dalla voce di prima alla
nuova; la voce premuta si stringe appena; senza script resta lo sfondo della voce scelta. Una lista che scorre di lato
tiene in vista la voce scelta. *Codice*: `segno(lista)`, `segni()`. *Prova*: a metà gesto il segno è fra le due voci.

**Il pannello arriva dal lato giusto.** Scegliendo una scheda a destra il pannello nuovo scivola da destra, a sinistra
da sinistra; da destra a sinistra al contrario. *Codice*: `schede(lista)` (anche con le frecce, Inizio, Fine).

**La riga che scorre di lato.** Le scelte in fila non vanno a capo con una sola: la riga scorre e il bordo sfuma dove
continua. *Codice*: `righeCheScorrono()`, classe `.riga-scorre`.

**Le tendine si aprono nello stesso riquadro del menu**, con la scelta spuntata e la freccia che si gira, e lo stesso
entrare e uscire; tasti: frecce, Inizio, Fine, Invio e spazio, Esc, Tab, le lettere cercano; il `<select>` resta
nascosto e in pari (lo schema «select-only combobox» delle WAI-ARIA APG). Il codice di progetto-a (`tendina()` di
`backoffice.mjs`) non è nel repertorio: è un componente intero, si costruisce nel progetto su questo meccanismo e si
prova con `tendine-qa.mjs`.

## 3. Rispondere al gesto

**Ciò che tocchi reagisce subito.** Premuto si stringe appena (`--premi`, `--d-tocco`, la molla). *Codice*: `.premi`.
*Da dove*: Davide, 22/10: «pulsanti del menu senza riscontro».

**La spunta si disegna e si cancella.** Mettendola la casella si riempie e il segno si disegna, prima il tratto corto
poi il lungo; togliendola il segno si cancella e la casella si svuota. Il pallino cresce con un piccolo rimbalzo. Le cose
piccole si stringono di più. *Solo dopo un tocco*: all'apertura le spunte già messe non si ridisegnano. *Codice*:
`.spunta`, `toccata(el)` (automatico al `change`). Con i colori forzati del sistema operativo tornano quelle del browser.

**La scelta si colora dal punto toccato**, e la sua spunta si disegna. *Codice*: `.pill-scelta`, `sceltaDalPunto()`,
`scegliIn(gruppo, b)`.

**Il tasto del gesto principale risponde prima di essere premuto.** Al passaggio si scurisce e le sue onde fanno un giro;
alla prima vista l'anello si allarga tre volte per dire «tienimi premuto» e si ferma (si toglie al primo tocco); premuto
si gonfia e respira. *Codice*: `.tasto-vivo` con `data-insegna` e `aria-pressed`. *Da dove*: il tasto della voce del
candidato, progetto-a (22/10).

**Ciò che è cambiato mentre non lo guardavi** fa un piccolo salto (`data-cambiato`), e il pulsante che riporta lì si
accende un momento.

**I numeri salgono fino al valore vero quando si vedono**, frenando; dopo un'azione i conti saltano. *Codice*:
`numeriCheSalgono()` con `data-conta`; con «riduci» c'è subito il numero.

## 4. Le icone vive

Le icone di un pulsante o di un link **accennano il loro gesto** al passaggio del mouse e col fuoco, una volta, e lo
fanno **intero quando l'azione avviene**. Le icone di stato (la spunta, l'avviso) non hanno gesto: compaiono con lo
stato. *Da dove*: Davide, 22/10: icone ferme e generiche; Telegram e WhatsApp con l'aereo e il fumetto del sistema.

| Gesto | Che cosa fa | Classe della parte che si muove | Gesto intero |
|---|---|---|---|
| spinge | la freccia «avanti» spinge (da destra a sinistra al contrario) | `.iv-spinge` | |
| vola | l'aereo di «manda» si alza, parte e rientra | `.iv-vola` | `data-vola` |
| squilla | la cornetta squilla | `.iv-squilla` | `data-squilla` |
| scrive | le righe del foglio si scrivono una dopo l'altra | `.iv-riga` (con `--i`) | `data-scrive-foglio` |
| matita | la matita accenna a scrivere | `.iv-matita` | |
| esce | la freccia di «fuori dal sito» esce | `.iv-esce` | |
| giù, indietro | scende; torna indietro | `.iv-giu`, `.iv-indietro` | |
| ruota | «chiudi» ruota; il più di una domanda diventa una croce | `.iv-ruota` | |
| gira | «ricomincia» torna indietro e al clic fa il giro | `.iv-gira` | `data-gira` |
| si disegna | la spunta di un avviso o di una scelta | `.iv-traccia` | `data-disegna` |

Il disegno delle icone (griglia, tratto, angoli) è del progetto; i gesti sono del repertorio. Il gesto intero si
rimette da capo con `riavvia(svg, 'data-vola')`. Con «riduci» nessuna parte si sposta.

## 5. Da un passo all'altro

**Fra le pagine la testata resta.** Il contenuto (`[data-pagina]`) esce con l'uscita comune e il nuovo entra salendo;
nelle schede che portano ad altre pagine il segno va subito sulla voce toccata, prima di partire. Un link che non deve
passare di qui: `data-senza-passaggio` (file da scaricare). *Codice*: `passaggi()`. *Da dove*: Davide, 22/10: «le
pagine cambiano di scatto».

**Anche quando la schermata la cambia il programma.** In una webapp la vista nuova non arriva da un link: il contenuto
esce, si disegna la vista nuova, entra; la testata e le schede restano. *Se si tocca un'altra scheda mentre esce*, vale
l'ultima. *Codice*: `cambiaVista(contenuto, rendi)`.

**Da un passo all'altro di un percorso non salta niente.** Escono insieme la scena e il corpo del passo, si disegna il
passo nuovo, entrano insieme; il marchio e le tappe in cima restano fermi e cambiano sul posto; la figura ha sempre la
stessa altezza. *Codice*: `cambiaPasso(percorso, rendi)`, `segnaTappe(ol, n)`. *Da dove*: Davide, 22/10, sul primo
incontro della webapp: «da un passo all'altro il foglio sotto saltava».

**I pannelli accanto al lavoro scorrono.** Nei pannelli che si alternano cambiano solo le larghezze delle colonne; il
pannello che si riapre compare quando la sua colonna è già larga, invece di stringersi e allargarsi davanti agli occhi.
*Codice*: `alterna(c, aperto)`. Contiene la correzione per Firefox (una cosa che entra mentre le colonne scorrono può
restare ferma a metà): trovata dalla prova dei dispositivi.

**I salti dentro la pagina scorrono** (un indice, «torna su»): `scroll-behavior: smooth` sulla radice, con
`scroll-margin` per la testata ferma. Non è lo scorrimento morbido obbligato: quello cambia il modo di scorrere della
persona e non si prende negli strumenti.

**La conversazione va all'ultima domanda**, e se la risposta non sta tutta ne resta in vista l'inizio; quando il
riquadro cambia misura ci torna da sola. *Codice*: `allUltima(lista)`, `seguiUltima(lista)` (l'ultima porta `.ultima`).

## 6. Raccontare

Il racconto è per chi scopre il prodotto (le vetrine), una volta, poi fermo.

- **Le cose arrivano una dopo l'altra** (`.sfalsa`, ogni figlio con `--i`).
- **La domanda arriva parola per parola**, con un tetto al totale (`parolaPerParola(el)`).
- **Le righe arrivano mentre la macchina compila**: si vede la cosa che si costruisce (`[data-compila]`).
- **La miniatura si riempie** a ogni risposta confermata: una riga del foglio si scrive (`data-scritta` nel progetto,
  con la transizione del fondo).
- **La copertina del passo**: il colore nuovo e il nome coprono la scena, si leggono, poi si aprono sulla domanda
  (`.copertina` con `data-mostra`).
- **La parola grande del capitolo** sale quando si vede (`.copertina-capitolo[data-visto] .parola`).
- **La frase si accende parola per parola mentre scorri**, e resta accesa (`frasiCheSiAccendono()`).
- **Entra quando lo vedi**, una volta; senza script il contenuto si vede lo stesso (`quandoVisto()`, `[data-entra]`).
- **Il segno del marchio si disegna** quando compare e fa un cenno quando l'assistente parla (progetto-a: il seme). Il
  segno è del progetto; il meccanismo (disegnarsi una volta, accennare quando qualcuno parla) si porta.

Errori da non ripetere: i testi che si decifrano lettera per lettera impedivano di leggere (in due vincitori);
nascondere il contenuto in attesa dell'entrata; il racconto negli strumenti di lavoro.

## 7. I processi in corso

Un'animazione che non finisce dice che qualcosa sta succedendo; usata per decorare toglie quel significato e consuma.
Le uniche continue sono i processi in corso: il respiro del tasto mentre ascolta (`.tasto-vivo[aria-pressed]`), le onde
che seguono la voce (`.iv-onda`, `data-ascolta`), i puntini di chi sta scrivendo (`data-scrive-ora`). Il numero massimo
è un valore del progetto (progetto-a: tre). A riposo la pagina non lavora: zero processore in cinque secondi.

## 8. Ciò che va sopra e ciò che sta dietro

**Il foglio che sale dal basso lascia vedere la pagina di partenza** (`--copertura`) e toccarla riporta lì
(`.velo`, `.foglio-basso`). Una finestra «accanto» al lavoro lo lascia acceso.

**Quello che sta dietro si spegne** e si riaccende all'uscita: una scelta del progetto (progetto-a sì, «come se si
spegnesse», Davide 24/10), dichiarata con `data-dietro="spento"` sulla radice e `dietro: 'filtro'` nella configurazione
delle prove. Si spengono i nipoti di `body`, perché un filtro su chi contiene le cose fisse le sposterebbe; la
transizione del filtro ha precedenza zero (`:where`), così chi ha una transizione sua la tiene (`presidi.md`, «Una
transizione nuova si aggiunge»). *Prova*: `sopra-qa.mjs`.

## 9. «Riduci il movimento» e l'interruttore

Con la preferenza del sistema accesa, o con l'interruttore «Movimento: pieno / ridotto» che ogni anteprima ha
(`interruttoreMovimento(b)`, `<html data-movimento="ridotto">`): tutto arriva subito, niente esce, niente continua,
nessuna icona si sposta, i salti non scorrono, il contenuto c'è tutto. Le funzioni del repertorio lo controllano da
sole (`ridotto()`); le regole sono in fondo a `movimento.css`.

## Ciò che il repertorio non ha ancora

progetto-a non li ha usati, quindi qui non ci sono meccanismi approvati né codice: si studiano sui riferimenti del progetto
(`passo.mjs` con `--fotogrammi`, `misura-movimento.mjs`) e, se il proprietario li approva, entrano qui.

- **Il 3D** (scene WebGL, oggetti che si girano, scene legate allo scorrimento): a che cosa serve nel percorso, chi lo
  controlla, che cosa resta se non si carica.
- **Il gesto diretto**: trascinare per riordinare, scorrere via per togliere, pizzicare, il foglio che si tira giù con
  il dito e segue il dito.
- **Il cursore** che cambia o segue, i comandi che si avvicinano al puntatore.
- **Le scene legate allo scorrimento** oltre alla frase che si accende (animazioni CSS su `scroll-timeline`, View
  Transitions fra viste).
- **La grafica in movimento** illustrativa (Lottie, Rive, video in loop).
- **Il suono e la vibrazione**: che cosa la piattaforma permette davvero (il web, iOS, Android) si verifica per ogni
  progetto prima di progettarla; il browser senza finestra non la sente.

## Come cresce

Un meccanismo approvato in un progetto (fase 8) entra qui se vale anche altrove: la scheda (che cosa fa per la persona,
come si muove, se si interrompe, con «riduci», prova, da dove, con la frase della persona e la data), il codice in
`repertorio/` senza i valori del progetto, una sezione in `prova.html` e una prova con la sua controprova in
`scripts/repertorio-test.mjs`. Un meccanismo che si scopre sbagliato si corregge qui e nel codice, con la data e il
perché.
