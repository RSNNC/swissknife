// Misura i vincitori di un'edizione sempre allo stesso modo, così le edizioni dello storico si confrontano
// (storico/LEGGIMI.md). Per ogni sito, al computer (1440×900) e al telefono (390×844): tecnologie, materiali (sfocature,
// fusioni, gradienti, ombre morbide), forme (pillole, raggi di pulsanti e schede), colore (fondo, luminanza, fondo caldo,
// colori di fondo, accento dei pulsanti), tipografia (h1, testo, famiglie caricate), dimensioni (altezza dei tasti),
// impaginazione (pezzi fermi, larghezza dei paragrafi, azione ferma in basso al telefono), movimento (durata delle
// transizioni, animazioni continue, regole per «riduci il movimento»), icone (piene o a linea).
// Non sostituisce la visita da persona: misura ciò che si misura. I risultati vanno in `storico.mjs aggrega`.
// Uso: node scripts/misura-vincitori.mjs <siti.json: [{"nome": "...", "url": "..."}]> <cartella dei risultati>
//      [--finestra] (Chromium con la finestra, per i siti in WebGL che senza non si disegnano)   [--paralleli=2]
import {readFileSync, writeFileSync, mkdirSync, existsSync} from 'node:fs';
import {join} from 'node:path';
import {avvia} from './lib/comune.mjs';

const args = process.argv.slice(2);
const [elenco, fuori] = args.filter(a => !a.startsWith('--'));
if (!elenco || !fuori) { console.error('Uso: node misura-vincitori.mjs <siti.json> <cartella dei risultati> [--finestra] [--paralleli=2]'); process.exit(2); }
const finestra = args.includes('--finestra');
const paralleli = +(args.find(a => a.startsWith('--paralleli='))?.split('=')[1] || 2);
const siti = JSON.parse(readFileSync(elenco, 'utf8'));
mkdirSync(fuori, {recursive: true});
const b = await avvia('chromium', {finestra, args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required']});

// Tutto quello che si misura nella pagina. Gira dentro il browser.
function misura() {
  const tutti = [...document.querySelectorAll('body *')].slice(0, 8000).filter(e => e.getClientRects().length);
  const cs = new Map(tutti.map(e => [e, getComputedStyle(e)]));
  const trasparente = c => !c || c === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(c);
  const rgb = c => (c.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
  const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
  const hsl = ([r, g, b]) => { r /= 255; g /= 255; b /= 255; const M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2, d = M - m; if (!d) return [0, 0, l]; const s = d / (1 - Math.abs(2 * l - 1)); let h = M === r ? ((g - b) / d) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; h = (h * 60 + 360) % 360; return [h, s, l]; };
  const hex = c => '#' + rgb(c).map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
  const mediana = a => { const v = a.filter(x => Number.isFinite(x)).sort((x, y) => x - y); if (!v.length) return null; const m = v.length >> 1; return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; };
  const W = innerWidth, H = innerHeight;
  const fogli = []; for (const s of document.styleSheets) { try { fogli.push([...s.cssRules].map(r => r.cssText).join('\n')); } catch {} }
  const css = fogli.join('\n'); const src = [...document.scripts].map(s => s.src).join(' ').toLowerCase();
  // tecnologie
  const tele = [...document.querySelectorAll('canvas')];
  const webgl = tele.some(c => { try { return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } }) || !!window.THREE || /three(\.module)?(\.min)?\.js|three@/.test(src);
  const librerie = {gsap: !!window.gsap || /gsap|greensock/.test(src), lenis: !!window.lenis || !!window.Lenis || document.documentElement.classList.contains('lenis') || /lenis/.test(src),
    locomotive: !!window.LocomotiveScroll || document.documentElement.classList.contains('has-scroll-smooth') || /locomotive/.test(src), three: !!window.THREE || /three(\.module)?(\.min)?\.js|three@/.test(src),
    lottie: !!window.lottie || !!window.bodymovin || !!document.querySelector('lottie-player,dotlottie-player,dotlottie-wc,[data-animation-type="lottie"]') || /lottie|bodymovin/.test(src),
    rive: !!window.rive || /rive\.app|@rive-app/.test(src), spline: /spline/.test(src), framer: !!document.querySelector('[data-framer-component-type],[data-framer-name]'), webflow: !!window.Webflow || document.documentElement.hasAttribute('data-wf-site'),
    next: !!window.__NEXT_DATA__ || /\/_next\//.test(src), nuxt: !!window.__NUXT__ || /\/_nuxt\//.test(src)};
  // materiali
  let sfocature = 0, fusioni = 0, gradienti = 0, ombreMorbide = 0, sticky = 0;
  for (const [e, s] of cs) {
    if (s.backdropFilter && s.backdropFilter !== 'none') sfocature++;
    if (s.mixBlendMode && s.mixBlendMode !== 'normal') fusioni++;
    if (/gradient\(/.test(s.backgroundImage)) gradienti++;
    if (s.boxShadow && s.boxShadow !== 'none') for (const ombra of s.boxShadow.split(/,(?![^(]*\))/)) { const px = (ombra.replace(/rgba?\([^)]*\)/, '').match(/-?[\d.]+px/g) || []).map(parseFloat); if (px[2] >= 8) { ombreMorbide++; break; } }
    if (s.position === 'sticky' || (s.position === 'fixed' && e.getBoundingClientRect().top <= 10 && e.getBoundingClientRect().height < 200)) sticky++;
  }
  // pulsanti: ciò che si tocca con un aspetto proprio (fondo o bordo), disegnato dall'elemento, da ::before o ::after,
  // o da un figlio che lo copre quasi tutto (molti siti disegnano il fondo del pulsante così)
  const bordato = s => ['Top', 'Right', 'Bottom', 'Left'].every(k => parseFloat(s[`border${k}Width`]) >= 1 && s[`border${k}Style`] !== 'none');
  const aspetto = (e, q) => {
    const copre = s => parseFloat(s.width) >= q.width * .8 && parseFloat(s.height) >= q.height * .8;
    const strati = [cs.get(e), getComputedStyle(e, '::before'), getComputedStyle(e, '::after')].filter((s, k) => !k || (s.content && s.content !== 'none' && copre(s)));
    const figlio = e.firstElementChild; if (figlio) { const r = figlio.getBoundingClientRect(); if (r.width >= q.width * .8 && r.height >= q.height * .8) strati.push(cs.get(figlio) || getComputedStyle(figlio)); }
    const s = strati.find(x => !trasparente(x.backgroundColor) || bordato(x));
    return s ? {fondo: trasparente(s.backgroundColor) ? null : hex(s.backgroundColor), raggio: parseFloat(s.borderTopLeftRadius) || 0} : null;
  };
  const pulsanti = tutti.filter(e => e.matches('button, [role=button], a, input[type=submit], input[type=button]')).map(e => { const q = e.getBoundingClientRect(); return [e, aspetto(e, q), q]; })
    .filter(([e, a, q]) => a && q.height >= 20 && q.height <= 120 && q.width >= q.height * 1.2);
  const pillola = ([, a, q]) => a.raggio >= q.height / 2 - 1;
  const pieni = pulsanti.filter(([, a]) => a.fondo).map(([, a]) => a.fondo);
  const conta = a => Object.entries(a.reduce((o, x) => (o[x] = (o[x] || 0) + 1, o), {})).sort((x, y) => y[1] - x[1]);
  // schede: riquadri con fondo, bordo o ombra, né minuscoli né larghi come la pagina
  const schede = tutti.map(e => [e, cs.get(e), e.getBoundingClientRect()]).filter(([e, s, q]) => q.width * q.height >= 20000 && q.width * q.height <= 600000 && q.width < W * .9 && !e.matches('button, a, img, video, canvas, svg')
    && (!trasparente(s.backgroundColor) || (parseFloat(s.borderTopWidth) >= 1 && s.borderTopStyle !== 'none') || (s.boxShadow && s.boxShadow !== 'none')));
  // il fondo che si vede: nei punti della prima schermata, la superficie più alta e larga quasi come la pagina
  const fondi = [[.5, .55], [.25, .8], [.75, .3]].map(([x, y]) => document.elementsFromPoint(W * x, H * y).map(e => cs.get(e) || getComputedStyle(e)).find(s => !trasparente(s.backgroundColor)) || getComputedStyle(document.body)).map(s => s.backgroundColor)
    .map(c => trasparente(c) ? 'rgb(255, 255, 255)' : c);
  const fondo = rgb(conta(fondi)[0][0]); const [fh, fs, fl] = hsl(fondo);
  const tinte = new Set(); for (const [, s] of cs) if (!trasparente(s.backgroundColor)) { const [h, sat, l] = hsl(rgb(s.backgroundColor)); if (sat > .25 && l > .08 && l < .95) tinte.add(Math.round(h / 30) % 12); }
  // tipografia
  const h1 = document.querySelector('h1'); const paragrafi = tutti.filter(e => e.matches('p') && e.textContent.trim().length > 40);
  const corpi = []; for (const p of paragrafi) { const n = Math.min(400, p.textContent.trim().length); for (let k = 0; k < n; k += 40) corpi.push(parseFloat(cs.get(p).fontSize)); }
  const caricate = [...new Set([...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/["']/g, '')))];
  // azione ferma in basso
  const inBasso = tutti.some(e => { const s = cs.get(e); if (s.position !== 'fixed' && s.position !== 'sticky') return false; const q = e.getBoundingClientRect(); return q.bottom >= H - 4 && q.height < 160 && q.width > 40 && (e.matches('a, button') || e.querySelector('a, button')); });
  // movimento
  const durate = []; for (const [, s] of cs) for (const d of s.transitionDuration.split(',')) { const v = parseFloat(d) * (/ms/.test(d) ? 1 : 1000); if (v > 0) durate.push(v); }
  const continue_ = document.getAnimations().filter(a => a.effect?.getTiming?.().iterations === Infinity).length;
  // icone piccole
  const svg = tutti.filter(e => e.tagName === 'svg' || e.tagName === 'SVG').filter(e => { const q = e.getBoundingClientRect(); return q.width > 0 && q.width <= 48 && q.height <= 48; });
  const tratti = svg.map(e => { const el = e.querySelector('path,circle,rect,line,polyline'); if (!el) return null; const s = getComputedStyle(el); return {linea: s.stroke !== 'none' && parseFloat(s.strokeWidth) > 0, pieno: s.fill !== 'none' && !trasparente(s.fill)}; }).filter(Boolean);
  return {
    larghezza: W, nodi: tutti.length, titolo: document.title,
    tecnologie: {webgl, canvas: tele.length, video: document.querySelectorAll('video').length, scrollTimeline: /animation-timeline|view-timeline|scroll-timeline/.test(css), viewTransitions: /view-transition/.test(css), librerie},
    materiali: {sfocature, fusioni, gradienti, ombreMorbide},
    forme: {pulsanti: pulsanti.length, quotaPillole: pulsanti.length ? +(pulsanti.filter(pillola).length / pulsanti.length).toFixed(2) : null, raggioPulsanti: mediana(pulsanti.filter(p => !pillola(p)).map(([, a]) => a.raggio)), raggioSchede: mediana(schede.map(([, s]) => parseFloat(s.borderTopLeftRadius))), schede: schede.length},
    colore: {fondo: hex(`rgb(${fondo.join(',')})`), fondoLuminanza: +lum(fondo).toFixed(3), fondoCaldo: fl > .85 && fs > .05 && fs < .6 && fh >= 20 && fh <= 60, coloriDiFondo: tinte.size, accento: conta(pieni)[0]?.[0] || null},
    tipografia: {h1: h1 ? parseFloat(getComputedStyle(h1).fontSize) : null, testo: mediana(corpi), famiglieCaricate: caricate.length, famiglie: caricate.slice(0, 8)},
    dimensioni: {altezzaTasti: mediana(pulsanti.map(([, , q]) => q.height))},
    impaginazione: {sticky, larghezzaTesto: mediana(paragrafi.map(p => p.getBoundingClientRect().width)), azioneFermaInBasso: inBasso, altezzaPagina: document.documentElement.scrollHeight},
    movimento: {durataMediana: mediana(durate), transizioni: durate.length, continue: continue_, regoleRidotto: (css.match(/prefers-reduced-motion/g) || []).length},
    icone: {piccole: svg.length, aLinea: tratti.filter(t => t.linea && !t.pieno).length, piene: tratti.filter(t => t.pieno && !t.linea).length},
  };
}

async function visita(sito, viewport, telefono) {
  const ctx = await b.newContext({viewport, locale: 'en-US', ...(telefono ? {isMobile: true, hasTouch: true, deviceScaleFactor: 2, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'} : {})});
  const p = await ctx.newPage();
  try {
    await p.goto(sito.url, {waitUntil: 'load', timeout: 60000}).catch(() => {});
    await p.waitForTimeout(sito.attesa ?? 6000);
    // un giro di scorrimento per far entrare ciò che arriva quando si vede, poi in cima
    for (let k = 0; k < 4; k++) { await p.mouse.wheel(0, viewport.height); await p.waitForTimeout(500); }
    await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(1200);
    return await p.evaluate(misura);
  } finally { await ctx.close(); }
}

const coda = [...siti];
await Promise.all(Array.from({length: paralleli}, async () => {
  while (coda.length) {
    const s = coda.shift(); const file = join(fuori, `${s.nome}.json`);
    if (existsSync(file) && !args.includes('--rifai')) { console.log(`${s.nome}: già misurato (--rifai per rifarlo)`); continue; }
    const r = {nome: s.nome, url: s.url, categoria: s.categoria ?? null, premio: s.premio ?? null, misurato: new Date().toISOString(), strumento: 'misura-vincitori.mjs 1', finestra};
    try { r.computer = await visita(s, {width: 1440, height: 900}, false); r.telefono = await visita(s, {width: 390, height: 844}, true); }
    catch (e) { r.errore = String(e).split('\n')[0].slice(0, 200); }
    writeFileSync(file, JSON.stringify(r, null, 1));
    console.log(`${s.nome}: ${r.errore ? 'ERRORE ' + r.errore : `fondo ${r.computer.colore.fondo}, pillole ${r.computer.forme.quotaPillole}, raggio ${r.computer.forme.raggioPulsanti}, h1 ${r.computer.tipografia.h1}, transizioni ${r.computer.movimento.durataMediana} ms, webgl ${r.computer.tecnologie.webgl}`}`);
  }
}));
await b.close();
