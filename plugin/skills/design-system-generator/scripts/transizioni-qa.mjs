// Una transizione nuova si aggiunge, non sostituisce (presidi, sezione 3). Su ogni pagina si leggono le transizioni di
// ogni elemento; poi si tolgono le regole che danno una transizione di una proprietà sola (per esempio solo «filter»):
// se sotto ricompare una transizione dell'elemento che prima non c'era, una di quelle regole l'aveva cancellata.
// (È successo: «transition: filter» scritta per lo spegnersi aveva tolto al pannello lo scorrimento in su e in giù.)
// Uso: node scripts/transizioni-qa.mjs [chromium|firefox|webkit] [filtro]
import {config, url, filtra, avvia, tocco, pagina, assesta} from './lib/comune.mjs';
const c = await config();
const [motore = 'chromium', filtro = ''] = process.argv.slice(2);
const b = await avvia(motore);
let no = 0, casi = 0;
const leggi = p => p.evaluate(() => [...document.querySelectorAll('body *')].map(el => { const s = getComputedStyle(el); return [el.tagName.toLowerCase() + '.' + (el.getAttribute('class') || '').split(' ')[0], s.transitionProperty, s.transitionDuration]; }));
for (const [w, h] of [[1440, 900], [390, 844]]) for (const pg of filtra(c.pagine, filtro)) {
  const ctx = await b.newContext({viewport: {width: w, height: h}, locale: c.lingua, ...tocco(motore, w < 900)});
  const err = []; const p = pagina(await ctx.newPage(), err); casi++;
  await p.goto(url(c, pg), {waitUntil: 'networkidle'}).catch(e => err.push(e.message)); await p.waitForTimeout(pg.attesa ?? c.attesa);
  if (pg.dopo) await pg.dopo(p).catch(() => {});
  await assesta(p);
  const con = await leggi(p);
  const tolte = await p.evaluate(() => { let n = 0; const via = l => { for (let i = l.length - 1; i >= 0; i--) { const r = l[i]; if (r.cssRules && !r.style) via(r.cssRules); else if (r.style) { const t = r.style.transition || r.style.transitionProperty || ''; if (t && !t.includes(',') && !/^all\b/.test(t)) { (r.parentRule || r.parentStyleSheet).deleteRule(i); n++; } } } }; for (const sh of document.styleSheets) { try { via(sh.cssRules); } catch {} } return n; });
  const senza = await leggi(p);
  const cancellate = senza.map(([n, prop, dur], i) => [n, prop, dur, con[i]]).filter(([, prop, dur, k]) => k && /[1-9]/.test(dur) && prop !== 'all' && !prop.split(', ').every(x => k[1].includes(x))).map(([n, prop, , k]) => `${n}: aveva «${prop}», una regola l'ha sostituita con «${k[1]}»`);
  const righe = [...new Set(cancellate)].slice(0, 8);
  if (righe.length) no++;
  console.log(`${righe.length ? 'NO ' : 'ok '} ${pg.nome} ${w} (regole di una transizione sola tolte per la prova: ${tolte})${righe.length ? '\n  ' + righe.join('\n  ') : ''}`);
  await ctx.close();
}
await b.close();
console.log(no ? `\n${no} casi su ${casi} con transizioni cancellate` : `\n${casi} casi puliti`);
process.exitCode = no ? 1 : 0;
