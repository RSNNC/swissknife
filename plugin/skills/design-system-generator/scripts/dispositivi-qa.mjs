// Le pagine del progetto sui quindici dispositivi (dispositivi.mjs), pieghevoli compresi, con il testo al 100%:
// l'esame dell'impaginazione più le cose ferme a metà della loro entrata, gli errori della pagina e una foto ciascuna.
// Una pagina con «dopo» e «inVista» è uno stato: ciò che il gesto apre dev'essere nello schermo e in cima (esame-impaginazione.mjs).
// Uso (dalla cartella del progetto, con metodo.config.mjs):
//   node scripts/dispositivi-qa.mjs [chromium|firefox|webkit] [parte del nome della pagina] [parte del nome del dispositivo]
import {config, url, filtra, riciclabile, tocco, pagina, cartella, esame, fuoriVista, fermi, ETICHETTE, assesta} from './lib/comune.mjs';
import {DISPOSITIVI} from './dispositivi.mjs';
import {writeFileSync} from 'node:fs';
const c = await config();
if (!c.pagine.length) throw new Error('Nessuna pagina configurata: non è una verifica dei dispositivi');
const [motore = 'chromium', filtro = '', filtroDisp = ''] = process.argv.slice(2);
const out = cartella(c, `dispositivi/${motore}`);
// La matrice include anche i casi esclusi dai filtri: mai confondere un campione con la copertura completa.
const risultati = DISPOSITIVI.flatMap(d => c.pagine.map(p => ({dispositivo: d, pagina: p.nome, url: url(c, p),
  stato: 'non_eseguito', motivo: 'Caso non ancora eseguito o escluso dal filtro'})));
const salva = () => writeFileSync(`${out}/risultati.json`, JSON.stringify({motore, simulazione: true,
  generato: new Date().toISOString(), completo: risultati.every(r => r.stato !== 'non_eseguito'),
  dispositivi: DISPOSITIVI, risultati}, null, 2));
salva();
const b = riciclabile(motore, {}, c.riciclo ?? 50);
let difetti = 0, casi = 0;
for (const d of DISPOSITIVI.filter(x => !filtroDisp || x.nome.toLowerCase().includes(filtroDisp.toLowerCase()))) {
  const ctx = await (await b.browser()).newContext({viewport: {width: d.w, height: d.h}, locale: c.lingua, ...tocco(motore, d.w < 900)});
  for (const pg of filtra(c.pagine, filtro)) {
    const err = []; const p = pagina(await ctx.newPage(), err); casi++; b.conta();
    let assente = false;
    try { await p.goto(url(c, pg), {waitUntil: 'networkidle'}); await p.waitForTimeout(pg.attesa ?? c.attesa); if (pg.dopo) assente = (await pg.dopo(p)) === false; await p.waitForTimeout(300); await assesta(p); }
    catch (e) { err.push(e.message.split('\n')[0]); }
    // uno stato che su questo dispositivo non esiste: «dopo» restituisce false; resta scritto, non è un caso provato
    if (assente && !err.length) {
      Object.assign(risultati.find(r => r.dispositivo.nome === d.nome && r.pagina === pg.nome), {stato: 'non_applicabile', motivo: 'Lo stato non esiste a questa misura'});
      salva(); casi--; console.log(`--  ${pg.nome} · ${d.nome} ${d.w}×${d.h}: lo stato non c'è a questa misura`); await p.close(); continue;
    }
    const vista = pg.inVista ? await p.evaluate(fuoriVista, pg.inVista).catch(e => ['ERRORE IN VISTA ' + e.message.split('\n')[0]]) : [];
    const r = await p.evaluate(esame, {escludi: c.escludi, zone: c.zone, minimoCaratteri: c.strettoCaratteri, composizione: c.composizione}).catch(e => ({errore: e.message}));
    await p.screenshot({path: `${out}/${pg.nome.replace(/[^\w-]/g, '_')}-${d.w}x${d.h}.png`}).catch(() => {});
    const f = await p.evaluate(fermi).catch(() => []);
    const righe = [...err.map(x => 'ERRORE ' + x), ...(r.errore ? ['ERRORE ESAME ' + r.errore] : []), ...(r.lato ? ['SCORRE DI LATO ' + r.lato] : []), ...vista,
      ...Object.entries(ETICHETTE).flatMap(([k, e]) => (r[k] || []).slice(0, 5).map(x => `${e} ${x}`)), ...f.map(x => 'FERMO A METÀ ' + x)];
    difetti += righe.length;
    Object.assign(risultati.find(r => r.dispositivo.nome === d.nome && r.pagina === pg.nome),
      {stato: righe.length ? 'fallito' : 'passato', motivo: null, problemi: righe});
    salva();
    console.log(`${righe.length ? 'NO ' : 'ok '} ${pg.nome} · ${d.nome} ${d.w}×${d.h}${righe.length ? '\n  ' + righe.join('\n  ') : ''}`);
    await p.close();
  }
  await ctx.close();
  await b.fineContesto();
}
await b.chiudi();
console.log(difetti ? `\n${difetti} cose da guardare su ${casi} casi (foto in ${out}). Sono simulazioni, non telefoni veri.` : `\n${casi} casi puliti (foto in ${out}). Sono simulazioni, non telefoni veri.`);
process.exitCode = difetti ? 1 : 0;
