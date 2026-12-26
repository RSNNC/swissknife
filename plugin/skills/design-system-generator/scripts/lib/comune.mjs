// La base comune degli strumenti del metodo: trovare Playwright, leggere la configurazione del progetto, avviare
// Chromium, Firefox e WebKit (anche senza permessi di amministratore), e l'esame dell'impaginazione che gira nella
// pagina. Nessuna dipendenza nuova: Playwright si prende dal progetto o da dove dice la variabile PLAYWRIGHT.
import {baseChrome} from './ambiente.mjs';
import {createRequire} from 'node:module';
import {existsSync, mkdirSync, readFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

// ---------- Playwright ----------
// require.resolve trova index.js, il file CommonJS: importato da qui, in Playwright 1.64 chromium, firefox e webkit
// stanno solo in «default» (31/10/2026, prepara-motori.sh webkit si fermava su «executablePath» di undefined).
const motori = m => (m.chromium ? m : m.default);
export async function playwright() {
  if (process.env.PLAYWRIGHT) return motori(await import(pathToFileURL(resolve(process.env.PLAYWRIGHT)).href));
  try {
    const req = createRequire(resolve(process.cwd(), 'package.json'));
    return motori(await import(pathToFileURL(req.resolve('playwright')).href));
  } catch {
    console.error('Playwright non trovato. Lancia lo strumento dalla cartella del progetto che lo ha in node_modules, ' +
      'oppure indica il file con PLAYWRIGHT=/percorso/node_modules/playwright/index.mjs');
    process.exit(2);
  }
}

// ---------- La configurazione del progetto ----------
// metodo.config.mjs nella cartella da cui si lancia, o il file indicato da METODO_CONFIG (modello: config.esempio.mjs)
export async function config() {
  const f = resolve(process.env.METODO_CONFIG || 'metodo.config.mjs');
  if (!existsSync(f)) {
    console.error(`Manca la configurazione: ${f}\nCopia scripts/config.esempio.mjs della skill nella cartella del progetto come metodo.config.mjs e scrivi indirizzo e pagine.`);
    process.exit(2);
  }
  const c = (await import(pathToFileURL(f).href)).default;
  if (c.profilo !== undefined) throw new Error('La configurazione profilo non è più supportata: dichiara separatamente lingue, dietro, copertura, tendine e sorgenti.vincoli del progetto');
  return {
    lingua: 'it-IT', attesa: 600, cartella: '/tmp/metodo-qa', pezzi: 'body > :not(dialog, script, style, .avvisi) > :not(dialog, script, style)',
    escludi: '', zone: '', ...c,
    pagine: (c.pagine || []).map(p => typeof p === 'string' ? {nome: p, url: p} : p),
  };
}
export const url = (c, p) => new URL(p.url, c.base).href;
export const filtra = (pagine, filtro) => pagine.filter(p => !filtro || p.nome.includes(filtro));

// ---------- I motori ----------
// Firefox e WebKit cercano le librerie preparate da prepara-motori.sh (METODO_MOTORI, di solito /tmp/metodo-motori);
// le cartelle si possono indicare a mano con FF_LIB, WK_LIB e WK_BROWSER. Se non ci sono, si avviano come sono: sulle
// macchine che hanno le librerie di sistema funzionano lo stesso.
const MOTORI = process.env.METODO_MOTORI || '/tmp/metodo-motori';
const FF_LIB = process.env.FF_LIB || `${MOTORI}/ff/radice`;
const WK_LIB = process.env.WK_LIB || `${MOTORI}/wk/radice`;
const WK_BROWSER = process.env.WK_BROWSER || `${MOTORI}/wk/browser/pw_run.sh`;
export async function avvia(motore = 'chromium', {px = 16, finestra = false, args = []} = {}) {
  const pw = await playwright();
  if (motore === 'firefox') {
    const env = existsSync(FF_LIB) ? {...conAudio(), LD_LIBRARY_PATH: `${FF_LIB}/usr/lib/x86_64-linux-gnu`, XDG_DATA_DIRS: `${FF_LIB}/usr/share:/usr/share`} : conAudio();
    return pw.firefox.launch({headless: !finestra, env, firefoxUserPrefs: {'font.size.variable.x-western': px, 'font.size.monospace.x-western': Math.round(13 * px / 16), 'font.size.variable.ar': px, 'font.size.variable.x-cyrillic': px}});
  }
  if (motore === 'webkit') {
    process.env.PLAYWRIGHT_SKIP_VALIDATE_HOST_REQUIREMENTS = '1';
    const pronto = existsSync(WK_LIB) && existsSync(WK_BROWSER);
    // La copia deve essere la versione di WebKit di questo Playwright: con un'altra le pagine non si caricano mai
    const da = `${dirname(WK_BROWSER)}/COPIATO-DA`, vuole = dirname(pw.webkit.executablePath());
    if (pronto && existsSync(da) && readFileSync(da, 'utf8').trim() !== vuole) {
      console.error(`La copia di WebKit in ${dirname(WK_BROWSER)} viene da ${readFileSync(da, 'utf8').trim()}, ma questo Playwright vuole ${vuole}.\nRifai bash prepara-motori.sh webkit dalla cartella del progetto.`);
      process.exit(2);
    }
    // GStreamer (audio e video di WebKit) trova i suoi plugin accanto alla libreria scompattata; l'elenco dei plugin lo
    // scrive nella cartella dei motori e non in ~/.cache/gstreamer-1.0, che è del sistema di chi lavora. Senza i plugin
    // (prepara-motori.sh di prima del 15/11/2026) WebKit moriva al primo elemento audio della pagina.
    return pw.webkit.launch({headless: !finestra, ...(pronto ? {executablePath: WK_BROWSER, env: {...conAudio(), XDG_DATA_DIRS: `${WK_LIB}/usr/share:/usr/share`, __EGL_VENDOR_LIBRARY_DIRS: `${WK_LIB}/usr/share/glvnd/egl_vendor.d`, LIBGL_DRIVERS_PATH: `${WK_LIB}/usr/lib/x86_64-linux-gnu/dri`, LIBGL_ALWAYS_SOFTWARE: '1', GST_REGISTRY_1_0: process.env.GST_REGISTRY_1_0 || resolve(WK_LIB, '..', 'registro-gst.bin')}} : {env: conAudio()})});
  }
  return pw.chromium.launch({headless: !finestra, env: conAudio(), ...(process.env.CFT ? {executablePath: process.env.CFT} : {}), args: [...(finestra ? ['--ozone-platform=wayland'] : []), ...args]});
}
// L'uscita audio virtuale accesa da «chrome.mjs avvia» (PulseAudio con un'uscita nulla): non si sente, ma il suono scorre
// a tempo vero. Senza un'uscita Chromium e WebKit suonano su una finta che corre centinaia di volte più veloce (16/11/2026:
// un brano di tre minuti finiva in mezzo secondo e il giudice ha segnato un difetto che non c'era) e Firefox dà errore.
// Gli strumenti la passano ai browser che avviano quando non c'è un'uscita vera. Non conta come uscita per chi deve
// sentire (uscitaAudio): da lì non esce niente.
export function audioDellaSkill({env = process.env, esiste = existsSync, leggi = f => readFileSync(f, 'utf8')} = {}) {
  try {
    const s = JSON.parse(leggi(resolve(baseChrome(env), 'stato.json')));
    const presa = s.audio?.tipo === 'virtuale' ? /^unix:(.+)$/.exec(s.audio.server || '')?.[1] : null;
    return presa && esiste(presa) ? s.audio.server : null;
  } catch { return null; }
}
export const conAudio = (env = process.env, opzioni = {}) => {
  if (uscitaAudio({env, ...opzioni})) return env;
  const a = audioDellaSkill({env, ...opzioni});
  return a ? {...env, PULSE_SERVER: a} : env;
};
// C'è dove far uscire il suono? Su Linux: una scheda audio (/dev/snd) o un server PulseAudio o PipeWire raggiungibile.
// In un container senza niente di questo una finestra aperta sullo schermo di chi decide è muta (Chromium e WebKit
// suonano su un'uscita finta e non lo dicono; Firefox dà errore): chi mostra una pagina che parla deve saperlo prima
// (15/11/2026: una pagina fatta di voce mostrata più volte in una finestra muta). Sugli altri sistemi non si sa: sì.
export function uscitaAudio({env = process.env, esiste = existsSync, piattaforma = process.platform} = {}) {
  if (piattaforma !== 'linux') return true;
  const giro = env.XDG_RUNTIME_DIR || '';
  return Boolean(env.PULSE_SERVER) || esiste('/dev/snd') || (giro !== '' && (esiste(`${giro}/pulse/native`) || esiste(`${giro}/pipewire-0`)));
}
// Un browser che si rinnova ogni «ogni» pagine (riciclo nella configurazione del progetto, 50 se non è scritto): in una
// matrice lunga lo stesso Firefox senza finestra è arrivato a 5,3 GB in quattro minuti (10/11/2026), mentre Chromium e
// WebKit restavano a qualche centinaio di MB. Si rinnova soltanto fra un contesto e l'altro, mai con pagine aperte.
export function riciclabile(motore, opzioni = {}, ogni = 50) {
  let b = null, pagine = 0, rinnovi = 0;
  return {
    async browser() { if (!b) { b = await avvia(motore, opzioni); pagine = 0; } return b; },
    conta() { pagine++; },
    async fineContesto() { if (b && pagine >= ogni) { await b.close().catch(() => {}); b = null; rinnovi++; } },
    async chiudi() { if (b) await b.close().catch(() => {}); b = null; },
    get rinnovi() { return rinnovi; },
  };
}

// ---------- Testo grande e zoom: una definizione sola ----------
// La usano esame-impaginazione.mjs e passo.mjs, così «200%» vuol dire la stessa cosa nelle prove del progetto e nelle
// visite dei riferimenti. Carattere: il carattere predefinito del browser (16 px al 100%; il monospazio 13 px al 100%).
// Zoom: la pagina ingrandita, cioè lo schermo con meno px CSS (1440×900 al 200% = 720×450).
export const PERCENTUALI_TESTO = [125, 150, 200];
export const fontiCarattere = percento => ({standard: Math.round(16 * percento / 100), fixed: Math.round(13 * percento / 100)});
export const vistaZoom = (w, h, percento) => [Math.round(w * 100 / percento), Math.round(h * 100 / percento)];

// Le opzioni del contesto per un dispositivo: il tocco dove il motore lo sa fare, isMobile solo in Chromium
export const tocco = (motore, telefono) => !telefono ? {} : motore === 'chromium' ? {hasTouch: true, isMobile: true, deviceScaleFactor: 2} : motore === 'webkit' ? {hasTouch: true} : {};
export function pagina(p, errori) {
  p.on('pageerror', e => errori.push(e.message));
  // una pagina che risponde 404 apposta (la pagina «non c'è») non è un errore: lo resta una risorsa che manca. Si
  // riconosce dall'indirizzo aperto, non da p.url(): WebKit scrive l'errore prima di aggiornarlo
  const aperte = new Set();
  p.on('request', r => { if (r.isNavigationRequest()) aperte.add(r.url()); });
  p.on('console', m => {
    if (m.type() !== 'error') return;
    if (aperte.has(m.location()?.url) && /\b404\b/.test(m.text())) return;
    if (p.__foto && /^Refused to apply a stylesheet/.test(m.text())) return;
    errori.push(m.text());
  });
  const scatta = p.screenshot.bind(p);
  p.screenshot = (...a) => inFoto(p, () => scatta(...a));
  return p;
}
// In WebKit ogni foto di Playwright mette un foglio di stile nella pagina, e una CSP senza 'unsafe-inline' lo rifiuta:
// «Refused to apply a stylesheet…», anche con caret 'initial' (31/10/2026, su una pagina con la sola CSP; Chromium e
// Firefox no). Il messaggio non dice da dove viene: si scarta solo mentre si fa una foto. p.screenshot passa già di
// qui; le foto di un pezzo si avvolgono a mano: inFoto(p, () => p.locator(…).screenshot()).
export async function inFoto(p, fatto) {
  p.__foto = (p.__foto || 0) + 1;
  try { return await fatto(); } finally { await new Promise(r => setTimeout(r, 150)); p.__foto--; }
}
// Prima di guardare: i caratteri caricati e due fotogrammi, così ciò che si è appena cambiato (con «dopo», o lo script
// della pagina) è già disegnato. Guardando subito l'esame ha perso un testo che usciva dalla scheda (24/10, sul trust).
export const assesta = p => p.evaluate(() => document.fonts.ready.then(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))))).catch(() => {});
export const cartella = (c, nome) => { const d = `${c.cartella}/${nome}`; mkdirSync(d, {recursive: true}); return d; };

// ---------- L'esame dell'impaginazione (gira nella pagina: niente riferimenti fuori dalla funzione) ----------
export const ETICHETTE = {fuori: 'FUORI', tagliati: 'TAGLIATO', sotto: 'TAGLIATO SOTTO', spezzate: 'SPEZZATA', insieme: 'A CAPO NEL MEZZO', esce: 'ESCE', sopra: 'SOPRA', tasti: 'TASTI SOPRA', parola: 'UNA PAROLA PER RIGA', stretti: 'STRETTO', coperti: 'COPERTO', composizione: 'COMPOSIZIONE'};
// STRETTO: un testo che va a capo in un contenitore più stretto di circa 12 caratteri del suo carattere (un menu di 60 px
// con le parole spezzate una o due lettere per riga non trabocca e non taglia: nessun altro controllo lo vede).
// minimoCaratteri si cambia con «strettoCaratteri» nella configurazione del progetto.
// COPERTO: un testo che una scatola che non lo contiene copre, anche solo in parte (una finestra tirata su con un margine
// negativo sopra la nota accanto): non esce, non è tagliato dal suo contenitore e non sta sopra un altro testo, quindi
// nessun altro controllo lo vede. Si chiede al browser che cosa sta in cima in tre punti di ogni riga, con la riga
// portata a metà schermo (elementFromPoint vede solo ciò che è nello schermo). Limiti: non vede ciò che copre senza
// ricevere il puntatore (pointer-events: none) né un fondo dipinto da ::before o ::after; un velo trasparente non conta.
// COMPOSIZIONE: solo le decisioni dichiarate dal progetto in «composizione» (nessuna soglia di serie): da una certa
// larghezza della finestra, la larghezza minima di un contenitore e quanto in basso può stare la prima azione.
export function esame({escludi = '', zone = '', minimoCaratteri = 12, composizione = []} = {}) {
  const vis = el => { for (let e = el; e && e !== document.documentElement; e = e.parentElement) { const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) < .05) return false; } return !el.closest('[hidden], [data-uscita], [inert], details:not([open]) > :not(summary), dialog:not([open])'); };
  // Ciò che è piccolo o fuori apposta (configurabile): il nascosto per i lettori, le icone, il codice, [data-qa-salta]
  const ESCLUSI = ['.sr-only', '.visually-hidden', '.nascosto', '[aria-hidden="true"]', 'script', 'style', 'svg', 'code', 'pre', '[data-qa-salta]', escludi].filter(Boolean).join(', ');
  const escluso = el => el.closest(ESCLUSI);
  const ZONE = ['header', 'footer', 'nav', 'aside', 'main', 'dialog[open]', '[role="dialog"]', zone].filter(Boolean).join(', ');
  const nome = el => `${el.tagName.toLowerCase()}${el.classList.length ? '.' + [...el.classList].slice(0, 2).join('.') : ''}`;
  const corto = el => el.textContent.trim().replace(/\s+/g, ' ').slice(0, 32);
  const scorreDiLato = el => { for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if (o === 'auto' || o === 'scroll') return true; } return false; };
  const coperto = (el, q) => { for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const s = getComputedStyle(p); if (/auto|scroll|hidden|clip/.test(s.overflowY + s.overflowX)) { const b = p.getBoundingClientRect(); if (q.bottom <= b.top + 2 || q.top >= b.bottom - 2 || q.right <= b.left + 2 || q.left >= b.right - 2) return true; } } return false; };
  const visibile = (el, q) => { let l = q.left, r = q.right, t = q.top, b = q.bottom; for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const s = getComputedStyle(p); if (/auto|scroll|hidden|clip/.test(s.overflowY + s.overflowX)) { const c = p.getBoundingClientRect(); l = Math.max(l, c.left); r = Math.min(r, c.right); t = Math.max(t, c.top); b = Math.min(b, c.bottom); } } return r - l > 1 && b - t > 1 ? {left: l, right: r, top: t, bottom: b, width: r - l, height: b - t} : null; };
  const fisso = el => { for (let p = el; p && p !== document.body; p = p.parentElement) { const s = getComputedStyle(p).position; if (s === 'fixed' || s === 'sticky') return p; } return null; };
  const W = innerWidth, sy = scrollY;
  const R = q => ({l: q.left, r: q.right, t: q.top + sy, b: q.bottom + sy, w: q.width, h: q.height});
  const d = {lato: '', fuori: [], tagliati: [], sotto: [], spezzate: [], insieme: [], esce: [], sopra: [], tasti: [], parola: [], stretti: [], coperti: [], composizione: []};
  for (const k of composizione || []) {
    if (innerWidth < (k.daLarghezza || 0)) continue;
    if (k.contenuto && k.larghezzaMinima) { const el = document.querySelector(k.contenuto); const w = el ? Math.round(el.getBoundingClientRect().width) : null; if (w === null) d.composizione.push(`${k.contenuto} non c'è`); else if (w < k.larghezzaMinima) d.composizione.push(`${k.contenuto} largo ${w}px su ${innerWidth}: il progetto ha deciso almeno ${k.larghezzaMinima}px da ${k.daLarghezza || 0}px`); }
    if (k.primaAzione && k.entro) { const el = document.querySelector(k.primaAzione); const y = el ? Math.round(el.getBoundingClientRect().top + scrollY) : null; if (y === null) d.composizione.push(`${k.primaAzione} non c'è`); else if (y > k.entro) d.composizione.push(`${k.primaAzione} comincia a ${y}px: il progetto ha deciso entro ${k.entro}px da ${k.daLarghezza || 0}px`); }
  }
  const tela = document.createElement('canvas').getContext('2d'), larghezzaMedia = new Map();
  const mediaCarattere = s => { const f = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; if (!larghezzaMedia.has(f)) { tela.font = f; larghezzaMedia.set(f, tela.measureText('abcdefghijklmnopqrstuvwxyz').width / 26); } return larghezzaMedia.get(f); };
  const blocco = el => { let b = el; while (b && b.parentElement && getComputedStyle(b).display === 'inline') b = b.parentElement; return b; };
  const strettiVisti = new Set();
  // Ciò che si legge come una cosa sola (italiano e inglese): l'orario dalle–alle, un numero con la sua unità, il giorno
  // con il mese, l'ora con la parola prima, la percentuale, la parola corta con il trattino. Fra i pezzi: spazi, spazi
  // che non si spezzano e l'unione invisibile (U+2060).
  const MESI = 'gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre|January|February|March|April|May|June|July|August|September|October|November|December';
  const INSIEME = [
    /\d{1,2}[:.]\d{2}[\s⁠]*[–-][\s⁠]*(?:\d{1,2}[:.]\d{2}|…)/gu,
    /\d+(?:[,.]\d+)?\s⁠?(?:secondi|secondo|minuti|minuto|ore|ora|giorni|giorno|settimane|settimana|mesi|mese|anni|anno|seconds?|minutes?|hours?|days?|weeks?|months?|years?|min|h)(?![\p{L}])/giu,
    new RegExp(`(?<!\\d)\\d{1,2}\\s⁠?(?:${MESI})(?![\\p{L}])|(?:${MESI})\\s⁠?\\d{1,2}(?!\\d)`, 'giu'),
    /(?<![\p{L}])(?:le|alle|dalle|ore|at|by|from|since|until)\s⁠?\d{1,2}[:.]\d{2}/giu,
    /\d+(?:[,.]\d+)?\s?⁠?%/gu,
    /(?<![\p{L}-])\p{L}{1,4}-\p{L}{2,}(?![\p{L}-])/gu,
  ];
  if (document.documentElement.scrollWidth > W + 1) d.lato = `${document.documentElement.scrollWidth}/${W}`;
  // la scheda di un testo: la cosa più vicina con un fondo o un bordo. Il fondo può essere un colore o un'immagine (un
  // riquadro dipinto con una sfumatura ha il colore di fondo trasparente: senza guardare l'immagine la scheda risultava
  // quella più fuori, e un'etichetta che usciva dal suo riquadro non usciva da niente)
  const dipinto = s => s.backgroundColor !== 'rgba(0, 0, 0, 0)' || s.backgroundImage !== 'none';
  const scatola = el => { for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const s = getComputedStyle(p); if (dipinto(s) || parseFloat(s.borderTopWidth) > 0 || parseFloat(s.borderLeftWidth) > 0) return p; } return null; };
  const testi = [], nodi = [];
  const tw = document.createTreeWalker(document.querySelector('dialog[open]:modal') || document.body, NodeFilter.SHOW_TEXT);
  while (tw.nextNode()) {
    const n = tw.currentNode, el = n.parentElement; if (!n.textContent.trim() || escluso(el) || !vis(el)) continue;
    const r = document.createRange(); r.selectNodeContents(n); nodi.push([r, el]);
    // il rettangolo di un testo è alto quanto il carattere; con l'interlinea stretta si misura la riga
    const lh = parseFloat(getComputedStyle(el).lineHeight);
    for (const q0 of r.getClientRects()) { let q = q0.width > 1 && q0.height > 1 && visibile(el, q0); if (q && lh < q.height) { const k = (q.height - lh) / 2; q = {...q, top: q.top + k, bottom: q.bottom - k, height: lh}; } if (q) testi.push({el, q: R(q), t: n.textContent.trim().slice(0, 24), zona: el.closest(ZONE), fisso: fisso(el)}); }
    const parole = n.textContent.trim().split(/\s+/).length;
    const b = blocco(el);
    if (b && !strettiVisti.has(b) && getComputedStyle(b).writingMode.startsWith('horizontal')) {
      const righeTesto = new Set([...r.getClientRects()].filter(x => x.width > 1).map(x => Math.round(x.top / 4))).size;
      const sb = getComputedStyle(b), largo = b.clientWidth - parseFloat(sb.paddingLeft) - parseFloat(sb.paddingRight), media = mediaCarattere(getComputedStyle(el));
      if (righeTesto > 1 && largo > 0 && media > 0 && largo < minimoCaratteri * media) { strettiVisti.add(b); d.stretti.push(`${nome(b)} «${corto(b)}» largo ${Math.round(largo)}px, circa ${Math.floor(largo / media)} caratteri, su ${righeTesto} righe`); }
    }
    if (parole >= 6) { const righe = new Set([...r.getClientRects()].filter(x => x.width > 1).map(x => Math.round(x.top / 4))).size; if (righe >= parole * .8) d.parola.push(`${nome(el)} «${n.textContent.trim().slice(0, 32)}» (${parole} parole, ${righe} righe)`); }
    const sill = getComputedStyle(el).hyphens === 'auto';
    for (const m of n.textContent.matchAll(/[\p{L}\p{N}’']{2,}/gu)) {
      const rr = document.createRange(); rr.setStart(n, m.index); rr.setEnd(n, m.index + m[0].length);
      const righe = new Set([...rr.getClientRects()].filter(q => q.width > 0 && !coperto(el, q)).map(q => Math.round(q.top)));
      if (righe.size > 1 && !sill) d.spezzate.push(`«${m[0]}» in ${nome(el)}`);
    }
    for (const re of INSIEME) for (const m of n.textContent.matchAll(re)) {
      const rr = document.createRange(); rr.setStart(n, m.index); rr.setEnd(n, m.index + m[0].length);
      const righe = new Set([...rr.getClientRects()].filter(q => q.width > 0 && !coperto(el, q)).map(q => Math.round(q.top / 4)));
      if (righe.size > 1) d.insieme.push(`«${m[0]}» in ${nome(el)}`);
    }
  }
  for (const el of document.querySelectorAll('body :is(p, b, strong, span, h1, h2, h3, h4, small, label, a, button, dd, dt, li, figcaption, summary, legend, td, th, blockquote, input, textarea, select)')) {
    if (escluso(el) || !vis(el)) continue;
    const campo = /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName);
    if (!campo && !el.textContent.trim()) continue;
    const s = getComputedStyle(el), q = el.getBoundingClientRect(); if (!q.width || !q.height) continue;
    const lab = campo ? `${nome(el)} «${(el.value || el.placeholder || '').slice(0, 24)}»` : `${nome(el)} «${corto(el)}»`;
    if (!campo && (/hidden|clip/.test(s.overflowX) || s.textOverflow === 'ellipsis') && el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0) d.tagliati.push(lab);
    if (!campo && /hidden|clip/.test(s.overflowY) && el.scrollHeight > el.clientHeight + Math.max(2, (parseFloat(s.lineHeight) || 0) / 2) && el.clientHeight > 0 && !s.webkitLineClamp?.match(/\d/)) d.sotto.push(lab);
    if (campo && el.placeholder && el.tagName === 'INPUT' && s.textOverflow !== 'ellipsis') { const c = document.createElement('canvas').getContext('2d'); c.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; if (c.measureText(el.placeholder).width > el.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight) + 1) d.tagliati.push(lab + ' (testo d\'esempio)'); }
    if (!scorreDiLato(el) && (q.right > W + 1 || q.left < -1)) d.fuori.push(`${lab} ${Math.round(q.left)}→${Math.round(q.right)}`);
    // senza sfondo né bordo suoi conta il contenuto, non la scatola: un link che allarga apposta l'area del tocco
    // (margine negativo e padding uguale) ha il testo in colonna
    const proprio = dipinto(s) || parseFloat(s.borderLeftWidth) > 0 || parseFloat(s.borderRightWidth) > 0;
    const sx = proprio ? q.left : q.left + parseFloat(s.paddingLeft), dx = proprio ? q.right : q.right - parseFloat(s.paddingRight);
    const b = scatola(el); if (b && !scorreDiLato(el)) { const c = b.getBoundingClientRect(); if (dx > c.right + 2 || sx < c.left - 2) d.esce.push(`${lab} da ${nome(b)}`); }
  }
  testi.sort((a, b) => a.q.t - b.q.t);
  for (let i = 0; i < testi.length; i++) for (let j = i + 1; j < testi.length && testi[j].q.t < testi[i].q.b; j++) {
    const a = testi[i], c = testi[j];
    if (a.zona !== c.zona || a.el === c.el || a.el.contains(c.el) || c.el.contains(a.el) || a.fisso !== c.fisso) continue;
    const x = Math.min(a.q.r, c.q.r) - Math.max(a.q.l, c.q.l), y = Math.min(a.q.b, c.q.b) - Math.max(a.q.t, c.q.t);
    if (x > 2 && y > Math.min(a.q.h, c.q.h) / 3) d.sopra.push(`«${a.t}» × «${c.t}»`);
  }
  const tasti = [...document.querySelectorAll('body :is(button, a[href], input:not([type="hidden"]), select, textarea, summary)')].filter(e => !escluso(e) && vis(e) && getComputedStyle(e).display !== 'inline')
    .map(e => { const q = visibile(e, e.getBoundingClientRect()); return q && {e, q: R(q), zona: e.closest(ZONE), fisso: fisso(e)}; }).filter(Boolean);
  tasti.sort((a, b) => a.q.t - b.q.t);
  for (let i = 0; i < tasti.length; i++) for (let j = i + 1; j < tasti.length && tasti[j].q.t < tasti[i].q.b; j++) {
    const a = tasti[i], c = tasti[j];
    if (a.e === c.e || a.zona !== c.zona || a.fisso !== c.fisso || a.e.contains(c.e) || c.e.contains(a.e) || a.e.closest('label')?.contains(c.e) || c.e.closest('label')?.contains(a.e)) continue;
    const x = Math.min(a.q.r, c.q.r) - Math.max(a.q.l, c.q.l), y = Math.min(a.q.b, c.q.b) - Math.max(a.q.t, c.q.t);
    if (x > 3 && y > 3) d.tasti.push(`${nome(a.e)} «${corto(a.e) || a.e.getAttribute('aria-label') || ''}» × ${nome(c.e)} «${corto(c.e) || c.e.getAttribute('aria-label') || ''}»`);
  }
  // COPERTO: per ultimo, perché sposta lo scorrimento (poi lo rimette com'era)
  const alfa = c => { if (c === 'transparent') return 0; const m = c.match(/\/\s*([\d.]+)(%?)\s*\)$/); if (m) return +m[1] / (m[2] ? 100 : 1); const p = c.match(/^rgba\(([^)]+)\)$/); return p ? +p[1].split(',')[3] : 1; };
  const dipinge = e => { const s = getComputedStyle(e); return alfa(s.backgroundColor) > .5 || s.backgroundImage !== 'none' || /^(IMG|VIDEO|CANVAS|IFRAME|OBJECT)$/.test(e.tagName); };
  const SALTA = ['[data-qa-salta]', escludi].filter(Boolean).join(', '), sy0 = scrollY, visti = new Set();
  for (const [r, el] of nodi) {
    if (getComputedStyle(el).pointerEvents === 'none') continue;
    const quante = r.getClientRects().length;
    for (let i = 0; i < quante; i++) {
      let q = r.getClientRects()[i]; if (!q || q.width < 2 || q.height < 2 || !visibile(el, q)) continue;
      scrollBy({top: q.top + q.height / 2 - innerHeight / 2, behavior: 'instant'});
      q = r.getClientRects()[i]; if (!q) continue;
      const y = q.top + q.height / 2; if (y < 0 || y >= innerHeight) continue;
      for (const k of [.08, .5, .92]) {
        const x = q.left + q.width * k; if (x < 0 || x >= innerWidth) continue;
        const cima = document.elementFromPoint(x, y);
        if (!cima || cima === el || el.contains(cima) || cima.contains(el) || cima.closest(ZONE) !== el.closest(ZONE) || cima.closest(SALTA)) continue;
        let copre = null; for (let e = cima; e && !e.contains(el); e = e.parentElement) if (vis(e) && dipinge(e)) { copre = e; break; }
        if (!copre || fisso(copre) !== fisso(el)) continue;
        const chiave = `${nome(el)} «${corto(el)}» sotto ${nome(copre)}`; if (!visti.has(chiave)) { visti.add(chiave); d.coperti.push(chiave); }
        break;
      }
    }
  }
  scrollTo({top: sy0, behavior: 'instant'});
  for (const k of Object.keys(d)) if (Array.isArray(d[k])) d[k] = [...new Set(d[k])];
  return d;
}

// SPAZIO: come la pagina usa la larghezza su uno schermo da computer. Sono dati per chi giudica, non difetti: una pagina
// editoriale può volere il vuoto, uno strumento di lavoro di solito no. L'esame cerca ciò che non ci sta; questo guarda il
// contrario. Due numeri che si leggono insieme, perché il rimedio sbagliato a uno peggiora l'altro (una tabella stirata
// occupa tutto e allontana il nome dall'importo):
// - la larghezza occupata da testi, campi e immagini del contenuto, su quella disponibile (la finestra meno le colonne
//   laterali: ciò che contiene un nav, un aside o un header, è alto almeno metà schermo e sta a un bordo, anche dentro
//   main). I bordi sono quelli di quasi tutta l'altezza (dal decimo al novantesimo percentile): una barra in cima larga
//   quanto lo schermo non nasconde un elenco fermo al centro (26/12/2026: su un sito vero dava 80% invece di circa 50%);
// - il vuoto più largo dentro una riga (tr, li, role=row, o un contenitore flex o grid alto al massimo 160 px).
// Il contenuto è il selettore dato, o main, o la pagina. Non vede fondi e bordi: una scheda larga e vuota conta per ciò
// che contiene. Gira nella pagina; null con una finestra modale aperta o senza niente da misurare.
export function spazio({contenuto = '', escludi = ''} = {}) {
  if (document.querySelector('dialog[open]:modal')) return null;
  const radice = (contenuto && document.querySelector(contenuto)) || document.querySelector('main, [role="main"]') || document.body;
  const SALTA = ['.sr-only', '.visually-hidden', '.nascosto', '[aria-hidden="true"]', 'script', 'style', 'noscript', '[data-qa-salta]', '[hidden]', '[inert]', escludi].filter(Boolean).join(', ');
  const vis = el => { for (let e = el; e && e !== document.documentElement; e = e.parentElement) { const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) < .05 || (/hidden|clip/.test(s.overflowX) && e.clientWidth <= 1 && s.display !== 'inline')) return false; } return !el.closest(SALTA); };
  const nome = el => `${el.tagName.toLowerCase()}${el.classList.length ? '.' + [...el.classList].slice(0, 2).join('.') : ''}`;
  const corto = el => el.textContent.trim().replace(/\s+/g, ' ').slice(0, 32);
  const W = document.documentElement.clientWidth, laterali = [];
  for (const el of document.querySelectorAll('nav, aside, header, [role="navigation"], [role="complementary"]')) {
    if (el.contains(radice) || !vis(el)) continue;
    let col = null;
    for (let e = el; e && e !== radice && !e.contains(radice); e = e.parentElement) { const q = e.getBoundingClientRect(); if (q.width >= W / 2) break; if (q.width > 0 && q.height >= innerHeight / 2 && (q.left <= 24 || q.right >= W - 24)) col = {el: e, left: q.left, right: q.right}; }
    if (col && !laterali.some(x => x.el === col.el)) laterali.push(col);
  }
  const da = Math.max(0, ...laterali.filter(q => q.left <= 24).map(q => q.right)), a = Math.min(W, ...laterali.filter(q => q.left > 24).map(q => q.left));
  const disponibile = a - da, pezzi = [];
  const metti = (el, q) => { if (laterali.some(x => x.el.contains(el))) return; const l = Math.max(q.left, da), r = Math.min(q.right, a); if (r - l > 1 && q.height > 1) pezzi.push({el, l, r, t: q.top, b: q.bottom}); };
  const tw = document.createTreeWalker(radice, NodeFilter.SHOW_TEXT);
  while (tw.nextNode()) { const n = tw.currentNode; if (!n.textContent.trim() || !vis(n.parentElement)) continue; const r = document.createRange(); r.selectNodeContents(n); for (const q of r.getClientRects()) metti(n.parentElement, q); }
  for (const el of radice.querySelectorAll('input:not([type="hidden"]), select, textarea, button, img, video, canvas, iframe, svg')) if (vis(el)) metti(el, el.getBoundingClientRect());
  if (!pezzi.length || disponibile <= 0) return null;
  const fasce = new Map(); // l'altezza a fasce di 8 px: di ognuna, da dove a dove arriva il contenuto
  for (const p of pezzi) for (let y = Math.floor(p.t / 8); y * 8 < p.b; y++) { const f = fasce.get(y); fasce.set(y, f ? [Math.min(f[0], p.l), Math.max(f[1], p.r)] : [p.l, p.r]); }
  const ordina = i => [...fasce.values()].map(f => f[i]).sort((x, y) => x - y), n = fasce.size;
  const sinistra = ordina(0)[Math.floor((n - 1) * .1)], destra = ordina(1)[Math.ceil((n - 1) * .9)];
  let vuoto = {px: 0, riga: ''};
  for (const el of radice.querySelectorAll('*')) {
    const s = getComputedStyle(el), riga = el.matches('tr, li, [role="row"]') || (/flex|grid/.test(s.display) && el.getBoundingClientRect().height <= 160);
    if (!riga || !vis(el)) continue;
    const suoi = pezzi.filter(p => el.contains(p.el)).sort((x, y) => x.l - y.l);
    for (let i = 1, fine = suoi[0]?.r; i < suoi.length; i++) { const px = Math.round(suoi[i].l - fine); if (px > vuoto.px) vuoto = {px, riga: `${nome(el)} «${corto(el)}»`}; fine = Math.max(fine, suoi[i].r); }
  }
  const occupata = Math.round(destra - sinistra);
  return {occupata, disponibile: Math.round(disponibile), percento: Math.round(100 * occupata / disponibile), sinistra: Math.round(sinistra), destra: Math.round(destra), vuoto};
}

// Fermo a metà: a riposo, una cosa che ha finito di entrare deve essere com'è senza il movimento. In Firefox una cosa
// entrata mentre le colonne scorrevano restava storta e mezza trasparente, con l'animazione «finita». Si toglie
// l'animazione e si confronta: va fatto per ultimo, perché rimettendola l'animazione ripartirebbe.
export function fermi() {
  const numeri = t => t === 'none' ? [1, 0, 0, 1, 0, 0] : (t.match(/-?[\d.e-]+/g) || []).map(Number);
  const diverse = (a, b) => { const x = numeri(a), y = numeri(b); return x.length !== y.length || x.some((v, i) => Math.abs(v - y[i]) > (i >= x.length - 2 ? .5 : .01)); };
  const out = [];
  for (const el of document.querySelectorAll('body *')) {
    const anim = el.getAnimations().filter(a => a.animationName);
    if (!anim.length || anim.some(a => a.playState !== 'finished') || el.closest('[hidden], [data-uscita]')) continue;
    const s = getComputedStyle(el), prima = [+s.opacity, s.transform];
    el.style.setProperty('animation', 'none', 'important'); el.style.setProperty('transition', 'none', 'important');
    const t = getComputedStyle(el), dopo = [+t.opacity, t.transform];
    const sposta = diverse(prima[1], dopo[1]);
    if (Math.abs(prima[0] - dopo[0]) > .05 || sposta) out.push(`${el.tagName.toLowerCase()}.${[...el.classList].join('.')} opacità ${prima[0].toFixed(2)}→${dopo[0].toFixed(2)}${sposta ? ` ${prima[1]}→${dopo[1]}` : ''}`);
  }
  return [...new Set(out)].slice(0, 6);
}

// Ciò che un gesto apre si deve vedere dove il gesto lo lascia, senza scorrere (una scheda, un messaggio d'errore, un
// menu): l'esame guarda la pagina intera e non se ne accorge, perché una cosa sotto il bordo dello schermo in una pagina
// che scorre è normale. Una pagina con «dopo» dichiara in «inVista» il selettore di ciò che il gesto ha aperto e della
// scena in cui si vede il suo effetto (la scheda dei comandi e la bolla in cui si accendono le parole: guardando solo
// la scheda, la pagina che scorre per mostrarla può mandare la bolla sotto la barra). Ognuno dev'essere tutto nello
// schermo (uno più alto dello schermo deve cominciarci) e in cima, non sotto una barra.
// Gira nella pagina, subito dopo il gesto e prima dell'esame, che scorre.
export const ETICHETTE_VISTA = ['FUORI VISTA', 'COPERTO DOPO IL GESTO', 'NON APERTO', 'ERRORE IN VISTA'];
export function fuoriVista(selettore) {
  const nome = el => `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : el.classList.length ? '.' + [...el.classList].slice(0, 2).join('.') : el.textContent.trim() ? ` «${el.textContent.trim().replace(/\s+/g, ' ').slice(0, 24)}»` : ''}`;
  const aperti = [...document.querySelectorAll(selettore)].filter(el => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden');
  if (!aperti.length) return [`NON APERTO ${selettore}: dopo il gesto non c'è niente da vedere`];
  const righe = [];
  for (const el of aperti) {
    const q = el.getBoundingClientRect(), fuori = [], px = n => `${Math.round(n)} px`;
    if (q.left < -1) fuori.push(`${px(-q.left)} a sinistra`);
    if (q.right > innerWidth + 1) fuori.push(`${px(q.right - innerWidth)} a destra`);
    if (q.top < -1) fuori.push(`${px(-q.top)} sopra`);
    if (q.top >= innerHeight - 1) fuori.push('tutto sotto il bordo');
    else if (q.height <= innerHeight && q.bottom > innerHeight + 1) fuori.push(`${px(q.bottom - innerHeight)} sotto`);
    if (fuori.length) { righe.push(`FUORI VISTA ${nome(el)}: ${fuori.join(', ')} (schermo ${innerWidth}×${innerHeight})`); continue; }
    // in cima: in cinque punti chi riceve il puntatore è lui, una cosa sua o un suo contenitore (agli angoli tondi)
    const giu = Math.min(q.bottom, innerHeight) - q.top;
    const sopra = [[.08, .08], [.92, .08], [.5, .5], [.08, .92], [.92, .92]].map(([fx, fy]) => document.elementFromPoint(q.left + q.width * fx, q.top + giu * fy)).find(t => t && t !== el && !el.contains(t) && !t.contains(el));
    if (sopra) righe.push(`COPERTO DOPO IL GESTO ${nome(el)}: sopra c'è ${nome(sopra)}`);
  }
  return righe;
}

// ---------- I limiti dichiarati ----------
// A certe misure non ci sta tutto (il telefono girato, uno schermo quadrato di 326 px) e la direzione decide che cosa
// resta in vista: quella segnalazione torna a ogni giro e, mischiata alle altre, nasconde un difetto nuovo. Il progetto
// la dichiara in «limiti» nella configurazione, una voce per decisione: quale pagina o stato, a quali misure, quale
// segnalazione (l'etichetta, come nel confronto con la scelta), su che cosa, e dove è stata decisa. Lo strumento la
// elenca a parte (LIMITE DICHIARATO) e non la conta fra i difetti; un limite che a una misura provata non è servito è
// segnalato (LIMITE NON USATO): va tolto, perché coprirebbe un difetto nuovo. Errori della pagina, NON APERTO e
// ERRORE IN VISTA non si dichiarano.
export const ETICHETTE_LIMITE = [...Object.values(ETICHETTE), 'FUORI VISTA', 'COPERTO DOPO IL GESTO', 'SCORRE DI LATO', 'FERMO A METÀ'];
const ETICHETTE_CONTATE = [...ETICHETTE_LIMITE, 'NON APERTO', 'ERRORE IN VISTA'];
// l'etichetta di una riga: la più lunga con cui comincia (TAGLIATO SOTTO prima di TAGLIATO, FUORI VISTA prima di FUORI)
export const etichettaDi = (riga, fra = ETICHETTE_CONTATE) => fra.filter(e => riga === e || riga.startsWith(e + ' ')).sort((a, b) => b.length - a.length)[0] || null;
export function leggiLimiti(c) {
  const errori = [], limiti = (c.limiti || []).map((l, i) => {
    const dove = `limiti[${i}]`, pagine = [l.pagina].flat().filter(x => typeof x === 'string' && x);
    const misure = String(l.misure || '').split(',').map(x => x.trim()).filter(Boolean);
    if (!pagine.length) errori.push(`${dove}: manca «pagina» (il nome della pagina o dello stato, come in «pagine»)`);
    for (const p of pagine) if (!c.pagine.some(x => x.nome === p)) errori.push(`${dove}: la pagina «${p}» non è fra le pagine della configurazione`);
    if (!misure.length || misure.some(m => !/^(\d+|\*)x(\d+|\*)$/.test(m))) errori.push(`${dove}: «misure» si scrive '844x390, 667x375' (un asterisco al posto di un numero vale per tutte)`);
    if (!ETICHETTE_LIMITE.includes(l.che)) errori.push(`${dove}: «che» dev'essere una di: ${ETICHETTE_LIMITE.join(', ')}`);
    if (typeof l.cosa !== 'string' || !l.cosa.trim()) errori.push(`${dove}: manca «cosa» (un pezzo della segnalazione: il nome dell'elemento come lo scrive lo strumento)`);
    if (typeof l.perche !== 'string' || !l.perche.trim()) errori.push(`${dove}: manca «perche» (che cosa è stato deciso e dove sta scritto)`);
    return {pagine, misure: misure.map(m => m.split('x')), che: l.che, cosa: String(l.cosa || '').trim(), perche: String(l.perche || '').trim(), provato: 0, usato: 0};
  });
  if (errori.length) { console.log(`La configurazione dichiara male i limiti:\n  ${errori.join('\n  ')}`); process.exit(2); }
  return limiti;
}
// Divide le segnalazioni di un caso (pagina, larghezza e altezza dichiarate) fra difetti e limiti dichiarati
export function separaLimiti(righe, {pagina, w, h}, limiti) {
  const miei = limiti.filter(l => l.pagine.includes(pagina) && l.misure.some(([lw, lh]) => (lw === '*' || Number(lw) === w) && (lh === '*' || Number(lh) === h)));
  for (const l of miei) l.provato++;
  const difetti = [], dichiarati = [];
  for (const riga of righe) {
    const e = etichettaDi(riga, ETICHETTE_LIMITE), l = e && miei.find(l => l.che === e && riga.slice(e.length).includes(l.cosa));
    if (l) { l.usato++; dichiarati.push(`LIMITE DICHIARATO ${riga} · ${l.perche}`); } else difetti.push(riga);
  }
  return {difetti, dichiarati};
}
export const limitiNonUsati = limiti => limiti.filter(l => l.provato && !l.usato)
  .map(l => `LIMITE NON USATO ${l.che} «${l.cosa}» (${l.pagine.join(', ')} a ${l.misure.map(m => m.join('x')).join(', ')}): alle misure provate la segnalazione non c'è più. Togli la voce: coprirebbe un difetto nuovo.`);

// Scorre la pagina fino in fondo e torna su: ciò che entra quando si vede (storie, numeri che salgono) entra
export async function scorriTutta(p) {
  await p.evaluate(async () => { for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight / 2) { scrollTo(0, y); await new Promise(r => setTimeout(r, 40)); } scrollTo(0, 0); });
  await p.waitForTimeout(400);
}

// ---------- Le finestre dei cookie ----------
// Si accettano con il pulsante «accetta» (in più lingue), come farebbe una persona, perché altrimenti coprono la pagina
// in ogni foto e in ogni misura. Dove «accetta» non c'è (Ketch su tailscale.com, 8/11/2026: solo «Reject All» e
// «Confirm») si chiudono con il rifiuto: lasciate aperte, la misura misurava la finestra al posto della pagina. Si prova
// nella pagina e nei suoi riquadri (molte finestre stanno in un iframe), prima con i pulsanti noti delle piattaforme del
// consenso, poi dal testo; un pulsante trovato dal testo vale solo dentro un contenitore che parla di cookie o privacy
// (un «OK» qualunque non si preme). Si restituisce la scritta premuta, così il risultato dice che cosa è stato fatto.
// Lo usano misura-vincitori.mjs e misura-movimento.mjs.
export const ACCETTA = /^\s*(accept|accept all|accept all cookies|accept cookies|accept (and|&) (close|continue)|allow all|allow all cookies|allow cookies|agree|i agree|i accept|agree (and|&) (close|continue)|yes,? i agree|ok|okay|ok,? got it|got it|i understand|understood|accetta|accetta tutto|accetta tutti|accetta e chiudi|accetto|ho capito|alle akzeptieren|akzeptieren|tout accepter|accepter|j'accepte|aceptar|aceptar todo|aceitar|aceitar todos)\s*[.!]?\s*$/i;
export const RIFIUTA = /^\s*(reject|reject all|reject all cookies|decline|decline all|deny|deny all|refuse|refuse all|necessary only|only necessary|necessary cookies only|only necessary cookies|use necessary cookies only|essential only|only essential|rifiuta|rifiuta tutto|rifiuta tutti|solo necessari|solo i necessari|continua senza accettare|alle ablehnen|ablehnen|tout refuser|refuser|rechazar|rechazar todo|rejeitar|rejeitar todos)\s*[.!]?\s*$/i;
export const CONSENSO = /cookie|consent|privacy|gdpr|tracking technolog|dati personali|riservatezza|datenschutz|confidentialit|privacidad|privacidade/i;
const PIATTAFORME = ['#onetrust-accept-btn-handler', '#CybotCookiebotDialogBodyLevelButtonLevelOptinAllowAll', '#CybotCookiebotDialogBodyButtonAccept',
  '#didomi-notice-agree-button', '.fc-cta-consent', '[data-testid="uc-accept-all-button"]', '#truste-consent-button', '.cky-btn-accept'];
export async function chiudiConsenso(p) {
  const nelConsenso = e => e.evaluate((el, fonte) => { const re = new RegExp(fonte, 'i');
    for (let x = el.parentElement, k = 0; x && x !== document.body && k < 10; x = x.parentElement, k++) { const t = x.innerText || ''; if (t.length < 4000 && re.test(t)) return true; }
    return false; }, CONSENSO.source).catch(() => false);
  const prova = async (cerca, controlla) => {
    for (const f of p.frames()) {
      const l = typeof cerca === 'string' ? f.locator(cerca) : f.locator('button, [role=button], a, input[type=button], input[type=submit]').filter({hasText: cerca});
      const n = Math.min(await l.count().catch(() => 0), 20);
      for (let k = 0; k < n; k++) {
        const e = l.nth(k);
        if (!await e.isVisible().catch(() => false) || (controlla && !await nelConsenso(e))) continue;
        const testo = ((await e.innerText().catch(() => '')) || (await e.getAttribute('aria-label').catch(() => '')) || cerca).toString().trim();
        await e.click({timeout: 3000}).catch(() => {}); await p.waitForTimeout(900); return testo;
      }
    }
    return null;
  };
  for (const s of PIATTAFORME) { const t = await prova(s, false); if (t) return t; }
  const a = await prova(ACCETTA, true); if (a) return a;
  const r = await prova(RIFIUTA, true); return r ? `rifiutato (nessun «accetta»): ${r}` : null;
}
