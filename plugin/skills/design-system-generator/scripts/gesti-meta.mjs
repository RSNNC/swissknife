// Misura lo stato prima, durante e dopo un gesto, anche con movimento ridotto.
// Ogni voce di c.gesti dichiara nome, url, fai, misura (selettore), proprieta e durata misurata oppure tempi (ms).
// verifica({prima, campioni: [{tempo, valore}], ridotto, errori}) ritorna true solo se il contratto del progetto è rispettato.
// Senza verifica i dati sono raccolti ma non si dichiara un esito positivo. Non impone interpolazione o arrivo immediato.
// Uso: node scripts/gesti-meta.mjs [chromium|firefox|webkit] [filtro]
import {config, avvia, tocco, pagina} from './lib/comune.mjs';
const c = await config();
const [motore = 'chromium', filtro = ''] = process.argv.slice(2);
const gesti = (c.gesti || []).filter(g => !filtro || g.nome.includes(filtro));
if (!gesti.length) { console.log('Nessun gesto: scrivili in «gesti» di metodo.config.mjs (vedi config.esempio.mjs)'); process.exit(2); }
const b = await avvia(motore);
let no = 0, nonVerificati = 0;
const valore = (p, g) => p.evaluate(([sel, prop]) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); if (['height', 'width', 'top', 'left'].includes(prop)) return Math.round(r[prop] * 10) / 10; const v = getComputedStyle(el)[prop]; const n = parseFloat(v); return isNaN(n) || /matrix/.test(v) ? v : n; }, [g.misura, g.proprieta]);
for (const g of gesti) for (const ridotto of [false, true]) {
  const w = g.telefono ? 390 : 1440, h = g.telefono ? 844 : 900;
  const ctx = await b.newContext({viewport: {width: w, height: h}, locale: c.lingua, reducedMotion: ridotto ? 'reduce' : 'no-preference', ...tocco(motore, g.telefono)});
  const err = []; const p = pagina(await ctx.newPage(), err);
  await p.goto(new URL(g.url, c.base).href, {waitUntil: 'networkidle'}); await p.waitForTimeout(c.attesa);
  if (g.prima) await g.prima(p);
  const v0 = await valore(p, g);
  const tempi = g.tempi ?? (Number.isFinite(g.durata) && g.durata > 0 ? [g.durata / 3, g.durata + 400] : null);
  if (!Array.isArray(tempi) || !tempi.length || tempi.some((t, i) => !Number.isFinite(t) || t < 0 || (i && t < tempi[i - 1])))
    throw new Error(`${g.nome}: dichiara tempi di campionamento crescenti o durata misurata`);
  await g.fai(p);
  const inizio = Date.now(), campioni = [];
  for (const tempo of tempi) {
    await p.waitForTimeout(Math.max(0, tempo - (Date.now() - inizio)));
    campioni.push({tempo: Date.now() - inizio, valore: await valore(p, g)});
  }
  let esito = null;
  if (typeof g.verifica === 'function') esito = await g.verifica({prima: v0, campioni, ridotto, errori: err});
  if (err.length) esito = false;
  if (esito === false) no++; else if (esito !== true) nonVerificati++;
  console.log(JSON.stringify({nome: g.nome, ridotto, stato: esito === true ? 'passato' : esito === false ? 'fallito' : 'non_verificato',
    prima: v0, campioni, errori: err, ...(esito === null ? {motivo: 'Manca il contratto verifica del progetto'} : {})}));
  await ctx.close();
}
await b.close();
process.exitCode = no ? 1 : nonVerificati ? 2 : 0;
