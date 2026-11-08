# Visitare i siti con un browser interattivo

Per i siti di riferimento usa prima **Chrome MCP, Chrome DevTools MCP, Claude in Chrome o un equivalente
interattivo** disponibile nell'host. Deve poter mostrare la pagina renderizzata, eseguire i gesti e produrre
screenshot. Scopri i nomi reali dei tool: non presumere che un particolare server MCP sia installato.
Una richiesta HTTP, un estrattore di testo, lo snippet di ricerca o il solo DOM non sono una visita visiva.

## Procedura

1. Apri il sito pubblico con il browser interattivo e attendi il rendering. Registra URL iniziale e finale,
   strumento, viewport/dispositivo, data e stato di accesso. Guarda una schermata a dimensione utile.
2. Procedi un gesto alla volta: osserva il risultato e scegli il successivo. Percorri navigazione, contenuti,
   stati, errori raggiungibili senza inviare dati reali, hover/focus, scroll e varianti pertinenti. Salva le prove
   e l'inventario richiesti da `riferimenti.md` e `movimento.md`, non solo la home.
3. Se una lettura testuale o un browser headless restituisce una pagina vuota, un errore o una verifica anti-bot,
   riprova nel browser interattivo normale prima di dichiarare il sito non visitabile. Non dedurre assenza di
   contenuti, animazioni o caratteristiche da quel fallimento. Non assumere che tutti o la maggior parte dei
   siti abbiano lo stesso blocco: annota il comportamento effettivamente osservato.
4. Chrome MCP resta uno strumento di automazione: non garantisce che il sito lo accetti. Se resta una richiesta
   di login, CAPTCHA o accesso negato, registra schermata e limite; l'eventuale passaggio manuale si lascia
   all'utente secondo le possibilità dell'host. Non dichiarare una visita riuscita né introdurre aggiramenti
   dei controlli di accesso. Puoi studiare materiale ufficiale pubblico alternativo, indicandolo come fonte
   indiretta, non come visita del sito.
5. Se nessun browser interattivo MCP/nativo è disponibile, dichiaralo. Un browser con finestra equivalente,
   anche `passo.mjs` in modalità `finestra`, può documentare una visita reale quando renderizza e permette di
   osservare i gesti. Se mancano queste capacità, la parte visiva resta non verificata.

Non aprire profili privati, recuperare credenziali o riutilizzare sessioni non autorizzate per superare un blocco.
Non inviare moduli, acquistare o creare account durante una semplice analisi dei riferimenti.

## Misure, sequenze e sessioni

Gli script Playwright restano utili per misure e verifiche ripetibili, soprattutto sul prodotto locale. Non
devono sostituire la visita del riferimento con un'acquisizione che non ha mostrato il contenuto reale.
`passo.mjs` salva foto, misure e fotogrammi; il browser MCP può usare screenshot, registrazione, tracing o
ispezione del runtime quando effettivamente disponibili. Non attribuire al tool capacità che non espone.

Per il motion conserva sequenze durante il gesto e, quando accessibili, proprietà, keyframe e timing dal
runtime. Due sole immagini prima/dopo non documentano la coreografia. Se lo strumento non acquisisce una
sequenza o i parametri, dichiara il limite e integra con uno strumento disponibile: non stimare un easing
esatto né dichiarare registrato un movimento solo perché hai letto il DOM. Per canvas/WebGL/video conserva
fotogrammi o registrazione e separa stime visive da misure. Software rendering e registrazione possono
alterare fluidità e tempi; non attribuire quell'overhead al sito senza verificarlo.

Ogni worker possiede una sessione browser isolata. Se il server condivide la selezione della pagina o il
profilo, serializza le visite e passa esplicitamente il controllo; worker paralleli non devono navigare,
chiudere o fotografare la pagina di un altro. Non chiudere le schede personali dell'utente.

La copertura dei riferimenti è dichiarata per sito. La verifica del sistema consegnato mantiene tutti i
dispositivi e i tre motori previsti da `prove.md`: usare Chrome per la ricerca non riduce quella matrice.
