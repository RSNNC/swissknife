# Design system agnostico: decisione del 7 novembre 2026

Questa decisione sostituisce il confine del 31 ottobre descritto in UPDATE-0.41.0.md e le indicazioni precedenti
che trasferivano esempi o soluzioni di progetto-a. Il proprietario ha chiarito: «Non ci devono proprio essere»;
l'esempio indicava il livello di completezza degli elementi e delle simulazioni, non uno stile da riutilizzare.

## Requisiti correnti

- Skill e plugin agnostici: nessun marchio di riferimento, profilo estetico, composizione o repertorio copiabile
  di un altro progetto. Anche meccanismi e comportamenti possono condizionare lo stile.
- Catalogo vivo completo: elementi, stati, regole, varianti, effetti, animazioni e anteprime del progetto.
  Simulazioni di **tutte** le voci di `scripts/dispositivi.mjs` (15), con matrice dei tre motori e lacune dichiarate.
- Analisi individuale dei riferimenti, poi confronto: caratteristiche identiche in tutti i siti, varianti e
  peculiarità conservate. Ogni caratteristica comune e ogni peculiarità ha una destinazione nel sistema o una
  motivazione specifica per il conflitto/esclusione. Frequenza e mediane non sostituiscono questo lavoro.
- Motion design analizzato effetto per effetto: trigger, bersagli, proprietà e valori, keyframe, durate, ritardi,
  curve, coreografia, timeline, ripetizioni, interruzioni e varianti. Gli strumenti non certificano da soli
  una visita completa: canvas, video, shader e parti non ispezionabili richiedono evidenze visive e limiti espliciti.

## Implementazione nel checkout

La sorgente è `plugin/skills/design-system-generator`. Rimossi profilo e repertorio del precedente progetto,
prescrizioni estetiche e attivazioni implicite nei controlli. Ricerca, confronto, protocollo del movimento,
catalogo e valutazioni della skill sono stati aggiornati. Le misure storiche dei vincitori restano osservazioni,
non prescrizioni; la provenienza originale è conservata fuori dal plugin in
`docs/evidence/design-system-generator/provenienza-storico-2026.json`.

`confronta-riferimenti.mjs` conserva l'intersezione esatta e tutte le osservazioni/varianti, separando assenza e
non osservato. Il registratore motion conserva keyframe, timing, configurazioni, campioni e tagli dichiarati.
`passo.mjs` fotografa anche durante gesti prolungati e salva i tempi effettivi della sequenza. I controlli dei
gesti verificano un contratto del progetto; senza contratto non dichiarano successo.

## Compatibilità e attivazione

- `profilo` nella configurazione non è più accettato: dichiarare i singoli vincoli autorizzati.
- `sorgenti.vincoli.effettiVietati` è un elenco esplicito di proprietà CSS, non un insieme estetico predefinito.
- `gesti-meta.mjs` richiede una funzione `verifica` per dichiarare passata una misura; i dati possono essere
  raccolti anche senza, con esito non verificato. Sono ammessi anche cambiamenti istantanei se previsti dal progetto.
- Nel riepilogo motion i conteggi di movimento ridotto sono descrittivi; i nomi non dichiarano conformità.
- Nessun rilascio o aggiornamento della cache installata è implicito nelle modifiche del checkout. Il launcher
  rinnova le copie gestite; un plugin installato richiede il suo normale aggiornamento e una nuova sessione.

Le verifiche di questa revisione sono in `docs/evidence/design-system-generator/agnostico-2026-11-07.json`.
Sono prove degli strumenti su fixture e una valutazione sintetica del comportamento: i tre progetti originali
non sono stati ricostruiti e non si dichiara già dimostrata la qualità di nuovi design system reali.
