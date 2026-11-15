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
//   --ammesse ammesse.json      le differenze volute, ognuna con chi, QUALE differenza e perché:
//                               [{"chi": "parte del nome", "che": "SPOSTATO" | ["SPOSTATO", "MISURA"], "perche": "…"}]
//                               restano scritte e non contano. «che» è uno fra SPOSTATO, MISURA, CARATTERE, COLORE, FONDO,
//                               ANGOLI, MANCA, IN PIÙ: una dichiarazione sulla posizione non copre un colore cambiato.
//                               Ciò che sta dentro una cosa dichiarata la segue: spostato quanto lei, o dentro una scatola
//                               che ha cambiato misura (il testo va a capo altrove). Una dichiarazione mai usata è segnalata.
//   --pagina index.html         la pagina da aprire quando si passa una cartella
// Uscita 0: uguale, o solo differenze ammesse; 1: differenze; 2: uso sbagliato o pagina che non si apre.
// In <uscita>: scelta-<misura>.png, adesso-<misura>.png, differenze-<misura>.png (in rosso i pixel diversi) e
// confronto.json. Ciò che si muove di continuo non si confronta e viene elencato. Un testo diviso in più elementi (o più
// elementi riuniti in uno) con le stesse parole è la stessa cosa: si confronta intero. La quota di pixel è un'indicazione:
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
    voci.push({chi: nome(base), tipo: testoSuo ? 'testo' : immagine ? 'immagine' : 'scatola', ...(testoSuo ? {testo: testoSuo.replace(/\s+/g, ' ')} : {}), x: tondo(q.left), y: tondo(q.top), w: tondo(q.width), h: tondo(q.height),
      ...(testoSuo ? {carattere: `${s.fontFamily.split(',')[0].replace(/["']/g, '').trim()} ${s.fontWeight} ${parseFloat(s.fontSize)}px`, colore: s.color} : {}),
      ...(scatola || /^(a|button|input|select|textarea)$/.test(tag) ? {fondo: s.backgroundColor, raggio: s.borderTopLeftRadius} : {})});
  }
  return voci;
};

// ---------- confrontare due raccolte (senza browser) ----------
export const TIPI = ['SPOSTATO', 'MISURA', 'CARATTERE', 'COLORE', 'FONDO', 'ANGOLI', 'MANCA', 'IN PIÙ'];
// Le differenze volute. Ognuna dice di chi, quale differenza e perché: senza «che», dichiarare la posizione di una
// didascalia copriva anche il suo colore cambiato per sbaglio.
export function leggiAmmesse(elenco) {
  if (!Array.isArray(elenco)) throw new Error('serve un elenco');
  return elenco.map((m, i) => {
    if (!m || typeof m.chi !== 'string' || !m.chi.trim()) throw new Error(`voce ${i + 1}: manca «chi»`);
    const che = [m.che].flat().filter(x => x !== undefined && x !== null);
    if (!che.length || che.some(t => !TIPI.includes(t))) throw new Error(`voce ${i + 1} («${m.chi}»): «che» dice quale differenza è voluta, una o più fra ${TIPI.join(', ')}`);
    if (typeof m.perche !== 'string' || !m.perche.trim()) throw new Error(`voce ${i + 1} («${m.chi}»): manca «perche»`);
    return {chi: m.chi, che, perche: m.perche, usate: new Set()};
  });
}
// Un testo diviso in più elementi è la stessa cosa se le parti, nell'ordine della pagina, fanno le stesse parole
const senzaSpazi = t => (t || '').replace(/\s+/g, '');
function partiDi(intero, pezzi) {
  const tutto = senzaSpazi(intero.testo); if (!tutto) return null;
  const cerca = (da, k, presi) => {
    if (da === tutto.length) return presi.length > 1 ? presi : null;
    for (let i = k; i < pezzi.length; i++) { const t = senzaSpazi(pezzi[i].testo); if (t && tutto.startsWith(t, da)) { const r = cerca(da + t.length, i + 1, [...presi, pezzi[i]]); if (r) return r; } }
    return null;
  };
  return cerca(0, 0, []);
}
const unione = parti => { const x = Math.min(...parti.map(p => p.x)), y = Math.min(...parti.map(p => p.y)); return {x, y, w: Math.max(...parti.map(p => p.x + p.w)) - x, h: Math.max(...parti.map(p => p.y + p.h)) - y}; };

// inMovimento: i nomi di ciò che in una delle due pagine si muove fra due sguardi a distanza di 300 ms
// ammesse: l'elenco di leggiAmmesse (in «usate» resta scritto quali differenze di ogni voce sono servite)
// note: un elenco in cui finiscono le cose riconosciute uguali benché divise o riunite
export function confronta(scelta, adesso, {tolleranza = 1, inMovimento = [], ammesse = [], note = []} = {}) {
  const mosse = new Set(inMovimento), prima = new Map(scelta.map(v => [v.chi, v])), dopo = new Map(adesso.map(v => [v.chi, v])), diff = [];
  const d = (a, b) => Math.round((b - a) * 2) / 2, segno = n => (n > 0 ? '+' : '') + String(n).replace('.', ','), oltre = n => Math.abs(n) > tolleranza;
  const geometria = (chi, a, b) => {
    const dx = d(a.x, b.x), dy = d(a.y, b.y), dw = d(a.w, b.w), dh = d(a.h, b.h);
    if (oltre(dx) || oltre(dy)) diff.push({chi, che: 'SPOSTATO', dettaglio: `${oltre(dx) ? `x ${a.x}→${b.x} (${segno(dx)})` : ''}${oltre(dx) && oltre(dy) ? ', ' : ''}${oltre(dy) ? `y ${a.y}→${b.y} (${segno(dy)})` : ''}`, a, b, dx, dy});
    if (oltre(dw) || oltre(dh)) diff.push({chi, che: 'MISURA', dettaglio: `${a.w}×${a.h} → ${b.w}×${b.h}`, a, b});
  };
  const aspetto = (chi, a, b) => { for (const [k, etichetta] of [['carattere', 'CARATTERE'], ['colore', 'COLORE'], ['fondo', 'FONDO'], ['raggio', 'ANGOLI']]) if (a[k] !== undefined && b[k] !== undefined && a[k] !== b[k] && !diff.some(x => x.chi === chi && x.che === etichetta)) diff.push({chi, che: etichetta, dettaglio: `${a[k]} → ${b[k]}`}); };
  // un testo che c'è da una parte sola e dall'altra è diviso in più elementi (o il contrario): confrontato intero
  const soloPrima = scelta.filter(v => !dopo.has(v.chi) && !mosse.has(v.chi)), soloDopo = adesso.filter(v => !prima.has(v.chi) && !mosse.has(v.chi)), ricomposti = new Set();
  for (const [interi, pezzi, diviso] of [[soloPrima, soloDopo, true], [soloDopo, soloPrima, false]]) for (const intero of interi) {
    if (ricomposti.has(intero)) continue;
    const parti = partiDi(intero, pezzi.filter(p => !ricomposti.has(p))); if (!parti) continue;
    ricomposti.add(intero); for (const p of parti) ricomposti.add(p);
    if (diviso) { geometria(intero.chi, intero, unione(parti)); for (const p of parti) aspetto(p.chi, intero, p); }
    else { geometria(intero.chi, unione(parti), intero); for (const p of parti) aspetto(intero.chi, p, intero); }
    note.push(`${intero.chi}: ${diviso ? 'ora' : 'nella scelta'} in ${parti.length} elementi con le stesse parole (${parti.map(p => p.chi).join(' · ')}), confrontato come una cosa sola`);
  }
  for (const [chi, a] of prima) {
    if (mosse.has(chi) || ricomposti.has(a)) continue;
    const b = dopo.get(chi);
    if (!b) { diff.push({chi, che: 'MANCA', dettaglio: `era a ${a.x},${a.y}, ${a.w}×${a.h}`}); continue; }
    geometria(chi, a, b); aspetto(chi, a, b);
  }
  for (const [chi, b] of dopo) if (!prima.has(chi) && !mosse.has(chi) && !ricomposti.has(b)) diff.push({chi, che: 'IN PIÙ', dettaglio: `a ${b.x},${b.y}, ${b.w}×${b.h}`});
  // le dichiarate: di chi e quale differenza
  for (const x of diff) { const m = ammesse.find(m => m?.chi && x.chi.includes(m.chi) && [m.che].flat().includes(x.che)); if (m) { x.ammessa = m.perche || 'differenza voluta'; m.usate?.add(x.che); } }
  // ciò che sta dentro una cosa dichiarata la segue: spostato quanto lei, oppure dentro una scatola che ha cambiato misura
  // (dentro: il suo centro sta nella cosa dichiarata e non è più grande di lei; una riga di testo sporge di poco dalla sua scatola)
  const sta = (q, c) => q.x + q.w / 2 >= c.x && q.x + q.w / 2 <= c.x + c.w && q.y + q.h / 2 >= c.y && q.y + q.h / 2 <= c.y + c.h && q.w <= c.w + tolleranza && q.h <= c.h + tolleranza;
  const dichiarate = diff.filter(x => x.ammessa && x.a);
  for (const x of diff) {
    if (x.ammessa || !x.a) continue;
    const c = dichiarate.find(c => c.chi !== x.chi && sta(x.a, c.a) && sta(x.b, c.b) && (c.che === 'MISURA' || (x.che === 'SPOSTATO' && !oltre(x.dx - c.dx) && !oltre(x.dy - c.dy))));
    if (c) { x.ammessa = c.ammessa; x.dentro = c.chi; }
  }
  for (const x of diff) { delete x.a; delete x.b; delete x.dx; delete x.dy; }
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
    console.error('Uso: node scripts/confronta-scelta.mjs <scelta: indirizzo | cartella> <adesso: indirizzo | cartella> <uscita> [--misure 1440x900,390x844] [--attesa 2000] [--ridotto] [--y 0] [--tolleranza 1] [--ammesse file.json] [--pagina index.html]'); process.exit(2);
  }
  let ammesse = [];
  if (opz.ammesse) { try { ammesse = leggiAmmesse(JSON.parse(readFileSync(opz.ammesse, 'utf8'))); } catch (e) { console.error(`--ammesse: ${e.message}`); process.exit(2); } }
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
    const note = [], diff = confronta(raccolte.scelta, raccolte.adesso, {tolleranza, inMovimento: [...mosse], ammesse, note});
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
    // una cosa dichiarata e ciò che la segue stando al suo interno: una riga
    const seguono = new Map(); for (const x of volute) if (x.dentro) seguono.set(x.dentro, (seguono.get(x.dentro) || 0) + 1);
    for (const x of volute) if (!x.dentro) { const n = seguono.get(x.chi); seguono.delete(x.chi); console.log(`  ammessa ${x.che} ${x.chi}: ${x.dettaglio}${n ? `, con ${n === 1 ? 'una differenza' : n + ' differenze'} di ciò che ha dentro` : ''} · perché: ${x.ammessa}`); }
    for (const t of note) console.log(`  stessa cosa: ${t}`);
    if (mosse.size) console.log(`  si muove, non confrontato: ${[...mosse].slice(0, 8).join(' · ')}${mosse.size > 8 ? ` e altre ${mosse.size - 8}` : ''}`);
    for (const e of errori) console.log(`  ERRORE ${e}`);
    esiti.push({misura, y, cose: raccolte.scelta.length, differenze: vere, ammesse: volute, stessa_cosa: note, in_movimento: [...mosse], pixel_diversi_percento: pixel, errori});
  }
  await b.close(); for (const l of lati) l.server?.close();
  // una dichiarazione che a nessuna misura è servita non descrive più la pagina, e coprirebbe un difetto nuovo
  const nonUsate = ammesse.flatMap(m => { const mai = m.che.filter(t => !m.usate.has(t)); return mai.length ? [{chi: m.chi, che: mai}] : []; });
  for (const m of nonUsate) console.log(`DICHIARAZIONE NON USATA «${m.chi}» (${m.che.join(', ')}): qui quella differenza non c'è; se non serve più toglila`);
  writeFileSync(join(uscita, 'confronto.json'), JSON.stringify({scelta: lati[0].indirizzo, adesso: lati[1].indirizzo, attesa, ridotto: !!opz.ridotto, tolleranza, esiti, dichiarazioni_non_usate: nonUsate, misurato: new Date().toISOString()}, null, 1));
  console.log(rotte ? `${rotte} misure non confrontate` : diverse ? `Il confronto con la scelta non regge a ${diverse} misure (foto e differenze in ${uscita})` : `Uguale alla scelta, salvo le differenze ammesse (foto in ${uscita})`);
  process.exitCode = rotte ? 2 : diverse ? 1 : 0;
}
