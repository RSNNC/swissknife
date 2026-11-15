// L'esame dell'impaginazione: ogni pagina del progetto a più misure, con il testo ingrandito e con lo zoom, in un motore.
// Cerca in tutta la pagina: la pagina che scorre di lato, testi fuori dallo schermo, tagliati (di lato o sotto), parole
// spezzate a metà, cose che devono stare intere e vanno a capo nel mezzo, testi che escono dalla loro scheda, testi o
// tasti uno sopra l'altro, frasi ridotte a una parola per riga, testi che vanno a capo in contenitori più stretti di
// circa 12 caratteri (STRETTO).
// Una pagina della configurazione può essere uno stato: «dopo» fa il gesto che lo apre (una scheda, un errore, un menu) e
// «inVista» dice che cosa il gesto ha aperto: dev'essere tutto nello schermo e in cima, lì dove il gesto lo lascia
// (FUORI VISTA, COPERTO DOPO IL GESTO, NON APERTO); poi l'esame guarda la pagina in quello stato. Se a una misura lo
// stato non esiste (il menu dove la barra mostra le voci) «dopo» restituisce false e la misura è saltata, scritta.
// Ciò che a una misura il progetto ha deciso di non poter dare si dichiara in «limiti» (lib/comune.mjs): sta a parte
// (LIMITE DICHIARATO) e non conta fra i difetti. L'esame gira con «riduci movimento»: il movimento vero si guarda con
// sequenza.mjs e con le prove del percorso.
// Modi: normale (testo al 100%) · carattere (il carattere del browser al 125, 150, 200%) · zoom (la pagina ingrandita
// al 125, 150, 200%: lo schermo ha meno px CSS) · sistema (il testo del telefono, che la pagina segue con
// <meta name="text-scale" content="scale">: serve Chrome 146+, CFT=percorso di Chrome for Testing) · tutti.
// WebKit non sa cambiare il carattere predefinito: per lui il modo «carattere» prova solo il 100%.
// La foto «pagina intera» di Playwright rimette il carattere a 16 px: le foto sono schermata per schermata.
// Uso (dalla cartella del progetto, con metodo.config.mjs):
//   node scripts/esame-impaginazione.mjs [chromium|firefox|webkit] [normale|carattere|zoom|sistema|tutti] [parte del nome della pagina] [misure 360x760,...]
import {config, url, filtra, riciclabile, tocco, pagina, cartella, esame, fuoriVista, ETICHETTE, etichettaDi, leggiLimiti, separaLimiti, limitiNonUsati, assesta, PERCENTUALI_TESTO, fontiCarattere, vistaZoom} from './lib/comune.mjs';
const c = await config(), LIMITI = leggiLimiti(c);
const [motore = 'chromium', modo = 'tutti', filtro = '', misureArg = ''] = process.argv.slice(2);
const ff = motore === 'firefox', wk = motore === 'webkit';
const out = cartella(c, `esame/${motore}`);
const MISURE = (misureArg || '360x760,820x1180,1440x900').split(',').map(x => x.split('x').map(Number));
const PAGINE = filtra(c.pagine, filtro);
const CASI = [
  ...(modo === 'normale' ? [{tipo: 'carattere', percento: 100, px: 16, nome: 'testo 100%'}] : []),
  ...(modo === 'carattere' || modo === 'tutti' ? (wk ? [100] : [100, ...PERCENTUALI_TESTO]).map(percento => ({tipo: 'carattere', percento, px: fontiCarattere(percento).standard, nome: `testo ${percento}%`})) : []),
  ...(modo === 'zoom' || modo === 'tutti' ? PERCENTUALI_TESTO.map(percento => ({tipo: 'zoom', percento, z: percento / 100, px: 16, nome: `zoom ${percento}%`})) : []),
  ...(modo === 'sistema' ? [1.25, 1.5, 2].map(k => ({tipo: 'sistema', k, px: 16, nome: `sistema ${k * 100}%`})) : []),
];
if (modo === 'sistema' && (ff || wk || !process.env.CFT)) { console.log('Il modo «sistema» vuole Chromium 146+: CFT=percorso di chrome-headless-shell'); process.exit(2); }
if (!PAGINE.length) { console.log('Nessuna pagina: controlla «pagine» in metodo.config.mjs e il filtro'); process.exit(2); }

let difetti = 0, limiti = 0; const conto = {}; const browser = {};
for (const caso of CASI) {
  const chiave = ff ? caso.px : 0;
  browser[chiave] ??= riciclabile(motore, {px: caso.px}, c.riciclo ?? 50);
  for (const [w0, h0] of MISURE) {
    const [w, h] = caso.tipo === 'zoom' ? vistaZoom(w0, h0, caso.percento) : [w0, h0];
    const ctx = await (await browser[chiave].browser()).newContext({viewport: {width: w, height: h}, locale: c.lingua, reducedMotion: 'reduce', ...(ff ? {} : {hasTouch: w0 < 900})});
    const coda = [...PAGINE];
    const lavora = async () => { for (let pg; (pg = coda.shift());) {
      const err = []; const p = pagina(await ctx.newPage(), err); browser[chiave].conta();
      if (!ff && !wk && caso.tipo === 'carattere') { const s = await ctx.newCDPSession(p); await s.send('Page.setFontSizes', {fontSizes: fontiCarattere(caso.percento)}); }
      if (caso.tipo === 'sistema') { const s = await ctx.newCDPSession(p); await s.send('Emulation.setEmulatedOSTextScale', {scale: caso.k}); }
      let assente = false;
      try { await p.goto(url(c, pg), {waitUntil: 'networkidle'}); await p.waitForTimeout(pg.attesa ?? c.attesa); if (pg.dopo) assente = (await pg.dopo(p)) === false; await assesta(p); }
      catch (e) { err.push(e.message.split('\n')[0]); }
      // uno stato che a questa misura non esiste (il menu dove la barra mostra le voci): «dopo» restituisce false
      if (assente && !err.length) { console.log(`${pg.nome} · ${w0}×${h0} · ${caso.nome}: lo stato non c'è a questa misura`); await p.close(); continue; }
      // ciò che il gesto di «dopo» ha aperto si guarda dov'è rimasto, prima dell'esame che scorre la pagina
      const vista = pg.inVista ? await p.evaluate(fuoriVista, pg.inVista).catch(e => ['ERRORE IN VISTA ' + e.message.split('\n')[0]]) : [];
      const r = await p.evaluate(esame, {escludi: c.escludi, zone: c.zone, minimoCaratteri: c.strettoCaratteri, composizione: c.composizione}).catch(e => ({errore: e.message}));
      await p.screenshot({path: `${out}/${pg.nome.replace(/[^\w-]/g, '_')}-${w0}x${h0}-${caso.tipo}${caso.tipo === 'zoom' ? caso.z * 100 : caso.tipo === 'sistema' ? caso.k * 100 : caso.px}.png`}).catch(() => {});
      const tutte = [...err.map(x => 'ERRORE ' + x), ...(r.errore ? ['ERRORE ESAME ' + r.errore] : []), ...(r.lato ? ['SCORRE DI LATO ' + r.lato] : []), ...vista];
      // Chrome arrotonda la scala del sistema a pochi gradini (125% → circa 131%)
      if (caso.tipo === 'sistema') { const rem = await p.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize)); if (Math.abs(rem / (16 * caso.k) - 1) > .1) tutte.push(`NON SEGUE IL TESTO DEL SISTEMA: la radice è ${rem}px invece di circa ${16 * caso.k}px (manca <meta name="text-scale" content="scale">?)`); }
      for (const [k, e] of Object.entries(ETICHETTE)) for (const x of (r[k] || []).slice(0, 5)) tutte.push(`${e} ${x}`);
      // ciò che il progetto ha dichiarato come limite deciso a questa misura sta a parte e non conta fra i difetti
      const {difetti: righe, dichiarati} = separaLimiti(tutte, {pagina: pg.nome, w: w0, h: h0}, LIMITI);
      for (const x of righe) { const e = etichettaDi(x); if (e) conto[e] = (conto[e] || 0) + 1; }
      difetti += righe.length; limiti += dichiarati.length;
      const esito = righe.length ? '\n  ' + [...righe, ...dichiarati].join('\n  ') : dichiarati.length ? `pulito, con ${dichiarati.length === 1 ? 'un limite dichiarato' : dichiarati.length + ' limiti dichiarati'}\n  ${dichiarati.join('\n  ')}` : 'pulito';
      console.log(`${pg.nome} · ${w0}×${h0} · ${caso.nome}${caso.tipo === 'zoom' ? ` (${w}×${h})` : ''}: ${esito}`);
      await p.close();
    } };
    await Promise.all(Array.from({length: Math.max(1, c.lavoratori ?? 4)}, lavora));
    await ctx.close();
    await browser[chiave].fineContesto();
  }
}
for (const b of Object.values(browser)) await b.chiudi();
console.log(`\n${Object.entries(conto).map(([k, v]) => `${k}: ${v}`).join(' · ')}`);
const inutili = limitiNonUsati(LIMITI); for (const x of inutili) console.log(x);
const aParte = limiti ? `; ${limiti === 1 ? 'un limite dichiarato, elencato' : limiti + ' limiti dichiarati, elencati'} a parte e non contat${limiti === 1 ? 'o' : 'i'}` : '';
console.log(difetti ? `${difetti} cose da guardare${aParte} (foto in ${out})` : `Tutto pulito${aParte} (foto in ${out})`);
process.exitCode = difetti ? 1 : 0;
