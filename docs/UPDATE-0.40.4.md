# Swissknife 0.40.4: i riferimenti della skill pubblicati e le prove visibili nel catalogo

Promemoria del 2026-10-31. Segue [0.40.2](UPDATE-0.40.2.md) per la skill `design-system-generator`; niente cambia fuori
dalla skill, salvo una riga di `.gitignore`.

## Che cosa cambia

- **I riferimenti della skill erano fuori da ogni versione pubblicata.** La riga `references/` di `.gitignore`, pensata
  per le copie di studio nella radice, valeva per ogni cartella con quel nome: anche
  `plugin/skills/design-system-generator/references/`. `SKILL.md` rimanda a quei file a ogni passo (metodo, catalogo,
  presidi, prove, riferimenti, scrittura), ma nessuno era nel repository né nel plugin installato. Ora la riga è
  `/references/` (solo la radice) e i nove file entrano nel repository.
- **Le prove si vedono nel catalogo.** Nuova sezione 16 «Le prove» in `references/catalogo.md` (cornici vive dei
  dispositivi, parete dei dispositivi, testo grande, numeri letti dai log, provato e da provare per canale), un punto
  in più nel controllo finale e una regola sul formato: il catalogo si apre anche dal disco (`file://`), dove i moduli
  JavaScript non partono. Il presidio corrispondente è nella sezione 9 di `references/presidi.md`, nato su progetto-l
  (26 e 30 ottobre 2026).
- **WebKit e la CSP.** In WebKit ogni foto di Playwright mette un foglio di stile nella pagina; con una CSP senza
  `'unsafe-inline'` la console lo rifiuta e gli strumenti lo contavano come errore del sito. `pagina()` di
  `lib/comune.mjs` ora scarta quel messaggio solo mentre si fa una foto; `sopra-qa.mjs` avvolge la foto del pezzo con
  `inFoto`.
- **Playwright 1.64 da `require.resolve`.** `playwright()` di `lib/comune.mjs` importava `index.js`, il file CommonJS:
  `chromium`, `firefox` e `webkit` stavano solo in `default`, e `prepara-motori.sh webkit` si fermava con «Cannot read
  properties of undefined (reading 'executablePath')». Ora li prende da `default` quando servono.

## Le prove

- Su una pagina servita con la sola CSP `style-src 'self'`: senza foto zero violazioni nei tre motori; con una foto una
  violazione in WebKit (anche con `caret: 'initial'` e con `animations: 'disabled'`), zero in Chromium e Firefox.
- Controprova della correzione: con la sola CSP e le foto, zero errori segnalati nei tre motori; con uno stile in linea
  vero nella pagina, un errore segnalato in ognuno dei tre.
- `prepara-motori.sh webkit` e `firefox` dalla cartella di un progetto con Playwright 1.64: pronti tutti e due.
- `storico-test.mjs` (17), `profili-test.mjs` (23), i cinque test del plugin in `plugin/tests/`, manifest validi.

## Aggiornare

`claude plugin update swissknife@swissknife` e riavvia Claude.
