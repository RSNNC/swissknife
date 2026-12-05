# Profilo Claude Code

Generato da `routing.json`; aggiornare la fonte e rigenerare entrambe le tabelle con
`scripts/instradamento.py --runtime <host> --format markdown`.
Applicare `esecuzione.md` per preparazione, disponibilità, delega e verifica.

| Attività | Ruolo nativo → modello | Misure e controlli |
|---|---|---|
| Progetto, persone, compiti, superfici e vincoli | `swissknife:design-build` → `sonnet` (`xhigh`) | Giudizio |
| Campione, categorie Webby e competenze da studiare | `swissknife:design-build` → `sonnet` (`xhigh`) | Giudizio |
| Fonti, vincitori, anni, categorie e motivazioni ufficiali | `swissknife:research` → `haiku` | Giudizio |
| Visita interattiva, percorsi, gesti e stati | `swissknife:design-visual` → `sonnet` (`high`) | Giudizio |
| Analisi individuale delle 21 dimensioni e peculiarità, scheda di giudizio | `swissknife:design-visual` → `sonnet` (`high`) | Giudizio |
| Inventario e analisi dettagliata di effetti e animazioni | `swissknife:design-visual` → `sonnet` (`high`) | Script + giudizio |
| Intersezione, varianti, peculiarità e confronto contestuale | `swissknife:design-build` → `sonnet` (`xhigh`) | Script + giudizio |
| Confronto storico dopo le schede indipendenti | `swissknife:research` → `haiku`; `swissknife:design-build` → `sonnet` (`xhigh`) | Giudizio |
| Idea e direzione resa in movimento sulla base estetica e sulla visione del proprietario, con il suo catalogo; più direzioni solo se le chiede | `swissknife:design-direction` → `opus` | Giudizio |
| Giudizio a coppie della direzione, del suo catalogo e della provenienza dei valori, e del percorso, accanto ai riferimenti; secondo sguardo dopo le correzioni | `swissknife:design-judge` → `opus` | Giudizio |
| Aspetto e movimento della pagina intera nella direzione scelta, e le loro correzioni | `swissknife:design-direction` → `opus` | Giudizio |
| Completamento del percorso senza ridisegnare: stati, errori, larghezze e prove | `swissknife:design-build` → `sonnet` (`xhigh`) | Script + giudizio |
| Decisioni della direzione scelta e controllo del metodo | `swissknife:design-build` → `sonnet` (`xhigh`) | Script + giudizio |
| Token semantici, tipografia, colore, forme e composizione | `swissknife:design-build` → `sonnet` (`xhigh`) | Giudizio |
| Componenti, varianti, stati, interazioni e movimento | `swissknife:design-build` → `sonnet` (`xhigh`) | Giudizio |
| Icone, immagini, illustrazioni, audio, video e 3D pertinenti | `swissknife:design-build` → `sonnet` (`xhigh`); `swissknife:design-visual` → `sonnet` (`high`) | Giudizio |
| Testi, microcopy, localizzazione, alfabeti e RTL | `swissknife:design-build` → `sonnet` (`xhigh`) | Script + giudizio |
| Catalogo vivo e simulazioni di tutti i dispositivi | `swissknife:design-build` → `sonnet` (`xhigh`) | Giudizio |
| Verifiche tecniche, stati, tutti i dispositivi e tre motori | `swissknife:design-build` → `sonnet` (`xhigh`) | Script + giudizio |
| Accessibilità, testo grande, movimento ridotto e prestazioni | `swissknife:design-build` → `sonnet` (`xhigh`); `swissknife:design-visual` → `sonnet` (`high`) | Script + giudizio |
| Prova del prodotto con Chrome MCP e l'input di ogni dispositivo, revisione visiva di schermate e comportamenti, movimenti misurati | `swissknife:design-visual` → `sonnet` (`high`) | Script + giudizio |
| Integrazione nel prodotto, consegna e manutenzione | `swissknife:design-build` → `sonnet` (`xhigh`) | Giudizio |
| Aggiornamento annuale dello storico e riclassificazione | `swissknife:research` → `haiku`; `swissknife:design-build` → `sonnet` (`xhigh`) | Script + giudizio |
| Problema complesso irrisolto, con motivazione ed evidenze (solo escalation motivata) | `swissknife:design-review` → `opus` | Giudizio |
