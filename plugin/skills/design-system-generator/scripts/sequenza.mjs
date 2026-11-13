// Il movimento da guardare e da mostrare: i primi secondi di una pagina, o un gesto, come foglio di fotogrammi (per chi
// giudica: un modello legge le immagini, non i video), come fotogrammi singoli a grandezza vera e come video (per chi
// decide). Serve alle direzioni rese e al giudizio (references/direzione.md, references/giudizio.md).
// Uso: node scripts/sequenza.mjs <indirizzo | cartella del sito> <cartella di uscita> [opzioni]
//   --misure 1440x900,390x844         le misure della finestra
//   --istanti 0,0.25,0.5,1,1.5,2,3,4,5  i secondi dall'arrivo, o dal gesto, a cui scattare
//   --gesto scorri | premi:<selettore> | punta:<selettore>   senza gesto si guarda l'arrivo
//   --attesa 1500                     i millisecondi di pagina ferma prima del gesto
//   --nome arrivo                     il nome della sequenza nei file
//   --pagina index.html               la pagina da aprire quando si passa una cartella
//   --tema light|dark   --ridotto (con «riduci movimento»)   --senza-video
//   --consenso                        prima di registrare chiude l'avviso dei cookie in una visita a parte, così non
//                                     copre il primo schermo e non blocca lo scorrimento (siti di altri)
// Una cartella si serve da sé su una porta locale. I tempi sono quelli della macchina: ogni fotogramma porta l'istante
// chiesto e quello in cui è stato scattato davvero. In un browser senza finestra audio e video possono correre più del
// tempo reale: se succede lo strumento lo dice (OROLOGIO) e i tempi letti da quei media non valgono.
import http from 'node:http';
import {createReadStream, existsSync, mkdirSync, renameSync, rmSync, statSync, writeFileSync} from 'node:fs';
import {extname, join, resolve, sep} from 'node:path';
import {pathToFileURL} from 'node:url';
import {avvia, chiudiConsenso} from './lib/comune.mjs';

const BANDIERE = ['senza-video', 'ridotto', 'consenso'], opz = {}, posizionali = [];
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (!a.startsWith('--')) { posizionali.push(a); continue; }
  const k = a.slice(2); opz[k] = BANDIERE.includes(k) ? true : process.argv[++i];
}
const [origine, uscitaArg] = posizionali;
if (!origine || !uscitaArg) { console.error('Uso: node scripts/sequenza.mjs <indirizzo | cartella del sito> <cartella di uscita> [--misure …] [--istanti …] [--gesto …]'); process.exit(2); }
const MISURE = (opz.misure || '1440x900,390x844').split(',').map(x => x.split('x').map(Number));
const ISTANTI = (opz.istanti || '0,0.25,0.5,1,1.5,2,3,4,5').split(',').map(Number).sort((a, b) => a - b);
const gesto = opz.gesto || '', nome = opz.nome || (gesto ? gesto.split(':')[0] : 'arrivo'), attesa = +(opz.attesa ?? 1500);
if (MISURE.some(m => m.length !== 2 || m.some(n => !(n > 0))) || !ISTANTI.length || ISTANTI.some(n => !(n >= 0))) { console.error('Misure come 1440x900,390x844 e istanti come 0,0.5,1 (secondi)'); process.exit(2); }
if (gesto && !/^(scorri|premi:.+|punta:.+)$/.test(gesto)) { console.error(`Gesto non riconosciuto: ${gesto}. Valgono scorri, premi:<selettore>, punta:<selettore>`); process.exit(2); }
const uscita = resolve(uscitaArg), dirFotogrammi = join(uscita, 'fotogrammi');
mkdirSync(dirFotogrammi, {recursive: true});

// ---------- una cartella si serve da sé ----------
const TIPI = {'.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.gif': 'image/gif',
  '.mp3': 'audio/mpeg', '.opus': 'audio/ogg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.mp4': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf', '.riv': 'application/octet-stream', '.wasm': 'application/wasm'};
function servi(radice) {
  const s = http.createServer((req, res) => {
    let f = resolve(join(radice, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
    if (f !== radice && !f.startsWith(radice + sep)) { res.writeHead(403).end(); return; }
    if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
    if (!existsSync(f)) { res.writeHead(404).end(); return; }
    const dim = statSync(f).size, tipo = TIPI[extname(f).toLowerCase()] || 'application/octet-stream';
    // audio e video chiedono pezzi del file: senza le risposte parziali non si possono riprendere né far scorrere
    const r = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
    if (r) {
      const da = r[1] ? +r[1] : 0, a = r[2] ? Math.min(+r[2], dim - 1) : dim - 1;
      res.writeHead(206, {'content-type': tipo, 'content-range': `bytes ${da}-${a}/${dim}`, 'accept-ranges': 'bytes', 'content-length': a - da + 1});
      createReadStream(f, {start: da, end: a}).pipe(res);
    } else { res.writeHead(200, {'content-type': tipo, 'accept-ranges': 'bytes', 'content-length': dim}); createReadStream(f).pipe(res); }
  });
  return new Promise(ok => s.listen(0, '127.0.0.1', () => ok(s)));
}
let server = null, indirizzo = origine;
if (!/^[a-z]+:\/\//i.test(origine)) {
  const radice = resolve(origine);
  if (!existsSync(radice) || !statSync(radice).isDirectory()) { console.error(`Non è un indirizzo né una cartella: ${origine}`); process.exit(2); }
  server = await servi(radice);
  indirizzo = `http://127.0.0.1:${server.address().port}/${opz.pagina || 'index.html'}`;
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
const virgola = n => String(n).replace('.', ',');
// Che cosa dice la pagina del proprio tempo: serve a capire se orologio e media corrono come il tempo vero
const stato = p => p.evaluate(() => ({y: Math.round(scrollY), perf: performance.now(),
  media: [...document.querySelectorAll('audio, video')].map(m => ({src: m.currentSrc, t: m.currentTime, fermo: m.paused || m.ended}))})).catch(() => null);

const b = await avvia('chromium');
const foglio = await b.newPage({deviceScaleFactor: 1});
let difetti = 0; const fatte = [];
for (const [w, h] of MISURE) {
  const telefono = w < 900, base = `${nome}-${w}x${h}`, errori = [];
  const vista = {viewport: {width: w, height: h}, deviceScaleFactor: 1, locale: 'it-IT', colorScheme: opz.tema === 'dark' ? 'dark' : 'light',
    reducedMotion: opz.ridotto ? 'reduce' : 'no-preference', ...(telefono ? {isMobile: true, hasTouch: true} : {})};
  // l'avviso dei cookie si chiude in una visita a parte, senza video; la scelta passa alla registrazione con i dati salvati
  let consenso = null, memoria;
  if (opz.consenso) {
    const prima = await b.newContext(vista), q = await prima.newPage();
    try { await q.goto(indirizzo, {waitUntil: 'load'}); await sleep(attesa); consenso = await chiudiConsenso(q); memoria = await prima.storageState(); }
    catch (e) { errori.push(`consenso: ${e.message.split('\n')[0]}`); }
    await prima.close();
  }
  const ctx = await b.newContext({...vista, ...(memoria ? {storageState: memoria} : {}),
    ...(opz['senza-video'] ? {} : {recordVideo: {dir: uscita, size: {width: w, height: h}}})});
  const p = await ctx.newPage();
  p.on('pageerror', e => errori.push(String(e).split('\n')[0]));
  p.on('requestfailed', r => errori.push(`richiesta fallita: ${r.url()}`));
  let t0 = 0;
  try {
    if (!gesto) { await p.goto(indirizzo, {waitUntil: 'commit'}); t0 = Date.now(); }
    else {
      await p.goto(indirizzo, {waitUntil: 'load'}); await sleep(attesa);
      if (gesto === 'scorri') {
        // scorrimento a velocità costante dall'inizio alla fine della pagina, per tutta la durata della sequenza; «instant»
        // perché con scroll-behavior: smooth nella pagina le chiamate a ogni fotogramma si annullano e la pagina non si muove
        t0 = Date.now();
        await p.evaluate(ms => { const d = document.documentElement.scrollHeight - innerHeight, s = performance.now();
          const passo = () => { const q = Math.min(1, (performance.now() - s) / ms); scrollTo({top: d * q, behavior: 'instant'}); if (q < 1) requestAnimationFrame(passo); }; requestAnimationFrame(passo); }, Math.max(ISTANTI.at(-1) * 1000, 1));
      } else {
        const selettore = gesto.slice(gesto.indexOf(':') + 1);
        if (gesto.startsWith('premi:')) await p.click(selettore, {timeout: 5000}); else await p.hover(selettore, {timeout: 5000});
        t0 = Date.now();
      }
    }
  } catch (e) { errori.push(e.message.split('\n')[0]); }

  const fotogrammi = []; let primo = null, ultimo = null;
  if (t0) for (const [i, s] of ISTANTI.entries()) {
    const manca = t0 + s * 1000 - Date.now(); if (manca > 0) await sleep(manca);
    const scattato = (Date.now() - t0) / 1000, file = `${base}-f${String(i + 1).padStart(2, '0')}.jpg`;
    try { await p.screenshot({path: join(dirFotogrammi, file), type: 'jpeg', quality: 82, animations: 'allow'}); }
    catch (e) { errori.push(`fotogramma a ${virgola(s)} s: ${e.message.split('\n')[0]}`); continue; }
    const st = await stato(p), macchina = Date.now();
    if (st) { primo ||= {...st, macchina}; ultimo = {...st, macchina}; }
    fotogrammi.push({file, chiesto: s, scattato: +scattato.toFixed(2), scorrimento: st?.y ?? null});
  }
  // l'orologio: se il tempo della pagina o dei media corre diversamente da quello della macchina, lo si dice
  const orologio = {pagina: null, media: []};
  if (primo && ultimo && ultimo.macchina - primo.macchina >= 800) {
    const dm = ultimo.macchina - primo.macchina;
    orologio.pagina = +((ultimo.perf - primo.perf) / dm).toFixed(2);
    ultimo.media.forEach((m, i) => { const m0 = primo.media[i]; if (!m0 || m0.src !== m.src || m0.fermo || m.fermo || m.t <= m0.t) return;
      orologio.media.push({src: m.src, rapporto: +(((m.t - m0.t) * 1000) / dm).toFixed(2)}); });
  }
  const video = p.video();
  await ctx.close();
  let fileVideo = null;
  if (video) { try { const da = await video.path(); fileVideo = `${base}.webm`; renameSync(da, join(uscita, fileVideo)); } catch (e) { errori.push(`video: ${e.message.split('\n')[0]}`); fileVideo = null; } }

  // il foglio: i fotogrammi in fila, ognuno con il suo istante, in una pagina disegnata da Chromium
  let fileFoglio = null;
  if (fotogrammi.length) {
    const colonne = Math.min(fotogrammi.length, telefono ? 8 : 3), larghezza = telefono ? 190 : 520;
    const html = `<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#1c1c1c;font:14px sans-serif;color:#fff}h1{font-size:15px;margin:0;padding:8px 8px 0;font-weight:600}
      .g{display:grid;grid-template-columns:repeat(${colonne},${larghezza}px);gap:8px;padding:8px}figure{margin:0}img{width:100%;display:block}figcaption{padding:0 0 3px}</style>
      <h1>${nome} · ${w}×${h}${gesto ? ` · ${gesto.replace(/[<&]/g, '')}` : ''}${opz.ridotto ? ' · movimento ridotto' : ''}</h1>
      <div class="g">${fotogrammi.map(f => `<figure><figcaption>${virgola(f.chiesto)} s${Math.abs(f.scattato - f.chiesto) > 0.1 ? ` (scattato a ${virgola(f.scattato)} s)` : ''}</figcaption><img src="fotogrammi/${f.file}"></figure>`).join('')}</div>`;
    const pagina = join(uscita, `.foglio-${base}.html`); writeFileSync(pagina, html);
    await foglio.setViewportSize({width: colonne * larghezza + 8 * (colonne + 1), height: 100});
    await foglio.goto(pathToFileURL(pagina).href, {waitUntil: 'load'}); rmSync(pagina);
    fileFoglio = `${base}-foglio.jpg`;
    await foglio.screenshot({path: join(uscita, fileFoglio), type: 'jpeg', quality: 80, fullPage: true});
  }
  if (fotogrammi.length < ISTANTI.length && !errori.length) errori.push('mancano fotogrammi');
  difetti += errori.length;
  writeFileSync(join(uscita, `${base}.json`), JSON.stringify({pagina: indirizzo, misura: `${w}x${h}`, sequenza: nome, gesto: gesto || null, ridotto: !!opz.ridotto, ...(opz.consenso ? {consenso} : {}),
    istanti: ISTANTI, fotogrammi, foglio: fileFoglio, video: fileVideo, orologio, errori, misurato: new Date().toISOString()}, null, 1));
  fatte.push(base);
  console.log(`SEQUENZA ${nome} ${w}×${h}: ${fotogrammi.length} fotogrammi${fileFoglio ? ` · foglio ${fileFoglio}` : ''}${fileVideo ? ` · video ${fileVideo}` : ''}`);
  if (opz.consenso) console.log(consenso ? `  avviso dei cookie chiuso prima di registrare: «${consenso}»` : '  nessun avviso dei cookie trovato da chiudere');
  if (orologio.pagina !== null && Math.abs(orologio.pagina - 1) > 0.15) console.log(`  ⚠ OROLOGIO: il tempo della pagina avanza ${virgola(orologio.pagina)}× rispetto a quello vero`);
  for (const m of orologio.media) if (Math.abs(m.rapporto - 1) > 0.25) console.log(`  ⚠ OROLOGIO: un audio o un video avanza ${virgola(m.rapporto)}× rispetto al tempo vero: i tempi letti da lì non valgono`);
  for (const e of errori) console.log(`  ERRORE ${e}`);
}
await b.close();
server?.close();
console.log(`${fatte.length} sequenze in ${uscita}${difetti ? `, con ${difetti} errori` : ''}. Il foglio serve a giudicare che cosa si muove e quando; i dettagli si guardano nei fotogrammi a grandezza vera, il ritmo nel video.`);
process.exitCode = difetti ? 1 : 0;
