# Profilo Codex

Generato da `routing.json`; aggiornare la fonte e rigenerare entrambe le tabelle con
`scripts/instradamento.py --runtime <host> --format markdown`.
Applicare `esecuzione.md` per preparazione, disponibilità, delega e verifica.

| Attività | Ruolo nativo → modello | Misure e controlli |
|---|---|---|
| Progetto, persone, compiti, superfici e vincoli | `swissknife_design_build` → `gpt-6.1-sol` (`medium`) | Giudizio |
| Campione, categorie Webby e competenze da studiare | `swissknife_design_build` → `gpt-6.1-sol` (`medium`) | Giudizio |
| Fonti, vincitori, anni, categorie e motivazioni ufficiali | `swissknife_research` → `latest-luna` (`catalog-default`) | Giudizio |
| Visita interattiva, percorsi, gesti e stati | `swissknife_design_visual` → `gpt-6.1-terra` (`medium`) | Giudizio |
| Analisi individuale delle 21 dimensioni e peculiarità, scheda di giudizio | `swissknife_design_visual` → `gpt-6.1-terra` (`medium`) | Giudizio |
| Inventario e analisi dettagliata di effetti e animazioni | `swissknife_design_visual` → `gpt-6.1-terra` (`medium`) | Script + giudizio |
| Intersezione, varianti, peculiarità e confronto contestuale | `swissknife_design_build` → `gpt-6.1-sol` (`medium`) | Script + giudizio |
| Confronto storico dopo le schede indipendenti | `swissknife_research` → `latest-luna` (`catalog-default`); `swissknife_design_build` → `gpt-6.1-sol` (`medium`) | Giudizio |
| Idea e direzione resa in movimento sulla base estetica e sulla visione del proprietario, con il suo catalogo; più direzioni solo se le chiede | `swissknife_design_direction` → `gpt-6-astra` (`medium`) | Giudizio |
| Giudizio a coppie della direzione, del suo catalogo e della provenienza dei valori, e del percorso, accanto ai riferimenti; secondo sguardo dopo le correzioni | `swissknife_design_judge` → `gpt-6-astra` (`medium`) | Giudizio |
| Aspetto e movimento della pagina intera nella direzione scelta, e le loro correzioni | `swissknife_design_direction` → `gpt-6-astra` (`medium`) | Giudizio |
| Completamento del percorso senza ridisegnare: stati, errori, larghezze e prove | `swissknife_design_build` → `gpt-6.1-sol` (`medium`) | Script + giudizio |
| Decisioni della direzione scelta e controllo del metodo | `swissknife_design_build` → `gpt-6.1-sol` (`medium`) | Script + giudizio |
| Token semantici, tipografia, colore, forme e composizione | `swissknife_design_build` → `gpt-6.1-sol` (`medium`) | Giudizio |
| Componenti, varianti, stati, interazioni e movimento | `swissknife_design_build` → `gpt-6.1-sol` (`medium`) | Giudizio |
| Icone, immagini, illustrazioni, audio, video e 3D pertinenti | `swissknife_design_build` → `gpt-6.1-sol` (`medium`); `swissknife_design_visual` → `gpt-6.1-terra` (`medium`) | Giudizio |
| Testi, microcopy, localizzazione, alfabeti e RTL | `swissknife_design_build` → `gpt-6.1-sol` (`medium`) | Script + giudizio |
| Catalogo vivo e simulazioni di tutti i dispositivi | `swissknife_design_build` → `gpt-6.1-sol` (`medium`) | Giudizio |
| Verifiche tecniche, stati, tutti i dispositivi e tre motori | `swissknife_design_build` → `gpt-6.1-sol` (`medium`) | Script + giudizio |
| Accessibilità, testo grande, movimento ridotto e prestazioni | `swissknife_design_build` → `gpt-6.1-sol` (`medium`); `swissknife_design_visual` → `gpt-6.1-terra` (`medium`) | Script + giudizio |
| Prova del prodotto con Chrome MCP e l'input di ogni dispositivo, revisione visiva di schermate e comportamenti, movimenti misurati | `swissknife_design_visual` → `gpt-6.1-terra` (`medium`) | Script + giudizio |
| Integrazione nel prodotto, consegna e manutenzione | `swissknife_design_build` → `gpt-6.1-sol` (`medium`) | Giudizio |
| Aggiornamento annuale dello storico e riclassificazione | `swissknife_research` → `latest-luna` (`catalog-default`); `swissknife_design_build` → `gpt-6.1-sol` (`medium`) | Script + giudizio |
| Problema complesso irrisolto, con motivazione ed evidenze (solo escalation motivata) | `swissknife_design_review` → `gpt-6-astra` (`medium`) | Giudizio |
