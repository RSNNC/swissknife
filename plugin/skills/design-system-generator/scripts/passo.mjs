#!/usr/bin/env node
// La visita con i gesti: un passo alla volta su un Chromium che resta aperto fra un comando e l'altro. Si fa un gesto,
// si guarda la foto, si decide il gesto dopo: niente liste di clic scritte prima (references/riferimenti.md, sezione 3).
// Dopo ogni gesto dice anche che cosa si è mosso (durata, ritardo, curva, che cosa cambia, su quale elemento; le
// animazioni GSAP; ciò che cambia a ogni fotogramma) e lo salva accanto alla foto. Con --fotogrammi=N[,ms] fotografa
// la coreografia mentre succede, N foto a distanza di ms, invece di una sola alla fine.
//
//   node passo.mjs prendi finestra|leggero <chi>     → stampa il posto libero (f1, f2 | l1…l8); aspetta fino a ~8 min
//   node passo.mjs <posto> avvia desktop|mobile <cartella-foto>
//   node passo.mjs <posto> vai <url> [attesa-ms]
//   node passo.mjs <posto> clic <x> <y> [attesa]        clic-testo "<testo>" [attesa]
//   node passo.mjs <posto> tieni <x> <y> <ms> [attesa]  muovi <x> <y> [attesa]
//   node passo.mjs <posto> scorri <dy> [attesa]         trascina <x1> <y1> <x2> <y2> [attesa]
//   node passo.mjs <posto> scrivi "<testo>" [attesa]    tasto <Tasto> [attesa]
//   node passo.mjs <posto> aspetta <ms>                 foto [etichetta]
//   node passo.mjs <posto> indietro [attesa]            avanti [attesa]   (i tasti del browser)
//   node passo.mjs <posto> schede                       scheda <n>
//   node passo.mjs <posto> libera                       → chiude il browser e libera il posto
//   ogni gesto accetta --fotogrammi=8,80 (otto foto, una ogni 80 ms, a partire dal gesto)
//
// «finestra» = Chromium con la finestra e il WebGL in software (siti 3D che senza finestra restano vuoti; al massimo
// due insieme). «leggero» = senza finestra (fino a otto insieme; il WebGL c'è lo stesso, in software). I posti sono
// cartelle in METODO_POSTI (di solito /tmp/metodo-posti). Playwright si prende dal progetto o da PLAYWRIGHT=…
import {spawn, execSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {playwright} from './lib/comune.mjs';
import {registra, leggi, raggruppa} from './lib/movimento.mjs';

const BASE = process.env.METODO_POSTI || '/tmp/metodo-posti';
const POSTI = {finestra: ['f1', 'f2'], leggero: ['l1', 'l2', 'l3', 'l4', 'l5', 'l6', 'l7', 'l8']};
const PORTA = {f1: 9301, f2: 9302, l1: 9311, l2: 9312, l3: 9313, l4: 9314, l5: 9315, l6: 9316, l7: 9317, l8: 9318};
const UA_MOBILE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1';
const SCADENZA = 25 * 60 * 1000; // un posto fermo da 25 minuti si considera abbandonato

const sleep = ms => new Promise(r => setTimeout(r, ms));
const dir = posto => path.join(BASE, posto);
const statoFile = posto => path.join(dir(posto), 'stato.json');
const leggiStato = posto => JSON.parse(fs.readFileSync(statoFile(posto), 'utf8'));
const scriviStato = (posto, s) => fs.writeFileSync(statoFile(posto), JSON.stringify(s, null, 1));
const fuori = (msg, code = 1) => { console.error(msg); process.exit(code); };

// Il Chromium di questo Playwright e la sua shell senza finestra: il Chromium normale senza finestra non scende sotto
// i 500 px di larghezza, la shell sì (il telefono a 430 px). Si possono indicare a mano con CHROME e CHROME_SHELL.
async function eseguibili() {
  const pw = await playwright();
  const chrome = process.env.CHROME || pw.chromium.executablePath();
  const shell = process.env.CHROME_SHELL || chrome.replace(/chromium-(\d+)\/chrome-linux64\/chrome$/, 'chromium_headless_shell-$1/chrome-headless-shell-linux64/chrome-headless-shell');
  return {pw, chrome, shell: shell !== chrome && fs.existsSync(shell) ? shell : null};
}

// Si chiude il browser di un posto dal suo PID (la porta è nella riga di comando). Mai pkill -f: troverebbe anche la
// shell che lo lancia.
function uccidi(porta) {
  try {
    const righe = execSync('ps -eo pid=,args=', {encoding: 'utf8'}).split('\n');
    for (const r of righe) if (r.includes(`--remote-debugging-port=${porta}`) && /chrom/i.test(r)) { try { process.kill(Number(r.trim().split(/\s+/)[0]), 'SIGKILL'); } catch {} }
  } catch {}
}

async function prendi(tipo, chi) {
  const lista = POSTI[tipo]; if (!lista) fuori('tipo: finestra | leggero');
  fs.mkdirSync(BASE, {recursive: true});
  const fine = Date.now() + 8 * 60 * 1000;
  while (Date.now() < fine) {
    for (const p of lista) {
      try { fs.mkdirSync(dir(p)); scriviStato(p, {chi, preso: new Date().toISOString()}); console.log(p); return; } catch {}
      try { const t = fs.statSync(statoFile(p)).mtimeMs; if (Date.now() - t > SCADENZA) { uccidi(PORTA[p]); fs.rmSync(dir(p), {recursive: true, force: true}); } }
      catch { // cartella senza stato.json (un browser chiuso che ha riscritto il profilo dopo «libera»): ferma da un minuto, si riprende
        try { if (Date.now() - fs.statSync(dir(p)).mtimeMs > 60000) { uccidi(PORTA[p]); fs.rmSync(dir(p), {recursive: true, force: true}); } } catch {} }
    }
    await sleep(15000);
  }
  fuori(`OCCUPATO: nessun posto «${tipo}» libero; riprova fra poco (intanto lavora su altro).`, 3);
}

async function avvia(posto, modo, cartella) {
  if (!fs.existsSync(dir(posto))) fuori(`il posto ${posto} non è tuo: prima «prendi»`);
  if (!cartella) fuori('serve la cartella delle foto');
  fs.mkdirSync(cartella, {recursive: true});
  const {chrome, shell} = await eseguibili();
  const porta = PORTA[posto]; uccidi(porta);
  const profilo = path.join(dir(posto), 'profilo'); fs.rmSync(profilo, {recursive: true, force: true});
  const mobile = modo === 'mobile'; const [w, h] = mobile ? [430, 932] : [1440, 900];
  const conFinestra = posto.startsWith('f');
  const args = [`--remote-debugging-port=${porta}`, `--user-data-dir=${profilo}`, '--no-first-run', '--no-default-browser-check', '--disable-search-engine-choice-screen',
    '--autoplay-policy=no-user-gesture-required', '--hide-scrollbars', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader',
    '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-features=CalculateNativeWinOcclusion',
    '--force-device-scale-factor=1', `--window-size=${w},${h}`, `--lang=${process.env.METODO_LINGUA || 'it-IT'}`];
  const usaShell = !conFinestra && mobile && shell;
  if (conFinestra) { if (process.env.WAYLAND_DISPLAY) args.push('--ozone-platform=wayland'); else if (!process.env.DISPLAY) fuori('il posto con la finestra vuole uno schermo (WAYLAND_DISPLAY o DISPLAY): usa un posto «leggero»'); }
  else if (!usaShell) args.push('--headless=new');
  if (mobile) args.push(`--user-agent=${UA_MOBILE}`, '--touch-events=enabled');
  args.push('about:blank');
  const c = spawn(usaShell ? shell : chrome, args, {detached: true, stdio: 'ignore', env: process.env}); c.unref();
  let pronto = false;
  for (let i = 0; i < 40 && !pronto; i++) { try { pronto = (await fetch(`http://127.0.0.1:${porta}/json/version`)).ok; } catch {} if (!pronto) await sleep(500); }
  if (!pronto) fuori(`il browser del posto ${posto} non risponde sulla porta ${porta}`);
  scriviStato(posto, {...leggiStato(posto), modo, cartella, n: 0, scheda: -1, w, h});
  if (mobile && !conFinestra && !usaShell) console.log('(manca la shell senza finestra di Playwright: il telefono senza finestra resta largo almeno 500 px)');
  console.log(`avviato ${posto} (${conFinestra ? 'con finestra' : 'senza finestra'}, ${modo} ${w}×${h}); foto in ${cartella}`);
}

async function pagina(posto) {
  const {pw} = await eseguibili();
  const browser = await pw.chromium.connectOverCDP(`http://127.0.0.1:${PORTA[posto]}`, {timeout: 120000});
  const ctx = browser.contexts()[0]; const pages = ctx.pages().filter(p => !p.url().startsWith('devtools://'));
  const s = leggiStato(posto); const page = pages[s.scheda >= 0 && s.scheda < pages.length ? s.scheda : pages.length - 1];
  return {browser, ctx, pages, page, s};
}

async function descrivi(page) {
  return page.evaluate(() => {
    const vw = innerWidth, vh = innerHeight; const vis = el => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
      return r.width > 2 && r.height > 2 && r.bottom > 0 && r.right > 0 && r.top < vh && r.left < vw && cs.visibility !== 'hidden' && cs.opacity !== '0' ? r : null; };
    const testo = el => (el.innerText || el.value || el.getAttribute('aria-label') || el.getAttribute('placeholder') || el.getAttribute('title') || el.getAttribute('alt') || '').replace(/\s+/g, ' ').trim().slice(0, 70);
    const titoli = [...document.querySelectorAll('h1,h2,h3,h4')].map(el => [el, vis(el)]).filter(x => x[1]).slice(0, 14)
      .map(([el, r]) => `${el.tagName} ${Math.round(parseFloat(getComputedStyle(el).fontSize))}px @${Math.round(r.left)},${Math.round(r.top)} «${testo(el)}»`);
    const sel = 'a[href],button,input,textarea,select,summary,[role=button],[role=link],[role=tab],[role=slider],[tabindex]:not([tabindex="-1"]),[onclick]';
    const visti = new Set();
    const comandi = [...document.querySelectorAll(sel)].map(el => [el, vis(el)]).filter(x => x[1]).map(([el, r]) => {
      const t = testo(el); const k = `${t}|${Math.round(r.left / 8)}|${Math.round(r.top / 8)}`; if (visti.has(k)) return null; visti.add(k);
      return `${el.tagName.toLowerCase()}${el.type ? `[${el.type}]` : ''} «${t}» @${Math.round(r.left + r.width / 2)},${Math.round(r.top + r.height / 2)}`; }).filter(Boolean).slice(0, 45);
    const canvas = [...document.querySelectorAll('canvas')].filter(vis).length, video = [...document.querySelectorAll('video')].filter(vis).length;
    const corpo = (document.body?.innerText || '').replace(/\s+/g, ' ').trim();
    return {url: location.href, titolo: document.title, scroll: `${Math.round(scrollY)} / ${Math.max(0, document.documentElement.scrollHeight - vh)}`, finestra: `${vw}×${vh}`,
      canvas, video, titoli, comandi, testo: corpo.slice(0, 600)};
  }).catch(e => ({errore: String(e).slice(0, 200)}));
}

const nomeFoto = (s, etichetta) => { s.n = (s.n || 0) + 1; return `${String(s.n).padStart(3, '0')}-${(etichetta || 'foto').replace(/[^a-z0-9àèéìòù-]+/gi, '-').slice(0, 40)}`; };
async function scatta(page, file) {
  // CDP diretto: la foto di Playwright si blocca sui siti in WebGL software (1-2 fotogrammi al secondo)
  try {
    const cdp = await page.context().newCDPSession(page);
    const clip = await page.evaluate(() => ({x: scrollX, y: scrollY, width: innerWidth, height: innerHeight, scale: 1 / devicePixelRatio})).catch(() => ({x: 0, y: 0, width: 1408, height: 715, scale: 1}));
    const r = await Promise.race([cdp.send('Page.captureScreenshot', {format: 'jpeg', quality: 72, clip}), sleep(120000).then(() => null)]);
    if (r) { fs.writeFileSync(file, Buffer.from(r.data, 'base64')); return true; }
    console.log('(foto non riuscita: il sito non ha disegnato in 2 minuti)');
  } catch (e) { console.log(`(foto non riuscita: ${String(e).slice(0, 120)})`); }
  return false;
}

const argv = process.argv.slice(2);
const opz = argv.find(a => a.startsWith('--fotogrammi='));
const [quantiF, ogniF] = opz ? opz.split('=')[1].split(',').map(Number) : [0, 0];
const [a1, a2, ...resto] = argv.filter(a => !a.startsWith('--fotogrammi='));
if (a1 === 'prendi') { await prendi(a2, resto[0] || 'anonimo'); process.exit(0); }
const posto = a1, cmd = a2;
if (!PORTA[posto]) fuori('posto sconosciuto (f1, f2, l1…l8). Prima: node passo.mjs prendi finestra|leggero <chi>');
if (cmd === 'avvia') { await avvia(posto, resto[0] || 'desktop', resto[1]); process.exit(0); }
if (cmd === 'libera') { uccidi(PORTA[posto]); await sleep(2000); uccidi(PORTA[posto]); fs.rmSync(dir(posto), {recursive: true, force: true}); await sleep(500); fs.rmSync(dir(posto), {recursive: true, force: true}); console.log(`liberato ${posto}`); process.exit(0); }
if (!fs.existsSync(statoFile(posto))) fuori(`il posto ${posto} non è avviato`);

const {ctx, pages, page, s} = await pagina(posto);
// il registratore del movimento: sulle pagine che si aprono durante questo comando e su quella già aperta
await ctx.addInitScript(registra).catch(() => {});
await page.evaluate(registra).catch(() => {});
await page.evaluate(leggi, true).catch(() => {}); // si azzera: conta solo ciò che si muove da questo gesto
await page.evaluate(gesto => { window.__movimento.gesto = gesto; }, {comando: cmd, argomenti: resto}).catch(() => {});
const num = (v, d) => (v === undefined || v === '' ? d : Number(v));
let attesa = 2500, etichetta = cmd;
const tocca = async (x, y) => { const cdp = await page.context().newCDPSession(page); await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [{x, y}]}); await sleep(60); await cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []}); };
const sequenza = [], tempiSequenza = [], nome = nomeFoto(s, cmd), inizioGesto = Date.now();
// La raccolta parte insieme al gesto: include anche trascinamenti e pressioni lunghe.
const campionamento = (async () => {
  if (!(quantiF > 0) || cmd === 'foto') return;
  for (let i = 0; i < quantiF; i++) {
    const f = path.join(s.cartella, `${nome}-seq-${String(i + 1).padStart(2, '0')}.jpg`);
    const inizio = Date.now() - inizioGesto;
    if (await scatta(page, f)) { sequenza.push(f); tempiSequenza.push({file: f, inizio, fine: Date.now() - inizioGesto}); }
    await sleep(ogniF || 80);
  }
})();
try {
  switch (cmd) {
    case 'vai': await page.goto(resto[0], {waitUntil: 'domcontentloaded', timeout: 90000}).catch(e => console.log(`(caricamento: ${String(e).slice(0, 100)})`)); attesa = num(resto[1], 6000); etichetta = 'vai'; break;
    case 'clic': if (s.modo === 'mobile') await tocca(num(resto[0]), num(resto[1])); else await page.mouse.click(num(resto[0]), num(resto[1]));
      attesa = num(resto[2], 2500); etichetta = `clic-${resto[0]}-${resto[1]}`; break;
    case 'clic-testo': { const loc = page.getByText(resto[0], {exact: false}).filter({visible: true}).first();
      await loc.click({timeout: 8000}).catch(async () => { await page.getByRole('button', {name: resto[0]}).first().click({timeout: 5000}); }); attesa = num(resto[1], 2500); etichetta = `clic-${resto[0]}`; break; }
    case 'tieni': await page.mouse.move(num(resto[0]), num(resto[1])); await page.mouse.down(); await sleep(num(resto[2], 3000)); await page.mouse.up(); attesa = num(resto[3], 2000); etichetta = 'tieni'; break;
    case 'muovi': await page.mouse.move(num(resto[0]), num(resto[1]), {steps: 12}); attesa = num(resto[2], 1500); etichetta = 'muovi'; break;
    case 'scorri': await page.mouse.move(s.w / 2, s.h / 2); await page.mouse.wheel(0, num(resto[0], 600)); attesa = num(resto[1], 2500); etichetta = `scorri-${resto[0]}`; break;
    case 'trascina': {
      const [x1, y1, x2, y2] = [num(resto[0]), num(resto[1]), num(resto[2]), num(resto[3])];
      if (s.modo === 'mobile') {
        // al telefono si trascina con il dito (eventi di tocco), non con il mouse: la pagina scorre come sotto un dito vero
        const cdp = await page.context().newCDPSession(page);
        await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [{x: x1, y: y1}]});
        for (let i = 1; i <= 20; i++) { await cdp.send('Input.dispatchTouchEvent', {type: 'touchMove', touchPoints: [{x: x1 + (x2 - x1) * i / 20, y: y1 + (y2 - y1) * i / 20}]}); await sleep(16); }
        await cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []});
      } else { await page.mouse.move(x1, y1); await page.mouse.down(); await page.mouse.move(x2, y2, {steps: 20}); await page.mouse.up(); }
      attesa = num(resto[4], 2000); etichetta = 'trascina'; break; }
    case 'scrivi': await page.keyboard.type(resto[0], {delay: 60}); attesa = num(resto[1], 1500); etichetta = 'scrivi'; break;
    case 'tasto': await page.keyboard.press(resto[0]); attesa = num(resto[1], 2000); etichetta = `tasto-${resto[0]}`; break;
    case 'aspetta': attesa = num(resto[0], 3000); etichetta = 'aspetta'; break;
    case 'indietro': await page.goBack({waitUntil: 'domcontentloaded', timeout: 60000}).catch(e => console.log(`(indietro: ${String(e).slice(0, 100)})`)); attesa = num(resto[0], 4000); etichetta = 'indietro'; break;
    case 'avanti': await page.goForward({waitUntil: 'domcontentloaded', timeout: 60000}).catch(e => console.log(`(avanti: ${String(e).slice(0, 100)})`)); attesa = num(resto[0], 4000); etichetta = 'avanti'; break;
    case 'foto': attesa = 0; etichetta = resto[0] || 'foto'; break;
    case 'schede': pages.forEach((p, i) => console.log(`${i}: ${p.url()}`)); process.exit(0);
    case 'scheda': s.scheda = num(resto[0], -1); scriviStato(posto, s); console.log(`scheda ${s.scheda}`); process.exit(0);
    default: fuori(`comando sconosciuto: ${cmd}`);
  }
} catch (e) { console.log(`(azione non riuscita: ${String(e).slice(0, 160)})`); }
await campionamento;
attesa = Math.max(0, attesa - (Date.now() - inizioGesto));
await sleep(attesa);
// se l'azione ha aperto una scheda nuova, la si segue
const ora = page.context().pages().filter(p => !p.url().startsWith('devtools://'));
const attiva = ora.length > pages.length && s.scheda < 0 ? ora[ora.length - 1] : page;
if (attiva !== page) console.log('(si è aperta una scheda nuova: la seguo)');
const file = path.join(s.cartella, `${nome}.jpg`);
await scatta(attiva, file); scriviStato(posto, s);
const mosso = await attiva.evaluate(leggi, true).catch(() => null);
let movimento = null;
if (mosso && (mosso.voci.length || mosso.gsap.length || mosso.fotogrammi.length)) {
  movimento = {animazioni: mosso.voci.length, gruppi: raggruppa(mosso.voci), gsap: mosso.gsap.slice(0, 12), lenis: mosso.lenis, aFotogrammi: mosso.fotogrammi.slice(0, 8)};
}
const d = await descrivi(attiva);
fs.writeFileSync(path.join(s.cartella, `${nome}.movimento.json`), JSON.stringify({gesto: cmd, argomenti: resto,
  pagina: d.url, viewport: d.finestra, misurato: new Date().toISOString(), sequenza: tempiSequenza,
  intervalloRichiesto: ogniF || null, ...mosso}, null, 1));
if (sequenza.length) console.log(`SEQUENZA ${sequenza.length} foto: ${sequenza[0]} … ${sequenza.at(-1)}`);
console.log(`FOTO ${file}  (le coordinate della foto sono quelle da usare nei clic)`);
console.log(JSON.stringify({...d, movimento}, null, 1));
process.exit(0);
