// Le foto da guardare: ogni pagina a ogni misura, schermata per schermata (la foto «pagina intera» rimette il
// carattere a 16 px e nasconde i difetti del testo grande), più un'immagine con le schermate affiancate per pagina e
// misura. Si guardano a grandezza vera, tutte: le miniature servono solo da indice.
// Uso: node scripts/foto.mjs [chromium|firefox|webkit] [filtro] [misure: 1440x900,390x844,… | dispositivi]
import {config, url, filtra, avvia, tocco, pagina, cartella, assesta} from './lib/comune.mjs';
import {DISPOSITIVI} from './dispositivi.mjs';
const c = await config();
const [motore = 'chromium', filtro = '', misureArg = '1440x900,1024x768,820x1180,390x844,360x740,326x326'] = process.argv.slice(2);
const MISURE = misureArg === 'dispositivi' ? DISPOSITIVI.map(d => [d.w, d.h]) : misureArg.split(',').map(x => x.split('x').map(Number));
const out = cartella(c, `foto/${motore}`);
const b = await avvia(motore);
for (const [w, h] of MISURE) {
  const ctx = await b.newContext({viewport: {width: w, height: h}, locale: c.lingua, ...tocco(motore, w < 900)});
  for (const pg of filtra(c.pagine, filtro)) {
    const err = []; const p = pagina(await ctx.newPage(), err);
    await p.goto(url(c, pg), {waitUntil: 'networkidle'}).catch(e => err.push(e.message)); await p.waitForTimeout(pg.attesa ?? c.attesa);
    if (pg.dopo) await pg.dopo(p).catch(e => err.push(e.message));
    await assesta(p);
    // si scorre tutta la pagina perché entri ciò che entra quando si vede, poi si fotografa una schermata alla volta
    const alto = await p.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < alto; y += h / 2) { await p.evaluate(y => scrollTo(0, y), y); await p.waitForTimeout(40); }
    const nomi = [];
    for (let y = 0, i = 1; y < alto && i <= 30; y += h, i++) {
      await p.evaluate(y => scrollTo(0, y), y); await p.waitForTimeout(250);
      const f = `${out}/${pg.nome.replace(/[^\w-]/g, '_')}-${w}x${h}-${String(i).padStart(2, '0')}.png`;
      await p.screenshot({path: f}); nomi.push(f);
    }
    console.log(`${pg.nome} ${w}×${h}: ${nomi.length} schermate${err.length ? ' · ERRORI ' + err.join(' | ') : ''}`);
    await p.close();
  }
  await ctx.close();
}
await b.close();
console.log(`Foto in ${out}. Guardale tutte a grandezza vera: spazi vuoti, blocchi non allineati, pulsanti più alti degli altri, scritte che sembrano pulsanti, testi da rileggere.`);
