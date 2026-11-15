// Ciò che il proprietario ha scelto è il termine di confronto di ogni passo successivo (references/direzione.md §6): chi
// continua il lavoro confronta con la scelta, non con la copia del passo prima, che può avere già il difetto. Questo
// strumento apre la stessa schermata nella direzione scelta e nella pagina di adesso e dice che cosa è cambiato: ogni
// testo, comando, immagine e scatola con posizione, misura, carattere e colori, e la quota di pixel diversi.
// Uso: node scripts/confronta-scelta.mjs <scelta: indirizzo | cartella> <adesso: indirizzo | cartella> <cartella di uscita>
//   --misure 1440x900,390x844   le misure della finestra
//   --attesa 2000               i millisecondi dopo il caricamento prima di guardare (l'arrivo dev'essere finito)
//   --ridotto                   con «riduci movimento»: la pagina salta allo stato finale
//   --y 0                       quanto scorrere prima di guardare (0: il primo schermo)
//   --tolleranza 1              i pixel sotto cui uno spostamento non conta
//   --ammesse ammesse.json      le differenze volute: [{"chi": "parte del nome", "perche": "…"}]; restano scritte, non contano
//   --pagina index.html         la pagina da aprire quando si passa una cartella
// Uscita 0: uguale, o solo differenze ammesse; 1: differenze; 2: uso sbagliato o pagina che non si apre.
// In <uscita>: scelta-<misura>.png, adesso-<misura>.png, differenze-<misura>.png (in rosso i pixel diversi) e
// confronto.json. Ciò che si muove di continuo non si confronta e viene elencato. La quota di pixel è un'indicazione:
// non ha una soglia, perché un'animazione continua la muove anche fra due foto della stessa pagina.
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

// ---------- nella pagina: che cosa c'è nello schermo ----------
const RACCOGLI = () => {
  const vis = el => { for (let e = el; e && e !== document.documentElement; e = e.parentElement) { const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) < .05) return false; } return !el.closest('[hidden], [inert], dialog:not([open])'); };
  const alfa = c => { if (c === 'transparent') return 0; const m = c.match(/\/\s*([\d.]+)(%?)\s*\)$/); if (m) return +m[1] / (m[2] ? 100 : 1); const p = c.match(/^rgba\(([^)]+)\)$/); return p ? +p[1].split(',')[3] : 1; };
  const tondo = x => Math.round(x * 2) / 2, corto = t => t.trim().replace(/\s+/g, ' ').slice(0, 48);
  const voci = [], conta = new Map();
  const nome = base => { const n = (conta.get(base) || 0) + 1; conta.set(base, n); return n > 1 ? `${base} #${n}` : base; };
  for (const el of document.querySelectorAll('body *')) {
    if (el.closest('script, style, noscript, [data-qa-salta]') || !vis(el)) continue;
    const q = el.getBoundingClientRect(); if (q.width < 2 || q.height < 2 || q.bottom <= 0 || q.top >= innerHeight || q.right <= 0 || q.left >= innerWidth) continue;
    const s = getComputedStyle(el), tag = el.tagName.toLowerCase();
    const testoSuo = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join(' ').trim();
    const immagine = /^(img|svg|canvas|video|picture)$/.test(tag) && !el.closest('svg svg');
    const scatola = !immagine && (alfa(s.backgroundColor) > .05 || s.backgroundImage !== 'none' || parseFloat(s.borderTopWidth) + parseFloat(s.borderLeftWidth) > 0) && q.width >= 24 && q.height >= 24;
    if (!testoSuo && !immagine && !scatola) continue;
    if (el.closest('svg') && tag !== 'svg') continue;
    const classi = el.classList.length ? '.' + [...el.classList].slice(0, 2).join('.') : '';
    const base = testoSuo ? `${tag} «${corto(testoSuo)}»` : `${tag}${el.id ? '#' + el.id : classi}`;
    voci.push({chi: nome(base), tipo: testoSuo ? 'testo' : immagine ? 'immagine' : 'scatola', x: tondo(q.left), y: tondo(q.top), w: tondo(q.width), h: tondo(q.height),
      ...(testoSuo ? {carattere: `${s.fontFamily.split(',')[0].replace(/["']/g, '').trim()} ${s.fontWeight} ${parseFloat(s.fontSize)}px`, colore: s.color} : {}),
      ...(scatola || /^(a|button|input|select|textarea)$/.test(tag) ? {fondo: s.backgroundColor, raggio: s.borderTopLeftRadius} : {})});
  }
  return voci;
};

// ---------- confrontare due raccolte (senza browser) ----------
// ferme: i nomi di ciò che in una delle due pagine si muove fra due sguardi a distanza di 300 ms
export function confronta(scelta, adesso, {tolleranza = 1, inMovimento = [], ammesse = []} = {}) {
  const mosse = new Set(inMovimento), prima = new Map(scelta.map(v => [v.chi, v])), dopo = new Map(adesso.map(v => [v.chi, v])), diff = [];
  const d = (a, b) => Math.round((b - a) * 2) / 2, segno = n => (n > 0 ? '+' : '') + String(n).replace('.', ',');
  for (const [chi, a] of prima) {
    if (mosse.has(chi)) continue;
    const b = dopo.get(chi);
    if (!b) { diff.push({chi, che: 'MANCA', dettaglio: `era a ${a.x},${a.y}, ${a.w}×${a.h}`}); continue; }
    const dx = d(a.x, b.x), dy = d(a.y, b.y), dw = d(a.w, b.w), dh = d(a.h, b.h);
    if (Math.abs(dx) > tolleranza || Math.abs(dy) > tolleranza) diff.push({chi, che: 'SPOSTATO', dettaglio: `${Math.abs(dx) > tolleranza ? `x ${a.x}→${b.x} (${segno(dx)})` : ''}${Math.abs(dx) > tolleranza && Math.abs(dy) > tolleranza ? ', ' : ''}${Math.abs(dy) > tolleranza ? `y ${a.y}→${b.y} (${segno(dy)})` : ''}`});
    if (Math.abs(dw) > tolleranza || Math.abs(dh) > tolleranza) diff.push({chi, che: 'MISURA', dettaglio: `${a.w}×${a.h} → ${b.w}×${b.h}`});
    for (const [k, etichetta] of [['carattere', 'CARATTERE'], ['colore', 'COLORE'], ['fondo', 'FONDO'], ['raggio', 'ANGOLI']]) if (a[k] !== undefined && b[k] !== undefined && a[k] !== b[k]) diff.push({chi, che: etichetta, dettaglio: `${a[k]} → ${b[k]}`});
  }
  for (const [chi, b] of dopo) if (!prima.has(chi) && !mosse.has(chi)) diff.push({chi, che: 'IN PIÙ', dettaglio: `a ${b.x},${b.y}, ${b.w}×${b.h}`});
  for (const x of diff) { const a = ammesse.find(m => m?.chi && x.chi.includes(m.chi)); if (a) x.ammessa = a.perche || 'differenza voluta'; }
  return diff;
}

// ---------- lo strumento ----------
const principale = process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (principale) {
  const BANDIERE = ['ridotto'], opz = {}, posizionali = [];
  for (let i = 2; i < process.argv.length; i++) { const x = process.argv[i]; if (!x.startsWith('--')) { posizionali.push(x); continue; } const k = x.slice(2); opz[k] = BANDIERE.includes(k) ? true : process.argv[++i]; }
  const [argScelta, argAdesso, uscitaArg] = posizionali;
  const MISURE = (opz.misure || '1440x900,390x844').split(',').map(x => x.split('x').map(Number));
  const attesa = +(opz.attesa ?? 2000), y = +(opz.y ?? 0), tolleranza = +(opz.tolleranza ?? 1);
  if (!argScelta || !argAdesso || !uscitaArg || MISURE.some(m => m.length !== 2 || m.some(n => !(n > 0))) || !(attesa >= 0 && y >= 0 && tolleranza >= 0)) {
    console.error('Uso: node scripts/confronta-scelta.mjs <scelta: indirizzo | cartella> <adesso: indirizzo | cartella> <uscita> [--misure 1440x900,390x844] [--attesa 2000] [--ridotto] [--y 0] [--tolleranza 1] [--ammesse file.json]'); process.exit(2);
  }
  let ammesse = [];
  if (opz.ammesse) { try { ammesse = JSON.parse(readFileSync(opz.ammesse, 'utf8')); if (!Array.isArray(ammesse)) throw new Error('serve un elenco'); } catch (e) { console.error(`--ammesse: ${e.message}`); process.exit(2); } }
  const {avvia} = await import('./lib/comune.mjs'), {origine} = await import('./lib/servi.mjs');
  const uscita = resolve(uscitaArg); mkdirSync(uscita, {recursive: true});
  const lati = [];
  try { for (const [nome, arg] of [['scelta', argScelta], ['adesso', argAdesso]]) lati.push({nome, ...(await origine(arg, opz.pagina || 'index.html'))}); }
  catch (e) { console.error(e.message); for (const l of lati) l.server?.close(); process.exit(2); }
  const b = await avvia('chromium'), sleep = ms => new Promise(r => setTimeout(r, ms)), virgola = n => String(n).replace('.', ',');
  const esiti = []; let diverse = 0, rotte = 0;
  for (const [w, h] of MISURE) {
    const misura = `${w}x${h}`, raccolte = {}, mosse = new Set(), errori = [];
    for (const l of lati) {
      const ctx = await b.newContext({viewport: {width: w, height: h}, deviceScaleFactor: 1, locale: 'it-IT', ...(opz.ridotto ? {reducedMotion: 'reduce'} : {}), ...(w < 700 ? {hasTouch: true, isMobile: true} : {})});
      const p = await ctx.newPage(); p.on('pageerror', e => errori.push(`${l.nome}: ${String(e).split('\n')[0]}`));
      try {
        await p.goto(l.indirizzo, {waitUntil: 'load'}); await p.evaluate(() => document.fonts.ready); await sleep(attesa);
        if (y) { await p.evaluate(v => scrollTo({top: v, behavior: 'instant'}), y); await sleep(400); }
        const uno = await p.evaluate(RACCOGLI); await sleep(300); const due = await p.evaluate(RACCOGLI);
        const poi = new Map(due.map(v => [v.chi, v]));
        for (const v of uno) { const z = poi.get(v.chi); if (!z || Math.abs(z.x - v.x) > .5 || Math.abs(z.y - v.y) > .5 || Math.abs(z.w - v.w) > .5 || Math.abs(z.h - v.h) > .5) mosse.add(v.chi); }
        raccolte[l.nome] = due;
        await p.screenshot({path: join(uscita, `${l.nome}-${misura}.png`), animations: 'allow'});
      } catch (e) { errori.push(`${l.nome}: ${e.message.split('\n')[0]}`); }
      await ctx.close();
    }
    if (!raccolte.scelta || !raccolte.adesso) { rotte++; console.log(`CONFRONTO ${w}×${h}: non riuscito`); for (const e of errori) console.log(`  ERRORE ${e}`); esiti.push({misura, errori}); continue; }
    const diff = confronta(raccolte.scelta, raccolte.adesso, {tolleranza, inMovimento: [...mosse], ammesse});
    // i pixel diversi: le due foto in una pagina, confrontate punto per punto; in rosso sulla foto di adesso
    const dati = lato => `data:image/png;base64,${readFileSync(join(uscita, `${lato}-${misura}.png`)).toString('base64')}`;
    const pg = await b.newPage(); let pixel = null;
    try {
      // le foto entrano come dati: lette da file «sporcano» la tela e il browser non lascia leggerne i pixel
      await pg.setContent(`<!doctype html><meta charset="utf-8"><img id="a" src="${dati('scelta')}"><img id="b" src="${dati('adesso')}">`, {waitUntil: 'load'});
      await pg.evaluate(() => Promise.all([...document.images].map(i => i.decode())));
      const r = await pg.evaluate(() => {
        const [a, c] = ['a', 'b'].map(id => { const i = document.getElementById(id), t = document.createElement('canvas'); t.width = i.naturalWidth; t.height = i.naturalHeight; const x = t.getContext('2d'); x.drawImage(i, 0, 0); return {t, x, d: x.getImageData(0, 0, t.width, t.height)}; });
        if (a.t.width !== c.t.width || a.t.height !== c.t.height) return null;
        let diversi = 0; const o = c.d.data, v = a.d.data;
        for (let i = 0; i < o.length; i += 4) if (Math.abs(o[i] - v[i]) + Math.abs(o[i + 1] - v[i + 1]) + Math.abs(o[i + 2] - v[i + 2]) > 48) { diversi++; o[i] = 255; o[i + 1] = 0; o[i + 2] = 60; } else { o[i] = o[i] * .35 + 160; o[i + 1] = o[i + 1] * .35 + 160; o[i + 2] = o[i + 2] * .35 + 160; }
        c.x.putImageData(c.d, 0, 0);
        return {quota: diversi / (o.length / 4), png: c.t.toDataURL('image/png')};
      });
      if (r) { pixel = +(r.quota * 100).toFixed(2); writeFileSync(join(uscita, `differenze-${misura}.png`), Buffer.from(r.png.split(',')[1], 'base64')); }
    } catch (e) { errori.push(`pixel: ${e.message.split('\n')[0]}`); }
    await pg.close();
    const vere = diff.filter(x => !x.ammessa), volute = diff.filter(x => x.ammessa);
    if (vere.length) diverse++;
    console.log(`CONFRONTO ${w}×${h}${y ? ` a ${y} px` : ''}: ${vere.length ? `${vere.length} differenze` : volute.length ? 'solo differenze ammesse' : 'uguale'} su ${raccolte.scelta.length} cose nello schermo · pixel diversi ${pixel === null ? 'non misurati' : virgola(pixel) + '%'}`);
    // tante cose spostate della stessa quantità sono uno spostamento solo (un blocco sceso di 14 px): una riga, non quaranta
    const gruppi = new Map(); for (const x of vere) if (x.che === 'SPOSTATO') { const k = x.dettaglio.replace(/[\d.,]+→[\d.,]+ /g, ''); gruppi.set(k, [...(gruppi.get(k) || []), x]); }
    const insieme = new Set();
    for (const [k, g] of gruppi) if (g.length >= 4) { for (const x of g) insieme.add(x); console.log(`  SPOSTATE ${g.length} cose della stessa quantità, ${k.replace(/[()]/g, '')} px: ${g.slice(0, 3).map(x => x.chi).join(' · ')}${g.length > 3 ? ' …' : ''}`); }
    for (const x of vere) if (!insieme.has(x)) console.log(`  ${x.che} ${x.chi}: ${x.dettaglio}`);
    for (const x of volute) console.log(`  ammessa (${x.ammessa}): ${x.che} ${x.chi}: ${x.dettaglio}`);
    if (mosse.size) console.log(`  si muove, non confrontato: ${[...mosse].slice(0, 8).join(' · ')}${mosse.size > 8 ? ` e altre ${mosse.size - 8}` : ''}`);
    for (const e of errori) console.log(`  ERRORE ${e}`);
    esiti.push({misura, y, cose: raccolte.scelta.length, differenze: vere, ammesse: volute, in_movimento: [...mosse], pixel_diversi_percento: pixel, errori});
  }
  await b.close(); for (const l of lati) l.server?.close();
  writeFileSync(join(uscita, 'confronto.json'), JSON.stringify({scelta: lati[0].indirizzo, adesso: lati[1].indirizzo, attesa, ridotto: !!opz.ridotto, tolleranza, esiti, misurato: new Date().toISOString()}, null, 1));
  console.log(rotte ? `${rotte} misure non confrontate` : diverse ? `Il confronto con la scelta non regge a ${diverse} misure (foto e differenze in ${uscita})` : `Uguale alla scelta, salvo le differenze ammesse (foto in ${uscita})`);
  process.exitCode = rotte ? 2 : diverse ? 1 : 0;
}
