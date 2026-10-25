// Le pagine del progetto sui quindici dispositivi (dispositivi.mjs), pieghevoli compresi, con il testo al 100%:
// l'esame dell'impaginazione più le cose ferme a metà della loro entrata, gli errori della pagina e una foto ciascuna.
// Uso (dalla cartella del progetto, con metodo.config.mjs):
//   node scripts/dispositivi-qa.mjs [chromium|firefox|webkit] [parte del nome della pagina] [parte del nome del dispositivo]
import {config, url, filtra, avvia, tocco, pagina, cartella, esame, fermi, ETICHETTE, assesta} from './lib/comune.mjs';
import {DISPOSITIVI} from './dispositivi.mjs';
const c = await config();
const [motore = 'chromium', filtro = '', filtroDisp = ''] = process.argv.slice(2);
const out = cartella(c, `dispositivi/${motore}`);
const b = await avvia(motore);
let difetti = 0, casi = 0;
for (const d of DISPOSITIVI.filter(x => !filtroDisp || x.nome.toLowerCase().includes(filtroDisp.toLowerCase()))) {
  const ctx = await b.newContext({viewport: {width: d.w, height: d.h}, locale: c.lingua, ...tocco(motore, d.w < 900)});
  for (const pg of filtra(c.pagine, filtro)) {
    const err = []; const p = pagina(await ctx.newPage(), err); casi++;
    try { await p.goto(url(c, pg), {waitUntil: 'networkidle'}); await p.waitForTimeout(pg.attesa ?? c.attesa); if (pg.dopo) await pg.dopo(p); await p.waitForTimeout(300); await assesta(p); }
    catch (e) { err.push(e.message.split('\n')[0]); }
    const r = await p.evaluate(esame, {escludi: c.escludi, zone: c.zone}).catch(e => ({errore: e.message}));
    await p.screenshot({path: `${out}/${pg.nome.replace(/[^\w-]/g, '_')}-${d.w}x${d.h}.png`}).catch(() => {});
    const f = await p.evaluate(fermi).catch(() => []);
    const righe = [...err.map(x => 'ERRORE ' + x), ...(r.errore ? ['ERRORE ESAME ' + r.errore] : []), ...(r.lato ? ['SCORRE DI LATO ' + r.lato] : []),
      ...Object.entries(ETICHETTE).flatMap(([k, e]) => (r[k] || []).slice(0, 5).map(x => `${e} ${x}`)), ...f.map(x => 'FERMO A METÀ ' + x)];
    difetti += righe.length;
    console.log(`${righe.length ? 'NO ' : 'ok '} ${pg.nome} · ${d.nome} ${d.w}×${d.h}${righe.length ? '\n  ' + righe.join('\n  ') : ''}`);
    await p.close();
  }
  await ctx.close();
}
await b.close();
console.log(difetti ? `\n${difetti} cose da guardare su ${casi} casi (foto in ${out}). Sono simulazioni, non telefoni veri.` : `\n${casi} casi puliti (foto in ${out}). Sono simulazioni, non telefoni veri.`);
process.exitCode = difetti ? 1 : 0;
