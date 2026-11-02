# Il catalogo: com'è fatto un design system finito

Il design system si consegna come **catalogo**: una pagina (o un piccolo sito) dentro il progetto, costruita con gli
stessi token e gli stessi componenti che usa il prodotto, dove ogni elemento è vivo, si tocca e ha la sua scheda. Non
è un documento che descrive il sistema da fuori: è il sistema che si mostra. Si scrive mentre si costruisce, non alla
fine.

Questo file dice **il traguardo**: quali sezioni ci sono, come si descrive ogni elemento, quando si può dire finito.
Il livello di dettaglio è quello del catalogo progetto-a; i valori, le forme e le scelte sono del progetto.

## Il livello di riferimento

Il catalogo progetto-a (direzione «Persone», 21–25 ottobre 2026), misurato il 25/10:
- circa 4.600 parole di testo, in 14 sezioni;
- 172 token nella tabella generata dei valori;
- i componenti base in tutti i loro stati, ognuno da toccare;
- 79 icone, di cui 15 vive con il significato del loro gesto;
- 13 anteprime: schermate vere di ogni persona, su compiti veri del prodotto;
- dietro: le persone con i livelli, i 30 vincitori analizzati uno per uno, i meccanismi ricorrenti contati, le misure del
  movimento, i giudizi del proprietario con le date.

Non è un numero da raggiungere: un prodotto piccolo ha meno componenti. È la misura della **cura per elemento**: se un
componente ha una riga sola dove in progetto-a ne ha dieci, manca qualcosa.

## Le sezioni

Ogni sezione c'è, oppure il catalogo dice perché non serve a questo progetto («Suono: nessun suono, perché …»). Una
sezione assente senza motivo è un buco, non una scelta.

| # | Sezione | Cosa contiene | In progetto-a |
|---|---|---|---|
| 1 | **Apertura** | Il sistema in una frase; la direzione e lo stato (bozza, in prova, adottato, dove); le regole comuni in un paragrafo | «Un sistema solo, che parla in modo diverso a chi lo usa» e le cinque regole comuni |
| 2 | **Le anteprime** | Le schermate principali di ogni persona, con i dati e i testi del prodotto vero, ognuna con per chi è e a che punto è (giudizio, data) | 13 anteprime: candidato, recruiter, due vetrine, cinque schermate del backoffice, stato dei servizi, webapp su 15 dispositivi |
| 3 | **Persone e registri** | La tabella «la stessa cosa per chi»: per ogni persona o superficie, quanto per schermata, il titolo, il colore, il movimento, l'azione, il marchio | Candidato, recruiter, cv.progetto-a.com, progetto-a.com su sette righe |
| 4 | **Colori** | Ogni colore con il nome, il valore e il suo unico ruolo; gli stati; i colori di sezione; i temi (chiaro, scuro, contrasto) se ci sono | marchio, inchiostro, gesso, foglio, azione, quattro stati, sette tappe |
| 5 | **Caratteri e scrittura** | Le voci, la scala, come crescono, gli alfabeti e i caratteri compagni, le regole dei testi | in «Due registri», «Il testo grande e lo zoom» e nei pezzi delle vetrine |
| 6 | **Componenti base** | Ogni componente in tutti gli stati che ha (vedi «Gli stati»), con le varianti (fitto, con icona, su scuro) | pulsanti, campi, tendina, ricerca, copia, scelte, segmenti, schede, gettoni, stati, etichette, persone, banner, menu, finestra, avviso, foglio, passi, cronologia, cosa succede dopo, tabella, pagine, elenco vuoto, attesa |
| 7 | **Composizioni a tutto schermo** | I pezzi grandi che tornano in più schermate, ognuno mostrato su ogni famiglia di dispositivi con le misure | il percorso a passi, il palco dell'assistente, i pannelli che si alternano, su telefono, tablet, computer, pieghevole, schermo basso |
| 8 | **Pezzi di ogni sito** | Il salto al contenuto, il marchio con il nome del posto, la testata, il piede | `.marca`, `.testata-sito`, `.piede-sito` |
| 9 | **Componenti del dominio** | Quelli nati per una superficie del prodotto e utili altrove | lo stato dei servizi: cartello, storia giorno per giorno, incidente, verifiche, righe da aprire |
| 10 | **Testo grande e zoom** | Le regole e la prova: la stessa schermata al 100, 150, 200% | la webapp al telefono a tre ingrandimenti |
| 11 | **Movimento** | Gli scopi, le regole, la tabella del ritmo per persona, le durate e le curve da vedere muoversi (con da dove vengono: la misura dei riferimenti o «scelta nostra»), il repertorio meccanismo per meccanismo (adottato, adattato, «non serve» e per chi; `repertorio.md`), l'interruttore del movimento ridotto | sette piste (tocco, strumento, passaggio, arrivo, racconto, preso, uscita) e quattro ritmi per persona |
| 12 | **Icone** | Il disegno (griglia, tratto, angoli); tutte le icone; quelle vive con il significato del gesto | 79 icone, 15 vive |
| 13 | **Interazioni** | Premere, scegliere, i numeri che cambiano, da provare | «Premi», «Scegli», «Aggiungi uno» |
| 14 | **Da dove viene** | I collegamenti alle prove: persone, analisi dei riferimenti, ricorrenze, misure, decisioni con le date, requisiti accantonati | otto documenti |
| 15 | **Tutti i valori** | La tabella dei token, generata dal file dei token, mai scritta a mano | 172 righe |
| 16 | **Le prove** | Che cosa è stato provato, dentro il catalogo: le composizioni vive nelle cornici dei dispositivi, la parete di tutti i dispositivi, il testo grande in cornici vive; i numeri presi dagli ultimi log delle prove, mai scritti a mano; per ogni canale che cosa è provato e che cosa resta da provare su un dispositivo vero, e perché | le cornici vive nelle sezioni (`data-cornici`: telefono, tablet, computer, pieghevole, testo al 100, 150 e 200%) e la webapp su 15 dispositivi in un'anteprima a sé (`anteprime/webapp-dispositivi.html`), che dice che sono simulazioni; la sezione con i numeri dei log è nata su progetto-l |

Sezioni che progetto-a non ha avuto bisogno di separare, da aggiungere quando il progetto le ha: **dati e grafici** (unità,
scale, legenda, assenza di dati, alternativa in tabella), **suono e vibrazione** (evento, durata, intensità, come si
spegne), **parole e tono** (glossario, modelli di messaggi), **accessibilità** (come regola del sistema o come
impostazione dedicata, secondo la decisione del proprietario), **prestazioni** (budget e cosa si spegne quando il
dispositivo non regge), **canali** (sito, webapp, app native, contenitori come una Mini App: cosa è uguale, cosa
cambia per l'ospite, dove il sistema è davvero applicato).

## Gli stati

Un componente si mostra con tutti gli stati che può avere, non con quello comodo:

fermo · passaggio del mouse · fuoco da tastiera · premuto · scelto · spento (non disponibile) · errore · attesa ·
vuoto · fitto · con icona · su fondo scuro · con il testo lungo (e in un'altra lingua) · con il testo grande.

Uno stato che il componente non può avere si omette; uno che può avere e non si mostra è un buco.

## La scheda di un elemento

Ogni elemento del catalogo (componente, composizione, regola, token di rilievo) ha queste parti. Non tutte servono a
ogni elemento: servono tutte quelle che hanno una risposta.

1. **Il nome**, come lo dice chi usa il prodotto, e il **nome tecnico** (classe, funzione, attributo) per chi lo usa nel
   codice.
2. **La regola**, in una frase che si potrebbe violare. Prova: se nessuno potrebbe mai violarla («ogni movimento ha
   uno scopo, una durata e una variante ridotta»), non è una regola ma un tema; si scrive la regola vera («ciò che
   entra esce più corto, in 160 ms, accelerando»).
3. **Per chi e dove**: la persona e il livello, il registro, le superfici in cui vale.
4. **Da dove viene**: il meccanismo dei riferimenti (con i nomi dei siti), la decisione del proprietario (con la frase
   e la data), oppure «scelta nostra», dichiarata.
5. **La prova viva**: l'elemento vero, in tutti i suoi stati, che si tocca nella pagina.
6. **Su ogni dispositivo**: come cambia, con le misure di cui si è tenuto conto.
7. **Il movimento**: come entra, come esce, durata e curva; cosa succede con il movimento ridotto.
8. **Con il testo grande**: cosa va a capo, cosa scorre, cosa resta.
9. **Come si verifica**: lo strumento che lo controlla, o la domanda da fare guardando la foto.
10. **I confini**, se servono: quando non si usa, con che cosa non va confuso.

### Esempio compilato (progetto-a)

**Quando una cosa va sopra, quello che sta dietro si spegne** · `--spento`, `--velo`, pezzi di `body`
- *Regola.* Il resto perde il colore e si scurisce appena (`grayscale(1) brightness(.9)`) sotto un velo del 12%
  dell'inchiostro, e si riaccende allo stesso modo quando ci torni. La finestra che sta accanto al lavoro non lo spegne.
- *Per chi e dove.* Tutti, in tutte le superfici: finestre, foglio di lato che copre il lavoro, palco aperto al
  telefono, foglio che sale.
- *Da dove viene.* Davide, 24/10: «come se si spegnesse, per poi riaccendersi quando vi si riaccede». Fra i vincitori
  Webby 2026, «messa a fuoco: uno fra tanti resta acceso, il resto si spegne» in 7 su 30 (`storico/`).
- *Prova viva.* «Apri la finestra» nei componenti base.
- *Su ogni dispositivo.* Al telefono ciò che sale copre al massimo il 90%; in cima resta la pagina spenta, e toccarla
  riporta lì.
- *Movimento.* Si spegne e si riaccende in 450 ms (`--d-lungo`); si riaccende appena la finestra comincia a uscire
  (`data-uscita`), non dopo. Con il movimento ridotto, subito.
- *Verifica.* `sopra-qa.mjs`: pezzi spenti, cose fisse ferme, finestra accesa, chiusa la pagina torna com'era.
- *Confini.* Si spengono i pezzi al livello delle cose fisse, mai il loro contenitore (le sposterebbe). Niente
  `backdrop-filter`.

In un altro progetto la stessa scheda può avere un'altra regola (un velo scuro, una sfocatura misurata sui suoi
dispositivi): la scheda resta completa uguale.

## Quando è finito

Prima di dire che il design system è fatto, un controllo completo, scritto nel resoconto con i numeri:
1. ogni sezione c'è o ha il suo motivo per mancare;
2. ogni componente ha tutti i suoi stati, e la sua scheda;
3. ogni regola ha da dove viene e come si verifica;
4. le anteprime coprono le schermate principali di ogni persona, con il prodotto vero, e sono state guardate su ogni
   famiglia di dispositivi;
5. la tabella dei valori è generata e il controllo della fonte unica passa (`controlla-sorgenti.mjs`);
6. le decisioni del proprietario già prese (carattere, logo, accessibilità, canali) sono rispettate e citate;
7. il catalogo dice cosa è provato davvero e cosa è solo simulato, canale per canale;
8. le prove si vedono nel catalogo (sezione 16), con i numeri letti dai log dell'ultima corsa, e le cornici vive ci
   sono anche aprendo il catalogo dal disco.

Un catalogo con molti riferimenti e poche schede è una ricerca, non un design system. Una pagina con tre stili
affiancati è un confronto, non un design system.

## Il formato

- HTML nel progetto, servito in locale, escluso dai motori di ricerca (`noindex`), un solo `h1`.
- Si apre anche dal disco, con un doppio clic: chi giudica il sistema spesso apre il file, non il server. Da `file://`
  i moduli JavaScript non partono e le cornici restano vuote senza un errore visibile: ogni pagina ha un solo script
  classico (un pacchetto, per esempio con esbuild). Si prova servito e dal disco.
- Usa i token e i componenti del sistema: niente stile parallelo per il catalogo.
- Si rigenera dopo ogni modifica, con le prove (`prove.md`), e si guarda come ogni altra pagina.
- Le anteprime sono pagine a sé, collegate dal catalogo, ognuna con il suo interruttore del movimento.
- Se il proprietario chiede un altro formato, vale il suo: le sezioni e le schede restano.
