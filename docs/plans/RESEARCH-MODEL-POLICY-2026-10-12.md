# Modello della ricerca per runtime

Ogni attività del workflow di ricerca deve essere delegata al modello della famiglia scelta per il runtime. Le nuove release devono essere adottate automaticamente. È una decisione esplicita dell'utente del 2026-10-12, precisata distinguendo Claude Code da Codex.

| Runtime | Modello del ricercatore |
|---|---|
| Claude Code | Haiku latest |
| Codex | Luna latest |

La scelta non è subordinata a benchmark, test, telemetria o confronto con ricerca nativa. Il materiale comparativo preparato prima di questa decisione è stato ritirato. Gli altri componenti della rifondazione mantengono la propria analisi separata.

## Divisione del lavoro

Il ricercatore raccoglie e legge le fonti, riporta i passaggi pertinenti, conserva contraddizioni e dichiara le lacune. Il principale definisce la domanda, valuta le evidenze ricevute e risponde all'utente. Se occorre altra ricerca, la affida nuovamente al ricercatore: Haiku su Claude Code, Luna su Codex.

Il [contratto delle evidenze](RESEARCH-EVIDENCE-CONTRACT.md) descrive il brief da restituire. Le fonti sono parte del risultato della ricerca, non una raccolta di telemetria.

Una richiesta di ricerca deve avviare il ricercatore. L'attuale research-sweep produce soltanto un suggerimento e non soddisfa questo requisito da solo.

## Aggiornamento del modello

`latest` indica una politica di selezione dinamica della famiglia assegnata al runtime, non una stringa API inventata né un identificativo di versione fissato nel codice. L'integrazione deve adottare le nuove release della famiglia senza una modifica manuale del progetto.

In Claude Code, la documentazione corrente indica che l'alias `haiku` segue la versione più recente sull'API Anthropic; altri provider e versioni precedenti della CLI possono risolverlo a release più vecchie. Anche gli override di ambiente e le restrizioni dei modelli possono cambiare la risoluzione. La definizione esistente `model: haiku` è quindi il punto di partenza; l'integrazione deve mantenere aggiornato il meccanismo che risolve l'alias e rispettare la politica latest. [Configurazione dei modelli Claude Code](https://code.claude.com/docs/en/model-config).

Per un collegamento API diretto, la selezione deve essere risolta dinamicamente dal catalogo dei modelli e dalle informazioni di release, senza trattare un ID senza data come alias evergreen. La documentazione della release corrente precisa che il suo ID è fisso e non ha un alias separato. [Catalogo API](https://platform.claude.com/docs/en/api/models/list), [versionamento Haiku](https://platform.claude.com/docs/en/models/haiku-5-5/migration-guide).

Se l'ultima release non è utilizzabile nel provider configurato, l'integrazione deve segnalare l'impedimento anziché sostituirla silenziosamente con una release precedente o un'altra famiglia.

## Luna su Codex

Su Codex la ricerca usa un subagent Luna nativo, senza collegamento ad Anthropic. La documentazione ufficiale OpenAI corrente indica `gpt-6-luna` come modello Luna per Codex. Questo è l'identificativo corrente documentato, non una promessa che quel nome seguirà tutte le generazioni future. [Modelli Codex](https://learn.chatgpt.com/docs/models).

La configurazione del ricercatore deve selezionare esplicitamente Luna; il modello principale resta indipendente. La documentazione prevede il campo `model` per i custom agent e ne descrive la precedenza sulla selezione dello spawn. La risoluzione latest deve mantenere aggiornato quel valore alle nuove release Luna, senza ereditarlo accidentalmente dal principale. [Subagent Codex](https://learn.chatgpt.com/docs/agent-configuration/subagents).

## Stato della rifondazione

La prima implementazione è presente in v0.35.0. `tools/swissknife.py` avvia la CLI corrente: Haiku usa il suo alias nativo; Luna viene selezionata dal catalogo Codex e configurata nel ruolo nativo. La selezione latest è aggiornata a ogni avvio del launcher. Il modello interpreta l'intento di ricerca attraverso la regola del coordinatore; gli hook non effettuano lo spawn da soli. Sono state eseguite verifiche di integrazione, senza benchmark o telemetria come condizioni di mantenimento. Le installazioni globali non sono state aggiornate; per usare il nuovo percorso seguire il README.

Aggiornamento v0.37.0: segnali comuni in italiano/inglese attivano UserPromptSubmit nei due runtime. Le richieste broad/worldwide ricevono istruzioni per filoni e query distinti; ogni worker mantiene Haiku/Luna latest. Una regola breve copre formulazioni fuori dal matcher. Il codice consegna le istruzioni; lo spawn e la pianificazione sono eseguiti dal coordinatore.
