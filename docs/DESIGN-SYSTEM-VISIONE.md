# Design system: visione e priorità, decisione del 13 novembre 2026

Il proprietario ha rimesso per iscritto come deve funzionare `design-system-generator`, dopo aver bocciato a vista
i risultati della 0.45.0 su due progetti reali e le quattro versioni di una prova alla cieca sulla stessa pagina
(tre varianti di metodo e di modello, più la pagina esistente): tutte ferme, nessuna convincente. Questa decisione
si aggiunge a quella del 7 novembre ([agnostico](DESIGN-SYSTEM-AGNOSTICO.md)), che resta valida dove non è
contraddetta qui.

## Come deve funzionare

1. Un modello guarda la tipologia del progetto per cui deve fare il design system e la capisce.
2. In base al progetto sceglie le categorie di vincitori dei Webby da analizzare e ne prende gli indirizzi.
3. Visita i siti e guarda come sono fatti su N caratteristiche: non solo come sono fatti tecnicamente, anche la
   sensazione, l'estetica e l'esperienza d'uso.
4. Decide come costruire prendendo tutte le caratteristiche comuni e ciascuna delle peculiarità. Esempio del
   proprietario: se tutte le app di un genere hanno due colori in comune, si usano anche qui, «perché ci sarà un
   motivo».
5. Su questa base costruisce il design system dell'applicazione, che vale per il sito e per l'interfaccia
   dell'applicativo se esistono entrambi; altrimenti per la superficie per cui la skill è stata lanciata.

## Priorità

- **Niente WCAG.** «Niente wcag perché il risultato deve prediligere l'estetica e la performance per watt.» Prima:
  «wcag aaa deve sparire totalmente dal design system. Non lo voglio più. Ma proprio mai.» WCAG non è un obiettivo,
  una soglia predefinita né una motivazione per escludere o attenuare, a nessun livello, nella skill, nelle regole
  del repository, negli incarichi e nelle revisioni.
- **Performance per watt.** La skill deve produrre la cosa più bella e accattivante possibile, ma funzionale dal
  punto di vista di UX e UI; **poi** lavorare perché ciò che ha costruito, così com'è, giri su qualunque macchina o
  dispositivo, anche il più datato, senza perdere nulla dell'effetto. L'ottimizzazione viene dopo l'idea e non la
  riduce.
- **Vivo.** Tutto ciò che la skill produce è «VIVO, armonioso ma anche pragmatico e mai fine a se stesso». Il
  movimento e la grafica in movimento fanno parte del risultato, non sono un'aggiunta.

## Che cosa supera

- La regola del repository «ogni interfaccia conforme a WCAG AAA» e il «test WCAG AAA» sulle modifiche di
  interfaccia: tolti da `CLAUDE.md`.
- Il minimo di contrasto predefinito di `contrasto-qa.mjs` (7:1 e 4,5:1): lo strumento non ha più una soglia sua.
  Confronta con i minimi che il progetto dichiara; senza, misura, riporta i valori e mostra i più bassi da guardare.
- L'ordine del metodo attuale, in cui i requisiti funzionali e i vincoli vengono prima dell'idea. Nella prova, una
  supposizione mai confermata dal proprietario («nessun movimento imposto») era diventata una regola della direzione
  e aveva escluso quasi tutto il movimento dei riferimenti.

I bisogni che un progetto dichiara per le sue persone restano dati di quel progetto e fanno parte della sua
esperienza d'uso: la skill non li impone e non li toglie.

## Punti aperti, da decidere con il proprietario

- **«Ciascuna delle peculiarità».** Presa alla lettera, la regola del 7 novembre («ogni peculiarità ha una
  destinazione») ha prodotto un collage in un progetto reale. Proposta da confermare: ogni peculiarità si prova resa
  dentro il design e resta se rafforza l'insieme («armonioso e mai fine a se stesso» è il filtro).
- **Studio sul colore.** Idea del proprietario, da decidere: uno studio preliminare salvato nella skill
  (colorimetria, psicometria, psicologia del colore, cromoterapia, fototerapia) da cui ricavare i colori di base,
  lasciando ai vincitori solo tinta, saturazione, luminosità e brillantezza. In alternativa o insieme: i colori
  comuni ai vincitori del genere. Prima la ricerca sulle basi di ciascuna disciplina.
- **Modelli per scopo.** Valutare una ristrutturazione dell'assegnazione dei modelli alle attività, per Claude Code e
  per Codex insieme. Nella prova alla cieca il modello più forte, con il metodo attuale, ha dato un risultato quasi
  uguale a quello del modello assegnato oggi; con un metodo diverso la differenza fra i due c'era, su un solo caso.

## Stato al 13 novembre 2026

Fatto nel checkout, non rilasciato: WCAG tolto da `CLAUDE.md`, da `contrasto-qa.mjs` e dalle sue controprove, da
`references/prove.md`, `references/direzione.md`, `scripts/config.esempio.mjs` e dal progetto inventato
`evals/catalogo-progetto-nuovo`. La versione installata resta la 0.45.0.

Da fare: la revisione del metodo sui cinque passi, preceduta dalla ricerca sullo stato dell'arte; poi la prova su un
progetto reale dalla copia di lavoro, giudicata a vista dal proprietario anche in movimento; il rilascio solo se la
prova convince. Restano nel metodo attuale, e si rivedono con esso, le parti che trattano l'accessibilità come
attività a sé (`routing.json`, `references/presidi.md`, `references/progetto.md` e i riferimenti di esecuzione).
