# Swissknife 0.40.2: il testo gigante, misurato al posto della parola gigante dalle foto

Promemoria del 2026-10-25. Segue [0.40.1](UPDATE-0.40.1.md); niente cambia fuori dalla skill `design-system-generator`.

## Che cosa cambia

La parola gigante non si poteva contare dalle foto: due stesure del criterio non hanno retto (0.40.1). Ora si misura.

- **`misura-vincitori.mjs` (versione 4)** registra il testo breve più grande della pagina, al computer e al telefono
  (`tipografia.grande`): il testo visibile più alto in px, se il suo blocco ha al massimo cinque parole.
- **La tendenza `testo-gigante`** conta i siti con almeno 144 px a 1440 px (un decimo della finestra). La soglia è stata
  fissata prima di guardare i risultati. C'è anche la misura `testo-breve-piu-grande` (la mediana).
- **Il testo gigante non è la parola gigante della visita**: conta un testo gigante qualunque, anche una cifra o una
  lettera decorativa, e non chiede che segni il posto. Nel 2026 la parola gigante della visita con i gesti resta accanto,
  con i suoi numeri.

## Le prove

- **Contro la visita con i gesti**, sugli stessi 23 siti web del 2026 dal vivo: ritrova 4 dei 6 siti della visita, con
  3 «si» in più (7 su 23). Passa la stessa regola delle foto (almeno 5 siti nella visita, almeno il 60% ritrovato).
- **Archivio contro vivo**, sugli stessi 19 siti del 2026: lo stesso «si» o «no» in tutti, l'altezza entro il 15% in 17.
- **Guardato sulle foto** dove il testo registrato era una lettera o una cifra: su GSAP la «A» è la prima lettera di
  «Animate anything», diviso in lettere per animarlo; su Ricola il «2» è l'anno «2023» enorme dietro la sezione delle
  tappe. In tutti e due l'altezza è giusta, ed è l'altezza che decide.

La misura nuova è stata fatta in cartelle a parte (`misure-grande`, `misure-grande-vivo`) e unita alle misure di ogni
edizione con `unisci-grande.py`, solo dove viene dalla stessa copia d'archivio: gli altri numeri pubblicati non cambiano.

## La mappa

`testo-gigante`: 7 siti su 28 nel 2024 (25%), 4 su 20 nel 2025 (20%), 2 su 19 nel 2026 (11%). Il calo sta dentro il
margine di 12 punti, ma con 2 siti il 2026 scende sotto la soglia di presenza (almeno 3 siti): la mappa la mette **in
uscita**. Si legge con cautela: sul sito vivo, contando anche i siti con la copia d'archivio rotta, il 2026 è al 20%
(7 su 35), contro il 10% dei soli siti con la copia sana. La scelta delle copie sposta questa quota di 10 punti.
Restano 16 tendenze evergreen; lo storico ha 107 tendenze.

Dettagli in `storico/scheda-da-foto.md` («Il testo gigante, misurato») e `storico/calibrazione.json`
(`misurati_al_posto_delle_foto`); prove in `docs/evidence/design-system-generator/storico/calibrazione/`
(`gigante-contro-visita-2026.json`, `archivio-contro-vivo-2026.json`).

## Verifiche

`storico-test.mjs` (17), `profili-test.mjs` (23), `storico.mjs controlla` (3 edizioni, 107 tendenze), i due test
dell'instradamento.
