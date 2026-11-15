// Le pagine del progetto sui quindici dispositivi (dispositivi.mjs), pieghevoli compresi, con il testo al 100%:
// l'esame dell'impaginazione più le cose ferme a metà della loro entrata, gli errori della pagina e una foto ciascuna.
// Una pagina con «dopo» e «inVista» è uno stato: ciò che il gesto apre dev'essere nello schermo e in cima (esame-impaginazione.mjs).
// Ciò che a una misura il progetto ha deciso di non poter dare si dichiara in «limiti» (lib/comune.mjs): sta a parte.
// Con molti stati il giro è lungo: le pagine di un dispositivo girano insieme («lavoratori» nella configurazione, 4 di
// serie) e ogni caso è scritto appena finisce. --continua riprende un giro interrotto o fatto a gruppi: tiene i casi
// già scritti in risultati.json, con la loro ora, e lancia solo quelli mancanti. Vale finché la pagina non è cambiata:
// dopo una modifica si rilancia tutto.
// Uso (dalla cartella del progetto, con metodo.config.mjs):
//   node scripts/dispositivi-qa.mjs [chromium|firefox|webkit] [parte del nome della pagina] [parte del nome del dispositivo] [--continua]
import {config, url, filtra, riciclabile, tocco, pagina, cartella, esame, fuoriVista, fermi, ETICHETTE, leggiLimiti, separaLimiti, limitiNonUsati, assesta} from './lib/comune.mjs';
import {DISPOSITIVI} from './dispositivi.mjs';
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
const c = await config(), LIMITI = leggiLimiti(c);
if (!c.pagine.length) throw new Error('Nessuna pagina configurata: non è una verifica dei dispositivi');
const argomenti = process.argv.slice(2), continua = argomenti.includes('--continua');
const [motore = 'chromium', filtro = '', filtroDisp = ''] = argomenti.filter(a => a !== '--continua');
const out = cartella(c, `dispositivi/${motore}`), file = `${out}/risultati.json`;
// La matrice include anche i casi esclusi dai filtri: mai confondere un campione con la copertura completa.
const risultati = DISPOSITIVI.flatMap(d => c.pagine.map(p => ({dispositivo: d, pagina: p.nome, url: url(c, p),
  stato: 'non_eseguito', motivo: 'Caso non ancora eseguito o escluso dal filtro'})));
const caso = (d, pg) => risultati.find(r => r.dispositivo.nome === d.nome && r.pagina === pg.nome);
let ripresi = 0, piuVecchio = null;
if (continua && existsSync(file)) {
  let prima = null; try { prima = JSON.parse(readFileSync(file, 'utf8')); } catch {}
  for (const v of prima?.motore === motore ? prima.risultati : []) {
    const r = risultati.find(r => r.dispositivo.nome === v.dispositivo?.nome && r.pagina === v.pagina && r.url === v.url);
    if (!r || v.stato === 'non_eseguito') continue;
    Object.assign(r, v, {dispositivo: r.dispositivo, eseguito: v.eseguito || prima.generato}); ripresi++;
    if (!piuVecchio || r.eseguito < piuVecchio) piuVecchio = r.eseguito;
  }
}
const salva = () => writeFileSync(file, JSON.stringify({motore, simulazione: true,
  generato: new Date().toISOString(), completo: risultati.every(r => r.stato !== 'non_eseguito'),
  dispositivi: DISPOSITIVI, risultati}, null, 2));
salva();
const b = riciclabile(motore, {}, c.riciclo ?? 50);
let casi = 0;
for (const d of DISPOSITIVI.filter(x => !filtroDisp || x.nome.toLowerCase().includes(filtroDisp.toLowerCase()))) {
  const coda = filtra(c.pagine, filtro).filter(pg => caso(d, pg).stato === 'non_eseguito');
  if (!coda.length) continue;
  const ctx = await (await b.browser()).newContext({viewport: {width: d.w, height: d.h}, locale: c.lingua, ...tocco(motore, d.w < 900)});
  const lavora = async () => { for (let pg; (pg = coda.shift());) {
    const err = []; const p = pagina(await ctx.newPage(), err); b.conta();
    let assente = false;
    try { await p.goto(url(c, pg), {waitUntil: 'networkidle'}); await p.waitForTimeout(pg.attesa ?? c.attesa); if (pg.dopo) assente = (await pg.dopo(p)) === false; await p.waitForTimeout(300); await assesta(p); }
    catch (e) { err.push(e.message.split('\n')[0]); }
    const eseguito = new Date().toISOString();
    // uno stato che su questo dispositivo non esiste: «dopo» restituisce false; resta scritto, non è un caso provato
    if (assente && !err.length) {
      Object.assign(caso(d, pg), {stato: 'non_applicabile', motivo: 'Lo stato non esiste a questa misura', eseguito});
      salva(); console.log(`--  ${pg.nome} · ${d.nome} ${d.w}×${d.h}: lo stato non c'è a questa misura`); await p.close(); continue;
    }
    const vista = pg.inVista ? await p.evaluate(fuoriVista, pg.inVista).catch(e => ['ERRORE IN VISTA ' + e.message.split('\n')[0]]) : [];
    const r = await p.evaluate(esame, {escludi: c.escludi, zone: c.zone, minimoCaratteri: c.strettoCaratteri, composizione: c.composizione}).catch(e => ({errore: e.message}));
    await p.screenshot({path: `${out}/${pg.nome.replace(/[^\w-]/g, '_')}-${d.w}x${d.h}.png`}).catch(() => {});
    const f = await p.evaluate(fermi).catch(() => []);
    const tutte = [...err.map(x => 'ERRORE ' + x), ...(r.errore ? ['ERRORE ESAME ' + r.errore] : []), ...(r.lato ? ['SCORRE DI LATO ' + r.lato] : []), ...vista,
      ...Object.entries(ETICHETTE).flatMap(([k, e]) => (r[k] || []).slice(0, 5).map(x => `${e} ${x}`)), ...f.map(x => 'FERMO A METÀ ' + x)];
    // ciò che il progetto ha dichiarato come limite deciso a questa misura sta a parte e non conta fra i difetti
    const {difetti: righe, dichiarati} = separaLimiti(tutte, {pagina: pg.nome, w: d.w, h: d.h}, LIMITI);
    Object.assign(caso(d, pg), {stato: righe.length ? 'fallito' : 'passato', motivo: null, problemi: righe, limiti: dichiarati, eseguito});
    salva(); casi++;
    console.log(`${righe.length ? 'NO ' : 'ok '} ${pg.nome} · ${d.nome} ${d.w}×${d.h}${[...righe, ...dichiarati].length ? '\n  ' + [...righe, ...dichiarati].join('\n  ') : ''}`);
    await p.close();
  } };
  await Promise.all(Array.from({length: Math.max(1, c.lavoratori ?? 4)}, lavora));
  await ctx.close();
  await b.fineContesto();
}
await b.chiudi();
for (const x of limitiNonUsati(LIMITI)) console.log(x);
// l'esito è quello di tutta la matrice scritta: i casi di questo giro e, con --continua, quelli ripresi
const provati = risultati.filter(r => r.stato === 'passato' || r.stato === 'fallito'), difetti = provati.reduce((n, r) => n + (r.problemi || []).length, 0);
const limiti = provati.reduce((n, r) => n + (r.limiti || []).length, 0), mancano = risultati.filter(r => r.stato === 'non_eseguito').length;
const note = [ripresi && `${ripresi} casi ripresi dal giro di prima (il più vecchio del ${piuVecchio}): valgono se la pagina non è cambiata`,
  limiti && `${limiti === 1 ? 'un limite dichiarato, elencato' : limiti + ' limiti dichiarati, elencati'} a parte e non contat${limiti === 1 ? 'o' : 'i'}`,
  mancano && `${mancano} casi della matrice non eseguiti (filtro o giro interrotto: --continua li riprende)`].filter(Boolean);
console.log(`\n${difetti ? `${difetti} cose da guardare su ${provati.length} casi` : `${provati.length} casi puliti`} (${casi} in questo giro; foto in ${out}). Sono simulazioni, non telefoni veri.${note.length ? '\n' + note.map(x => '  ' + x).join('\n') : ''}`);
process.exitCode = difetti ? 1 : 0;
