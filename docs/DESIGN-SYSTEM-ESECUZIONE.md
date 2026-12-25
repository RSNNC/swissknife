# Esecuzione del design system per host — 8 novembre 2026

Decisione del proprietario: due profili operativi per lo stesso plugin, con strumenti nativi di Codex e
Claude Code. Opus è il massimo previsto per Claude. Questa decisione integra
`DESIGN-SYSTEM-AGNOSTICO.md` e sostituisce la precedente delega indistinta delle attività di analisi del design.
La raccolta generica delle fonti conserva latest Luna/Haiku e l'inventario degli URL.

## Fonte e ruoli

`plugin/skills/design-system-generator/routing.json` associa le 23 attività del ciclo e l'escalation ai ruoli.
Le tabelle `references/esecuzione-codex.md` e `references/esecuzione-claude.md` sono generate dalla stessa fonte.
`scripts/instradamento.py --runtime <codex|claude> --activity <id>` restituisce la delega; il coordinatore usa
gli strumenti nativi per eseguirla. Non è un runner API separato e non avvia automaticamente l'intero ciclo.

| Attività | Codex | Claude Code |
|---|---|---|
| Raccolta fonti e metadati | `swissknife_research`, latest Luna | `swissknife:research`, Haiku |
| Visita, analisi visiva e motion, visual QA | `swissknife_design_visual`, Terra latest | `swissknife:design-visual`, Sonnet |
| Idea, direzioni rese in movimento, aspetto della pagina intera nella direzione scelta e sue correzioni | `swissknife_design_direction`, Astra latest | `swissknife:design-direction`, Opus |
| Giudizio a coppie accanto ai riferimenti e secondo sguardo dopo le correzioni | `swissknife_design_judge`, Astra latest | `swissknife:design-judge`, Opus |
| Sintesi, completamento del percorso, costruzione, codice e controlli | `swissknife_design_build`, Sol latest | `swissknife:design-build`, Sonnet (xhigh) |
| Problema complesso irrisolto e motivato | `swissknife_design_review`, Astra latest | `swissknife:design-review`, Opus |

Aggiornamento del 13 novembre 2026 (decisione del proprietario): i modelli si assegnano per scopo. Il modello più
forte decide l'idea e giudica, perché è poco volume e pesa su tutto; il modello economico con più ragionamento visita
(Sonnet, high) e costruisce (Sonnet, xhigh). Chi giudica non ha reso né costruito ciò che giudica. Fable resta
escluso. In una prova alla cieca il modello più forte con il metodo precedente aveva dato quasi lo stesso risultato
del modello economico: il modello da solo non corregge il metodo.

I ruoli design Codex partono con effort medium. È una configurazione iniziale, non una prova di equivalenza
qualitativa fra modelli o di risparmio: i livelli si confermano con una prova su Codex. La revisione superiore non
è una fase obbligatoria.

## Preparazione e limiti

Claude distribuisce i ruoli in `plugin/agents/`; il tool hook applica il modello della tabella soltanto ai
ruoli di Swissknife, conservando gli altri argomenti e le normali verifiche dei permessi. I tool MCP sono
ereditati dal contesto dell'host; disponibilità e limiti del browser vanno verificati prima di delegare.

Il launcher Codex interroga il catalogo nativo senza avviare un turno, prepara i ruoli disponibili e
`.codex/swissknife-design-routing.json`, e rinnova la skill e le istruzioni gestite. Un modello design mancante o
un effort non supportato rende indisponibile quel ruolo, senza sostituirlo. Una vecchia definizione gestita
non più valida viene rimossa. Ruoli e configurazioni dell'utente non vengono sovrascritti o nascosti.
La ricerca continua a richiedere Luna; la mancanza di quel modello ferma la preparazione come prima.

Con il solo plugin i ruoli nativi li scrive e li aggiorna l'hook di avvio in `~/.codex/agents/`; quelli della
prima installazione valgono dalla sessione successiva. Il modello principale dell'utente resta invariato. Le definizioni
native e gli hook non dimostrano da soli che il coordinatore abbia completato ogni fase: gli esiti devono
conservare ruolo, modello richiesto, metadati effettivamente esposti dall'host, prove e lacune.

## Browser e completezza

Le visite iniziano da Chrome MCP, Chrome DevTools MCP, Claude in Chrome o un browser interattivo equivalente.
Gli script supportano misure, acquisizioni e prove sul prodotto. Una lettura headless/testuale bloccata va
ricontrollata nel browser normale; un blocco persistente resta dichiarato. Login e CAPTCHA richiedono
l'eventuale passaggio manuale previsto dall'host. Non si promette di aggirare i controlli del sito.
Le sessioni browser condivise richiedono turni, non visite concorrenti sulla stessa pagina.

Restano tutte le 21 dimensioni, le peculiarità e il motion dettagliato, con tutte le simulazioni dei 15
dispositivi e tre motori. La scelta di Chrome per i riferimenti non riduce i test del sistema consegnato.

## Fonti tecniche

- [Codex custom agents](https://learn.chatgpt.com/docs/agent-configuration/subagents)
- [Codex configurazione](https://learn.chatgpt.com/docs/config-file/config-reference)
- [Claude subagents](https://code.claude.com/docs/en/sub-agents)
- [Claude hooks](https://code.claude.com/docs/en/hooks)
- [Claude in Chrome](https://code.claude.com/docs/en/chrome)

Le modifiche nel checkout non aggiornano la cache di un plugin installato. Non costituiscono un rilascio
né un benchmark dal vivo dei modelli; le verifiche di configurazione vanno distinte dalle prove di qualità.

## Verifiche di questa revisione

- 51 test automatici passati: 12 routing design, 13 ricerca/preparazione, 8 segnali dei prompt, 9 hook
  portabili e 9 acceptance Stop. I nuovi casi verificano assegnazioni, escalation motivata, modelli mancanti,
  effort non supportati, conservazione delle configurazioni e dei permessi, coerenza di tabelle e ruoli.
- 13 controlli del manifest passati; skill validata con `quick_validate.py` e plugin con il validatore nativo
  Claude Code. Quest'ultimo segnala soltanto l'icona di catalogo assente, preesistente a questa modifica.
- Preparazione in una directory temporanea con Codex CLI 0.164.0 e catalogo nativo: tutti e quattro i ruoli
  disponibili e generati; `config/read` riuscito. Nessun turno di modello avviato da questa verifica.
- Prova indipendente delle istruzioni su un caso sintetico: fetch vuoto, video senza visita, CAPTCHA
  persistente, browser condiviso e Astra indisponibile. Il piano conserva lacune, fonti indirette, turni
  browser, tutti i dispositivi e separazione delle attività. Non è una visita reale dei tre siti.
- Revisione tecnica indipendente senza problemi materiali rilevati. Non verificati in questa revisione
  spawn completi con tutti i modelli, sessioni MCP reali dei ruoli o equivalenza qualitativa/costi.
