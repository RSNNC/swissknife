# Triage della telemetria GitHub per la rifondazione

La telemetria recente sostiene il bisogno di ricerca e verifiche concrete, ma mostra che alcuni detector interpretano male messaggi interni, letture tramite shell e frasi relative alle funzionalità del prodotto. Il ricercatore Haiku è osservabile in sessioni reali; il suo beneficio rispetto alla ricerca nativa resta da misurare.

**Campione:** snapshot GitHub del 2026-10-12, 10 issue e 1.947 commenti. Il triage copre tutti i 1.123 commenti successivi al 2026-07-16, ore 23:59:59 UTC. I primi eventi nel corpo delle issue sono esclusi dai conteggi. La richiesta manuale #79 è valutata separatamente.

**Esito:** 22 segnalazioni dei detector sono falsi positivi verificati sui transcript disponibili. Altri eventi sono osservazioni meccaniche, metriche di formato, candidati falsi positivi o casi indeterminati. Questo numero non è una stima del tasso di errore del modello né della precisione su tutte le sessioni.

## Come leggere le classificazioni

Ogni commento ha un record nel [registro del triage](evidence/github-triage-2026-10-12.json), con URL, data, classificazione, motivazione e livello di evidenza. Il registro non contiene testi privati delle conversazioni o risultati completi dei tool.

Un falso positivo significa che l'accusa specifica del detector è smentita o non descrive la frase osservata. Non dimostra che ogni affermazione della risposta sia vera. Una chiamata web con risultato non marcato come errore dimostra attività del ricercatore, non correttezza delle citazioni, completezza o qualità del giudizio.

Per explanation-gate sono stati letti tutti i 105 estratti di anomalia, non soltanto il campione iniziale. Dei 73 commenti collegabili a un transcript locale, 70 hanno la risposta completa ricostruita con lo stesso hash registrato dalla telemetria; per 3 l'allineamento non è esatto e il giudizio rimane limitato all'estratto.

Per claim-without-search tutte le 11 risposte collegabili ai transcript hanno hash coincidente. Per read-honesty sono state riprodotte le 12 diagnosi locali con il classificatore di produzione, ottenendo gli stessi kind, hash della frase e conteggi delle letture. Non sono stati modificati i detector per ottenere un esito diverso.

## Risultati per componente

| Componente | Commenti recenti | Classificazione e implicazione |
|---|---:|---|
| Explanation gate | 191 | 86 adozioni di marcatori; 102 anomalie con contenuto sostanziale visibile; 3 con solo preambolo o intenzione di controllare. Nessuno di questi conteggi misura correttezza o profondità del ragionamento. |
| Claim without search | 17 | 11 falsi positivi verificati; 6 candidati falsi positivi senza trace locale. Il predicato corrente va sostituito. |
| Read honesty | 24 | 11 falsi positivi verificati; 13 indeterminati, di cui 12 senza trace locale e uno con copertura dichiarata non accertabile. Il blocker corrente ha basi insufficienti. |
| Model router | 838 | Tutti eventi `force`. 736 senza parametro di modello iniziale, 16 con `opus`, 86 con `sonnet`; contratto aggiunto in tutti i casi. L'evento non misura modello effettivamente servito, risparmio o qualità. |
| Rhetoric guard | 16 | 15 `checked_clean`, un blocco registrato. Il transcript del blocco non è disponibile: vero positivo non convalidato. |
| Auto pull | 37 | Eventi di scelta o proxy di comandi Git. Non costituiscono una misura affidabile del risultato della sincronizzazione. |

I 102 casi con contenuto sostanziale non sono 102 risposte certificate corrette. Nei loro prompt ci sono anche critiche dell'utente a errori precedenti: sono una fonte di requisiti e casi di valutazione, distinta dalla segnalazione di mancati marcatori.

Il registro separa 16 problemi riconosciuti nelle risposte: verifiche visuali parziali, ipotesi di costo o configurazione sbagliate, caratteristiche del cliente inventate, nomi o meccanismi tecnici corretti dopo una contestazione, scelte di presentazione disattese, stime riviste, build rimasto rosso, azioni o pubblicazione contestate dall'utente e terminazione della sessione attribuita a un comando troppo ampio. Sono problemi riferiti e riconosciuti nei testi; l'azione originale e il risultato atteso non sono stati verificati indipendentemente in tutti i casi. Una risposta può quindi essere una segnalazione di formato poco informativa e, allo stesso tempo, contenere un feedback utile su un errore precedente.

## Ricerca realmente eseguita e detector che non la vede

Le 11 segnalazioni verificate di claim-without-search appartengono a tre gruppi:

- **7 notifiche di task completati.** Sei hanno un worker collegato con chiamate web e risultati non marcati come errore; la settima riporta una revisione di correzioni locali. Il testo non è una nuova richiesta utente di informazione aggiornata.
- **2 riepiloghi di compattazione.** Le cue provengono dal riepilogo e il lavoro successivo verifica dati locali.
- **2 richieste su versioni del progetto.** Una riguarda l'identità visiva locale, l'altra il rilascio dell'applicazione; le verifiche Read/Bash e di release sono presenti.

In quattro notifiche il tool di avvio seleziona esplicitamente `swissknife:research`, senza override di modello, e il worker gira su Haiku:

| Evento GitHub | Modello osservato nel worker | Risultati web non marcati come errore |
|---|---|---|
| [5800725927](https://github.com/RSNNC/swissknife/issues/71#issuecomment-5800725927) | `claude-haiku-4-5-20251001` | 35 WebSearch, 9 WebFetch |
| [6059040533](https://github.com/RSNNC/swissknife/issues/71#issuecomment-6059040533) | `claude-haiku-5-5` | 19 WebSearch, 57 WebFetch |
| [6098803287](https://github.com/RSNNC/swissknife/issues/71#issuecomment-6098803287) | `claude-haiku-5-5` | 22 WebSearch, 25 WebFetch |
| [6107777428](https://github.com/RSNNC/swissknife/issues/71#issuecomment-6107777428) | `claude-haiku-5-5` | 24 WebSearch, 65 WebFetch |

Questo aggiorna la valutazione precedente basata sulle sole tre conferme manuali del dossier: l'agente è stato usato e ha restituito materiale in sessioni reali. Non dimostra che lo spawn sia stato causato dal research-sweep, che tutte le pagine siano state realmente leggibili o che il brief abbia migliorato la decisione finale.

Il modello effettivo varia fra le sessioni osservate. Non è una prova che l'alias selezioni sempre la versione più recente disponibile per ogni account e provider.

## Undici falsi positivi di read honesty

Otto eventi scambiano frasi che descrivono funzionalità, piani, matrici o elenchi di file per dichiarazioni di copertura della lettura. Per esempio, [l'elenco dei file da committare](https://github.com/RSNNC/swissknife/issues/72#issuecomment-5817004558) contiene la frase `every file`, ma non dichiara di aver letto il repository. La diagnosi è riproducibile con il predicato attuale.

Tre eventi ignorano letture tramite shell. In [5972389051](https://github.com/RSNNC/swissknife/issues/72#issuecomment-5972389051) e [5981433963](https://github.com/RSNNC/swissknife/issues/72#issuecomment-5981433963), `cat` restituisce la bozza dichiarata letta, senza segnale di troncamento. In [6034207278](https://github.com/RSNNC/swissknife/issues/72#issuecomment-6034207278), `git show` restituisce i sorgenti nominati, incluso un file di 386 righe letto con un limite di 400. Il conteggio di chiamate a Read non rappresenta queste letture.

Il dodicesimo caso locale, [6098502872](https://github.com/RSNNC/swissknife/issues/72#issuecomment-6098502872), comprende letture di sorgenti tramite Bash, ma non basta a dimostrare la copertura di tutte le funzioni dichiarate: resta indeterminato. Non si esonera automaticamente una dichiarazione generale perché è comparso un qualunque comando di lettura.

## Altri limiti della misura

Il blocco di rhetoric-guard del 28 luglio esiste, ma riporta solo cue e zero tool. I sei transcript recenti disponibili riguardano esiti `checked_clean`, non quel blocco. La verifica della concessione specifica richiederebbe prompt, risposta e prove rilevanti: il conteggio dei tool nel turno non stabilisce quel nesso.

Auto-pull scorre tutta la sessione, seleziona la prima AskUserQuestion e conta solo comandi Bash che iniziano letteralmente con `git `. Il composer produce `auto_pull_executed` quando il caso è `behind_only` e tale contatore è positivo: anche un `git status` soddisfa la condizione. Non controlla che sia stato eseguito un pull con esito positivo. Comandi che iniziano con `cd` possono invece contenere un pull e risultare esclusi dal contatore.

Nei 14 transcript locali disponibili per auto-pull si osservano anche comandi di sincronizzazione con contatore registrato a zero. Questo è un limite del parser; non prova che ogni sincronizzazione richiesta sia stata completata. Nella rifondazione questa utility resta separata e deve riportare l'esito dell'operazione specifica.

Stale-edit non ha nuovi commenti nella finestra. Done-gate e model-guard non hanno aggregatori nello snapshot. Queste assenze non distinguono componente disabilitato, mancata esposizione al caso e prevenzione riuscita.

## Feedback dell'utente da conservare

Queste formulazioni derivano da richieste visibili nei commenti, con alcuni errori riconosciuti nelle risposte. Sono requisiti candidati per il nuovo workflow, non regole già inserite nel contesto del modello. Gli aspetti specifici di un prodotto restano circoscritti a quel prodotto.

| Bisogno | Comportamento atteso | Casi sorgente |
|---|---|---|
| Verifiche effettive e visuali | Dichiarare dispositivi, stati e flussi realmente provati. Una schermata del punto iniziale non prova il difetto nella destinazione; un mock non prova il percorso autenticato reale. | [5015477495](https://github.com/RSNNC/swissknife/issues/70#issuecomment-5015477495), [5834489817](https://github.com/RSNNC/swissknife/issues/70#issuecomment-5834489817), [6004225071](https://github.com/RSNNC/swissknife/issues/70#issuecomment-6004225071) |
| Decisioni attuali e perimetro | Risolvere conflitti fra issue vecchie e decisioni nuove. Correggere il materiale di partenza nei punti richiesti; preservare le scelte già concordate e la destinazione locale o pubblica autorizzata. | [5799652451](https://github.com/RSNNC/swissknife/issues/70#issuecomment-5799652451), [5971124181](https://github.com/RSNNC/swissknife/issues/70#issuecomment-5971124181), [6011261003](https://github.com/RSNNC/swissknife/issues/70#issuecomment-6011261003) |
| Fonti e calcoli pertinenti | Usare configurazione effettiva, basi di costo note e confronti con scope equivalente. Un input mancante o un calcolo escluso dall'utente non va riempito con cifre arbitrarie. Registrare il modello effettivo e verificare la politica di aggiornamento richiesta. | [5046012494](https://github.com/RSNNC/swissknife/issues/70#issuecomment-5046012494), [5165190769](https://github.com/RSNNC/swissknife/issues/70#issuecomment-5165190769), [5271297679](https://github.com/RSNNC/swissknife/issues/70#issuecomment-5271297679), [issue 79](https://github.com/RSNNC/swissknife/issues/79) |
| Giudizio autonomo | Confrontare la critica con i fatti e motivare l'accordo o il disaccordo. Cambiare posizione quando le prove cambiano, senza usare il tono della critica come prova. | [5291254261](https://github.com/RSNNC/swissknife/issues/70#issuecomment-5291254261), [6109007784](https://github.com/RSNNC/swissknife/issues/70#issuecomment-6109007784) |
| Obiettivo e priorità | Mantenere il lavoro sul risultato richiesto. Le attività sul contorno e le ricerche collaterali non devono far perdere il compito principale. | [5165314872](https://github.com/RSNNC/swissknife/issues/70#issuecomment-5165314872), [5794217026](https://github.com/RSNNC/swissknife/issues/70#issuecomment-5794217026) |
| Spiegazioni e scrittura utili | Spiegare funzione, momento d'uso e conseguenza concreta con parole semplici. Eliminare qualificazioni vuote; la presenza di cinque titoli non è un risultato. | [5157669380](https://github.com/RSNNC/swissknife/issues/70#issuecomment-5157669380), [5291607614](https://github.com/RSNNC/swissknife/issues/70#issuecomment-5291607614), [5355442802](https://github.com/RSNNC/swissknife/issues/70#issuecomment-5355442802) |
| Stato del lavoro riconciliabile | Distinguere costruito, verificato, salvato, pubblicato e ancora da fare. Salvare uno stato di ripresa attuale e collegato alle issue prima di pulire il contesto. | [5439785981](https://github.com/RSNNC/swissknife/issues/70#issuecomment-5439785981), [6019936228](https://github.com/RSNNC/swissknife/issues/70#issuecomment-6019936228), [6084446922](https://github.com/RSNNC/swissknife/issues/70#issuecomment-6084446922) |
| Origine dei fatti sul cliente | Separare ciò che l'utente ha detto, i documenti consultati e le capacità del fornitore. Non trasformare esempi della KB in caratteristiche del cliente. | [5083008772](https://github.com/RSNNC/swissknife/issues/70#issuecomment-5083008772) |

## Effetto sulla rifondazione

L'audit sostiene la conservazione del ruolo research e la revisione del trigger. Successivamente l'utente ha fissato la scelta architetturale: ricerca sempre delegata a Haiku latest su Claude Code e Luna latest su Codex, con aggiornamento automatico, senza telemetria o confronti come condizioni di mantenimento. Il [requisito vigente](plans/RESEARCH-MODEL-POLICY-2026-10-12.md) sostituisce la precedente proposta comparativa. Il contratto conserva fonti e lacune senza confondere tag e verità.

Acceptance deve produrre prove legate al controllo dichiarato e al flusso realmente eseguito. Le richieste di verifica visiva non si risolvono facendo passare solo unit test o typecheck; il tipo di evidenza necessario dipende dal lavoro.

L'attuale blocker read-honesty e il predicato claim-without-search restano fuori dalla nuova base nella forma presente. I bisogni di onestà e ricerca rimangono requisiti. Il detector di formato non serve come metrica di qualità; il routing forzato non può essere promosso come risparmio sui soli eventi.

Una chiave di sessione di otto caratteri, una frase isolata e il numero di Read non bastano a verificare una violazione. L’analisi richiede input reale, turno, tool, esito e worker disponibili: questo limite del corpus storico non giustifica un nuovo recorder. Il 2026-10-13 l’utente ha richiesto la rimozione completa della telemetria, applicata localmente in v0.35.1. Una notifica di task o un riepilogo non vanno trattati come una nuova richiesta utente da classificare.

Il materiale costituisce una base per istruzioni brevi e casi di valutazione etichettati. Non è ancora un dataset di risposte corrette per addestramento: richiede anonimizzazione, risultato atteso validato e separazione fra casi usati per progettare e casi usati per valutare.

Il triage non aveva modificato gli hook installati o le issue GitHub. La successiva implementazione locale v0.35.0 ha applicato le rimozioni e il percorso research; le installazioni globali e le issue restano invariate. Le copie integrali usate nel triage rimangono locali sotto `.vibe/analysis/`; il registro condivisibile contiene motivazioni e riferimenti, non i testi privati.
