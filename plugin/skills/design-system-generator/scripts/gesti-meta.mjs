// Niente scatti (presidi, sezione 3): ogni gesto di «gesti» in metodo.config.mjs si misura prima, a un terzo della sua
// durata e dopo. A un terzo la cosa deve essere a metà strada (né ancora ferma né già arrivata), alla fine arrivata;
// con «riduci il movimento» deve arrivare subito. Ogni gesto è un oggetto:
//   {nome, url, telefono?, fai: async p => …, misura: 'selettore', proprieta: 'height' | 'width' | 'top' | 'left' |
//    'opacity' | 'transform' | qualunque proprietà calcolata, durata: ms, prima?: async p => … (prima del gesto)}
// Esempi: la domanda che si apre (height di details), il pannello che sale (height), il segno della scelta che scivola
// (transform), la finestra che esce (opacity del dialog dopo «Annulla»).
// La controprova: rimetti il difetto (una regola che toglie la transizione) e la prova deve dire NO.
// Uso: node scripts/gesti-meta.mjs [chromium|firefox|webkit] [filtro]
import {config, avvia, tocco, pagina} from './lib/comune.mjs';
const c = await config();
const [motore = 'chromium', filtro = ''] = process.argv.slice(2);
const gesti = (c.gesti || []).filter(g => !filtro || g.nome.includes(filtro));
if (!gesti.length) { console.log('Nessun gesto: scrivili in «gesti» di metodo.config.mjs (vedi config.esempio.mjs)'); process.exit(2); }
const b = await avvia(motore);
let no = 0;
const valore = (p, g) => p.evaluate(([sel, prop]) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); if (['height', 'width', 'top', 'left'].includes(prop)) return Math.round(r[prop] * 10) / 10; const v = getComputedStyle(el)[prop]; const n = parseFloat(v); return isNaN(n) || /matrix/.test(v) ? v : n; }, [g.misura, g.proprieta]);
const diverso = (a, b) => typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) > 1.5 || (Math.abs(a - b) > .02 && Math.max(Math.abs(a), Math.abs(b)) <= 1) : String(a) !== String(b);
for (const g of gesti) for (const ridotto of [false, true]) {
  const w = g.telefono ? 390 : 1440, h = g.telefono ? 844 : 900;
  const ctx = await b.newContext({viewport: {width: w, height: h}, locale: c.lingua, reducedMotion: ridotto ? 'reduce' : 'no-preference', ...tocco(motore, g.telefono)});
  const err = []; const p = pagina(await ctx.newPage(), err);
  await p.goto(new URL(g.url, c.base).href, {waitUntil: 'networkidle'}); await p.waitForTimeout(c.attesa);
  if (g.prima) await g.prima(p);
  const v0 = await valore(p, g);
  await g.fai(p); await p.waitForTimeout(Math.max(30, g.durata / 3));
  const vm = await valore(p, g);
  await p.waitForTimeout(g.durata + 400);
  const v1 = await valore(p, g);
  const buono = ridotto ? !diverso(vm, v1) && diverso(v0, v1) : diverso(v0, vm) && diverso(vm, v1) && diverso(v0, v1);
  if (!buono) no++;
  console.log(`${buono ? 'ok ' : 'NO '} ${g.nome}${ridotto ? ' (riduci il movimento: deve arrivare subito)' : ''}: ${v0} → ${vm} → ${v1}${err.length ? ' · ERRORI ' + err.join(' | ') : ''}`);
  await ctx.close();
}
await b.close();
process.exitCode = no ? 1 : 0;
