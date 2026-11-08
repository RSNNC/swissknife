// Misura i vincitori di un'edizione sempre allo stesso modo, così le edizioni dello storico si confrontano
// (storico/LEGGIMI.md). Per ogni sito, al computer (1440×900) e al telefono (390×844): tecnologie, materiali (sfocature,
// fusioni, gradienti, ombre morbide), forme (pillole, raggi di pulsanti e schede), colore (fondo, luminanza, fondo caldo,
// colori di fondo, accento dei pulsanti), tipografia (h1, testo, famiglie caricate), dimensioni (altezza dei tasti),
// impaginazione (pezzi fermi, larghezza dei paragrafi, azione ferma in basso al telefono), movimento (durata delle
// transizioni, animazioni continue, regole per «riduci il movimento»), icone (piene o a linea).
// Non sostituisce la visita con i gesti: misura ciò che si misura. I risultati vanno in `storico.mjs aggrega`.
// Prima di misurare: chiude le finestre dei cookie (lib/comune.mjs), aspetta che la pagina smetta di cambiare (le intro e
// i caricamenti), misura dentro il riquadro (iframe) che riempie lo schermo se la pagina vera sta lì, e lascia fuori
// dalla misura le finestre del consenso e i dialoghi rimasti sopra la pagina, dicendolo (`copertura`). Dalla versione 5
// (8/11/2026) un fondo a gradiente conta come superficie (prima si vedeva il bianco del body sotto di lui).
// Uso: node scripts/misura-vincitori.mjs <siti.json: [{"nome": "...", "url": "..."}]> <cartella dei risultati>
//      [--finestra] (Chromium con la finestra, per i siti in WebGL che senza non si disegnano)   [--paralleli=2]
//      [--archivio=AAAAMMGG] (misura la copia della Wayback Machine più vicina a quella data, senza la sua barra: per le
//      edizioni passate, quando i siti sono cambiati; la data vera della copia va nel risultato. Con l'archivio
//      --paralleli=1: con più visite insieme l'archivio rifiuta le richieste, 429, e le copie arrivano incomplete)
//      [--foto] (salva anche le foto della visita, schermata per schermata, e i testi visibili: titoli, pulsanti, menu;
//      servono alla scheda degli elementi fatta dalle foto, storico/LEGGIMI.md)
import {readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import {avvia, chiudiConsenso, CONSENSO} from './lib/comune.mjs';

const args = process.argv.slice(2);
const [elenco, fuori] = args.filter(a => !a.startsWith('--'));
if (!elenco || !fuori) { console.error('Uso: node misura-vincitori.mjs <siti.json> <cartella dei risultati> [--finestra] [--paralleli=2]'); process.exit(2); }
const finestra = args.includes('--finestra');
const paralleli = +(args.find(a => a.startsWith('--paralleli='))?.split('=')[1] || 2);
const foto = args.includes('--foto');
const archivio = args.find(a => a.startsWith('--archivio='))?.split('=')[1] ?? null;
const indirizzo = s => archivio ? `https://web.archive.org/web/${archivio}if_/${s.url}` : s.url;
const siti = JSON.parse(readFileSync(elenco, 'utf8'));
mkdirSync(fuori, {recursive: true});
const ARGOMENTI = ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--disable-blink-features=AutomationControlled'];
const b = await avvia('chromium', {finestra, args: ARGOMENTI});
// Le verifiche anti-bot fermano spesso il browser senza finestra e lasciano passare quello con la finestra (follow.art,
// 25/10/2026: bloccato senza finestra, passato in un secondo con la finestra). Il secondo browser si apre solo se serve.
let bFinestra = null;
const conFinestra = async () => bFinestra ??= await avvia('chromium', {finestra: true, args: ARGOMENTI});
const ANTIBOT = /verify you are human|performing security verification|checking your browser|just a moment|attention required/i;

// Tutto quello che si misura nella pagina. Gira dentro il browser.
function misura(fonteConsenso) {
  const W = innerWidth, H = innerHeight;
  const tuttiConSopra = [...document.querySelectorAll('body *')].slice(0, 8000).filter(e => e.getClientRects().length);
  const cs = new Map(tuttiConSopra.map(e => [e, getComputedStyle(e)]));
  // ciò che sta sopra la pagina senza essere la pagina: finestre del consenso e dialoghi fissi rimasti aperti
  const consenso = new RegExp(fonteConsenso, 'i');
  const sopra = tuttiConSopra.filter(e => { const s = cs.get(e); if (s.position !== 'fixed' && s.position !== 'sticky') return false;
    const q = e.getBoundingClientRect(); if (q.width * q.height < W * H * 0.01 || q.bottom <= 0 || q.top >= H) return false;
    return consenso.test((e.innerText || '').slice(0, 1500)) || e.matches('[role=dialog], [role=alertdialog], [aria-modal="true"], dialog[open]'); });
  const coperture = sopra.filter(e => !sopra.some(x => x !== e && x.contains(e)));
  const coperto = e => coperture.some(c => c === e || c.contains(e));
  const tutti = coperture.length ? tuttiConSopra.filter(e => !coperto(e)) : tuttiConSopra;
  const trasparente = c => !c || c === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(c);
  const rgb = c => (c.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
  const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
  const hsl = ([r, g, b]) => { r /= 255; g /= 255; b /= 255; const M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2, d = M - m; if (!d) return [0, 0, l]; const s = d / (1 - Math.abs(2 * l - 1)); let h = M === r ? ((g - b) / d) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; h = (h * 60 + 360) % 360; return [h, s, l]; };
  const hex = c => '#' + rgb(c).map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
  const mediana = a => { const v = a.filter(x => Number.isFinite(x)).sort((x, y) => x - y); if (!v.length) return null; const m = v.length >> 1; return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; };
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
  // il fondo che si vede: nei punti della prima schermata, la prima superficie dall'alto (colore o gradiente), saltando
  // ciò che sta sopra la pagina; sotto a tutto, il body o la radice
  const alfa = c => { const v = (c.match(/[\d.]+/g) || []).map(Number); return v.length > 3 ? v[3] : 1; };
  const gradientiFondo = [];
  const superficie = e => { const s = cs.get(e) || getComputedStyle(e); if (!trasparente(s.backgroundColor)) return s.backgroundColor;
    if (/gradient\(/.test(s.backgroundImage)) { const colori = (s.backgroundImage.match(/rgba?\([^)]*\)/g) || []).filter(c => alfa(c) > 0.3).map(rgb);
      if (colori.length) { gradientiFondo.push(colori.map(c => hex(`rgb(${c.join(',')})`))); return `rgb(${[0, 1, 2].map(k => Math.round(colori.reduce((a, c) => a + c[k], 0) / colori.length)).join(', ')})`; } }
    return null; };
  const radice = [document.body, document.documentElement].map(e => getComputedStyle(e).backgroundColor).find(c => !trasparente(c)) || 'rgb(255, 255, 255)';
  // un punto dove in cima c'è un'immagine, un video o un canvas non è il fondo: sotto c'è spesso un segnaposto che non si
  // vede (elevenlabs.io/agents, 8/11/2026: il grigio sotto le foto); si conta a parte e il fondo viene dagli altri punti
  const MEDIA = 'img, picture, video, canvas, svg, iframe, object, embed';
  // venti punti su tutta la prima schermata (fino alla versione 4 erano tre, e un pareggio decideva a caso)
  const griglia = [.1, .3, .5, .7, .9].flatMap(x => [.2, .4, .6, .8].map(y => [x, y]));
  const punti = griglia.map(([x, y]) => { const pila = document.elementsFromPoint(W * x, H * y).filter(e => !coperto(e));
    return pila[0]?.closest(MEDIA) ? null : pila.map(superficie).find(Boolean) || radice; });
  const fondi = punti.filter(Boolean).length ? punti.filter(Boolean) : [radice];
  const fondo = rgb(conta(fondi)[0][0]); const [fh, fs, fl] = hsl(fondo);
  const quotaCoperta = coperture.length ? (() => { let n = 0; for (let i = 1; i < 6; i++) for (let j = 1; j < 6; j++) if (document.elementsFromPoint(W * i / 6, H * j / 6).slice(0, 1).some(coperto)) n++; return +(n / 25).toFixed(2); })() : 0;
  const tinte = new Set(); for (const [, s] of cs) if (!trasparente(s.backgroundColor)) { const [h, sat, l] = hsl(rgb(s.backgroundColor)); if (sat > .25 && l > .08 && l < .95) tinte.add(Math.round(h / 30) % 12); }
  // tipografia
  const h1 = document.querySelector('h1'); const paragrafi = tutti.filter(e => e.matches('p') && e.textContent.trim().length > 40);
  const corpi = []; for (const p of paragrafi) { const n = Math.min(400, p.textContent.trim().length); for (let k = 0; k < n; k += 40) corpi.push(parseFloat(cs.get(p).fontSize)); }
  const caricate = [...new Set([...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/["']/g, '')))];
  // il testo breve più grande della pagina (al massimo cinque parole, contate nel blocco che lo contiene: un titolo lungo
  // spezzato in una parola per elemento resta lungo): la «parola gigante come cartello» si misura, non si giudica a occhio
  const blocco = e => { let b = e; while (b.parentElement && /^inline/.test((cs.get(b) || getComputedStyle(b)).display)) b = b.parentElement; return b; };
  let grande = null;
  for (const e of tutti) {
    const s = cs.get(e); if (s.visibility === 'hidden' || +s.opacity === 0) continue;
    if (![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
    const q = e.getBoundingClientRect(); if (q.width < 1 || q.right <= 0 || q.left >= W) continue;
    const testo = (blocco(e).innerText || '').trim(); const parole = testo.split(/\s+/).filter(Boolean).length;
    const px = parseFloat(s.fontSize);
    if (parole && parole <= 5 && (!grande || px > grande.px)) grande = {px, parole, testo: testo.slice(0, 40), larga: +(q.width / W).toFixed(2)};
  }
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
    copertura: coperture.length ? {elementi: coperture.length, quota: quotaCoperta, testo: (coperture[0].innerText || '').replace(/\s+/g, ' ').trim().slice(0, 100), esclusa: true} : null,
    colore: {fondo: hex(`rgb(${fondo.join(',')})`), ...(gradientiFondo.length ? {fondoGradiente: gradientiFondo[0]} : {}), puntiSuMedia: punti.filter(x => !x).length, fondoLuminanza: +lum(fondo).toFixed(3), fondoCaldo: fl > .85 && fs > .05 && fs < .6 && fh >= 20 && fh <= 60, coloriDiFondo: tinte.size, accento: conta(pieni)[0]?.[0] || null},
    tipografia: {h1: h1 ? parseFloat(getComputedStyle(h1).fontSize) : null, testo: mediana(corpi), famiglieCaricate: caricate.length, famiglie: caricate.slice(0, 8), grande},
    dimensioni: {altezzaTasti: mediana(pulsanti.map(([, , q]) => q.height))},
    impaginazione: {sticky, larghezzaTesto: mediana(paragrafi.map(p => p.getBoundingClientRect().width)), azioneFermaInBasso: inBasso, altezzaPagina: document.documentElement.scrollHeight},
    movimento: {durataMediana: mediana(durate), transizioni: durate.length, continue: continue_, regoleRidotto: (css.match(/prefers-reduced-motion/g) || []).length},
    icone: {piccole: svg.length, aLinea: tratti.filter(t => t.linea && !t.pieno).length, piene: tratti.filter(t => t.pieno && !t.linea).length},
  };
}

// i testi che dicono come la pagina guida la persona: titoli, pulsanti, voci di menu, etichette, nella schermata
const testiVisibili = () => [...document.querySelectorAll('h1,h2,h3,button,[role=button],nav a,a[class*=btn],a[class*=button],label,[aria-current]')]
  .filter(e => { const q = e.getBoundingClientRect(); return q.width && q.height && q.bottom > 0 && q.top < innerHeight; })
  .map(e => `${e.tagName.toLowerCase()}${e.matches('button,[role=button],a') ? ' (si tocca)' : ''}: ${e.innerText.trim().replace(/\s+/g, ' ').slice(0, 90)}`).filter(x => !x.endsWith(': ')).slice(0, 40).join('\n');

// Le pagine che non sono il sito: verifiche anti-bot e controlli dell'età. Si segnano e restano fuori dai conteggi.
const BLOCCO = /hrm\. the wayback machine has not archived|wayback machine has not archived that url|this url has been excluded from the wayback machine|verify you are human|performing security verification|checking your browser|just a moment\.\.\.|attention required|are you \d+ years of age|age verification|enter your (date of birth|birthday)/i;

// Si aspetta che la pagina smetta di cambiare (testo, colore al centro, animazioni che finiscono), fino a 12 s: una
// misura presa durante l'intro misura il caricatore (Shopify Editions, 8/11/2026: fondo «nero» del solo caricatore)
async function assesta(p, max = 12000) {
  const firma = () => p.evaluate(() => { const q = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
    const finite = document.getAnimations().filter(a => a.playState === 'running' && a.effect?.getTiming?.().iterations !== Infinity).length;
    return `${Math.round((document.body?.innerText.length || 0) / 50)}|${q ? getComputedStyle(q).backgroundColor : ''}|${finite > 0}`; }).catch(() => '');
  const t0 = Date.now(); let prima = await firma();
  while (Date.now() - t0 < max) { await p.waitForTimeout(1000); const ora = await firma(); if (ora === prima && !ora.endsWith('true')) break; prima = ora; }
  return Date.now() - t0;
}
// La pagina vera dentro un riquadro che riempie lo schermo (opal.google, 8/11/2026: l'iframe copre il 93%)
async function riquadroGrande(p, viewport) {
  for (const f of p.mainFrame().childFrames()) {
    const q = await (await f.frameElement().catch(() => null))?.boundingBox().catch(() => null);
    if (!q) continue;
    const area = Math.max(0, Math.min(q.x + q.width, viewport.width) - Math.max(q.x, 0)) * Math.max(0, Math.min(q.y + q.height, viewport.height) - Math.max(q.y, 0));
    if (area >= viewport.width * viewport.height * 0.8) return f;
  }
  return null;
}

async function visita(sito, viewport, telefono, browser = b) {
  const ctx = await browser.newContext({viewport, locale: 'en-US', ...(telefono ? {isMobile: true, hasTouch: true, deviceScaleFactor: 2, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'} : {})});
  const p = await ctx.newPage();
  // le richieste che l'archivio rifiuta (troppe insieme: 429) o non riesce a servire: con molte, la copia è incompleta
  let rifiutate = 0;
  if (archivio) p.on('response', r => { if (/web\.archive\.org/.test(r.url()) && (r.status() === 429 || r.status() >= 500)) rifiutate++; });
  try {
    await p.goto(indirizzo(sito), {waitUntil: 'load', timeout: archivio ? 120000 : 60000}).catch(() => {});
    await p.waitForTimeout(sito.attesa ?? 6000);
    // una copia d'archivio che non si apre (non c'è, o il sito è un'app che non riconosce l'indirizzo dell'archivio):
    // si misura il sito vivo, e il risultato lo dice
    let pagina = archivio ? 'archivio' : 'vivo';
    // l'archivio a volte risponde con la sua pagina «Temporarily Offline» (25/10/2026: 3 siti su 52) e la misura la
    // prenderebbe per il sito: si aspetta e si riprova una volta; se è ancora fuori servizio, si misura il sito vivo
    const testo = async () => p.evaluate(() => document.body?.innerText.slice(0, 3000) ?? '').catch(() => '');
    const ARCHIVIO_FERMO = /temporarily offline|internet archive services are temporarily/i;
    if (archivio && ARCHIVIO_FERMO.test(await testo())) {
      await p.waitForTimeout(30000); await p.goto(indirizzo(sito), {waitUntil: 'load', timeout: 120000}).catch(() => {}); await p.waitForTimeout(sito.attesa ?? 6000);
      if (ARCHIVIO_FERMO.test(await testo())) {
        await p.goto(sito.url, {waitUntil: 'load', timeout: 60000}).catch(() => {}); await p.waitForTimeout(sito.attesa ?? 6000);
        pagina = 'vivo: l\'archivio era temporaneamente fuori servizio';
      }
    }
    if (archivio && pagina === 'archivio' && /wayback machine has not archived|excluded from the wayback|page (?:doesn't|does not) exist|page not found|error 404|404 not found|403 error|^\s*500 error|internal server error|the request could not be satisfied/im.test(await p.evaluate(() => document.body?.innerText.slice(0, 3000) ?? '').catch(() => ''))) {
      await p.goto(sito.url, {waitUntil: 'load', timeout: 60000}).catch(() => {}); await p.waitForTimeout(sito.attesa ?? 6000);
      pagina = 'vivo: la copia d\'archivio non si apre';
    }
    // una pagina ancora quasi vuota sta caricando la sua intro: si aspetta ancora un po'
    if ((await p.evaluate(() => document.body?.innerText.trim().length ?? 0).catch(() => 0)) < 40) await p.waitForTimeout(6000);
    let consenso = await chiudiConsenso(p);
    const assestamento = await assesta(p);
    consenso ??= await chiudiConsenso(p); // le finestre che arrivano dopo l'intro
    const riquadro = await riquadroGrande(p, viewport);
    const blocco = (await p.evaluate(() => document.body?.innerText.slice(0, 3000) ?? '').catch(() => '')).match(BLOCCO)?.[0] ?? null;
    const cartella = join(fuori, 'foto', sito.nome); let n = 0;
    const scatta = async () => { if (!foto) return; mkdirSync(cartella, {recursive: true}); const nome = `${telefono ? 't' : 'c'}-${String(++n).padStart(2, '0')}`;
      // le pagine in 3D a volte non danno la foto al primo colpo: si riprova una volta, con più tempo
      await p.screenshot({path: join(cartella, `${nome}.jpg`), type: 'jpeg', quality: 70}).catch(async () => { await p.waitForTimeout(1500); await p.screenshot({path: join(cartella, `${nome}.jpg`), type: 'jpeg', quality: 70, timeout: 60000}).catch(() => {}); }); writeFileSync(join(cartella, `${nome}.txt`), await p.evaluate(testiVisibili).catch(() => '')); };
    await scatta();
    if (foto && !telefono) { await p.mouse.move(viewport.width * .5, viewport.height * .5); await p.mouse.move(viewport.width * .62, viewport.height * .45, {steps: 10}); await p.waitForTimeout(600); await scatta(); }
    // un giro di scorrimento per far entrare ciò che arriva quando si vede (con le foto, una per passo), poi in cima
    for (let k = 0; k < (foto ? 6 : 4); k++) { await p.mouse.wheel(0, viewport.height * .9); await p.waitForTimeout(foto ? 1200 : 500); if (k % (telefono ? 2 : 1) === 0) await scatta(); }
    await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(1200);
    const copia = archivio ? (p.url().match(/\/web\/(\d{8,14})/)?.[1] ?? null) : null;
    return {...await (riquadro || p).evaluate(misura, CONSENSO.source), consenso, assestamento, ...(riquadro ? {riquadro: riquadro.url()} : {}), bloccato: blocco, pagina, ...(archivio ? {copia, rifiutate} : {})};
  } finally { await ctx.close(); }
}

const coda = [...siti];
await Promise.all(Array.from({length: paralleli}, async () => {
  while (coda.length) {
    const s = coda.shift(); const file = join(fuori, `${s.nome}.json`);
    if (existsSync(file) && !args.includes('--rifai')) { console.log(`${s.nome}: già misurato (--rifai per rifarlo)`); continue; }
    const r = {nome: s.nome, url: s.url, ...(archivio ? {archivio: {chiesta: archivio, indirizzo: indirizzo(s)}} : {}), categoria: s.categoria ?? null, premio: s.premio ?? null, misurato: new Date().toISOString(), strumento: 'misura-vincitori.mjs 5', finestra};
    try {
      r.computer = await visita(s, {width: 1440, height: 900}, false); r.telefono = await visita(s, {width: 390, height: 844}, true);
      // l'archivio ha rifiutato molte richieste: si aspetta e si rifà la visita una volta, e il risultato lo dice
      for (const [lato, viewport, tel] of [['computer', {width: 1440, height: 900}, false], ['telefono', {width: 390, height: 844}, true]]) {
        if (archivio && r[lato].rifiutate >= 3) { const prima = r[lato].rifiutate; await new Promise(f => setTimeout(f, 30000)); r[lato] = {...await visita(s, viewport, tel), ritentata: `dopo ${prima} richieste rifiutate dall'archivio`}; }
      }
      // bloccato da una verifica anti-bot: si riprova con la finestra, e il risultato lo dice
      for (const [lato, viewport, tel] of [['computer', {width: 1440, height: 900}, false], ['telefono', {width: 390, height: 844}, true]]) {
        if (!finestra && ANTIBOT.test(r[lato].bloccato ?? '')) { const prima = r[lato].bloccato; r[lato] = {...await visita(s, viewport, tel, await conFinestra()), riprova: `con la finestra, dopo «${prima}»`}; }
      }
    }
    catch (e) { r.errore = String(e).split('\n')[0].slice(0, 200); }
    writeFileSync(file, JSON.stringify(r, null, 1));
    console.log(`${s.nome}: ${r.errore ? 'ERRORE ' + r.errore : `${r.computer.bloccato ? `BLOCCATO al computer («${r.computer.bloccato}») ` : ''}${r.telefono.bloccato ? `BLOCCATO al telefono («${r.telefono.bloccato}») ` : ''}${r.computer.consenso ? `cookie: «${r.computer.consenso}» ` : ''}fondo ${r.computer.colore.fondo}, pillole ${r.computer.forme.quotaPillole}, raggio ${r.computer.forme.raggioPulsanti}, h1 ${r.computer.tipografia.h1}, transizioni ${r.computer.movimento.durataMediana} ms, webgl ${r.computer.tecnologie.webgl}`}`);
  }
}));
await b.close();
if (bFinestra) await bFinestra.close();
// Le misure della cartella senza un sito con quel nome nell'elenco: di solito un campione rinominato (R28 → S30)
const nomi = new Set(siti.map(s => `${s.nome}.json`));
const orfane = readdirSync(fuori).filter(f => f.endsWith('.json') && !nomi.has(f) && f !== 'riepilogo.json');
if (orfane.length) console.log(`Misure senza un sito con quel nome nell'elenco (se il campione è stato rinominato, rinomina anche la misura): ${orfane.join(', ')}`);
