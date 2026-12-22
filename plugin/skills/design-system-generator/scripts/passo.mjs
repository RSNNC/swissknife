#!/usr/bin/env node
// La visita con i gesti: un passo alla volta su un Chromium che resta aperto fra un comando e l'altro. Si fa un gesto,
// si guarda la foto, si decide il gesto dopo: niente liste di clic scritte prima (references/riferimenti.md, sezione 3).
// Dopo ogni gesto dice anche che cosa si è mosso (durata, ritardo, curva, che cosa cambia, su quale elemento; le
// animazioni GSAP; ciò che cambia a ogni fotogramma) e lo salva accanto alla foto. Con --fotogrammi=N[,ms] fotografa
// la coreografia mentre succede, N foto a distanza di ms, invece di una sola alla fine.
//
//   node passo.mjs prendi finestra|leggero <chi>     → stampa il posto con il suo segno (es. l3:9f2c1a7e); aspetta fino a
//                                                       ~8 min se i posti sono presi o la macchina non ha risorse
//   node passo.mjs <posto:segno> avvia desktop|mobile <cartella-foto> [--ridotto] [--scuro] [--colori-forzati]
//                                                       [--carattere=125|150|200] [--zoom=125|150|200]
//   node passo.mjs <posto:segno> vai <url> [attesa-ms]
//   node passo.mjs <posto:segno> clic <x> <y> [attesa]        clic-testo "<testo>" [attesa]
//   node passo.mjs <posto:segno> tieni <x> <y> <ms> [attesa]  muovi <x> <y> [attesa]
//   node passo.mjs <posto:segno> scorri <dy> [attesa]         trascina <x1> <y1> <x2> <y2> [attesa]
//   node passo.mjs <posto:segno> scrivi "<testo>" [attesa]    tasto <Tasto> [attesa]
//   node passo.mjs <posto:segno> aspetta <ms>                 foto [etichetta]
//   node passo.mjs <posto:segno> indietro [attesa]            avanti [attesa]   (i tasti del browser)
//   node passo.mjs <posto:segno> schede                       scheda <n>
//   node passo.mjs <posto:segno> valuta "<espressione JS>"    → il valore, senza foto (letture nella pagina)
//   node passo.mjs <posto:segno> libera                       → chiude il browser e libera il posto
//   node passo.mjs stato                                      → posti, proprietari, consumi, posti ancora possibili
//   node passo.mjs pulisci [--tutti]                          → libera i posti abbandonati (con --tutti: tutti)
//   ogni gesto accetta --fotogrammi=8,80 (otto foto, una ogni 80 ms, a partire dal gesto)
//
// «finestra» = Chromium con la finestra e il WebGL in software (siti 3D che senza finestra restano vuoti; al massimo
// due insieme). «leggero» = senza finestra: usa la scheda grafica se la macchina ne ha una che funziona, altrimenti il
// WebGL va in software; «avvia» dice quale delle due, misurata nel browser acceso. Quanti posti si aprono insieme lo
// decide «prendi» dalle risorse della macchina (lib/posti.mjs), non il numero dei posti: ogni browser costa fino a ~250
// processi e ~700 MB, e un container che finisce i processi fa cadere anche l'host con tutti i suoi worker.
//
// Ogni posto ha un servizio (questo stesso file, con --servizio) che tiene aperti il browser e l'emulazione chiesta ad
// «avvia»: movimento ridotto, tema scuro, colori forzati, testo e zoom con la definizione di lib/comune.mjs. Il servizio
// esegue un comando alla volta, rifiuta chi non ha il segno del posto e chiude il browser quando la sessione che ha preso
// il posto finisce o il posto resta fermo 25 minuti. Se il servizio cade, il browser si chiude con lui.
// I posti sono cartelle in METODO_POSTI (di solito /tmp/metodo-posti). Playwright si prende dal progetto o da PLAYWRIGHT=…
import {spawn} from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {playwright, fontiCarattere, vistaZoom, PERCENTUALI_TESTO} from './lib/comune.mjs';
import {registra, leggi, raggruppa} from './lib/movimento.mjs';
import {BATTITO_MS, disponibili, prenota, rilascia, rinnova} from './lib/registro.mjs';
import {LEGGI_RENDERER, descriviGrafica, modiGrafica, tipoGrafica} from './lib/ambiente.mjs';
import {limiti, consumo, prossimoNumero, proprietario, vivo, statoProcesso, elencoPid} from './lib/posti.mjs';

const BASE = process.env.METODO_POSTI || '/tmp/metodo-posti';
const POSTI = {finestra: ['f1', 'f2'], leggero: ['l1', 'l2', 'l3', 'l4', 'l5', 'l6', 'l7', 'l8']};
const TUTTI = [...POSTI.finestra, ...POSTI.leggero];
const UA_MOBILE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1';
const SCADENZA = 25 * 60 * 1000; // un posto fermo da 25 minuti si considera abbandonato
const QUESTO = fileURLToPath(import.meta.url);

const sleep = ms => new Promise(r => setTimeout(r, ms));
const dir = posto => path.join(BASE, posto);
const statoFile = posto => path.join(dir(posto), 'stato.json');
const registro = posto => path.join(dir(posto), 'servizio.log');
const leggiStato = posto => { try { return JSON.parse(fs.readFileSync(statoFile(posto), 'utf8')); } catch { return null; } };
// lo stato contiene il segno del posto: lo legge solo l'utente (la cartella dei posti nasce 0700, i file 0600)
const scriviStato = (posto, s) => { const t = `${statoFile(posto)}.${process.pid}`; fs.writeFileSync(t, JSON.stringify(s, null, 1), {mode: 0o600}); fs.renameSync(t, statoFile(posto)); };
const ora = () => new Date().toISOString();
const orario = iso => (iso ? new Date(iso).toTimeString().slice(0, 5) : '?');
const fuori = (msg, code = 1) => { console.error(msg); process.exit(code); };

// ---------- I processi di un posto ----------
// Il servizio è capo del suo gruppo di processi (si avvia staccato); Playwright avvia il browser in un gruppo suo.
const gruppi = s => [vivo(s?.servizio) && s.servizio.pid, vivo(s?.browser) && s.browser.pgid].filter(Boolean);
const consumoPosto = s => consumo(gruppi(s));
const uccidiGruppo = pgid => { if (pgid && pgid !== process.pid) try { process.kill(-pgid, 'SIGKILL'); } catch {} };
// I browser rimasti senza servizio (anche quelli delle versioni precedenti, lanciati con la porta) si riconoscono dal
// profilo nella riga di comando. Mai pkill -f: troverebbe anche la shell che lo lancia.
function uccidiProfilo(posto) {
  const segno = `--user-data-dir=${path.join(dir(posto), 'profilo')}`;
  for (const p of elencoPid()) {
    let riga = ''; try { riga = fs.readFileSync(`/proc/${p}/cmdline`, 'utf8'); } catch { continue; }
    if (riga.split('\0').includes(segno)) uccidiGruppo(statoProcesso(p)?.pgid);
  }
}
// subito: senza aspettare la chiusura ordinata (dentro il lucchetto, per i posti abbandonati)
async function fermaServizio(s, subito = false) {
  if (vivo(s?.servizio) && subito) uccidiGruppo(s.servizio.pid);
  else if (vivo(s?.servizio)) {
    try { process.kill(s.servizio.pid, 'SIGTERM'); } catch {}
    for (let i = 0; i < 40 && vivo(s.servizio); i++) await sleep(250);
    if (vivo(s.servizio)) uccidiGruppo(s.servizio.pid);
  }
  if (vivo(s?.browser)) uccidiGruppo(s.browser.pgid);
}
async function liberaPosto(posto, s, subito = false) {
  await fermaServizio(s, subito); uccidiProfilo(posto);
  fs.rmSync(dir(posto), {recursive: true, force: true});
  if (s?.prenotazione) rilascia(s.prenotazione);
}
// Perché un posto è abbandonato (null se non lo è)
function abbandonato(posto, s) {
  if (!s) { try { return Date.now() - fs.statSync(dir(posto)).mtimeMs > 60000 ? 'cartella senza stato' : null; } catch { return null; } }
  if (!s.segno) { // un posto di una versione precedente di passo.mjs: vale solo la scadenza, misurata sul file
    const fermo = Date.now() - (fs.statSync(statoFile(posto), {throwIfNoEntry: false})?.mtimeMs ?? 0);
    return fermo > SCADENZA ? `preso da una versione precedente e fermo da ${Math.round(fermo / 60000)} minuti` : null;
  }
  if (s.proprietario && !vivo(s.proprietario)) return `la sessione che lo aveva preso («${s.chi}») è finita`;
  const fermo = Date.now() - Date.parse(s.ultimo || s.preso || 0);
  if (fermo > SCADENZA) return `fermo da ${Math.round(fermo / 60000)} minuti`;
  return null;
}

// Il lucchetto di tutti i posti: la scelta del posto e il conto delle risorse avvengono insieme, uno alla volta
async function conLucchetto(fatto) {
  fs.mkdirSync(BASE, {recursive: true, mode: 0o700});
  const l = path.join(BASE, '.lucchetto'), fine = Date.now() + 60000;
  for (;;) {
    try { fs.mkdirSync(l); break; } catch {}
    try { if (Date.now() - fs.statSync(l).mtimeMs > 30000) fs.rmSync(l, {recursive: true, force: true}); } catch {}
    if (Date.now() > fine) fuori('il lucchetto dei posti non si libera: riprova fra poco', 3);
    await sleep(150);
  }
  try { return await fatto(); } finally { fs.rmSync(l, {recursive: true, force: true}); }
}

// ---------- prendi, stato, pulisci ----------
async function prendi(tipo, chi) {
  const lista = POSTI[tipo]; if (!lista) fuori('tipo: finestra | leggero');
  const fine = Date.now() + 8 * 60 * 1000; let detto = '';
  while (Date.now() < fine) {
    const esito = await conLucchetto(async () => {
      for (const p of TUTTI) if (fs.existsSync(dir(p))) { const s = leggiStato(p), m = abbandonato(p, s); if (m) { await liberaPosto(p, s, true); console.error(`(ripreso ${p}: ${m})`); } }
      const liberi = lista.filter(p => !fs.existsSync(dir(p)));
      if (!liberi.length) return {attesa: `nessun posto «${tipo}» libero`};
      const locali = TUTTI.map(leggiStato).filter(s => s && !s.prenotazione).map(consumoPosto);
      const r = prenota({tipo: 'passo', chi, locali});
      if (!r.id) return {attesa: `la macchina non regge un altro browser (${r.motivi.join('; ')})`};
      const posto = liberi[0], segno = crypto.randomBytes(4).toString('hex');
      try {
        fs.mkdirSync(dir(posto), {mode: 0o700});
        scriviStato(posto, {chi, segno, prenotazione: r.id, preso: ora(), ultimo: ora(), proprietario: proprietario()});
        spawn(process.execPath, [QUESTO, '--custodisci', posto, r.id], {detached: true, stdio: 'ignore'}).unref();
      } catch (e) { rilascia(r.id); throw e; }
      return {posto, segno};
    });
    if (esito.posto) {
      console.log(`${esito.posto}:${esito.segno}`);
      console.error(`(posto ${esito.posto} a «${chi}»: in ogni comando usa ${esito.posto}:${esito.segno}; alla fine «libera»)`);
      return;
    }
    if (esito.attesa !== detto) { console.error(`(in attesa: ${esito.attesa})`); detto = esito.attesa; }
    await sleep(15000);
  }
  fuori(`OCCUPATO: ${detto}. Riprova fra poco (intanto lavora su altro).`, 3);
}

function stato() {
  const l = limiti(), righe = [], presi = [];
  for (const p of TUTTI) {
    if (!fs.existsSync(dir(p))) continue;
    const s = leggiStato(p), c = consumoPosto(s); if (!s?.prenotazione) presi.push(c);
    const m = abbandonato(p, s);
    righe.push(`${p}  ${s ? `«${s.chi}» dalle ${orario(s.preso)}, ultimo comando ${orario(s.ultimo)}` : 'senza stato'}` +
      `${s?.servizio ? (vivo(s.servizio) ? '' : ', servizio fermo') : ', non avviato'}${s?.proprietario ? (vivo(s.proprietario) ? '' : ', sessione finita') : ''}` +
      `; ${c.processi} processi, ${c.thread} thread, ${c.rssMB} MB${s?.cartella ? `; foto in ${s.cartella}` : ''}${m ? `  ← ABBANDONATO: ${m}` : ''}`);
  }
  const macchina = `${l.processi ? `processi ${l.processi.attuali}/${l.processi.max}` : 'limite dei processi non noto'}, memoria libera ${l.liberaMB} MB, carico ${l.carico.toFixed(1)} su ${l.cpu} CPU`;
  console.log(`macchina: ${macchina}\n${righe.length ? righe.join('\n') : 'nessun posto preso'}\nposti che si possono ancora prendere adesso: ${disponibili(l, presi, TUTTI.length - righe.length)}`);
}

async function pulisci(tutti) {
  await conLucchetto(async () => {
    let n = 0;
    for (const p of TUTTI) {
      if (!fs.existsSync(dir(p))) { uccidiProfilo(p); continue; }
      const s = leggiStato(p), m = tutti ? 'pulisci --tutti' : abbandonato(p, s);
      if (m) { await liberaPosto(p, s, true); console.log(`liberato ${p}: ${m}`); n++; }
    }
    if (!n) console.log('nessun posto abbandonato');
  });
  // Gli altri Chromium della macchina non sono dei posti: si elencano, non si chiudono
  const altri = [];
  for (const p of elencoPid()) {
    const s = statoProcesso(p); if (!s || !/chrom/i.test(s.nome) || s.pgid !== p) continue;
    let riga = ''; try { riga = fs.readFileSync(`/proc/${p}/cmdline`, 'utf8').split('\0').filter(Boolean).join(' '); } catch { continue; }
    if (/--type=/.test(riga) || riga.includes(`--user-data-dir=${BASE}/`)) continue;
    altri.push(`  gruppo ${p} (${consumo([p]).processi} processi, ${consumo([p]).rssMB} MB): ${riga.slice(0, 140)}`);
  }
  if (altri.length) console.log(`altri Chromium in esecuzione, non dei posti (chiudili solo se sono tuoi, con kill -9 -<gruppo>):\n${altri.join('\n')}`);
}

// ---------- I comandi verso il servizio ----------
function mio(posto, segno) {
  const s = leggiStato(posto);
  if (!s) fuori(`il posto ${posto} non è preso (o è stato liberato): prima «prendi»`, 4);
  if (!segno) fuori(`manca il segno del posto: usa ${posto}:<segno> come lo ha stampato «prendi»`, 4);
  if (s.segno !== segno) fuori(`il posto ${posto} non è tuo: è di «${s.chi}» dalle ${orario(s.preso)}. Usa il posto che ti ha dato «prendi», con il suo segno.`, 4);
  return s;
}
function chiedi(s, percorso, corpo) {
  return new Promise((ok, no) => {
    const dati = JSON.stringify(corpo);
    const r = http.request({host: '127.0.0.1', port: s.servizio.porta, path: percorso, method: 'POST', headers: {'content-type': 'application/json', 'content-length': Buffer.byteLength(dati)}}, res => {
      let t = ''; res.setEncoding('utf8'); res.on('data', x => { t += x; }); res.on('end', () => { try { ok(JSON.parse(t)); } catch { no(new Error(t.slice(0, 200))); } });
    });
    r.on('error', no); r.setTimeout(0); r.end(dati);
  });
}

async function avvia(posto, s, modo, cartella, opzioni) {
  if (!['desktop', 'mobile'].includes(modo)) fuori('modo: desktop | mobile');
  if (!cartella || cartella.startsWith('--')) fuori('serve la cartella delle foto');
  const opz = {ridotto: opzioni.includes('--ridotto'), scuro: opzioni.includes('--scuro'), forzati: opzioni.includes('--colori-forzati')};
  for (const k of ['carattere', 'zoom']) {
    const v = opzioni.find(a => a.startsWith(`--${k}=`))?.split('=')[1];
    if (v === undefined) continue;
    if (!PERCENTUALI_TESTO.includes(Number(v))) fuori(`--${k}: ${PERCENTUALI_TESTO.join(', ')} (la definizione delle prove, lib/comune.mjs)`);
    opz[k] = Number(v);
  }
  const ignote = opzioni.filter(a => !/^--(ridotto|scuro|colori-forzati|carattere=\d+|zoom=\d+)$/.test(a));
  if (ignote.length) fuori(`opzioni sconosciute: ${ignote.join(' ')}`);
  cartella = path.resolve(cartella); fs.mkdirSync(cartella, {recursive: true});
  await fermaServizio(s);
  const n = prossimoNumero(fs.readdirSync(cartella));
  scriviStato(posto, {...s, modo, cartella, n, scheda: -1, opzioni: opz, servizio: null, browser: null, pronto: null, rotto: null, ultimo: ora()});
  const log = fs.openSync(registro(posto), 'a');
  spawn(process.execPath, [QUESTO, '--servizio', posto], {detached: true, stdio: ['ignore', log, log], env: process.env, cwd: process.cwd()}).unref();
  for (let i = 0; i < 360; i++) {
    const t = leggiStato(posto);
    if (t?.rotto) fuori(`il browser del posto ${posto} non è partito: ${t.rotto} (registro: ${registro(posto)})`);
    if (t?.pronto) { console.log(t.pronto); if (n) console.log(`(nella cartella ci sono già foto fino a ${String(n).padStart(3, '0')}: le nuove continuano da lì)`); return; }
    if (i > 8 && !vivo(t?.servizio) && t?.servizio) fuori(`il servizio del posto ${posto} si è fermato all'avvio (registro: ${registro(posto)})`);
    await sleep(250);
  }
  fuori(`il browser del posto ${posto} non risponde dopo 90 s (registro: ${registro(posto)})`);
}

// ---------- Il servizio di un posto ----------
async function servizio(posto) {
  const log = (...a) => console.log(ora(), ...a);
  const s0 = leggiStato(posto); if (!s0) process.exit(1);
  const segno = s0.segno, opz = s0.opzioni || {};
  const guasto = motivo => { const s = leggiStato(posto); if (s?.segno === segno) scriviStato(posto, {...s, rotto: motivo}); log('guasto:', motivo); process.exit(1); };
  const mobile = s0.modo === 'mobile', conFinestra = posto.startsWith('f');
  const [w0, h0] = mobile ? [430, 932] : [1440, 900];
  const [w, h] = opz.zoom ? vistaZoom(w0, h0, opz.zoom) : [w0, h0];
  const profilo = path.join(dir(posto), 'profilo'); fs.rmSync(profilo, {recursive: true, force: true});
  const args = ['--autoplay-policy=no-user-gesture-required', '--hide-scrollbars', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader',
    '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding',
    '--disable-features=CalculateNativeWinOcclusion', '--disable-search-engine-choice-screen', '--force-device-scale-factor=1'];
  if (conFinestra) {
    if (process.env.WAYLAND_DISPLAY) args.push('--ozone-platform=wayland');
    else if (!process.env.DISPLAY) guasto('il posto con la finestra vuole uno schermo (WAYLAND_DISPLAY o DISPLAY): usa un posto «leggero»');
  }
  let pw, ctx, grafica;
  const accendi = async (modo, timeout) => {
    ctx = await pw.chromium.launchPersistentContext(profilo, {
      headless: !conFinestra, ...(process.env.CHROME ? {executablePath: process.env.CHROME} : conFinestra ? {} : {channel: 'chromium'}),
      viewport: {width: w, height: h}, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile, ...(mobile ? {userAgent: UA_MOBILE} : {}),
      locale: process.env.METODO_LINGUA || 'it-IT', reducedMotion: opz.ridotto ? 'reduce' : null, colorScheme: opz.scuro ? 'dark' : null,
      forcedColors: opz.forzati ? 'active' : null, args: [...args, ...(modo === 'egl' ? ['--use-angle=gl-egl'] : [])], timeout,
    });
    const p = ctx.pages()[0] || await ctx.newPage();
    const renderer = await Promise.race([p.evaluate(LEGGI_RENDERER).catch(() => null), sleep(10000).then(() => null)]);
    grafica = {tipo: tipoGrafica(renderer), renderer};
  };
  try {
    pw = await playwright();
    const modi = modiGrafica({schermo: conFinestra ? 'mio' : 'nessuno'});
    for (const [i, modo] of modi.entries()) {
      const ultimoModo = i === modi.length - 1;
      try { await accendi(modo, ultimoModo ? 60000 : 20000); } catch (e) { if (ultimoModo) throw e; log(`grafica ${modo}: ${String(e).split('\n')[0]}`); }
      // Un modo che non dà la scheda grafica si chiude e si prova il successivo; l'ultimo resta comunque
      if (ultimoModo || grafica?.tipo === 'vera') break;
      await Promise.race([ctx?.close().catch(() => {}), sleep(10000)]); ctx = null; grafica = null;
      fs.rmSync(profilo, {recursive: true, force: true});
    }
  } catch (e) { guasto(String(e).split('\n')[0].slice(0, 300)); }
  const figlio = elencoPid().find(p => { const x = statoProcesso(p); return x?.ppid === process.pid && /chrom/i.test(x.nome); });
  const browser = figlio ? {pid: figlio, avvio: statoProcesso(figlio).avvio, pgid: statoProcesso(figlio).pgid} : null;
  // Una sessione CDP per pagina, tenuta aperta: foto, tocco, carattere, memoria
  const sessioni = new WeakMap();
  const sessione = async p => { if (!sessioni.has(p)) sessioni.set(p, await ctx.newCDPSession(p)); return sessioni.get(p); };
  const prepara = async p => { if (opz.carattere) await (await sessione(p)).send('Page.setFontSizes', {fontSizes: fontiCarattere(opz.carattere)}).catch(() => {}); };
  ctx.on('page', p => { prepara(p); });
  await ctx.addInitScript(registra);
  if (!ctx.pages().length) await ctx.newPage();
  for (const p of ctx.pages()) await prepara(p);
  let occupato = false, ultimo = Date.now(), chiusura = false;
  async function chiudi(motivo, rimuovi) {
    if (chiusura) return; chiusura = true; log('chiusura:', motivo);
    await Promise.race([ctx.close().catch(() => {}), sleep(10000)]);
    if (rimuovi && leggiStato(posto)?.segno === segno) fs.rmSync(dir(posto), {recursive: true, force: true});
    process.exit(0);
  }
  ctx.on('close', () => { if (!chiusura) guasto('il browser si è chiuso da solo (crash o memoria esaurita?)'); });
  process.on('SIGTERM', () => chiudi('fermato da «avvia» o «libera»', false));
  setInterval(() => {
    const s = leggiStato(posto);
    if (!s || s.segno !== segno) chiudi('il posto è stato liberato o ripreso', false);
    else if (s.proprietario && !vivo(s.proprietario)) chiudi(`la sessione che aveva preso il posto («${s.chi}») è finita`, true);
    else if (!occupato && Date.now() - ultimo > SCADENZA) chiudi('fermo da 25 minuti', true);
  }, 10000).unref();

  const srv = http.createServer(async (req, res) => {
    const rispondi = (codice, uscita) => { res.writeHead(200, {'content-type': 'application/json'}); res.end(JSON.stringify({codice, uscita})); };
    let corpo = ''; for await (const x of req) corpo += x;
    let r = {}; try { r = JSON.parse(corpo || '{}'); } catch {}
    const s = leggiStato(posto);
    if (!s || s.segno !== segno || r.segno !== segno) return rispondi(4, `il posto ${posto} non è tuo`);
    if (req.url === '/libera') { rispondi(0, `liberato ${posto}`); return chiudi('libera', true); }
    if (occupato) return rispondi(5, 'un altro comando è ancora in corso su questo posto: aspetta che finisca, poi riprova');
    occupato = true;
    try { rispondi(0, await esegui(r.argv || [], r.fotogrammi || [0, 0])); }
    catch (e) { rispondi(e.codice ?? 1, `${e.uscita ? e.uscita + '\n' : ''}${e.codice ? e.message : `(comando non riuscito: ${String(e).slice(0, 300)})`}`); }
    finally { occupato = false; ultimo = Date.now(); const t = leggiStato(posto); if (t?.segno === segno) scriviStato(posto, {...t, ultimo: ora()}); }
  });
  srv.requestTimeout = 0;
  srv.listen(0, '127.0.0.1', () => {
    const vista = `${w}×${h}`;
    const emulazione = [opz.ridotto && 'movimento ridotto', opz.scuro && 'tema scuro', opz.forzati && 'colori forzati',
      opz.carattere && `carattere ${opz.carattere}% (${fontiCarattere(opz.carattere).standard} px)`, opz.zoom && `zoom ${opz.zoom}% (${w0}×${h0} → ${vista} px CSS)`].filter(Boolean);
    const s = leggiStato(posto);
    scriviStato(posto, {...s, servizio: {pid: process.pid, avvio: statoProcesso(process.pid)?.avvio, porta: srv.address().port}, browser, w, h, grafica,
      pronto: `avviato ${posto} (${conFinestra ? 'con finestra' : 'senza finestra'}, ${s.modo}, viewport ${vista}${emulazione.length ? `; ${emulazione.join(', ')}` : ''}; grafica: ${descriviGrafica(grafica)}); foto in ${s.cartella}`});
    log('pronto sulla porta', srv.address().port, 'browser', browser?.pid);
  });

  // ----- Un comando -----
  async function esegui(argv, [quantiF, ogniF]) {
    const righe = [], out = t => righe.push(t);
    const errore = (msg, codice = 1) => Object.assign(new Error(msg), {codice, uscita: righe.join('\n')});
    const [cmd, ...resto] = argv;
    const s = leggiStato(posto);
    const pages = ctx.pages().filter(p => !p.url().startsWith('devtools://'));
    if (!pages.length) pages.push(await ctx.newPage());
    const page = pages[s.scheda >= 0 && s.scheda < pages.length ? s.scheda : pages.length - 1];
    if (cmd === 'schede') { pages.forEach((p, i) => out(`${i}: ${p.url()}`)); return righe.join('\n'); }
    if (cmd === 'scheda') { s.scheda = num(resto[0], -1); scriviStato(posto, s); return `scheda ${s.scheda}`; }
    if (cmd === 'valuta') {
      if (!resto[0]) throw errore('serve l\'espressione: valuta "document.title"');
      const v = await Promise.race([page.evaluate(resto[0]), sleep(30000).then(() => { throw errore('la pagina non ha risposto in 30 s'); })]);
      const t = JSON.stringify(v ?? null, null, 1) ?? 'undefined';
      return t.length > 6000 ? `${t.slice(0, 6000)}\n… (${t.length} caratteri: chiedi una parte)` : t;
    }
    if (!GESTI.has(cmd)) throw errore(`comando sconosciuto: ${cmd}`);
    // il registratore del movimento: si azzera e si accende per questo gesto, si spegne alla fine (fra un comando e
    // l'altro non registra: sulle pagine pesanti la memoria cresceva senza fine)
    await page.evaluate(registra).catch(() => {});
    await page.evaluate(leggi, true).catch(() => {});
    await page.evaluate(gesto => { window.__movimento.gesto = gesto; window.__movimento.accendi?.(); }, {comando: cmd, argomenti: resto}).catch(() => {});
    const orologio0 = await letturaOrologio(page);
    let attesa = 2500;
    const tocca = async (x, y) => { const c = await sessione(page); await c.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [{x, y}]}); await sleep(60); await c.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []}); };
    const sequenza = [], tempiSequenza = [], nome = nomeFoto(s, cmd === 'foto' ? resto[0] || 'foto' : cmd), inizioGesto = Date.now();
    // La raccolta parte insieme al gesto: include anche trascinamenti e pressioni lunghe.
    const campionamento = (async () => {
      if (!(quantiF > 0) || cmd === 'foto') return;
      for (let i = 0; i < quantiF; i++) {
        const f = path.join(s.cartella, `${nome}-seq-${String(i + 1).padStart(2, '0')}.jpg`);
        const inizio = Date.now() - inizioGesto;
        if (await scatta(page, f, out)) { sequenza.push(f); tempiSequenza.push({file: f, inizio, fine: Date.now() - inizioGesto}); }
        await sleep(ogniF || 80);
      }
    })();
    try {
      switch (cmd) {
        case 'vai': await page.goto(resto[0], {waitUntil: 'domcontentloaded', timeout: 90000}).catch(e => out(`(caricamento: ${String(e).slice(0, 100)})`)); attesa = num(resto[1], 6000); break;
        case 'clic': if (s.modo === 'mobile') await tocca(num(resto[0]), num(resto[1])); else await page.mouse.click(num(resto[0]), num(resto[1]));
          attesa = num(resto[2], 2500); break;
        case 'clic-testo': { const loc = page.getByText(resto[0], {exact: false}).filter({visible: true}).first();
          await loc.click({timeout: 8000}).catch(async () => { await page.getByRole('button', {name: resto[0]}).first().click({timeout: 5000}); }); attesa = num(resto[1], 2500); break; }
        case 'tieni': await page.mouse.move(num(resto[0]), num(resto[1])); await page.mouse.down(); await sleep(num(resto[2], 3000)); await page.mouse.up(); attesa = num(resto[3], 2000); break;
        case 'muovi': await page.mouse.move(num(resto[0]), num(resto[1]), {steps: 12}); attesa = num(resto[2], 1500); break;
        case 'scorri': await page.mouse.move(w / 2, h / 2); await page.mouse.wheel(0, num(resto[0], 600)); attesa = num(resto[1], 2500); break;
        case 'trascina': {
          const [x1, y1, x2, y2] = [num(resto[0]), num(resto[1]), num(resto[2]), num(resto[3])];
          if (s.modo === 'mobile') {
            // al telefono si trascina con il dito (eventi di tocco), non con il mouse: la pagina scorre come sotto un dito vero
            const c = await sessione(page);
            await c.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [{x: x1, y: y1}]});
            for (let i = 1; i <= 20; i++) { await c.send('Input.dispatchTouchEvent', {type: 'touchMove', touchPoints: [{x: x1 + (x2 - x1) * i / 20, y: y1 + (y2 - y1) * i / 20}]}); await sleep(16); }
            await c.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []});
          } else { await page.mouse.move(x1, y1); await page.mouse.down(); await page.mouse.move(x2, y2, {steps: 20}); await page.mouse.up(); }
          attesa = num(resto[4], 2000); break; }
        case 'scrivi': await page.keyboard.type(resto[0], {delay: 60}); attesa = num(resto[1], 1500); break;
        case 'tasto': await page.keyboard.press(resto[0]); attesa = num(resto[1], 2000); break;
        case 'aspetta': attesa = num(resto[0], 3000); break;
        case 'indietro': await page.goBack({waitUntil: 'domcontentloaded', timeout: 60000}).catch(e => out(`(indietro: ${String(e).slice(0, 100)})`)); attesa = num(resto[0], 4000); break;
        case 'avanti': await page.goForward({waitUntil: 'domcontentloaded', timeout: 60000}).catch(e => out(`(avanti: ${String(e).slice(0, 100)})`)); attesa = num(resto[0], 4000); break;
        case 'foto': attesa = 0; break;
      }
    } catch (e) { out(`(azione non riuscita: ${String(e).slice(0, 160)})`); }
    await campionamento;
    await sleep(Math.max(0, attesa - (Date.now() - inizioGesto)));
    // se l'azione ha aperto una scheda nuova, la si segue
    const adesso = ctx.pages().filter(p => !p.url().startsWith('devtools://'));
    const attiva = adesso.length > pages.length && s.scheda < 0 ? adesso[adesso.length - 1] : page;
    if (attiva !== page) out('(si è aperta una scheda nuova: la seguo)');
    const file = path.join(s.cartella, `${nome}.jpg`);
    await scatta(attiva, file, out); scriviStato(posto, {...leggiStato(posto), n: s.n, scheda: s.scheda});
    const mosso = await attiva.evaluate(leggi, true).catch(() => null);
    for (const p of adesso) await p.evaluate(() => window.__movimento?.spegni?.()).catch(() => {});
    let movimento = null;
    if (mosso && (mosso.voci.length || mosso.gsap.length || mosso.fotogrammi.length)) {
      movimento = {animazioni: mosso.voci.length, gruppi: raggruppa(mosso.voci), gsap: mosso.gsap.slice(0, 12), lenis: mosso.lenis, aFotogrammi: mosso.fotogrammi.slice(0, 8)};
    }
    if (mosso && Object.keys(mosso.tagli || {}).length) out(`(registrazione del movimento tagliata: ${Object.entries(mosso.tagli).map(([k, v]) => `${v} ${k}`).join(', ')} oltre il massimo; i dati conservati sono i primi)`);
    const d = await descrivi(attiva);
    // Il disegno in software e il tempo della macchina: avvisi che cambiano il valore dei tempi misurati
    const fps = cmd === 'vai' && d.canvas ? await fotogrammiAlSecondo(attiva) : null;
    if (fps !== null && fps < 10) out(`⚠ LENTO: la pagina disegna ${fps} fotogrammi al secondo (WebGL in software). Gesti e scene sotto la prima schermata possono non muoversi: dillo subito come limite e chiedi un posto con la GPU o una visita sulla macchina dell'utente, invece di spendere gesti.`);
    const orologio = await confrontaOrologio(attiva, orologio0, attiva === page);
    for (const v of orologio?.video || []) if (!v.attendibile) out(`⚠ OROLOGIO: un video avanza ${v.rapporto}× rispetto al tempo della pagina (${v.src || 'video senza indirizzo'}): durate e tempi letti da quel video o dai suoi fotogrammi non sono attendibili.`);
    if (orologio && !orologio.paginaAttendibile) out(`⚠ OROLOGIO: il tempo della pagina scorre ${orologio.pagina}× rispetto all'orologio della macchina: i tempi misurati in questo gesto non sono attendibili.`);
    const l = limiti(), c = consumoPosto(leggiStato(posto));
    let heapMB = null; try { heapMB = Math.round((await (await sessione(attiva)).send('Runtime.getHeapUsage')).usedSize / 1048576); } catch {}
    const sovraccarica = l.carico / l.cpu > 1.5;
    out(`(risorse: posto ${c.processi} processi, ${c.thread} thread, ${c.rssMB} MB${heapMB !== null ? `, pagina ${heapMB} MB di JS` : ''}; macchina ${l.processi ? `${l.processi.attuali}/${l.processi.max} processi, ` : ''}${l.liberaMB} MB liberi, carico ${l.carico.toFixed(1)} su ${l.cpu} CPU)`);
    if (l.processi && l.processi.attuali > 0.85 * l.processi.max) out(`⚠ PROCESSI: la macchina è a ${l.processi.attuali}/${l.processi.max}. Non aprire altri browser o script; se hai finito, «libera».`);
    if (l.liberaMB < 1536) out(`⚠ MEMORIA: ${l.liberaMB} MB liberi. Non aprire altri browser o script; se hai finito, «libera».`);
    if (c.rssMB > 2500 || heapMB > 1024) out(`⚠ QUESTO POSTO occupa ${c.rssMB} MB${heapMB > 1024 ? ` (la pagina ${heapMB} MB di JS)` : ''}: evita gesti lunghi su questa pagina, oppure «avvia» di nuovo il posto.`);
    if (sovraccarica) out(`⚠ MACCHINA SOVRACCARICA (carico ${l.carico.toFixed(1)} su ${l.cpu} CPU): durate e ritardi misurati ora sono anche della macchina, non solo del sito.`);
    fs.writeFileSync(path.join(s.cartella, `${nome}.movimento.json`), JSON.stringify({gesto: cmd, argomenti: resto,
      pagina: d.url, viewport: d.finestra, misurato: ora(), sequenza: tempiSequenza, intervalloRichiesto: ogniF || null,
      emulazione: opz, fps, orologio, macchina: {carico: +l.carico.toFixed(2), cpu: l.cpu, sovraccarica}, ...mosso}, null, 1));
    if (sequenza.length) out(`SEQUENZA ${sequenza.length} foto: ${sequenza[0]} … ${sequenza.at(-1)}`);
    out(`FOTO ${file}  (le coordinate della foto sono quelle da usare nei clic)`);
    out(JSON.stringify({...d, movimento}, null, 1));
    return righe.join('\n');
  }

  // La foto con CDP diretto (la foto di Playwright si blocca sui siti in WebGL software, 1-2 fotogrammi al secondo) e
  // senza ritaglio: si prende ciò che è disegnato nella viewport. Un ritaglio calcolato da scrollX/scrollY, durante uno
  // scorrimento morbido, non coincideva con il fotogramma disegnato (bande bianche nelle sequenze).
  async function scatta(p, file, out) {
    try {
      const c = await sessione(p);
      const r = await Promise.race([c.send('Page.captureScreenshot', {format: 'jpeg', quality: 72, captureBeyondViewport: false}), sleep(120000).then(() => null)]);
      if (r) { fs.writeFileSync(file, Buffer.from(r.data, 'base64')); return true; }
      out('(foto non riuscita: il sito non ha disegnato in 2 minuti)');
    } catch (e) { out(`(foto non riuscita: ${String(e).slice(0, 120)})`); }
    return false;
  }
}

const GESTI = new Set(['vai', 'clic', 'clic-testo', 'tieni', 'muovi', 'scorri', 'trascina', 'scrivi', 'tasto', 'aspetta', 'indietro', 'avanti', 'foto']);
const num = (v, d) => (v === undefined || v === '' ? d : Number(v));
const nomeFoto = (s, etichetta) => { s.n = (s.n || 0) + 1; return `${String(s.n).padStart(3, '0')}-${(etichetta || 'foto').replace(/[^a-z0-9àèéìòù-]+/gi, '-').slice(0, 40)}`; };

// I fotogrammi al secondo della pagina, contati in un secondo di requestAnimationFrame
const fotogrammiAlSecondo = p => p.evaluate(() => new Promise(r => {
  let n = 0; const t0 = performance.now(); setTimeout(() => r(Math.round(n * 1000 / (performance.now() - t0))), 3000);
  const f = () => { n++; if (performance.now() - t0 < 1000) requestAnimationFrame(f); else r(Math.round(n * 1000 / (performance.now() - t0))); };
  requestAnimationFrame(f);
})).catch(() => null);

// L'orologio della pagina e dei video, all'inizio e alla fine del gesto: in un browser senza finestra il tempo dei media
// può correre più del tempo reale (8/11/2026: un video a ~5×), e allora i tempi letti dai video non valgono
const letturaOrologio = p => p.evaluate(() => ({perf: performance.now(), video: [...document.querySelectorAll('video')].map(v => ({t: v.currentTime, fermo: v.paused || v.ended || v.readyState < 3, rate: v.playbackRate, src: (v.currentSrc || v.src || '').slice(0, 100)}))}))
  .then(o => ({...o, macchina: Date.now()})).catch(() => null);
async function confrontaOrologio(p, o0, stessa) {
  let a = stessa ? o0 : null, b = await letturaOrologio(p);
  if (!b) return null;
  // pagina nuova (o il gesto non ha lasciato abbastanza tempo): se c'è un video che va, si guarda per un secondo e mezzo
  if (!a || b.perf < a.perf || b.macchina - a.macchina < 1200) { if (!b.video.some(v => !v.fermo)) return null; a = b; await sleep(1500); b = await letturaOrologio(p); if (!b || b.perf < a.perf) return null; }
  const dm = b.macchina - a.macchina, dp = b.perf - a.perf;
  const pagina = +(dp / dm).toFixed(2), video = [];
  b.video.forEach((v, i) => {
    const v0 = a.video[i]; if (!v0 || v0.src !== v.src || v0.fermo || v.fermo || v.t <= v0.t) return;
    const rapporto = +(((v.t - v0.t) * 1000 / dp) / (v.rate || 1)).toFixed(2);
    video.push({src: v.src, rapporto, attendibile: Math.abs(rapporto - 1) <= 0.25});
  });
  return {pagina, paginaAttendibile: Math.abs(pagina - 1) <= 0.15, video};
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

// ---------- La riga di comando ----------
const argv = process.argv.slice(2);
if (argv[0] === '--custodisci') {
  const [, posto, id] = argv;
  for (;;) {
    const s = leggiStato(posto);
    if (s?.prenotazione !== id) break;
    // Il servizio conosce anche i gesti lunghi ancora in corso e gestisce la propria inattività.
    if (!vivo(s.servizio) && abbandonato(posto, s)) break;
    if (!rinnova(id, consumoPosto(s))) {
      await conLucchetto(async () => {
        const attuale = leggiStato(posto);
        if (attuale?.prenotazione === id) await liberaPosto(posto, attuale, true);
      });
      break;
    }
    await sleep(BATTITO_MS);
  }
  rilascia(id);
} else if (argv[0] === '--servizio') { await servizio(argv[1]); }
else {
  const opz = argv.find(a => a.startsWith('--fotogrammi='));
  const fotogrammi = opz ? opz.split('=')[1].split(',').map(Number) : [0, 0];
  const [a1, a2, ...resto] = argv.filter(a => !a.startsWith('--fotogrammi='));
  if (!a1) fuori('Uso: node passo.mjs prendi finestra|leggero <chi> · <posto:segno> avvia|vai|clic|…|libera · stato · pulisci [--tutti] (vedi l\'intestazione del file)', 2);
  if (a1 === 'prendi') { await prendi(a2, resto[0] || 'anonimo'); process.exit(0); }
  if (a1 === 'stato') { stato(); process.exit(0); }
  if (a1 === 'pulisci') { await pulisci(a2 === '--tutti'); process.exit(0); }
  const [posto, segno] = a1.split(':');
  if (!TUTTI.includes(posto)) fuori('posto sconosciuto (f1, f2, l1…l8). Prima: node passo.mjs prendi finestra|leggero <chi>');
  const s = mio(posto, segno);
  if (a2 === 'avvia') {
    if (s.prenotazione && !rinnova(s.prenotazione)) fuori('La prenotazione è scaduta: libera il posto e ripeti «prendi»', 3);
    await avvia(posto, s, resto[0] || 'desktop', resto[1], resto.slice(2)); process.exit(0); }
  if (a2 === 'libera') {
    const r = vivo(s.servizio) ? await chiedi(s, '/libera', {segno}).catch(() => null) : null;
    for (let i = 0; r && i < 60 && fs.existsSync(dir(posto)) && leggiStato(posto)?.segno === segno; i++) await sleep(250);
    if (leggiStato(posto)?.segno === segno) await liberaPosto(posto, leggiStato(posto));
    if (s.prenotazione) rilascia(s.prenotazione);
    console.log(r?.uscita || `liberato ${posto}`); process.exit(0);
  }
  if (!s.servizio) fuori(`il posto ${posto} non è avviato: prima «avvia»`);
  if (!vivo(s.servizio)) fuori(`il servizio del posto ${posto} si è fermato${s.rotto ? `: ${s.rotto}` : ''} (registro: ${registro(posto)}). Rifai «avvia».`);
  const r = await chiedi(s, '/', {segno, argv: [a2, ...resto], fotogrammi}).catch(e => ({codice: 1, uscita: `il servizio del posto non risponde: ${String(e).slice(0, 160)}`}));
  (r.codice ? console.error : console.log)(r.uscita);
  process.exit(r.codice);
}
