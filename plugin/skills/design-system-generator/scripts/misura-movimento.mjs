// La misura del movimento dei riferimenti (references/riferimenti.md, sezione 4): come si muovono i siti, non solo
// se si muovono. Per ogni sito, al computer (1440×900; con --telefono anche a 390×844 con il tocco), tre gesti sempre
// uguali, e per ognuno che cosa si è mosso, mentre si muoveva:
//   arrivo       la pagina appena aperta (e le finestre dei cookie accettate);
//   scorrimento  sei giri di rotella, uno ogni 1,2 s (al telefono, il dito);
//   passaggio    il mouse sopra i primi 14 comandi in vista (al telefono non c'è: si dice);
// per ogni movimento durata, ritardo, curva, ripetizioni, che cosa cambia e dove (lib/movimento.mjs, dagli eventi del
// browser: le risposte da 100 ms non si perdono); le animazioni GSAP e le opzioni di Lenis; ciò che cambia a ogni
// fotogramma (le librerie impacchettate); le transizioni e animazioni dichiarate; le icone piccole (a linea o piene,
// animate); con «riduci il movimento» acceso, quanto si muove ancora.
// Poi --riepilogo dà, gesto per gesto, la mediana delle mediane dei siti e i quartili, le curve, che cosa si muove, gli
// sfalsamenti, le animazioni continue, i conteggi con movimento ridotto: indicatori descrittivi, non una certificazione
// del rispetto della preferenza né valori da imporre al progetto.
// Ricognizione parziale: la visita con i gesti trova scene e interazioni specifiche del sito.
// Uso: node scripts/misura-movimento.mjs <siti.json: [{"nome": "...", "url": "..."}]> <cartella dei risultati>
//      [--telefono] [--finestra] (per i siti in WebGL che senza finestra non si disegnano) [--paralleli=2] [--rifai]
//      node scripts/misura-movimento.mjs --riepilogo <cartella dei risultati>   (scrive anche riepilogo.json)
import {readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import {avvia, chiudiConsenso} from './lib/comune.mjs';
import {registra, leggi, mediana, quartili, raggruppa} from './lib/movimento.mjs';

const args = process.argv.slice(2);
const pos = args.filter(a => !a.startsWith('--'));

// ---------- Il riepilogo ----------
if (args.includes('--riepilogo')) {
  const cartella = pos[0]; if (!cartella) { console.error('Uso: node misura-movimento.mjs --riepilogo <cartella>'); process.exit(2); }
  const siti = readdirSync(cartella).filter(f => f.endsWith('.json') && f !== 'riepilogo.json').map(f => JSON.parse(readFileSync(join(cartella, f), 'utf8'))).filter(s => s.computer && !s.errore);
  const GESTI = ['arrivo', 'scorrimento', 'passaggio'];
  const finite = v => v.filter(x => x.ripetizioni !== 'infinite' && Number.isFinite(x.durata) && x.durata > 0);
  const PRONTE = /^(ease|ease-in|ease-out|ease-in-out|linear|step-start|step-end)$/;
  const r = {siti: siti.length, misurati: siti.map(s => s.nome), gesti: {}, curve: {}, curvePronte: {}, cosa: {}, sfalsa: {}, continue: 0, aFotogrammi: 0, gsap: {siti: 0, durate: null, curve: {}}, lenis: [], ridotto: {conteggio_minore: [], conteggio_uguale: [], anima_di_piu: []}, librerie: {}};
  for (const g of GESTI) {
    const perSito = siti.map(s => ({nome: s.nome, m: mediana(finite(s.computer[g]?.voci ?? []).map(v => v.durata))})).filter(x => x.m !== null);
    r.gesti[g] = {siti: perSito.length, quartili: quartili(perSito.map(x => x.m)), perSito: Object.fromEntries(perSito.map(x => [x.nome, x.m]))};
  }
  const conta = (o, k) => { o[k] = (o[k] || 0) + 1; };
  for (const s of siti) {
    const c = s.computer, voci = GESTI.flatMap(g => c[g]?.voci ?? []);
    for (const k of new Set(voci.map(v => v.curva).filter(Boolean))) conta(PRONTE.test(k) ? r.curvePronte : r.curve, k);
    for (const k of new Set(voci.flatMap(v => String(v.cosa || '').split(/[\s,]+/)).filter(Boolean))) conta(r.cosa, k);
    const ritardi = [...new Set(voci.map(v => v.ritardo).filter(x => x > 0))]; if (ritardi.length > 2) r.sfalsa[s.nome] = quartili(ritardi);
    if (voci.some(v => v.ripetizioni === 'infinite')) r.continue++;
    if (GESTI.some(g => (c[g]?.fotogrammi ?? []).length)) r.aFotogrammi++;
    const tw = GESTI.flatMap(g => c[g]?.gsap ?? []);
    if (tw.length) { r.gsap.siti++; for (const k of new Set(tw.map(t => t.curva).filter(Boolean))) conta(r.gsap.curve, k); }
    if (c.arrivo?.lenis?.length) r.lenis.push({sito: s.nome, opzioni: c.arrivo.lenis});
    for (const [k, v] of Object.entries(c.arrivo?.librerie ?? {})) if (v === true) conta(r.librerie, k);
    if (c.ridotto) { const {conPreferenza: con, senza} = c.ridotto; (con > senza ? r.ridotto.anima_di_piu : con < senza ? r.ridotto.conteggio_minore : r.ridotto.conteggio_uguale).push(s.nome); }
  }
  const gsapDurate = siti.map(s => mediana(GESTI.flatMap(g => s.computer[g]?.gsap ?? []).map(t => t.durata).filter(Number.isFinite))).filter(x => x !== null);
  r.gsap.durate = quartili(gsapDurate.map(x => x * 1000));
  const ordina = o => Object.fromEntries(Object.entries(o).sort((a, b) => b[1] - a[1]));
  r.curve = ordina(r.curve); r.curvePronte = ordina(r.curvePronte); r.cosa = ordina(r.cosa); r.gsap.curve = ordina(r.gsap.curve); r.librerie = ordina(r.librerie);
  writeFileSync(join(cartella, 'riepilogo.json'), JSON.stringify(r, null, 1));
  const q = x => x ? `${Math.round(x[1])} ms (quartili ${Math.round(x[0])} e ${Math.round(x[2])})` : '—';
  console.log(`# Il movimento di ${siti.length} siti\n\n| Gesto | Siti con movimento | Mediana delle mediane |\n|---|---|---|`);
  for (const g of GESTI) console.log(`| ${g} | ${r.gesti[g].siti} | ${q(r.gesti[g].quartili)} |`);
  const top = (o, n = 6) => Object.entries(o).slice(0, n).map(([k, v]) => `${k} (${v})`).join(', ') || '—';
  console.log(`\n- **Curve** (siti): ${top(r.curve)}; pronte del browser: ${top(r.curvePronte)}`);
  console.log(`- **Che cosa si muove** (siti): ${top(r.cosa, 8)}`);
  console.log(`- **GSAP**: ${r.gsap.siti} siti, durata mediana ${q(r.gsap.durate)}, curve ${top(r.gsap.curve)}`);
  console.log(`- **Animazioni continue**: ${r.continue} siti; **movimento a fotogrammi** (librerie impacchettate): ${r.aFotogrammi}`);
  console.log(`- **Sfalsamenti** (ritardi fra cose che arrivano insieme): ${Object.keys(r.sfalsa).length} siti`);
  console.log(`- **«Riduci il movimento»**: si muove meno in ${r.ridotto.conteggio_minore.length}, uguale in ${r.ridotto.conteggio_uguale.length}, di più in ${r.ridotto.anima_di_piu.length}`);
  console.log(`- **Librerie**: ${top(r.librerie, 10)}`);
  process.exit(0);
}

// ---------- La misura ----------
const [elenco, fuori] = pos;
if (!elenco || !fuori) { console.error('Uso: node misura-movimento.mjs <siti.json> <cartella dei risultati> [--telefono] [--finestra] [--paralleli=2] [--rifai]\n     node misura-movimento.mjs --riepilogo <cartella>'); process.exit(2); }
const finestra = args.includes('--finestra'), telefono = args.includes('--telefono');
const paralleli = +(args.find(a => a.startsWith('--paralleli='))?.split('=')[1] || 2);
const siti = JSON.parse(readFileSync(elenco, 'utf8'));
mkdirSync(fuori, {recursive: true});
const b = await avvia('chromium', {finestra, args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--disable-blink-features=AutomationControlled']});
const UA_TELEFONO = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

// Le transizioni e le animazioni dichiarate sugli elementi (anche quelle che non partono durante la visita), le regole
// per «riduci il movimento» e le icone piccole
const dichiarate = () => {
  const tr = {}, an = {}; let n = 0;
  for (const el of document.querySelectorAll('body *')) { if (++n > 6000) break; const cs = getComputedStyle(el);
    if (cs.transitionDuration && cs.transitionDuration !== '0s') { const k = `${cs.transitionProperty}|${cs.transitionDuration}|${cs.transitionTimingFunction}`; tr[k] = (tr[k] || 0) + 1; }
    if (cs.animationName && cs.animationName !== 'none') { const k = `${cs.animationName}|${cs.animationDuration}|${cs.animationTimingFunction}|${cs.animationIterationCount}`; an[k] = (an[k] || 0) + 1; } }
  let regoleRidotto = 0, fogli = 0, chiusi = 0; for (const s of document.styleSheets) { try { const t = [...s.cssRules].map(x => x.cssText).join('\n'); fogli++; regoleRidotto += (t.match(/prefers-reduced-motion/g) || []).length; } catch { chiusi++; } }
  const svgs = [...document.querySelectorAll('svg')].filter(s => { const q = s.getBoundingClientRect(); return q.width > 0 && q.width <= 48 && q.height <= 48; });
  const tratti = svgs.map(s => { const el = s.querySelector('path,circle,rect,line,polyline'); if (!el) return null; const cs = getComputedStyle(el); return {linea: cs.stroke !== 'none' && cs.strokeWidth !== '0px', piena: cs.fill !== 'none' && !/rgba\(0, 0, 0, 0\)/.test(cs.fill)}; }).filter(Boolean);
  return {transizioni: tr, animazioni: an, regoleRidotto, fogli, fogliChiusi: chiusi,
    icone: {piccole: svgs.length, aLinea: tratti.filter(t => t.linea && !t.piena).length, piene: tratti.filter(t => t.piena && !t.linea).length,
      animate: svgs.filter(s => s.querySelector('animate,animateTransform') || s.getAnimations?.({subtree: true}).length).length}};
};
const comandiInVista = () => [...document.querySelectorAll('a[href],button,[role=button],summary')].map(e => e.getBoundingClientRect())
  .filter(q => q.width > 8 && q.height > 8 && q.top > 0 && q.bottom < innerHeight && q.left > 0 && q.right < innerWidth).slice(0, 14).map(q => [q.left + q.width / 2, q.top + q.height / 2]);
const riduci = r => r && {...r, gruppi: raggruppa(r.voci, 25)};

async function visita(sito, tel) {
  const viewport = tel ? {width: 390, height: 844} : {width: 1440, height: 900};
  const opz = {viewport, locale: 'en-US', ...(tel ? {isMobile: true, hasTouch: true, deviceScaleFactor: 2, userAgent: UA_TELEFONO} : {})};
  const ctx = await b.newContext(opz); await ctx.addInitScript(registra);
  const p = await ctx.newPage();
  try {
    await p.goto(sito.url, {waitUntil: 'load', timeout: 60000}).catch(() => {});
    await p.waitForTimeout(sito.attesa ?? 7000);
    const consenso = await chiudiConsenso(p);
    const arrivo = riduci(await p.evaluate(leggi, true));
    await p.evaluate(() => { window.__movimento.gesto = 'scorrimento'; });
    for (let i = 0; i < 6; i++) {
      if (tel) { const c = await ctx.newCDPSession(p); const [x, y] = [viewport.width / 2, viewport.height * .75];
        await c.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [{x, y}]});
        for (let k = 1; k <= 12; k++) { await c.send('Input.dispatchTouchEvent', {type: 'touchMove', touchPoints: [{x, y: y - viewport.height * .5 * k / 12}]}); await p.waitForTimeout(16); }
        await c.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []}); }
      else { await p.mouse.move(viewport.width / 2, viewport.height / 2); await p.mouse.wheel(0, 700); }
      await p.waitForTimeout(1200);
    }
    const scorrimento = riduci(await p.evaluate(leggi, true));
    await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(1500); await p.evaluate(leggi, true);
    let passaggio = null;
    if (!tel) {
      await p.evaluate(() => { window.__movimento.gesto = 'passaggio'; });
      for (const [x, y] of await p.evaluate(comandiInVista)) { await p.mouse.move(x, y, {steps: 4}); await p.waitForTimeout(250); }
      passaggio = riduci(await p.evaluate(leggi, true));
    }
    const dich = await p.evaluate(dichiarate);
    const senza = (arrivo?.voci.length ?? 0);
    return {arrivo, scorrimento, passaggio, dichiarate: dich, consenso, conMovimento: senza, pagina: p.url()};
  } finally { await ctx.close(); }
}
async function ridotto(sito) {
  const ctx = await b.newContext({viewport: {width: 1440, height: 900}, reducedMotion: 'reduce'}); await ctx.addInitScript(registra);
  const p = await ctx.newPage();
  try { await p.goto(sito.url, {waitUntil: 'load', timeout: 60000}).catch(() => {}); await p.waitForTimeout(sito.attesa ?? 7000); await chiudiConsenso(p); return riduci(await p.evaluate(leggi, true)); }
  finally { await ctx.close(); }
}

const coda = [...siti];
await Promise.all(Array.from({length: paralleli}, async () => {
  while (coda.length) {
    const s = coda.shift(); const file = join(fuori, `${s.nome}.json`);
    if (existsSync(file) && !args.includes('--rifai')) { console.log(`${s.nome}: già misurato (--rifai per rifarlo)`); continue; }
    const r = {nome: s.nome, url: s.url, categoria: s.categoria ?? null, premio: s.premio ?? null, misurato: new Date().toISOString(), strumento: 'misura-movimento.mjs 2', finestra};
    try {
      r.computer = await visita(s, false);
      const rid = await ridotto(s);
      r.computer.ridotto = {conPreferenza: rid?.voci.length ?? 0, senza: r.computer.conMovimento, misure: rid, limite: 'Solo arrivo: confrontare valori, effetto visivo e tutti i gesti; il conteggio non certifica la preferenza'};
      if (telefono) r.telefono = await visita(s, true);
    } catch (e) { r.errore = String(e).split('\n')[0].slice(0, 200); }
    writeFileSync(file, JSON.stringify(r, null, 1));
    const c = r.computer;
    console.log(`${s.nome}: ${r.errore ? 'ERRORE ' + r.errore : `arrivo ${c.arrivo?.voci.length ?? 0}, scorrimento ${c.scorrimento?.voci.length ?? 0}, passaggio ${c.passaggio?.voci.length ?? 0}, GSAP ${(c.arrivo?.gsap.length ?? 0) + (c.scorrimento?.gsap.length ?? 0)}, a fotogrammi ${c.scorrimento?.fotogrammi.length ?? 0}; con «riduci» ${c.ridotto.conPreferenza} contro ${c.ridotto.senza}`}`);
  }
}));
await b.close();
