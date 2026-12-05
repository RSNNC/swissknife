# Swissknife 0.40.1: le schede dalle foto rimisurate contro la visita con i gesti

Promemoria del 2026-10-25. Corregge lo storico di [0.40.0](UPDATE-0.40.0.md); niente cambia fuori dalla skill
`design-system-generator`.

## Il confronto rifatto con i criteri scritti

Le schede dalle foto dal vivo dei 23 siti web del 2026, compilate con i criteri di `storico/scheda-da-foto.md`, contro
le schede della visita fatta per progetto-a. La regola c'era già: un meccanismo si conta dalle foto se la visita l'ha visto
in almeno 5 siti e le foto ne ritrovano almeno il 60%; in più, due letture con gli stessi criteri devono accordarsi
(kappa di Cohen almeno 0,6).

- **Si contano 5 meccanismi**: azione principale ferma (7 su 10), due voci di scrittura (9 su 14), tondo per ciò che
  si tocca (4 su 6), fondo color carta (4 su 6), segno fatto a mano (3 su 5, al limite).
- **Due voci**: con la prima stesura del criterio (due famiglie diverse) le foto ritrovavano 7 su 14, perché la visita
  contava anche la stessa famiglia con un taglio che cambia carattere. Riscritto il criterio su quella definizione: 9 su
  14, kappa 0,93 fra due letture. Tutte e tre le edizioni sono state rilette con il criterio nuovo.
- **Parola gigante**: non si conta dalle foto. Prima stesura (un nome di al massimo tre parole): 2 su 6. Seconda
  (fino a cinque parole, slogan compresi, alta un quinto o larga metà della foto): 3 su 6, con 10 «si» in più, e «si»
  nel 70–83% dei siti dell'archivio contro il 20% della visita, perché al telefono quasi ogni titolo è largo metà
  dello schermo. Resta nel 2026 con i numeri della visita; serve un criterio che separi il cartello del posto da un
  titolo grande.

Dettagli in `storico/calibrazione.json`; prove in `docs/evidence/design-system-generator/storico/calibrazione/`
(`confronto-2026-schede-vivo-criteri.json`, `confronto-2026-schede-vivo-due.json`, `accordo-letture.json`) e nelle
cartelle `schede-due`, `schede-due-bis`, `schede-vivo-criteri`, `schede-vivo-due` di ogni anno.

## Un nome che si confondeva

Le visite in cui il sito si usa davvero (aprire, scorrere, scegliere) si chiamavano «da persona», e si confondevano
con le personas del progetto. Ora si chiamano **visita con i gesti** (campi `visti_nella_visita` e `visita`). Le
personas restano del progetto: le costruisce la fase 2 di `references/metodo.md`.

## La mappa

`storico/MAPPA.md` ha 16 tendenze evergreen. Le due voci di scrittura restano evergreen (44%, 60%, 53%) con il criterio
nuovo; la parola gigante esce dal confronto fra gli anni e resta una tendenza del 2026 vista nella visita.

## Verifiche

`storico-test.mjs` (16), `profili-test.mjs` (23), `storico.mjs controlla` (3 edizioni, 104 tendenze), i due test
dell'instradamento.
