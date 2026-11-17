# Analizzare motion design ed effetti

Il movimento è una composizione nel tempo: cosa cambia, come, in quale ordine, in risposta a cosa e con quale
risultato percettivo e funzionale. Una durata, una curva o il nome di una libreria non descrivono un effetto.
Questo protocollo si applica a ogni riferimento e poi a ogni effetto del sistema progettato.

## Inventario prima della sintesi

Percorri arrivo, navigazione, scroll avanti/indietro, hover/focus/pressione, aperture e chiusure, selezione,
trascinamento, compilazione, errori, attese, completamento, ritorno e ricarica. Prova solo operazioni autorizzate;
non inviare moduli reali per provocare uno stato. Gli stati non raggiungibili restano lacune.

Per ogni scena elenca tutti gli effetti e animazioni visibili, inclusi sfondo, tipografia, immagini, cursore,
icone, grafici, video, audio sincronizzato, canvas, SVG, 3D e passaggi di pagina. Documenta anche effetti statici
che cambiano durante il gesto: gradienti, grana, ombre, filtri, trasparenze, riflessi e miscele di livelli.
Non selezionare soltanto gli effetti più comuni o facili da ispezionare.

Riesegui il gesto per distinguere primo accesso, ripetizione, uscita, inversione e interruzione; confronta
telefono, computer e le viewport in cui osservi un comportamento diverso. La copertura di ricerca dei riferimenti
si dichiara per sito; il sistema consegnato si verifica su tutti i dispositivi di `scripts/dispositivi.mjs`.

## Scheda per ogni effetto o animazione

| Campo | Dettagli da conservare |
|---|---|
| Identità e prova | ID, riferimento, URL/versione/data, premio/categoria/anno, percorso, scena, dispositivo, stato; file di misura, sequenza o video con tempi |
| Funzione | Cosa comunica o permette, dove guida l'attenzione, sensazione prodotta e relazione con pubblico e contenuto; interpretazioni dichiarate |
| Trigger | Evento, elemento, soglia, focus/hover/tocco/scroll, condizione di avvio, ritardo, prima visita o ogni visita |
| Bersagli | Elementi, pseudo-elementi, gruppi, livelli, origine, ancoraggi, coordinate, dimensioni e relazione con viewport/contenitore |
| Proprietà | Posizione e percorso, scala, rotazione, opacità, colore, dimensione, spazi, tipografia, maschere, clip, filtri, ombre, gradienti, blend, tracciati SVG, texture o parametri 3D realmente osservati |
| Valori e fasi | Valore iniziale/finale e intermedi, unità, offset dei keyframe, easing per tratto, origine di trasformazione e composizione fra animazioni |
| Tempo | Durata, delay e endDelay, velocità di riproduzione, ripetizioni, pausa fra cicli, direzione, fill, hold, avvio e fine effettivi |
| Curva e fisica | Easing esatto quando ispezionabile, overshoot, rimbalzo, smorzamento, massa/rigidezza se esposte, accelerazione; non inventare parametri da un'impressione |
| Coreografia | Sequenza, simultaneità, sovrapposizioni, sfalsamenti e loro ordine, elementi fermi, punto focale, dipendenze fra timeline e sincronizzazione con audio/video |
| Scroll e input continuo | Sorgente, asse, start/end, distanza, scrub, pin, snap, smoothing, rapporto fra gesto e avanzamento, velocità e comportamento al ritorno |
| Effetti complessi | Per 3D: camera, prospettiva, profondità, luce, materiale, particelle, shader e transizioni osservabili; per testo/immagini: suddivisione, morph, crop, reveal e relazione con il contenuto |
| Ciclo di vita | Entrata, stato stabile, uscita, inversione, annullamento, riapertura a metà, input ripetuti, navigazione e ripresa; esito quando l'effetto è interrotto |
| Varianti | Desktop/tocco/tastiera, responsive, movimento ridotto, risparmio risorse e assenza di media/JS; confrontare valori e risultato, non solo contare animazioni |
| Costo e controllo | Fluidità osservata, frame mancanti, layout/paint/compositing quando misurabili, carico a riposo, pausa/stop e alternativa; registrare l'overhead della misura |
| Trasferimento | Caratteristica comune, variante o peculiarità; destinazione nel progetto, adattamenti, conflitti, verifica e motivi delle esclusioni |

Ogni campo pertinente ha dato e fonte oppure «non osservabile/non provato» con motivo. Non affermare di conoscere
shader, curve fisiche o stato interno di una libreria quando hai soltanto un video.

## Raccogliere le evidenze

La visita si fa con Chrome MCP sul Chrome della skill, secondo `browser.md`, con il ruolo visivo del
profilo in `esecuzione.md`: video del gesto (`screencast_start`/`screencast_stop`) e fotogrammi estratti con ffmpeg,
proprietà e keyframe dal runtime (`evaluate_script`), tracce (`performance_start_trace`).
Gli strumenti seguenti integrano le acquisizioni; se non operano sulla stessa sessione, registra la nuova
sessione e verifica che mostri gli stessi contenuti e stati. Un blocco dell'automazione non misura il sito.

1. `passo.mjs`: browser persistente per acquisizioni e misure, un gesto alla volta. Usa `--fotogrammi=N,ms` durante il gesto, salva anche
   prima/dopo e conserva il JSON del movimento. Scegli intervallo e durata adeguati: effetti rapidi richiedono
   fotogrammi ravvicinati; scene lunghe richiedono tutta la sequenza. La registrazione può alterare il ritmo.
   La variante ridotta si guarda sullo stesso browser con `avvia … --ridotto`. Il JSON del gesto dice anche se i
   tempi valgono: `orologio` (video o pagina che corrono più del tempo reale), `fps` (WebGL in software) e
   `macchina` (carico della macchina); con un avviso, quei tempi non sono misure del sito.
2. `lib/movimento.mjs`: eventi CSS e WAAPI conservano proprietà, keyframe e timing esposti dal browser.
   Il tracciamento GSAP conserva configurazioni e posizioni delle timeline quando accessibili; le mutazioni
   conservano campioni di attributi/stili. I limiti e i tagli dichiarati richiedono una nuova osservazione mirata.
3. `misura-movimento.mjs`: ricognizione iniziale comparabile. Non apre automaticamente tutti i componenti né
   percorre gli errori: integra con la visita. Il riepilogo statistico non sostituisce i JSON individuali.
4. Confronta sempre misura e sequenza vista. Un'animazione registrata può essere fuori schermo; un effetto visibile
   può non comparire nelle API. Shadow DOM, iframe, canvas e librerie non esposte richiedono osservazione dedicata.
5. Per video/canvas/WebGL conserva sequenza o registrazione, condizioni del gesto e descrizione fotogramma per
   fotogramma. Parametri non esposti restano ignoti; non chiamare la descrizione visiva una misura del motore 3D.

## Confrontare e progettare

Due siti che usano entrambi una dissolvenza non hanno necessariamente lo stesso effetto: possono cambiare
bersaglio, direzione, maschera, durata, curva, ritmo, trigger e scopo. Conserva il meccanismo condiviso e tutte
le differenze, senza ridurle alla mediana. Applica `confronto.md` anche al movimento.

Il sistema del progetto deriva effetti e animazioni da queste evidenze e dai suoi compiti. Non c'è un kit di
movimento preimpostato. Nel catalogo ogni effetto è vivo, riproducibile e documentato, anche nella variante ridotta;
la matrice di trasferimento rende verificabile dove sono finite le peculiarità studiate.
