// Il contrasto del testo come è davvero disegnato, non quello delle coppie di token dichiarate: per ogni testo visibile
// di ogni pagina, a ogni misura e in ogni tema, il colore del testo contro i pixel che ha dietro (fondi, gradienti,
// immagini, veli e strati compresi). Le pagine si guardano schermata per schermata: una foto con il testo e una con
// tutto il testo reso trasparente; la seconda dà il fondo vero dietro a ogni lettera.
// Lo strumento non ha una soglia sua. Se il progetto dichiara un minimo (contrasto: {normale, grande} nella
// configurazione; «grande» senza valore usa quello di «normale») segnala i testi che stanno sotto; se non lo dichiara
// misura, riporta i valori e mostra i più bassi di ogni pagina, da guardare a vista, senza giudicare. «Grande» è il
// testo da 24 px, o da 18,66 px con peso almeno 700. Il rapporto è quello fra le luminanze relative sRGB del testo e del
// fondo, (L1 + 0,05) / (L2 + 0,05), lo stesso che mostrano gli strumenti dei browser; un minimo dichiarato non si
// arrotonda. Sopra fondi vari (gradienti, immagini) conta la parte peggiore dietro le lettere (il 5° percentile dei
// pixel); il mediano accompagna il valore per il giudizio a vista. Il testo dei comandi disattivati e quello nascosto ai
// lettori non contano; i loghi si escludono con «escludi» o data-qa-salta.
// Una scena che va avanti da sola (una riga che lascia il posto alla successiva, parole che si accendono) può cambiare
// fra la raccolta dei testi e le due foto: il colore di un momento contro i pixel di un altro darebbe un valore falso
// (un testo bianco su un pulsante blu, sparito prima della foto, letto 1,01:1 contro il fondo chiaro rimasto). Dopo le
// foto ogni testo deve stare ancora dov'era, con lo stesso colore e la stessa opacità: ciò che è cambiato si misura di
// nuovo, fino a tre volte; ciò che è sparito non è più un testo da misurare; ciò che non sta mai fermo si guarda a
// vista (DA GUARDARE). I testi cambiati durante la misura restano scritti nel risultato («cambiati»).
// Mentre si misura le transizioni della pagina sono ferme: con «transition: all» il testo reso trasparente sfumerebbe
// piano e la seconda foto lo avrebbe ancora (un testo nero su bianco letto 1,13:1), e tornando sfumerebbe nella foto dopo.
// Uso (dalla cartella del progetto, con metodo.config.mjs):
//   node scripts/contrasto-qa.mjs [chromium|firefox|webkit] [parte del nome della pagina] [misure 390x844,1440x900]
import {writeFileSync} from 'node:fs';
import {config, url, filtra, riciclabile, pagina, cartella, assesta} from './lib/comune.mjs';
const c = await config();
const [motore = 'chromium', filtro = '', misureArg = ''] = process.argv.slice(2);
const MISURE = (misureArg || '390x844,1440x900').split(',').map(x => x.split('x').map(Number));
const TEMI = c.temi || ['light', 'dark'];
if (c.contrasto && !Number.isFinite(c.contrasto.normale)) { console.log('contrasto: in metodo.config.mjs dichiara almeno «normale» (un numero), oppure togli la voce'); process.exit(2); }
const MINIMI = c.contrasto ? {normale: c.contrasto.normale, grande: Number.isFinite(c.contrasto.grande) ? c.contrasto.grande : c.contrasto.normale} : null;
const PAGINE = filtra(c.pagine, filtro);
if (!PAGINE.length) { console.log('Nessuna pagina: controlla «pagine» in metodo.config.mjs e il filtro'); process.exit(2); }
const out = cartella(c, `contrasto/${motore}`);

// Nella pagina: i testi visibili in questa schermata, con il colore dichiarato (alfa compresa l'opacità degli antenati)
function raccogli({escludi, gia}) {
  const ESCLUSI = ['.sr-only', '.visually-hidden', '[aria-hidden="true"]', 'script', 'style', 'svg', 'noscript', '[data-qa-salta]', escludi].filter(Boolean).join(', ');
  const vis = el => { for (let e = el; e && e !== document.documentElement; e = e.parentElement) { const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) < .05) return false; } return !el.closest('[hidden], [inert], details:not([open]) > :not(summary), dialog:not([open])'); };
  const disattivo = el => el.closest(':disabled, [aria-disabled="true"]');
  const rgba = t => { const m = t.match(/rgba?\(([^)]+)\)/); if (!m) return null; const v = m[1].split(/[\s,/]+/).filter(Boolean).map(Number); return [v[0], v[1], v[2], v.length > 3 ? v[3] : 1]; };
  const nome = el => `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${el.classList.length ? '.' + [...el.classList].slice(0, 2).join('.') : ''}`;
  const W = innerWidth, H = innerHeight, voci = [];
  // il segno di un testo: dove sta, quanto si vede e di che colore è. Lo rilegge «rimasti» dopo le foto
  window.__contrastoSegno = el => {
    if (!el.isConnected || !vis(el)) return null;
    const q = el.getBoundingClientRect(), s = getComputedStyle(el); let op = 1;
    for (let e = el; e && e !== document.documentElement; e = e.parentElement) op *= Number(getComputedStyle(e).opacity);
    return [Math.round(q.left), Math.round(q.top), Math.round(q.width), Math.round(q.height), Math.round(op * 50), s.color, s.webkitTextFillColor].join(' ');
  };
  const aggiungi = (el, rects, testo, colore) => {
    if (!el.__contrasto) el.__contrasto = String(Math.random()).slice(2);
    if (gia.includes(el.__contrasto)) return;
    const vista = rects.map(q => ({x: Math.max(0, q.left), y: Math.max(0, q.top), w: Math.min(W, q.right) - Math.max(0, q.left), h: Math.min(H, q.bottom) - Math.max(0, q.top)})).filter(q => q.w >= 2 && q.h >= 4);
    if (!vista.length) return;
    // coperto da un altro strato (una finestra aperta sopra): non è il testo che si vede
    const q = vista[0], sopra = document.elementFromPoint(q.x + Math.min(q.w / 2, 6), q.y + q.h / 2);
    if (sopra && sopra !== el && !el.contains(sopra) && !sopra.contains(el)) return;
    const s = getComputedStyle(el); let alfa = colore[3], filtro = false;
    for (let e = el; e && e !== document.documentElement; e = e.parentElement) { const t = getComputedStyle(e); alfa *= Number(t.opacity); if (t.filter !== 'none' || t.mixBlendMode !== 'normal' || t.backdropFilter && t.backdropFilter !== 'none' && e === el) filtro = true; }
    const px = parseFloat(s.fontSize), peso = Number(s.fontWeight) || (s.fontWeight === 'bold' ? 700 : 400);
    const riempimento = s.webkitTextFillColor && rgba(s.webkitTextFillColor);
    // un testo riempito dal fondo (background-clip: text) non sparisce con il colore: nella seconda foto si toglie il fondo
    if (/text/.test(s.backgroundClip || s.webkitBackgroundClip || '')) el.setAttribute('data-qa-riempito', '');
    const trasparente = riempimento ? riempimento[3] === 0 : colore[3] === 0;
    voci.push({id: el.__contrasto, segno: window.__contrastoSegno(el), nome: nome(el), testo: testo.trim().replace(/\s+/g, ' ').slice(0, 40), rects: vista, colore: [colore[0], colore[1], colore[2], alfa],
      stimare: filtro || trasparente, grande: px >= 24 || (px >= 18.66 && peso >= 700), px: Math.round(px * 10) / 10, peso});
    gia.push(el.__contrasto);
  };
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (tw.nextNode()) {
    const n = tw.currentNode, el = n.parentElement; if (!el || !n.textContent.trim() || el.closest(ESCLUSI) || disattivo(el) || !vis(el)) continue;
    const r = document.createRange(); r.selectNodeContents(n);
    const rects = [...r.getClientRects()].filter(q => q.width > 1 && q.height > 1 && q.bottom > 0 && q.top < H);
    if (rects.length) aggiungi(el, rects, n.textContent, rgba(getComputedStyle(el).color));
  }
  for (const el of document.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=range]):not([type=color]), textarea')) {
    if (el.closest(ESCLUSI) || disattivo(el) || !vis(el)) continue;
    const q = el.getBoundingClientRect(); if (q.bottom <= 0 || q.top >= H) continue;
    const s = getComputedStyle(el), dentro = {left: q.left + parseFloat(s.paddingLeft) + parseFloat(s.borderLeftWidth), right: q.right - parseFloat(s.paddingRight) - parseFloat(s.borderRightWidth), top: q.top + parseFloat(s.paddingTop) + parseFloat(s.borderTopWidth), bottom: q.bottom - parseFloat(s.paddingBottom) - parseFloat(s.borderBottomWidth)};
    if (el.value) aggiungi(el, [dentro], el.value, rgba(s.color));
    else if (el.placeholder) { let p = null; try { p = rgba(getComputedStyle(el, '::placeholder').color); } catch {} aggiungi(el, [dentro], el.placeholder + ' (testo d\'esempio)', p || rgba(s.color)); }
  }
  return {voci, gia, dpr: devicePixelRatio};
}

// Nella pagina, dopo le foto: i testi raccolti che stanno ancora dov'erano, con lo stesso colore e la stessa opacità
function rimasti(voci) {
  const per = new Map(); for (const el of document.querySelectorAll('*')) if (el.__contrasto) per.set(el.__contrasto, el);
  return voci.filter(v => { const el = per.get(v.id); return el && window.__contrastoSegno(el) === v.segno; }).map(v => v.id);
}

// In una pagina vuota a parte: decodifica le due foto e confronta ogni testo con i pixel che ha dietro
async function analizza({a, b, voci, dpr}) {
  const leggi = async s => { const bmp = await createImageBitmap(await (await fetch(`data:image/png;base64,${s}`)).blob()); const cv = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(bmp.width, bmp.height) : Object.assign(document.createElement('canvas'), {width: bmp.width, height: bmp.height}); const x = cv.getContext('2d'); x.drawImage(bmp, 0, 0); return x.getImageData(0, 0, bmp.width, bmp.height); };
  const [A, B] = [await leggi(a), await leggi(b)];
  const lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const lum = (r, g, bl) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(bl);
  const rapporto = (l1, l2) => (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  return voci.map(v => {
    const sfondo = [], lettere = [], cand = [];
    for (const q of v.rects) {
      const x0 = Math.floor(q.x * dpr), y0 = Math.floor(q.y * dpr), x1 = Math.min(A.width, Math.ceil((q.x + q.w) * dpr)), y1 = Math.min(A.height, Math.ceil((q.y + q.h) * dpr));
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
        const i = (y * A.width + x) * 4, d = Math.abs(A.data[i] - B.data[i]) + Math.abs(A.data[i + 1] - B.data[i + 1]) + Math.abs(A.data[i + 2] - B.data[i + 2]);
        const p = [B.data[i], B.data[i + 1], B.data[i + 2]]; sfondo.push(p);
        if (d > 24) { lettere.push(p); cand.push([d, A.data[i], A.data[i + 1], A.data[i + 2]]); }
      }
    }
    if (!sfondo.length) return null;
    // il fondo dietro le lettere; se le lettere non si distinguono (contrasto quasi nullo) tutto il riquadro
    const dietro = lettere.length >= 6 ? lettere : sfondo;
    let colore = v.colore, stima = false;
    if (v.stimare) {
      if (cand.length < 6) return {...v, rapporto: null, nota: 'colore del testo non leggibile (filtro, fusione o riempimento trasparente): guardalo a vista'};
      cand.sort((p, q) => q[0] - p[0]); const top = cand.slice(0, Math.max(3, Math.floor(cand.length / 10)));
      const med = k => { const s = top.map(t => t[k]).sort((p, q) => p - q); return s[Math.floor(s.length / 2)]; };
      colore = [med(1), med(2), med(3), 1]; stima = true;
    }
    const valori = dietro.map(([r, g, bl]) => { const al = colore[3]; const f = [0, 1, 2].map(k => al * colore[k] + (1 - al) * [r, g, bl][k]); return rapporto(lum(...f), lum(r, g, bl)); }).sort((p, q) => p - q);
    // un minimo dichiarato non si arrotonda (4,499:1 non raggiunge 4,5:1): si confronta il valore esatto, si mostra troncato
    const minimo = valori[Math.floor(valori.length * 0.05)], mediano = valori[Math.floor(valori.length / 2)], tronca = x => Math.floor(x * 100) / 100;
    return {...v, esatto: minimo, rapporto: tronca(minimo), mediano: tronca(mediano), stima, fondoVario: valori[valori.length - 1] / valori[0] > 1.5};
  }).filter(Boolean);
}

// Una regola per selettore: se un motore non conosce uno pseudo-elemento, perde solo quella regola, non tutte
const FERMA = '*, *::before, *::after { transition: none !important; }';
const NASCONDI = ['*', '*::before', '*::after', '*::placeholder', '*::marker'].map(x => `${x} { color: transparent !important; -webkit-text-fill-color: transparent !important; text-shadow: none !important; caret-color: transparent !important; text-decoration-color: transparent !important; }`).join('\n') +
  '\n[data-qa-riempito] { background: none !important; }';
const bro = riciclabile(motore, {}, c.riciclo ?? 50);
let difetti = 0, testi = 0, daGuardare = 0; const casi = [];
for (const tema of TEMI) for (const [w, h] of MISURE) {
  // bypassCSP: il foglio che rende trasparente il testo deve entrare anche nelle pagine con una CSP senza 'unsafe-inline'
  const ctx = await (await bro.browser()).newContext({viewport: {width: w, height: h}, locale: c.lingua, colorScheme: tema, reducedMotion: 'reduce', bypassCSP: true});
  const aiuto = await ctx.newPage(); await aiuto.goto('about:blank');
  for (const pg of PAGINE) {
    const err = []; const p = pagina(await ctx.newPage(), err); bro.conta();
    try { await p.goto(url(c, pg), {waitUntil: 'networkidle'}); await p.waitForTimeout(pg.attesa ?? c.attesa); if (pg.dopo) await pg.dopo(p); await assesta(p); }
    catch (e) { err.push(e.message.split('\n')[0]); }
    const risultati = [], cambiati = []; let gia = [];
    const altezza = await p.evaluate(() => document.documentElement.scrollHeight).catch(() => h);
    schermate: for (let y = 0; y < altezza; y += h) {
      await p.evaluate(y => scrollTo(0, y), y).catch(() => {}); await p.waitForTimeout(250); await assesta(p);
      // ciò che cambia fra la raccolta e le foto si misura di nuovo (tre giri); ciò che non sta mai fermo si guarda a vista
      let mossi = [];
      for (let giro = 0; giro < 3; giro++) {
        // le transizioni si fermano prima di raccogliere e ripartono dopo il controllo: così i colori cambiano e tornano all'istante
        const ferma = await p.addStyleTag({content: FERMA}); await assesta(p);
        const via = async () => { await ferma.evaluate(s => s.remove()).catch(() => {}); };
        const r = await p.evaluate(raccogli, {escludi: c.escludi || '', gia}).catch(e => ({errore: e.message}));
        if (r.errore) { err.push(r.errore); await via(); break schermate; }
        mossi = []; gia = r.gia; if (!r.voci.length) { await via(); break; }
        const a = (await p.screenshot()).toString('base64');
        const stile = await p.addStyleTag({content: NASCONDI}); await assesta(p);
        const b = (await p.screenshot()).toString('base64');
        await stile.evaluate(s => s.remove()); await assesta(p);
        const fermi = await p.evaluate(rimasti, r.voci.map(v => ({id: v.id, segno: v.segno}))).catch(() => r.voci.map(v => v.id));
        await via();
        const buoni = r.voci.filter(v => fermi.includes(v.id)); mossi = r.voci.filter(v => !fermi.includes(v.id));
        if (buoni.length) risultati.push(...await aiuto.evaluate(analizza, {a, b, voci: buoni, dpr: r.dpr}));
        for (const v of mossi) if (!cambiati.some(x => x.id === v.id)) cambiati.push({id: v.id, nome: v.nome, testo: v.testo});
        gia = gia.filter(id => !mossi.some(v => v.id === id));
        if (!mossi.length) break;
        await p.waitForTimeout(700);
      }
      for (const v of mossi) { risultati.push({...v, rapporto: null, nota: 'cambia mentre si misura (una scena in movimento): guardalo a vista'}); gia.push(v.id); }
    }
    testi += risultati.length;
    const misurati = risultati.filter(x => x.rapporto !== null).sort((x, y) => x.esatto - y.esatto);
    // senza un minimo dichiarato nessun testo è «sotto»: restano i più bassi, da guardare
    const bassi = MINIMI ? misurati.filter(x => x.esatto < (x.grande ? MINIMI.grande : MINIMI.normale)) : [];
    const piuBassi = misurati.slice(0, 10);
    const vista = risultati.filter(x => x.rapporto === null);
    difetti += bassi.length + err.length; daGuardare += vista.length;
    const note = x => [x.grande && 'testo grande', x.stima && 'colore stimato dai pixel', x.fondoVario && `fondo vario: mediano ${x.mediano}:1`].filter(Boolean);
    const righe = [...err.map(x => 'ERRORE ' + x),
      ...(MINIMI ? bassi.map(x => `CONTRASTO BASSO ${x.rapporto}:1 (${[`minimo ${x.grande ? MINIMI.grande : MINIMI.normale}:1`, ...note(x)].join(', ')}) ${x.nome} «${x.testo}»`)
        : piuBassi.slice(0, 5).map(x => `PIÙ BASSO ${x.rapporto}:1${note(x).length ? ` (${note(x).join(', ')})` : ''} ${x.nome} «${x.testo}»`)),
      ...vista.map(x => `DA GUARDARE ${x.nome} «${x.testo}»: ${x.nota}`)];
    casi.push({pagina: pg.nome, misura: `${w}x${h}`, tema, testi: risultati.length, errori: err, sotto: bassi, piuBassi, daGuardare: vista, cambiati: cambiati.map(({nome, testo}) => ({nome, testo}))});
    console.log(`${pg.nome} · ${w}×${h} · ${tema === 'dark' ? 'scuro' : tema === 'light' ? 'chiaro' : tema}: ${risultati.length} testi${cambiati.length ? ` (${cambiati.length} cambiat${cambiati.length === 1 ? 'o' : 'i'} mentre si misurava: rimisurat${cambiati.length === 1 ? 'o' : 'i'} o non più in vista)` : ''}${righe.length ? '\n  ' + righe.slice(0, 30).join('\n  ') + (righe.length > 30 ? `\n  … e altri ${righe.length - 30}` : '') : MINIMI ? ', tutti sopra il minimo' : ''}`);
    await p.close();
  }
  await ctx.close(); await bro.fineContesto();
}
await bro.chiudi();
const coda = daGuardare ? `; ${daGuardare} da guardare a vista` : '';
console.log(!MINIMI ? `\n${testi} testi misurati${difetti ? `, ${difetti} errori` : ''}${coda}. Il progetto non dichiara un minimo di contrasto: lo strumento riporta i valori e i più bassi di ogni pagina, non giudica.`
  : difetti ? `\n${difetti} testi sotto il minimo o errori su ${testi} testi misurati${coda} (minimi del progetto ${MINIMI.normale}:1 e ${MINIMI.grande}:1)`
  : `\n${testi} testi tutti sopra il minimo del progetto (${MINIMI.normale}:1 e ${MINIMI.grande}:1)${coda}`);
writeFileSync(`${out}/risultati.json`, JSON.stringify({motore, minimi: MINIMI, temi: TEMI, misure: MISURE.map(m => m.join('x')), generato: new Date().toISOString(), casi}, null, 1));
console.log(`Dettagli in ${out}/risultati.json. Il contrasto misurato non sostituisce la revisione visiva.`);
process.exitCode = difetti ? 1 : 0;
