# Swissknife 0.39.0: la skill design-system-generator

> Per la skill design-system-generator, le indicazioni su esempi, profili e repertori sono superate dalla
> [decisione di agnosticità del 7 novembre 2026](DESIGN-SYSTEM-AGNOSTICO.md). Il testo seguente resta storico.

Promemoria del 2026-10-25. Le decisioni e i comandi di [0.38.0](UPDATE-0.38.0.md) restano validi; questa versione
aggiunge una skill e non cambia ricerca, spiegazioni, acceptance o hook.

## Decisioni del proprietario (2026-10-25)

- La copia principale della skill sta in swissknife, perché la usa in ogni progetto: «è qualcosa che userei per
  qualunque progetto e mi piace sia a portata di mano». Le copie nei progetti (`progetto-a/design-system/skills/metodo-progetto-a`,
  la copia modificata da Codex in `progetto-l:/metodo-progetto-a`) non sono più la fonte.
- Si chiama **design-system-generator**, non più `metodo-progetto-a`: «altrimenti ci si confonde».
- Le categorie e le ricorrenze dei vincitori Webby non si fissano come regola, perché ogni anno cambiano: la skill
  tiene uno **storico** delle edizioni e delle tendenze, con che cosa è aggiunto, confermato, aggiornato, cambiato o
  scomparso, per sapere sempre che cosa è evergreen (estetica, interazione, usabilità, colori, raggi, dimensioni,
  forme, sfumature, movimento, tecnologie, persone, parole, impaginazione).

## Che cosa c'è

- Il metodo per arrivare a un design system completo in qualunque progetto: presidi su tre livelli (principio, come
  l'ha risolto progetto-a, verifica), il traguardo (`references/catalogo.md`), strumenti di prova con le scelte del
  progetto dichiarate in configurazione.
- Lo storico (`storico/`): 21 dimensioni fisse, un file per edizione, la mappa generata (`storico/MAPPA.md`), le regole
  del confronto e la procedura da ripetere ogni anno (`storico/LEGGIMI.md`). Parte dall'edizione 2026 (33 categorie, 55
  progetti, 34 meccanismi dalle schede, 15 tendenze misurate, 4 misure). Con una sola edizione niente è ancora
  evergreen.
- `scripts/misura-vincitori.mjs`: misura i vincitori sempre allo stesso modo (forme, colore, materiali, tipografia,
  dimensioni, impaginazione, movimento, tecnologie, icone), così le edizioni si confrontano.

## Come si invoca: ibrido, come la ricerca

Condizione del proprietario per il push: «se, e solo se, abbiamo un modo ibrido deterministico-llm (un po' come
research) di invocare la skill».

- **Parte deterministica**: `plugin/scripts/prompt_signals.py` riconosce, senza chiamare un modello, le richieste che
  toccano interfacce e design in italiano e in inglese (impaginazione, layout, UI, UX, popup, pulsanti, schermate,
  componenti, animazioni, transizioni, icone, design system, «su tutti i device», «più elegante»…). Non scatta sui
  nomi di file (`button.js`), sul testo fra virgolette, sulle negazioni («non toccare l'interfaccia») né sulle
  notifiche interne. Quando scatta, l'hook del prompt aggiunge l'istruzione di caricare la skill: con lo strumento
  Skill su Claude Code (`swissknife:design-system-generator`), leggendo `.agents/skills/design-system-generator/SKILL.md`
  su Codex.
- **Parte del modello**: decide se il lavoro riguarda davvero qualcosa che le persone vedono o toccano, e copre le
  formulazioni che il riconoscitore non conosce grazie alla regola caricata all'avvio della sessione (Claude) e nel
  blocco gestito di `AGENTS.md` (Codex). La descrizione della skill resta anche per la scelta nativa.
- **Prova dal vivo** (25/10/2026): con lo stesso prompt («sistema l'impaginazione di index.html: la colonna a destra mi
  sembra vuota…») Claude Code ha caricato la skill come primo strumento e letto i presidi; Codex, lanciato con
  `tools/swissknife.py codex`, ha scritto «Uso la skill design-system-generator» e ha letto `SKILL.md` e i presidi. Le
  prove automatiche sono in `plugin/tests/prompt-routing-smoke.py` (controprova: spento il riconoscitore, 21 casi
  falliscono).

## Come arriva

- Claude Code: con il plugin la skill c'è in ogni progetto (`swissknife:design-system-generator`) e si carica solo
  quando serve. Con un'installazione da marketplace: `claude plugin update swissknife@swissknife` e riavvio; con il
  launcher (`tools/swissknife.py claude`) il plugin è già quello del checkout.
- Codex: `tools/swissknife.py codex --cwd …` copia la cartella intera in `.agents/skills/design-system-generator/` del
  progetto, con il segno `.managed-by-swissknife`, e la rinnova a ogni avvio. Una copia senza quel segno non viene
  sovrascritta: il launcher si ferma e lo dice.

## Verifiche

- `plugin/tests/research-policy-smoke.py`: la copia per Codex, il segno, nessun `__pycache__`, la copia fatta a mano
  non sovrascritta (controprova: togliendo la copia dal launcher i due test falliscono).
- `node plugin/skills/design-system-generator/scripts/storico-test.mjs`: 13 controprove dello storico.
- `PLAYWRIGHT=… node plugin/skills/design-system-generator/scripts/profili-test.mjs`: 20 controprove degli strumenti,
  compresa la misura dei vincitori su una pagina con valori noti.
