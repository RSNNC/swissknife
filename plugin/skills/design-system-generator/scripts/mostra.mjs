// Mostra il lavoro sullo schermo di chi guarda: Chromium con la finestra (Wayland), una per il computer e una per il
// telefono, sulla stessa pagina o su pagine diverse. Restano aperte finché non si chiudono (al massimo tre ore).
// Uso: node scripts/mostra.mjs <indirizzo> [indirizzo per il telefono]
//   (senza indirizzo: la prima pagina di metodo.config.mjs). Da lanciare in background.
import {existsSync} from 'node:fs';
import {avvia, config, url} from './lib/comune.mjs';
let [pc, tel] = process.argv.slice(2);
if (!pc) { const c = await config(); pc = url(c, c.pagine[0]); }
tel ||= pc;
const b = await avvia('chromium', {finestra: true});
const pagine = [];
for (const [nome, indirizzo, opz] of [['computer', pc, {viewport: {width: 1440, height: 900}}], ['telefono', tel, {viewport: {width: 390, height: 844}, deviceScaleFactor: 2, isMobile: true, hasTouch: true}]]) {
  const ctx = await b.newContext({...opz, locale: 'it-IT'});
  const p = await ctx.newPage(); pagine.push(p);
  const err = []; p.on('pageerror', e => err.push(e.message)); p.on('console', m => { if (m.type() === 'error') err.push(m.text()); });
  await p.goto(indirizzo, {waitUntil: 'networkidle'}); await p.waitForTimeout(800);
  console.log(nome, indirizzo, err.length ? err : 'nessun errore');
}
let chiuse = 0;
await new Promise(r => { for (const p of pagine) p.on('close', () => { if (++chiuse === pagine.length) r(); }); setTimeout(r, 3 * 3600 * 1000); });
await b.close();
