# Prima il progetto: cosa fa, come e perché

Si legge prima di scegliere categorie Webby o disegnare una nuova direzione. Il risultato è una descrizione
operativa del progetto, non un giudizio sul suo aspetto. «È un'app di benessere» o «è un gestionale» non basta.

## Ricostruire il funzionamento

Leggi regole, documentazione, contenuti, modello dei dati e codice dei percorsi principali. Apri il prodotto
disponibile e percorri i compiti autorizzati, con dati sintetici. Distingui produzione, implementazione locale,
proposte e funzioni mancanti. Per un progetto nuovo usa brief e materiali disponibili, dichiarando le ipotesi.
Non chiedere all'utente ciò che puoi già ricavare; chiedi i dubbi che cambiano lo scopo o i compiti.

Scrivi una scheda con queste parti:

| Parte | Domande a cui rispondere | Evidenza attesa |
|---|---|---|
| **Cosa fa** | Quale problema risolve? Quali operazioni permette? Quale risultato concreto ottiene la persona? | Funzioni e contenuti reali, con fonte |
| **Come lo fa** | Da quale ingresso si parte? Quali dati entrano, quali regole li trasformano, quale risultato esce? Chi o cosa decide? | Percorsi e stati; manuale, regola deterministica, AI o servizio esterno distinti |
| **Perché lo fa** | Quale bisogno e quale obiettivo del progetto motivano ciascuna funzione? Perché quel meccanismo? | Decisioni, ricerca, richieste o ipotesi dichiarate; niente intenzioni inventate |
| Persone e contesti | Chi scopre, usa, amministra, paga o controlla? Con quale competenza, frequenza, attenzione e dispositivo? | Livelli d'uso e lacune; età e mestieri solo se noti |
| Superfici | Quale lavoro fanno sito, app, backoffice, documenti e messaggi, se presenti? Come si passa fra loro? | Mappa dei canali e dei compiti, con stato di implementazione e contratto di identità/adattamento, senza ridurli alla home; per ognuna, se WCAG AA è obbligatorio (`accessibilita.md`) |
| Piattaforme e motori | Su quali motori di rendering e piattaforme gira davvero ogni superficie (browser, WebView di sistema, app desktop o mobile)? | Elenco per superficie con fonte: decide l'ordine delle prove e la priorità della revisione (`prove.md`) |
| Come lo guarda il proprietario | Con quali dispositivi, browser, misure dello schermo e input (mouse, trackpad, tocco, tastiera) il proprietario prova il prodotto? | La sua configurazione, chiesta se non è scritta: si prova per prima con Chrome MCP (`browser.md`, «Il prodotto») |
| Regole e conseguenze | Cosa si salva, invia, modifica o elimina? Cosa è reversibile? Quali permessi, attese, errori e recuperi esistono? | Contratti e comportamenti osservabili |
| Esito utile | Come si capisce che il compito è riuscito? Che cosa sarebbe un fallimento per questa persona? | Segnali e misure di prodotto, non voti all'estetica |
| Vincoli e confini | Cosa è deciso, obbligatorio, non disponibile o escluso? | Vincoli tecnici, editoriali, di marchio, accessibilità e dominio con fonte |

Per ogni percorso principale registra: **persona → bisogno → ingresso → azioni/dati → regole → esito → eventuale
errore/recupero → motivo per cui il percorso serve**. Includi uso ricorrente e amministrazione quando fanno parte
del progetto; il primo accesso non rappresenta tutto il prodotto.

## Dal progetto alla ricerca

Trasforma i percorsi in criteri di ricerca: settore o problema affine, meccanismo affine, superficie affine e
competenza di design da approfondire. Un prodotto può richiedere categorie diverse per app, vetrina e lavoro
amministrativo. Non cercare soltanto progetti che gli assomigliano visivamente.

Esempio di ragionamento, non categorie prescritte: un servizio che guida un compito in pochi passi richiede di
studiare guida e ripresa; un pannello usato per ore richiede confronto, densità, filtri e azioni ripetute; una
vetrina deve far comprendere lo stesso servizio a chi non lo conosce. Cerca le categorie ufficiali che coprono
questi bisogni, senza inventarne i nomi o riusare quelle scelte per altri progetti.

## La visione del proprietario

Mentre ricostruisci il progetto, chiedi al proprietario, in una volta sola, che cosa si immagina: le parole con cui
lo descriverebbe, che cosa deve far provare, gli esempi che ha in mente (siti, app, oggetti, film, e che cosa gli
piace di ciascuno), che cosa non vuole, e i colori o i caratteri a cui tiene (decisione del proprietario del
20/11/2026). Se non ha una visione, va bene: si scrive «nessuna» e la direzione parte dalla sola ricerca.

Si scrive in `visione.json` nella cartella del metodo, con le sue parole e la data:

```json
{"data": "2026-11-20", "parole": "le sue parole, citate", "far_provare": "…",
 "esempi": [{"cosa": "…", "perche": "che cosa gli piace"}], "no": ["ciò che non vuole"],
 "colori": [{"valore": "#2e7d32", "fonte": "il verde del logo, 20/11"}], "caratteri": [{"famiglia": "…", "fonte": "…"}]}
```

**La visione non guida la ricerca.** Categorie, vincitori, visite, schede e confronto si fanno senza conoscerla, così
la ricerca resta un'osservazione e non cerca conferme: `visione.json` sta fuori da `progetto.md`, e gli incarichi di
ricerca, di visita e di confronto non la citano né la riassumono. Entra dopo, quando si rende l'aspetto, sopra la base
estetica ricavata dalla ricerca (`confronto.md`, `direzione.md` §2). Dove visione e ricerca si contraddicono, il
conflitto si scrive e decide il proprietario. Un vincolo già deciso (un carattere, un logo, un colore di marchio) non
è visione: è un vincolo del progetto e sta in `progetto.md`.

La scheda è pronta quando un'altra persona può spiegare cosa succede nel prodotto e perché, senza citare colori,
font o forme. I vincoli visivi già decisi dal proprietario (carattere, logo, accessibilità, canali) si registrano con
la fonte e la data: sono vincoli del sistema, non eredità da rimettere in discussione. Poi si passa alle persone e ai
riferimenti ([riferimenti.md](riferimenti.md)), non direttamente alla palette o al prototipo.
