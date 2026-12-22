# writer: le fonti, lette per intero

Stato al 22/12/2026 (#20). Ogni numero usato in `SKILL.md`, `references/` e `scripts/` deve stare qui, con la sezione o la
tabella. «Letta» vuol dire testo completo, appendici comprese; i valori che stanno solo nelle figure non sono stati letti.
Le letture del 22/12 le ha fatte il ruolo di ricerca; i numeri usati nella skill sono stati ricontrollati sul testo scaricato.

**Nessuna fonte misura testi in italiano.** Le regole valgono per l'italiano per scelta editoriale, non per misura.

## Usate dalla skill

### Abdulhai et al., arXiv 2603.18161 — v2, 26/08/2026, preprint. Letta il 18/12, sezioni 3-5 rilette il 22/12
- **Disegno.** Esperimento: 100 persone, madrelingua inglesi residenti negli Stati Uniti, un tema («Does money lead to
  happiness?»), gpt-4o-mini; 45 senza modello, 55 con (§3.1). Revisioni: saggi di 86 studenti sulle auto a guida autonoma
  (ArgRewrite-v2), rivisti da persone e da gpt-5-mini, gemini-2.5-flash, claude-haiku.
- **Parole.** Divergenza di Jensen-Shannon dalla prima stesura: persone 0,2-0,3; gpt-5-mini «quasi il triplo»; claude-haiku
  0,476 in media, il modello che distorce meno (§4.4, Fig. 7). È una misura sulle distribuzioni, **non** un conto di
  parole sostituite.
- **Grammatica** (§4.5, Fig. 8). Revisione generale: aggettivi +57-90%, congiunzioni coordinanti +13-90%, pronomi −40-60%;
  gpt-5-mini: nomi +27%, pronomi −61%. Modifiche «minime»: aggettivi +40-87%, pronomi −31-56%. Esperimento: pronomi −50%, nomi +14%,
  aggettivi +33%. Persone: di solito sotto il 5%.
- **Emozioni** (§4.6, Fig. 9; lessico NRC). Parole positive +37-54%, fiducia +17-53%, **ma anche negative +24-38%**:
  linguaggio più emotivo, non solo più positivo. Persone: di solito sotto il 5%.
- **Posizione.** Saggi neutrali +68,9% con uso intenso (§4.3; il testo dà p < 0,036 e p = 0,017 per lo stesso effetto).
- **Argomenti.** Chi usa molto il modello cita più esperti e statistiche; le persone più esperienze (§4.7, Fig. 10,
  classificati da un modello).
- **Direzione comune.** Le revisioni dei tre modelli spostano i saggi nello stesso verso; lo spostamento è massimo quando si
  chiede di completare o espandere, e c'è anche con modifiche minime o solo grammaticali (§4.2, Fig. 5).
- **Uso limitato.** 28 dei 55 con il modello hanno dichiarato di averci generato meno del 40% del testo (12 non l'hanno usato per
  generare). I loro saggi si distribuiscono come quelli del gruppo di controllo e i voti sulla voce sono simili (§3.1, §4.1, §4.2). Il
  gruppo non è assegnato a caso e non c'è un test di equivalenza.
- **Limiti degli autori.** I risultati potrebbero cambiare in altre lingue e paesi (Ethics Statement).

### Chakrabarty, Laban, Wu, arXiv 2409.14509 — v5, 4/3/2025, CHI 2025 (dai metadati arXiv). Letta il 18/12
- **Disegno.** 1.057 paragrafi di tre modelli del 2024, 18 scrittori, 8.035 modifiche. Narrativa e non-fiction creativa, inglese.
- Sette categorie di difetto (Tab. 3). Esposizione superflua: 18% delle modifiche (§5.1).
- Rango medio (Tab. 12): corretto da uno scrittore 1,47; da un modello 1,99; non corretto circa 2,5. Le correzioni mirate
  aiutano, ma restano sotto quelle di una persona. L'abstract dice «eguaglia»: la tabella non lo sostiene.
- La riscrittura usa 25 esempi per categoria (§6.2, App. A.3): la skill non lo fa.

### Russell et al., StoryScope, arXiv 2604.03136 — v6, 10/08/2026, preprint. Letta il 22/12
- **Disegno.** 10.272 racconti umani (Books3) e cinque racconti di modelli per ciascuno. Solo narrativa; lingua non dichiarata.
  Le 304 caratteristiche le annota un modello; persone su 12 racconti.
- Il narratore spiega il tema: 77% contro 52% (§4.1, Tab. 16). Esplicitezza del tema 3,94 contro 3,28 su 5 (Tab. 16).
- Senza trame secondarie: 79% contro 57% (§4.1).
- Allusioni vaghe: 72% contro 50% (§4.1). Riguarda i **rimandi ad altre opere**, non le autorità generiche («gli esperti dicono»).
- **Interessi.** Crediti da Google e da Pangram Labs; un autore è di Google DeepMind. Nessuna dichiarazione.

### Madler, SlopShape, arXiv 2609.15369 — v3, 28/09/2026, preprint. Letta il 22/12
- **Conflitto dichiarato.** L'autore gestisce Sitefire, prodotto commerciale per la visibilità nei motori generativi (§9);
  l'abstract non lo dice.
- **Disegno.** 2.250 articoli di blog aziendali B2B in inglese, anteriori a ChatGPT, contro 11.250 di cinque modelli del 2026.
- I testi dei modelli dichiarano la tesi e annunciano la struttura prima della prima sezione, e chiudono con un riassunto (§6, Tab. 6).
- Il segnale strutturale resta dopo una riscrittura dello stesso modello: 97,0 → 96,1 di macro-F1 (§5.4, Tab. 4).
- **Limiti.** Anno e autore sono confusi: umani fino al 2022, modelli nel 2026 (§9).

### Reinhart et al., PNAS 122(8) e2422455122, 2025 (arXiv 2410.16107 v2). Letta il 22/12; materiale supplementare non letto
- **Disegno.** Inglese, sei generi, sei modelli (GPT-4o, 4o Mini, Llama 3): il modello continua un testo umano.
- GPT-4o: participi presenti 5,3 volte gli umani, nominalizzazioni 2,1 volte (Results). Modelli istruiti: participi da 2 a 5
  volte, nominalizzazioni da 1,5 a 2 (Introduzione).
- «Tapestry», «camaraderie», «intricate» oltre 100 volte la frequenza umana (Results, Tab. 1).
- **Il passivo senza agente è circa la metà** di quello umano in GPT-4o (Introduzione): non è un segno da modello.

### Guo et al., arXiv 2410.15956 — v3, 25/07/2025. Letta il 22/12
- **La sede «ACL 2025» non è verificata** (né arXiv né il testo la indicano): si cita come preprint.
- **Disegno.** Voci di Wikipedia in inglese, francese e cinese; modelli aperti da 7 a 12 miliardi di parametri.
- La sintassi del cinese di Llama 3.1 somiglia più all'inglese umano che al cinese umano; in francese l'effetto è più debole (§4.3).
- **Non studia l'italiano né i calchi lessicali.**

### Sourati et al., Nature Human Behaviour 10, 1925-1942, 2026 (arXiv 2502.11266 v2). Letta il 22/12 nella versione arXiv
- **Disegno.** 1.000 testi Reddit e 1.000 abstract arXiv riscritti da GPT-3.5, Llama 3 70B e Gemini Pro (Studio 1b).
- La varianza della complessità scende di solito, ma **non sempre**: Reddit con Gemini p = 0,145; arXiv con Llama e prompt SG
  sale, p = 0,066 (Tab. 3). Il «21-50% significativo» dell'abstract non vale per ogni cella.

## Lette per le scelte di progetto, non citate dalla skill

| Fonte | Che cosa sostiene | Che cosa non sostiene |
|---|---|---|
| Chakrabarty et al., 2504.07532 v3 (22/12) | Fra più modifiche, la scelta migliore batte la prima stesura: rango 1,58 contro 2,26 (§6.1). Più dettagli di contenuto nel prompt, voto più alto dal modello di giudizio (§7) | Editor separato contro autocorrezione: non confrontato |
| Zhang et al., 2510.01171 v4 (22/12) | Chiedere più risposte con le probabilità aumenta la varietà | Niente su editor, divieti o brief |
| Pagan et al., 2511.04195 v2 (22/12) | Descrivere una persona non rende il testo più umano; esempi di stile e contesto sì (§4.2). Risposte sui social, misurate da un classificatore | Testi lunghi. È **probabilmente** lo «studio di Zurigo» letto via Habr: l'articolo Habr non è stato ritrovato |
| WritingPreferenceBench, 2510.14616 (18/12) | I giudici LLM senza addestramento stanno al 53,9% di accordo con le persone: un modello non decide quale testo è migliore | — |
| Mozo Quesada et al., 2611.01284 v1 (18/12) | Vietare 20 nomi di personaggi sposta la concentrazione su altri (§6.2) | Parole e frasi: ipotesi degli autori (§7.3) |
| Paech et al., Antislop, 2510.15061 v2 (18/12) | Divieti su token e addestramento | Divieti scritti nel prompt: non misurati |
| Inoshita et al., 2603.21228 v1 (18/12) | Un prompt strutturale riduce l'omogeneità su un punteggio | Prova debole: il punteggio misura ciò che il prompt chiede; nessuna verifica umana |

«Editor separato», «niente elenchi di divieti» e «brief specifico» sono quindi **scelte di progetto** con sostegno
indiretto, non risultati di uno studio.

## Non lette per intero
- Reinhart: materiale supplementare. Sourati: testo della rivista (a pagamento), letta la versione arXiv v2.
- Zhang e Chakrabarty 2504: parte delle bibliografie. Le figure di tutte le fonti.
