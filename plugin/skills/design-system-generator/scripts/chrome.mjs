#!/usr/bin/env node
// Il Chrome della skill: un Google Chrome normale, con un profilo suo e la porta di controllo solo su 127.0.0.1, a cui
// si collega Chrome MCP (references/browser.md). Le visite ai riferimenti si fanno lì. Playwright senza finestra si
// presenta ai siti come «HeadlessChrome» e con navigator.webdriver acceso; anche il Chrome lanciato da Chrome MCP
// dichiara l'automazione. Questo Chrome, acceso normalmente e solo collegato, si presenta come un Chrome qualunque
// (provato il 17/11/2026). Dove mancano, accende uno schermo virtuale (Xvfb) e un'uscita audio virtuale (PulseAudio
// con un'uscita nulla). Senza uscita audio Chromium fa finire un brano di tre minuti in un secondo: il 16/11/2026 il
// giudice ha segnato un difetto che non c'era, e il proprietario ha ricevuto pagine con suono che nessuno aveva sentito.
//
//   node chrome.mjs stato [--json]                  che cosa c'è, che cosa manca e il comando per averlo
//   node chrome.mjs prepara                         installa ciò che manca: Linux con apt e sudo; altrove dice i comandi
//   node chrome.mjs avvia [--schermo=virtuale|mio]  accende schermo, audio e Chrome, se non sono già accesi
//   node chrome.mjs ferma [--chrome=N]              spegne ciò che ha acceso (tutti i Chrome, o solo il Chrome N)
//   node chrome.mjs suono <file.wav> [--secondi=10] [--posto=<nome>]
//                                                   registra ciò che suona il Chrome del posto (senza: il primo)
//   node chrome.mjs mcp [--progetto=<cartella>]     il server Chrome MCP collegato a questo Chrome (lo avviano Claude e
//                                                   Codex dalla configurazione del plugin; non si lancia a mano)
//   node chrome.mjs schede                          le schede aperte con Chrome MCP, di chi sono e da quanto sono ferme
//   node chrome.mjs copia                           per chi mantiene il plugin: riscrive lib/chrome-mcp.json dal server vero
//
// I posti di visita possono avere un Chrome ciascuno (Chrome 2, 3, …, fino a MAX_CHROME in lib/ambiente.mjs): li accende
// il server Chrome MCP della sessione al primo uso del posto e li spegne quando nessun posto li usa più (accesi a mano con
// «avvia --chrome=N», senza posti si rispengono dopo un minuto e mezzo). Variabili: SWISSKNIFE_CHROME_DIR (cartella di profilo e stato), SWISSKNIFE_CHROME_PORTA (automatica nei
// container, altrimenti 9339; i Chrome successivi usano le porte seguenti), SWISSKNIFE_CHROME (il Chrome da usare, se non è
// al posto solito).
import {spawn, spawnSync} from 'node:child_process';
import {closeSync, existsSync, mkdirSync, mkdtempSync, openSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {delimiter, dirname, join, resolve, sep} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {apriLock, cartellaRegistro} from './lib/registro.mjs';
import {postiChrome, registroSchede, schedeAperte} from './lib/schede.mjs';
import {MAX_CHROME, baseChrome, cacheChrome, idChrome, idsChrome, inContainer, portaChrome, reteChrome} from './lib/ambiente.mjs';
import {uscitaAudio} from './lib/comune.mjs';

// La versione di Chrome MCP è fissata: cambia con una versione del plugin, dopo averla provata.
export const MCP_VERSIONE = '1.13.0';
export const PORTA = 9339;
export const SINK = 'swissknife';
// La radice del plugin (scripts → design-system-generator → skills → plugin).
const PLUGIN = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

// k: il Chrome (0 il primo). Profilo e stato sono di ciascuno; audio, registri e schede in comune.
export const cartelle = (env = process.env, k = 0) => {
  const base = baseChrome(env), n = k ? `-${k + 1}` : '';
  return {base, profilo: join(base, 'profilo' + n), giro: join(base, 'audio'), stato: join(base, `stato${n}.json`), registro: join(base, 'registro'), schede: join(base, 'schede'), mcp: join(env.SWISSKNIFE_CHROME_DIR ? base : cacheChrome, 'mcp')};
};
export const porta = portaChrome;
// L'uscita audio virtuale di ciascun Chrome: con due visite insieme, la registrazione di una non deve contenere l'altra
export const sinkChrome = k => k ? `${SINK}_${k + 1}` : SINK;

export function trova(nome, {env = process.env, esiste = existsSync} = {}) {
  for (const d of (env.PATH || '').split(delimiter)) if (d && esiste(join(d, nome))) return join(d, nome);
  return null;
}

// Solo Google Chrome: Chrome MCP lavora con Chrome e con Chrome for Testing, non con Chromium. Chrome for Testing si
// indica con SWISSKNIFE_CHROME.
export function trovaChrome({env = process.env, piattaforma = process.platform, esiste = existsSync} = {}) {
  if (env.SWISSKNIFE_CHROME) return esiste(env.SWISSKNIFE_CHROME) ? env.SWISSKNIFE_CHROME : null;
  const posti = piattaforma === 'darwin' ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
    : piattaforma === 'linux' ? ['/usr/bin/google-chrome-stable', '/usr/bin/google-chrome', '/opt/google/chrome/chrome'] : [];
  return posti.find(p => esiste(p)) || null;
}

// La grafica non si deduce da /dev/dri: si misura nel Chrome acceso, con il renderer del WebGL (#7). Il 13/12 /dev/dri
// c'era, ma sullo schermo virtuale il WebGL era nullo e due riferimenti in 3D non si sono potuti vedere. Provato il
// 20/12 con Chrome 159 e una Radeon: su Xvfb Chrome ripiega su SwiftShader (5 fotogrammi al secondo su una scena di
// prova) e con --use-angle=gl-egl usa la GPU vera via EGL (60 al secondo; foto e screencast di Chrome giusti, la
// finestra su Xvfb invece resta bianca, e la skill non la registra); con --use-angle=gl il WebGL è nullo. Sullo schermo vero
// Chrome usa da solo la GPU. --enable-unsafe-swiftshader resta sempre: serve solo quando la GPU manca, e senza
// il WebGL in software è nullo (17/11).
export const tipoGrafica = renderer => !renderer ? 'assente'
  : /swiftshader|llvmpipe|softpipe|software rasterizer/i.test(renderer) ? 'software' : 'vera';
// I modi di accendere Chrome da provare in fila: con una scheda grafica sullo schermo virtuale prima EGL, poi quello solito.
export const modiGrafica = ({piattaforma = process.platform, esiste = existsSync, schermo} = {}) =>
  piattaforma === 'linux' && schermo === 'virtuale' && esiste('/dev/dri') ? ['egl', 'solito'] : ['solito'];

// Il renderer del WebGL in una scheda nuova del Chrome sulla porta p (null se il WebGL è spento o la prova non riesce).
export async function rendererWebgl(p, attesa = 15000) {
  if (typeof WebSocket !== 'function') return undefined;
  let scheda = null, ws = null;
  try {
    scheda = await (await fetch(`http://127.0.0.1:${p}/json/new?about:blank`, {method: 'PUT', signal: AbortSignal.timeout(attesa)})).json();
    ws = new WebSocket(scheda.webSocketDebuggerUrl);
    const espressione = `(() => { const g = document.createElement('canvas').getContext('webgl2') || document.createElement('canvas').getContext('webgl');
      if (!g) return null; const i = g.getExtension('WEBGL_debug_renderer_info'); return i ? g.getParameter(i.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER); })()`;
    return await new Promise((fatto, errore) => {
      const timer = setTimeout(() => errore(new Error('tempo')), attesa);
      ws.onerror = () => { clearTimeout(timer); errore(new Error('websocket')); };
      ws.onopen = () => ws.send(JSON.stringify({id: 1, method: 'Runtime.evaluate', params: {expression: espressione, returnByValue: true}}));
      ws.onmessage = e => { const d = JSON.parse(e.data); if (d.id === 1) { clearTimeout(timer); fatto(d.result?.result?.value ?? null); } };
    });
  } catch { return null; }
  finally {
    try { ws?.close(); } catch {}
    if (scheda?.id) await fetch(`http://127.0.0.1:${p}/json/close/${scheda.id}`, {signal: AbortSignal.timeout(3000)}).catch(() => {});
  }
}

// Come si dice la grafica misurata, nello stato e all'avvio.
export function descriviGrafica(g) {
  const di = g.renderer ? ` (${g.renderer})` : '';
  return g.tipo === 'vera' ? `scheda grafica${di}`
    : g.tipo === 'software' ? `in software${di}: le scene 3D si muovono a pochi fotogrammi al secondo`
    : g.tipo === 'assente' ? 'WebGL spento: i siti in 3D non si vedono'
    : 'non misurata (questo Node non ha WebSocket)';
}

// Che cosa accendere. Lo schermo virtuale è la scelta di partenza su Linux, così le finestre dei worker non si aprono
// sullo schermo di chi lavora; «mio» usa lo schermo della sessione. Fuori da Linux Chrome usa lo schermo e l'audio
// del sistema.
export function piano({env = process.env, piattaforma = process.platform, esiste = existsSync, schermo = 'virtuale'} = {}) {
  if (piattaforma !== 'linux') return {schermo: 'sistema', audio: 'sistema'};
  const mio = Boolean(env.DISPLAY || env.WAYLAND_DISPLAY);
  if (schermo === 'mio' && !mio) throw new Error('--schermo=mio: questa sessione non ha uno schermo (né DISPLAY né WAYLAND_DISPLAY)');
  return {schermo: schermo === 'mio' ? 'mio' : 'virtuale', audio: uscitaAudio({env, esiste, piattaforma}) ? 'presente' : 'virtuale'};
}

export function argomentiChrome({profilo, porta: p = PORTA, modo = 'solito', larghezza = 1440, altezza = 900}) {
  return [`--user-data-dir=${profilo}`, `--remote-debugging-port=${p}`, '--remote-debugging-address=127.0.0.1',
    '--no-first-run', '--no-default-browser-check', `--window-size=${larghezza},${altezza}`,
    ...(modo === 'egl' ? ['--use-angle=gl-egl'] : []), '--enable-unsafe-swiftshader', 'about:blank'];
}

// Il server MCP non manda statistiche d'uso né indirizzi al servizio CrUX di Google (CLAUDE.md: niente telemetria).
// Scrive file (foto, video, tracce) solo nella cartella del progetto e in quella temporanea. Legge anche le funzioni
// di misura della skill (scripts/pagina, per evaluate_script con sourcePath): Chrome MCP apre solo i file dentro
// queste cartelle.
export const PAGINA = fileURLToPath(new URL('./pagina', import.meta.url));
export function argomentiMcp({porta: p = PORTA, progetto, temporanea = tmpdir(), misure = PAGINA}) {
  return [`--browserUrl=http://127.0.0.1:${p}`, '--no-usage-statistics', '--no-performance-crux',
    `--workspace=${resolve(progetto)}`, ...(resolve(temporanea) === resolve(progetto) ? [] : [`--workspace=${resolve(temporanea)}`]),
    ...(misure ? [`--workspace=${resolve(misure)}`] : [])];
}

// Chrome MCP installato da «prepara» nella cartella della skill, se è la versione fissata; altrimenti npx, che lo
// scarica al primo avvio (dentro npm exec: circa 90 MB in più per sessione, misurati il 17/11).
export function serverMcp({cartella, versione = MCP_VERSIONE, esiste = existsSync, leggi = f => readFileSync(f, 'utf8')}) {
  const radice = join(cartella, 'node_modules', 'chrome-devtools-mcp');
  try {
    const pacchetto = JSON.parse(leggi(join(radice, 'package.json')));
    const bin = typeof pacchetto.bin === 'string' ? pacchetto.bin : pacchetto.bin?.['chrome-devtools-mcp'];
    if (pacchetto.version === versione && bin && esiste(join(radice, bin))) return {comando: process.execPath, argomenti: [join(radice, bin)]};
  } catch {}
  return {comando: 'npx', argomenti: ['-y', `chrome-devtools-mcp@${versione}`]};
}

const leggiStato = f => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return {}; } };
const vivo = pid => { if (!pid) return false; try { process.kill(pid, 0); return true; } catch { return false; } };
const riga = pid => { try { return readFileSync(`/proc/${pid}/cmdline`, 'utf8').replace(/\0/g, ' '); } catch { return ''; } };
function delProfilo(pid, profilo) {
  if (!pid) return false;
  try { return readFileSync(`/proc/${pid}/cmdline`, 'utf8').split('\0').includes('--user-data-dir=' + profilo); }
  catch { return false; }
}
const aspetta = ms => new Promise(r => setTimeout(r, ms));
async function versioneAccesa(p) {
  try { const r = await fetch(`http://127.0.0.1:${p}/json/version`, {signal: AbortSignal.timeout(1500)}); return r.ok ? await r.json() : null; } catch { return null; }
}
const versioneChrome = ex => { const r = spawnSync(ex, ['--version'], {encoding: 'utf8'}); return (r.stdout || '').trim() || null; };
const opzione = (nome, args) => { const a = args.find(x => x.startsWith(`--${nome}=`)); return a ? a.slice(nome.length + 3) : null; };
// --chrome=N (da 1) → k (da 0)
function indice(args) {
  const n = Number(opzione('chrome', args) || 1);
  if (!Number.isInteger(n) || n < 1 || n > MAX_CHROME) throw new Error(`--chrome va da 1 a ${MAX_CHROME}`);
  return n - 1;
}
// Il Chrome k è acceso, è nostro e risponde sulla sua porta (senza chiederlo alla porta: solo stato e processo)
export function accesoChrome(k = 0, env = process.env) {
  const c = cartelle(env, k), s = leggiStato(c.stato);
  return s.porta === porta(env, k) && delProfilo(s.chrome?.pid, c.profilo);
}
const statiChrome = (env = process.env) => Array.from({length: MAX_CHROME}, (_, k) => ({k, s: leggiStato(cartelle(env, k).stato)}));

export async function stato({env = process.env} = {}) {
  const c = cartelle(env), p = porta(env), s = leggiStato(c.stato), linux = process.platform === 'linux';
  const chrome = trovaChrome({env});
  const acceso = await versioneAccesa(p);
  const nostro = Boolean(acceso && s.porta === p && delProfilo(s.chrome?.pid, c.profilo));
  const mcp = serverMcp({cartella: c.mcp});
  return {
    chrome: chrome ? {eseguibile: chrome, versione: versioneChrome(chrome)} : null,
    schermo: linux ? {xvfb: trova('Xvfb', {env}), sessione: Boolean(env.DISPLAY || env.WAYLAND_DISPLAY)} : {sistema: true},
    audio: linux ? {presente: uscitaAudio({env}), pulseaudio: trova('pulseaudio', {env}), pactl: trova('pactl', {env})} : {sistema: true},
    grafica: nostro ? (s.grafica?.tipo ? s.grafica : {tipo: s.grafica || 'non misurata'}) : null, ffmpeg: trova('ffmpeg', {env}),
    mcp: {versione: MCP_VERSIONE, locale: mcp.comando !== 'npx', npx: Boolean(trova('npx', {env}))},
    acceso: acceso ? {porta: p, browser: acceso.Browser, nostro, dal: nostro ? s.acceso : null, schermo: s.schermo, audio: s.audio} : null,
    altri: Array.from({length: MAX_CHROME - 1}, (_, i) => i + 1).filter(k => accesoChrome(k, env)).map(k => ({chrome: k + 1, porta: porta(env, k), dal: leggiStato(cartelle(env, k).stato).acceso})),
    porta: p, cartella: c.base,
  };
}

// Ciò che manca, con il comando che lo dà. «blocca» = senza, le visite con Chrome MCP non si fanno.
export function mancanze(st, piattaforma = process.platform) {
  const m = [];
  if (!st.chrome) m.push({cosa: 'Google Chrome', blocca: true});
  if (piattaforma === 'linux') {
    if (!st.schermo.xvfb && !st.schermo.sessione) m.push({cosa: 'Xvfb (schermo virtuale)', blocca: true});
    else if (!st.schermo.xvfb) m.push({cosa: 'Xvfb (schermo virtuale: senza, le finestre si aprono sullo schermo della sessione)', blocca: false});
    if (!st.audio.presente && !(st.audio.pulseaudio && st.audio.pactl)) m.push({cosa: 'PulseAudio (uscita audio virtuale: senza, i suoni finiscono subito)', blocca: false});
  }
  if (!st.ffmpeg) m.push({cosa: 'ffmpeg (registrare il suono, estrarre fotogrammi dai video)', blocca: false});
  if (!st.mcp.locale && !st.mcp.npx) m.push({cosa: 'Node con npx (per scaricare Chrome MCP)', blocca: true});
  return m;
}

function stampaStato(st) {
  const lin = process.platform === 'linux';
  console.log(`Chrome: ${st.chrome ? `${st.chrome.versione || 'versione ignota'} (${st.chrome.eseguibile})` : 'MANCA'}`);
  if (lin) {
    console.log(`Schermo: ${st.schermo.xvfb ? 'virtuale possibile (Xvfb)' : 'niente Xvfb'}${st.schermo.sessione ? '; la sessione ha uno schermo' : ''}`);
    console.log(`Audio: ${st.audio.presente ? 'c\'è un\'uscita audio' : st.audio.pulseaudio && st.audio.pactl ? 'nessuna uscita: si accende quella virtuale (PulseAudio)' : 'nessuna uscita e niente PulseAudio: i suoni finiscono subito'}`);
  }
  console.log(`Grafica: ${st.grafica ? descriviGrafica(st.grafica) : 'si misura quando Chrome si accende (node chrome.mjs avvia)'}`);
  console.log(`ffmpeg: ${st.ffmpeg || 'manca'}`);
  console.log(`Chrome MCP ${st.mcp.versione}: ${st.mcp.locale ? 'installato' : st.mcp.npx ? 'si scarica con npx al primo avvio' : 'MANCA npx'}`);
  if (st.acceso) console.log(`Acceso: ${st.acceso.browser} sulla porta ${st.acceso.porta}${st.acceso.nostro ? `, dal ${st.acceso.dal}; schermo ${st.acceso.schermo?.tipo}, audio ${st.acceso.audio?.tipo}` : ' — NON è il Chrome della skill: la porta è di un altro programma (cambiala con SWISSKNIFE_CHROME_PORTA, per tutti)'}`);
  else console.log(`Acceso: no (porta ${st.porta}) → node chrome.mjs avvia`);
  for (const a of st.altri || []) console.log(`Acceso anche il Chrome ${a.chrome} per i posti di visita, sulla porta ${a.porta}, dal ${a.dal}`);
  const m = mancanze(st);
  for (const x of m) console.log(`${x.blocca ? 'MANCA' : 'manca'} ${x.cosa} → node chrome.mjs prepara`);
  if (!m.some(x => x.blocca)) console.log(st.acceso?.nostro ? 'PRONTO' : 'PRONTO DA ACCENDERE → node chrome.mjs avvia');
}

// Installa ciò che manca. Su Linux con apt: i pacchetti di Debian e Ubuntu e Google Chrome dal suo pacchetto ufficiale
// (che aggiunge il repository di Google per gli aggiornamenti), con sudo senza password; altrimenti stampa i comandi
// da lanciare. Chrome MCP si installa nella cartella della skill, senza sudo.
export function pacchettiMancanti(st) {
  const p = [];
  if (!st.schermo.xvfb) p.push('xvfb');
  if (!st.audio.presente && !(st.audio.pulseaudio && st.audio.pactl)) p.push('pulseaudio', 'pulseaudio-utils');
  if (!st.ffmpeg) p.push('ffmpeg');
  return p;
}

async function prepara() {
  const st = await stato(), c = cartelle();
  mkdirSync(c.base, {recursive: true, mode: 0o700});
  let esito = 0;
  if (process.platform === 'linux') {
    const apt = trova('apt-get');
    const serveChrome = !st.chrome, pacchetti = pacchettiMancanti(st);
    if ((serveChrome || pacchetti.length) && !apt) {
      console.log(`Questa macchina non ha apt: installa a mano ${[serveChrome && 'Google Chrome (https://www.google.com/chrome/)', ...pacchetti].filter(Boolean).join(', ')}`);
      esito = 2;
    } else if (serveChrome || pacchetti.length) {
      if (serveChrome && process.arch !== 'x64') { console.log('Google Chrome per Linux esiste solo per x86-64: su questa macchina le visite con Chrome MCP non si possono fare'); return 2; }
      let deb = null;
      if (serveChrome) {
        deb = join(mkdtempSync(join(tmpdir(), 'swissknife-chrome-')), 'google-chrome-stable_current_amd64.deb');
        console.log('Scarico Google Chrome dal sito di Google…');
        const r = spawnSync('curl', ['-fsSL', '-o', deb, 'https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb'], {stdio: 'inherit'});
        if (r.status !== 0) { console.log('Download di Google Chrome fallito'); return 2; }
      }
      const radice = process.getuid?.() === 0;
      const sudo = radice ? [] : spawnSync('sudo', ['-n', 'true']).status === 0 ? ['sudo', '-n'] : null;
      const installa = ['apt-get', 'install', '-y', '-q', '--no-install-recommends', ...(deb ? [deb] : []), ...pacchetti];
      if (!sudo) {
        console.log('Per installare serve sudo con la password. Lancia (in Claude Code: con «!» davanti):');
        console.log(`  sudo apt-get update && sudo DEBIAN_FRONTEND=noninteractive ${installa.join(' ')}`);
        esito = 2;
      } else {
        const env = {...process.env, DEBIAN_FRONTEND: 'noninteractive'};
        const fai = args => spawnSync(args[0], args.slice(1), {stdio: 'inherit', env}).status === 0;
        console.log(`Installo: ${[serveChrome && 'Google Chrome', ...pacchetti].filter(Boolean).join(', ')}`);
        if (!fai([...sudo, 'apt-get', 'update', '-q']) || !fai([...sudo, ...installa])) { console.log('Installazione fallita: leggi gli errori qui sopra'); return 2; }
      }
    }
  } else if (process.platform === 'darwin') {
    if (!st.chrome) { console.log('Installa Google Chrome: https://www.google.com/chrome/ (oppure: brew install --cask google-chrome)'); esito = 2; }
    if (!st.ffmpeg) console.log('Per registrare il suono e leggere i video serve ffmpeg: brew install ffmpeg');
  } else {
    console.log('Su questo sistema la skill non prepara il browser: installa Google Chrome e indicalo con SWISSKNIFE_CHROME'); esito = 2;
  }
  if (!st.mcp.locale) {
    console.log(`Installo Chrome MCP ${MCP_VERSIONE} in ${c.mcp}`);
    mkdirSync(c.mcp, {recursive: true});
    const r = spawnSync('npm', ['install', '--prefix', c.mcp, '--no-audit', '--no-fund', '--loglevel=error', `chrome-devtools-mcp@${MCP_VERSIONE}`], {stdio: 'inherit'});
    if (r.status !== 0) { console.log('Installazione di Chrome MCP fallita: al primo avvio si scaricherà con npx'); esito ||= 1; }
  }
  stampaStato(await stato());
  return esito;
}

// Lo schermo virtuale: Xvfb su un numero libero. In un container la cartella /tmp/.X11-unix può non essere scrivibile:
// allora Xvfb ascolta solo sul socket astratto (quello che si vede in /proc/net/unix con la @ davanti), e con -displayfd
// non parte mai, perché scambia ogni numero per occupato (17/11/2026). Si guardano quindi tutti e due i socket.
export function schermoInUso(n, {esiste = existsSync, unix = () => { try { return readFileSync('/proc/net/unix', 'utf8'); } catch { return ''; } }} = {}) {
  return esiste(`/tmp/.X11-unix/X${n}`) || esiste(`/tmp/.X${n}-lock`) || unix().includes(`@/tmp/.X11-unix/X${n}\n`);
}
const pronto = n => existsSync(`/tmp/.X11-unix/X${n}`) || (() => { try { return readFileSync('/proc/net/unix', 'utf8').includes(`@/tmp/.X11-unix/X${n}\n`); } catch { return false; } })();
async function accendiXvfb(xvfb, registro) {
  let n = 93;
  while (n < 140 && schermoInUso(n)) n++;
  if (n >= 140) return null;
  const log = openSync(registro, 'a');
  const x = spawn(xvfb, [`:${n}`, '-screen', '0', '1920x1080x24', '-nolisten', 'tcp'], {detached: true, stdio: ['ignore', log, log]});
  x.unref(); closeSync(log);
  for (let i = 0; i < 100 && vivo(x.pid) && !pronto(n); i++) await aspetta(100);
  return vivo(x.pid) && pronto(n) ? {numero: n, pid: x.pid} : null;
}

async function avvia(args) {
  const k = indice(args), c = cartelle(process.env, k), p = porta(process.env, k), s = leggiStato(c.stato), nome = k ? `il Chrome ${k + 1}` : 'il Chrome della skill';
  mkdirSync(c.base, {recursive: true, mode: 0o700});
  mkdirSync(c.registro, {recursive: true, mode: 0o700});
  const gia = await versioneAccesa(p);
  if (gia) {
    if (s.porta === p && delProfilo(s.chrome?.pid, c.profilo)) { console.log(`Già acceso: ${gia.Browser} sulla porta ${p} (schermo ${s.schermo?.tipo}, audio ${s.audio?.tipo})`); return 0; }
    console.log(`La porta ${p} è già di un altro programma (${gia.Browser || 'sconosciuto'}): non è ${nome}. Scegli con SWISSKNIFE_CHROME_PORTA una porta libera per le sessioni di questo browser`);
    return 2;
  }
  if (s.porta && s.porta !== p && delProfilo(s.chrome?.pid, c.profilo)) {
    console.log(`Il profilo è già aperto sulla porta ${s.porta}. Usa quella porta oppure spegni prima il Chrome di questo profilo.`);
    return 2;
  }
  const chrome = trovaChrome();
  if (!chrome) { console.log('Google Chrome non c\'è → node chrome.mjs prepara'); return 2; }
  // I Chrome dei posti usano lo schermo del primo; quello virtuale si condivide (un Xvfb solo per tutti)
  const primo = k ? leggiStato(cartelle(process.env, 0).stato) : null;
  const pi = piano({schermo: opzione('schermo', args) || (primo?.schermo?.tipo === 'mio' ? 'mio' : 'virtuale')});
  const env = {...process.env}, nuovo = {acceso: new Date().toISOString(), porta: p};
  if (pi.schermo === 'virtuale') {
    const xvfb = trova('Xvfb');
    if (!xvfb) { console.log('Manca Xvfb per lo schermo virtuale → node chrome.mjs prepara (oppure --schermo=mio)'); return 2; }
    let x = [s, ...statiChrome().map(x => x.s)].map(st => st.schermo).find(sc => sc?.tipo === 'virtuale' && vivo(sc.pid) && riga(sc.pid).includes('Xvfb')) || null;
    if (x) x = {numero: x.numero, pid: x.pid};
    if (!x) x = await accendiXvfb(xvfb, join(c.registro, 'xvfb.log'));
    if (!x) { console.log(`Xvfb non è partito: ${join(c.registro, 'xvfb.log')}`); return 2; }
    env.DISPLAY = `:${x.numero}`; delete env.WAYLAND_DISPLAY;
    nuovo.schermo = {tipo: 'virtuale', numero: x.numero, pid: x.pid};
  } else nuovo.schermo = {tipo: pi.schermo};
  if (pi.audio === 'virtuale') {
    const pulse = trova('pulseaudio'), pactl = trova('pactl');
    if (!pulse || !pactl) { console.log('ATTENZIONE: nessuna uscita audio e niente PulseAudio: nel Chrome della skill i suoni finiranno subito (node chrome.mjs prepara)'); nuovo.audio = {tipo: 'assente'}; }
    else {
      mkdirSync(c.giro, {recursive: true, mode: 0o700});
      const server = `unix:${join(c.giro, 'pulse', 'native')}`, penv = {...process.env, XDG_RUNTIME_DIR: c.giro, PULSE_SERVER: server};
      const su = () => spawnSync(pactl, ['info'], {env: penv}).status === 0;
      if (!su()) {
        const {PULSE_SERVER: _, ...senza} = penv;
        spawnSync(pulse, ['--daemonize=yes', '--exit-idle-time=-1', `--log-target=file:${join(c.registro, 'pulseaudio.log')}`], {env: senza});
        for (let i = 0; i < 50 && !su(); i++) await aspetta(100);
      }
      if (!su()) { console.log(`PulseAudio non è partito: ${join(c.registro, 'pulseaudio.log')}`); nuovo.audio = {tipo: 'assente'}; }
      else {
        // un'uscita nulla per Chrome (PULSE_SINK): un daemon solo, e ognuno registra soltanto il suo
        const nomeSink = sinkChrome(k), sink = spawnSync(pactl, ['list', 'short', 'sinks'], {env: penv, encoding: 'utf8'}).stdout || '';
        if (!sink.split('\n').some(l => l.split('\t')[1] === nomeSink)) spawnSync(pactl, ['load-module', 'module-null-sink', `sink_name=${nomeSink}`, `sink_properties=device.description=${nomeSink}`], {env: penv});
        if (!k) spawnSync(pactl, ['set-default-sink', SINK], {env: penv});
        env.PULSE_SERVER = server; env.PULSE_SINK = nomeSink;
        nuovo.audio = {tipo: 'virtuale', server, sink: nomeSink};
      }
    }
  } else nuovo.audio = {tipo: pi.audio};
  const registro = join(c.registro, k ? `chrome-${k + 1}.log` : 'chrome.log');
  const modi = modiGrafica({schermo: nuovo.schermo.tipo});
  let ch = null, v = null, renderer = null;
  for (const [i, modo] of modi.entries()) {
    const log = openSync(registro, 'a');
    ch = spawn(chrome, argomentiChrome({profilo: c.profilo, porta: p, modo}), {detached: true, env, stdio: ['ignore', log, log]});
    ch.unref(); closeSync(log);
    v = null;
    for (let j = 0; j < 100 && !(v = await versioneAccesa(p)); j++) await aspetta(200);
    if (!v) { console.log(`Chrome non risponde sulla porta ${p}: ${registro}`); return 2; }
    renderer = await rendererWebgl(p);
    // Un modo che non dà la scheda grafica si spegne e si prova il successivo; l'ultimo resta comunque.
    if (tipoGrafica(renderer) === 'vera' || i === modi.length - 1) break;
    process.kill(ch.pid, 'SIGTERM');
    for (let j = 0; j < 50 && vivo(ch.pid); j++) await aspetta(100);
    for (let j = 0; j < 50 && await versioneAccesa(p); j++) await aspetta(100);
  }
  nuovo.chrome = {pid: ch.pid, eseguibile: chrome, versione: v.Browser};
  nuovo.grafica = renderer === undefined ? {tipo: 'non misurata'} : {tipo: tipoGrafica(renderer), renderer};
  writeFileSync(c.stato, JSON.stringify(nuovo, null, 1) + '\n');
  console.log(`Acceso${k ? ` il Chrome ${k + 1}` : ''}: ${v.Browser} sulla porta ${p}, profilo ${c.profilo}`);
  console.log(`Schermo: ${nuovo.schermo.tipo === 'virtuale' ? `virtuale :${nuovo.schermo.numero}` : nuovo.schermo.tipo}; audio: ${nuovo.audio.tipo}; grafica: ${descriviGrafica(nuovo.grafica)}`);
  if (nuovo.grafica.tipo === 'assente') console.log('ATTENZIONE: in questo Chrome il WebGL è spento: i siti in 3D non si vedono. Dillo come limite della visita.');
  return 0;
}

// Senza --chrome spegne tutti i Chrome della skill, prima quelli dei posti; con --chrome=N solo quello. Lo schermo e
// l'audio virtuali si spengono quando nessun Chrome acceso li usa più. --se-libero (lo usa il server Chrome MCP):
// solo se nessun posto attivo usa quel Chrome, controllato qui, dentro il lucchetto in cui si accende.
async function ferma(args = []) {
  const uno = opzione('chrome', args) ? indice(args) : null, fatti = [];
  if (uno !== null && args.includes('--se-libero') && postiChrome(cartellaRegistro(), idChrome(uno)).size) { console.log(`Il Chrome ${uno + 1} ha di nuovo un posto: resta acceso`); return 0; }
  const ks = uno !== null ? [uno] : Array.from({length: MAX_CHROME}, (_, i) => MAX_CHROME - 1 - i);
  const schermi = [], audio = [];
  for (const k of ks) {
    const c = cartelle(process.env, k), s = leggiStato(c.stato);
    if (s.chrome && vivo(s.chrome.pid) && delProfilo(s.chrome.pid, c.profilo)) {
      process.kill(s.chrome.pid, 'SIGTERM'); fatti.push(k ? `Chrome ${k + 1}` : 'Chrome');
      for (let i = 0; i < 50 && vivo(s.chrome.pid); i++) await aspetta(100);
    }
    if (s.schermo?.tipo === 'virtuale') schermi.push(s.schermo);
    if (s.audio?.tipo === 'virtuale') audio.push(s.audio);
    if (existsSync(c.stato)) writeFileSync(c.stato, JSON.stringify({spento: new Date().toISOString()}) + '\n');
  }
  const accesi = statiChrome().filter(({k}) => accesoChrome(k)).map(x => x.s);
  for (const pid of new Set(schermi.map(x => x.pid))) {
    if (accesi.some(s => s.schermo?.pid === pid) || !vivo(pid) || !riga(pid).includes('Xvfb')) continue;
    process.kill(pid, 'SIGTERM'); fatti.push('schermo virtuale');
  }
  if (audio.length && !accesi.length && trova('pulseaudio')) {
    const r = spawnSync(trova('pulseaudio'), ['--kill'], {env: {...process.env, XDG_RUNTIME_DIR: cartelle().giro, PULSE_SERVER: audio[0].server}});
    if (r.status === 0) fatti.push('audio virtuale');
  }
  console.log(fatti.length ? `Spenti: ${fatti.join(', ')}` : 'Niente da spegnere');
  return 0;
}

// Registra dall'uscita su cui suona il Chrome della skill e dice il livello: un file muto o a -90 dB vuol dire che la
// pagina non stava suonando (o che il suono è finito).
async function suono(args) {
  const file = args.find(a => !a.startsWith('--'));
  if (!file) { console.log('Uso: node chrome.mjs suono <file.wav> [--secondi=10] [--posto=<nome>]'); return 2; }
  // il Chrome del posto (il nome scritto nell'incarico, lo stesso dell'isolatedContext), altrimenti il primo
  let k = opzione('chrome', args) ? indice(args) : 0;
  const posto = opzione('posto', args);
  if (posto) {
    const id = postiChrome(cartellaRegistro(), idsChrome()).get(posto);
    if (!id) { console.log(`Nessun posto Chrome attivo si chiama «${posto}»: controlla il nome nell'incarico (capacita.mjs mostra i posti)`); return 2; }
    k = idsChrome().indexOf(id);
  }
  const secondi = Number(opzione('secondi', args)) || 10, s = leggiStato(cartelle(process.env, k).stato), ffmpeg = trova('ffmpeg');
  if (!ffmpeg) { console.log('Manca ffmpeg → node chrome.mjs prepara'); return 2; }
  const env = {...process.env};
  let sorgente;
  if (s.audio?.tipo === 'virtuale') { env.PULSE_SERVER = s.audio.server; sorgente = `${s.audio.sink}.monitor`; }
  else if (k && !accesoChrome(k)) { console.log(`Il Chrome ${k + 1} è spento: il posto non ha ancora aperto pagine, o si è liberato`); return 2; }
  else if (process.platform === 'linux' && uscitaAudio()) sorgente = '@DEFAULT_MONITOR@';
  else { console.log('Qui la skill non sa da dove registrare il suono (serve PulseAudio o PipeWire: su altri sistemi si registra con gli strumenti del sistema)'); return 2; }
  mkdirSync(dirname(resolve(file)), {recursive: true});
  const r = spawnSync(ffmpeg, ['-y', '-loglevel', 'error', '-f', 'pulse', '-i', sorgente, '-t', String(secondi), resolve(file)], {env, stdio: ['ignore', 'inherit', 'inherit']});
  if (r.status !== 0) { console.log('Registrazione fallita'); return 2; }
  const v = spawnSync(ffmpeg, ['-hide_banner', '-i', resolve(file), '-af', 'volumedetect', '-f', 'null', '-'], {encoding: 'utf8'}).stderr || '';
  const media = /mean_volume: (-?[\d.]+) dB/.exec(v)?.[1], massimo = /max_volume: (-?[\d.]+) dB/.exec(v)?.[1];
  console.log(`Registrati ${secondi} s in ${resolve(file)}: livello medio ${media ?? '?'} dB, massimo ${massimo ?? '?'} dB${massimo !== undefined && Number(massimo) <= -80 ? ' — SILENZIO: in quei secondi non suonava niente' : ''}`);
  return 0;
}

function righe(flusso, ricevi) {
  let resto = '';
  flusso.setEncoding('utf8');
  flusso.on('data', d => {
    resto += d;
    let i;
    while ((i = resto.indexOf('\n')) >= 0) {
      const l = resto.slice(0, i).trim(); resto = resto.slice(i + 1);
      if (!l) continue;
      let m; try { m = JSON.parse(l); } catch { continue; }
      ricevi(m);
    }
  });
}

// Chrome MCP pigro. Claude avvia i server MCP dei plugin all'inizio di ogni sessione, anche dove non si fa design
// (provato il 17/11): il server fermo occupa circa 160 MB, più i 50 di questo processo. Qui il server vero parte solo
// alla prima richiesta che gli serve. Inizializzazione ed elenco degli strumenti si rispondono da lib/chrome-mcp.json,
// la copia di ciò che risponde il server della versione fissata, salvata con «node chrome.mjs copia»: la sessione si
// collega subito anche la prima volta, senza rete. Claude, se un server non si collega entro 30 s, lo tiene per guasto
// circa un quarto d'ora (visto il 17/11), e un primo download con npx può durare di più. Senza copia valida tutto
// passa così com'è al server vero.
export const ID_INIZIO = 'swissknife-inizio';
export const FILE_COPIA = fileURLToPath(new URL('./lib/chrome-mcp.json', import.meta.url));

// Come il server vero sceglie il protocollo: quello chiesto se lo conosce, altrimenti il suo più recente.
export const rispostaInizio = (copia, chiesto) => ({...copia.initialize, protocolVersion: copia.protocolli.includes(chiesto) ? chiesto : copia.protocolli[0]});

export function leggiCopia(file = FILE_COPIA, versione = MCP_VERSIONE) {
  try {
    const c = JSON.parse(readFileSync(file, 'utf8'));
    return c.versione === versione && c.initialize && Array.isArray(c.tools) && Array.isArray(c.protocolli) && c.protocolli.length ? c : null;
  } catch { return null; }
}

// Più Chrome dietro un solo server. La sessione ha un server Chrome MCP solo (plugin/.mcp.json, lo stesso in Claude
// Code e in Codex), ma ogni posto di visita può avere un Chrome suo, con il suo server Chrome MCP figlio: Chrome MCP
// 1.13.0 esegue in fila, per tutto il server, evaluate_script, emulate, new_page, close_page e lo screencast, e chi
// lo mantiene consiglia un server per browser. L'intermediario manda a ogni figlio le chiamate delle sue pagine:
// - new_page va al Chrome del posto che ha per nome l'isolatedContext (capacita.mjs prendi chrome sceglie il Chrome);
//   senza posto, al primo Chrome;
// - le chiamate con pageId al Chrome della pagina, le altre a quello dell'ultima pagina selezionata;
// - list_pages a tutti, e le risposte si uniscono.
// I numeri delle pagine dei Chrome dopo il primo diventano k·100000 + numero: unici per la sessione, e quelli del
// primo restano come li dà Chrome MCP. Nelle risposte si riscrivono negli elenchi delle pagine e nei messaggi di errore.
export const SALTO = 100000;
export const idGlobale = (k, locale) => k ? k * SALTO + locale : locale;
export const idLocale = g => ({k: Math.floor(g / SALTO), locale: g % SALTO});
export function rinumera(testo, k, errore = false) {
  if (!k) return testo;
  let elenco = false;
  return testo.split('\n').map(r => {
    if (r.startsWith('## ')) { elenco = r === '## Pages' || r === '## Opened pages'; return r; }
    if (elenco) return r.replace(/^(\d+): /, (_, n) => `${idGlobale(k, Number(n))}: `);
    // fuori dagli elenchi, solo negli errori: altrove «page 2» può essere testo del sito
    return errore || r.startsWith('Error') ? r.replace(/\b(page |Page |pageId: |id=)(\d+)\b(?! of)/g, (_, a, n) => a + idGlobale(k, Number(n))) : r;
  }).join('\n');
}
// L'elenco unito di list_pages: le pagine di tutti i Chrome nella risposta del primo che ha risposto; [selected] resta
// solo sulla pagina selezionata nel Chrome a cui vanno le chiamate senza pageId.
export function unisciElenchi(parti, selezionata = 0) {
  const buone = parti.filter(p => !p.errore);
  if (!buone.length) return {testo: parti.map(p => p.testo).join('\n'), errore: true};
  const righe = buone.flatMap(p => {
    const i = p.testo.indexOf('## Pages\n');
    if (i < 0) return [];
    const fine = p.testo.indexOf('\n## ', i + 9);
    return p.testo.slice(i + 9, fine < 0 ? undefined : fine).split('\n').filter(r => /^\d+: /.test(r)).map(r => p.k === selezionata ? r : r.replace(' [selected]', ''));
  });
  const base = buone[0].testo, i = base.indexOf('## Pages\n'), fine = i < 0 ? -1 : base.indexOf('\n## ', i + 9);
  const sezione = '## Pages\n' + righe.join('\n');
  let testo = i < 0 ? `${base}\n${sezione}` : base.slice(0, i) + sezione + (fine < 0 ? '' : base.slice(fine));
  for (const p of parti.filter(x => x.errore)) testo += `\n(Chrome ${p.k + 1} non ha risposto: ${p.testo.split('\n')[0]})`;
  return {testo, errore: false};
}

// schede: il registro delle pagine (lib/schede.mjs) e salva(), chiamata quando cambia. L'intermediario legge l'elenco
// delle pagine dalle risposte e manda lui stesso close_page per le pagine da chiudere (chiudi): le risposte a queste
// richieste non arrivano al cliente.
// avviaServer(k) avvia il server Chrome MCP del Chrome k; instrada(contesto) dà il Chrome del posto con quel nome (0 se
// non c'è); preparaChrome(k), per k > 0, accende quel Chrome e risolve null, oppure il motivo per cui non si accende.
export const ID_CHIUDI = 'swissknife-chiudi';
export const ID_ELENCO = 'swissknife-elenco';
export const ID_DOMANDA = 'swissknife-domanda';
export function intermediario({entrata, uscita, avviaServer, copia = null, verifica, schede = null, instrada = () => 0, preparaChrome = null, esci = () => {}}) {
  let inizio = null, livello = null, chiusure = 0, elenchi = 0, domande = 0, selezionata = 0;
  const figli = new Map();          // k → {k, proc, collegato, attesa}
  const inCorso = new Map();        // id di una richiesta del cliente → k
  const chiamate = new Set(), inChiusura = new Map(), raccolte = new Map(), domandeFigli = new Map();
  const testo = m => (m.result?.content || []).filter(c => c?.type === 'text').map(c => c.text).join('\n');
  const conTesto = (m, f) => m.result?.content ? {...m, result: {...m.result, content: m.result.content.map(c => c?.type === 'text' ? {...c, text: f(c.text)} : c)}} : m;
  const manda = m => uscita.write(JSON.stringify(m) + '\n');
  const errore = (id, text) => manda({jsonrpc: '2.0', id, result: {isError: true, content: [{type: 'text', text}]}});
  const idInizio = k => k ? `${ID_INIZIO}-c${k}` : ID_INIZIO;
  const alFiglio = (f, m) => f.proc.stdin.write(JSON.stringify(m) + '\n');
  const svuota = f => { f.collegato = true; for (const x of f.attesa) alFiglio(f, x); f.attesa = []; };
  const segnaSelezione = (t, k) => { if (/^\d+: .* \[selected\]/m.test(t)) selezionata = k; };

  function nuovo(k, replica, primi = []) {
    const f = {k, proc: null, collegato: false, attesa: [...primi]};
    figli.set(k, f);
    const parti = () => {
      if (figli.get(k) !== f) return;
      f.proc = avviaServer(k);
      righe(f.proc.stdout, m => dalFiglio(f, m));
      f.proc.on('exit', (codice, segnale) => morto(f, codice ?? (segnale ? 1 : 0)));
      if (replica) alFiglio(f, {jsonrpc: '2.0', id: idInizio(k), method: 'initialize', params: inizio});
      else svuota(f);
    };
    if (k && preparaChrome) preparaChrome(k).then(e => e ? perso(f, e) : parti(), e => perso(f, String(e?.message || e)));
    else parti();
    return f;
  }
  const invia = (k, m) => { const f = figli.get(k) || nuovo(k, true); if (f.collegato) alFiglio(f, m); else f.attesa.push(m); };
  // Un figlio che non c'è più (server caduto, Chrome che non si accende): chi aspettava una risposta riceve un errore.
  function perso(f, motivo) {
    if (figli.get(f.k) !== f) return;
    figli.delete(f.k);
    if (schede?.registro.togli(f.k)) schede.salva();
    if (selezionata === f.k) selezionata = 0;
    const testoErrore = `Chrome ${f.k + 1}: ${motivo}`;
    for (const [id, k] of [...inCorso]) if (k === f.k) { inCorso.delete(id); chiamate.delete(id); errore(id, testoErrore); }
    for (const m of f.attesa) if (typeof m.id === 'string' && m.id.startsWith(ID_ELENCO)) raccolto({id: m.id, result: {isError: true, content: [{type: 'text', text: testoErrore}]}}, f.k);
    for (const [id, x] of [...raccolte]) if (x.attesi.has(f.k)) raccolto({id: `${ID_ELENCO}-${id}-${f.k}`, result: {isError: true, content: [{type: 'text', text: testoErrore}]}}, f.k);
    for (const [id, x] of [...inChiusura]) if (x.k === f.k) inChiusura.delete(id);
  }
  function morto(f, codice) {
    if (f.k === 0 && figli.get(0) === f) return esci(codice);
    perso(f, `il server Chrome MCP è uscito (codice ${codice})`);
  }
  function dalFiglio(f, m) {
    const k = f.k;
    if (m.id === idInizio(k)) {
      alFiglio(f, {jsonrpc: '2.0', method: 'notifications/initialized'});
      if (livello) alFiglio(f, {jsonrpc: '2.0', id: `${idInizio(k)}-livello`, method: 'logging/setLevel', params: livello});
      return svuota(f);
    }
    if (m.id === `${idInizio(k)}-livello`) return;
    if (typeof m.id === 'string' && m.id.startsWith(ID_CHIUDI)) return void chiusa(m, k);
    if (typeof m.id === 'string' && m.id.startsWith(ID_ELENCO)) return void raccolto(m, k);
    if (m.method) {
      // una richiesta del server al cliente (per esempio roots/list): gli id dei figli dopo il primo si rendono unici
      if (m.id !== undefined && k) { const id = `${ID_DOMANDA}-${++domande}`; domandeFigli.set(id, {k, id: m.id}); return manda({...m, id}); }
      return manda(m);
    }
    inCorso.delete(m.id);
    const r = k ? conTesto(m, t => rinumera(t, k, m.result?.isError)) : m, t = testo(r);
    if (schede && chiamate.delete(m.id) && schede.registro.aggiorna(t, k)) schede.salva();
    segnaSelezione(t, k);
    manda(r);
  }
  function raccolto(m, k) {
    const n = Number(/^swissknife-elenco-(\d+)-/.exec(m.id)?.[1]), x = raccolte.get(n);
    if (!x || !x.attesi.has(k)) return;
    const t = rinumera(testo(m), k, m.result?.isError);
    if (!m.result?.isError && schede?.registro.aggiorna(t, k)) schede.salva();
    x.parti.push({k, testo: t, errore: Boolean(m.result?.isError)}); x.attesi.delete(k);
    if (x.attesi.size) return;
    raccolte.delete(n); inCorso.delete(x.id);
    const u = unisciElenchi(x.parti.sort((a, b) => a.k - b.k), selezionata);
    manda({jsonrpc: '2.0', id: x.id, result: {content: [{type: 'text', text: u.testo}], ...(u.errore ? {isError: true} : {})}});
  }
  function elenca(m, ks) {
    const n = ++elenchi;
    raccolte.set(n, {id: m.id, attesi: new Set(ks), parti: []});
    inCorso.set(m.id, -1);
    for (const k of ks) {
      const x = {jsonrpc: '2.0', id: `${ID_ELENCO}-${n}-${k}`, method: 'tools/call', params: m.params};
      if (k) invia(k, x); else verso0(x);
    }
  }
  // Il primo Chrome: con la copia, l'intermediario risponde da sé finché non serve il server vero.
  function verso0(m) {
    const f = figli.get(0);
    if (f?.collegato) return alFiglio(f, m);
    if (f) return void f.attesa.push(m);
    if (!copia) { if (m.method === 'initialize') inizio = m.params; return void nuovo(0, false, [m]); }
    // Prima dell'inizializzazione il server vero risponde solo a initialize. Claude 2.1.326 manda prima una sonda del
    // protocollo nuovo («server/discover»): il server vero dice «Method not found» e Claude passa a initialize. Si
    // risponde lo stesso, subito, senza svegliarlo (17/11: girata al server, la sonda lo avviava senza
    // inizializzazione e il collegamento scadeva dopo 30 s).
    if (!inizio && m.method !== 'initialize') {
      if (m.id !== undefined) manda({jsonrpc: '2.0', id: m.id, error: {code: -32601, message: 'Method not found'}});
      return;
    }
    if (m.method === 'initialize') { inizio = m.params; return manda({jsonrpc: '2.0', id: m.id, result: rispostaInizio(copia, m.params?.protocolVersion)}); }
    if (m.method === 'tools/list' && !m.params?.cursor) return manda({jsonrpc: '2.0', id: m.id, result: {tools: copia.tools}});
    if (m.method === 'ping') return manda({jsonrpc: '2.0', id: m.id, result: {}});
    if (m.method === 'logging/setLevel') { livello = m.params; return manda({jsonrpc: '2.0', id: m.id, result: {}}); }
    if (m.id === undefined) return;
    nuovo(0, true, [m]);
  }
  righe(entrata, m => {
    if (m.method === undefined && m.id !== undefined) {
      const d = domandeFigli.get(m.id);
      if (d) { domandeFigli.delete(m.id); if (figli.get(d.k)?.collegato) alFiglio(figli.get(d.k), {...m, id: d.id}); return; }
      return verso0(m);
    }
    if (m.method === 'initialize') inizio = m.params;
    if (m.method === 'logging/setLevel') livello = m.params;
    if (m.method === 'notifications/cancelled') { const k = inCorso.get(m.params?.requestId); if (k > 0) return void (figli.get(k)?.collegato && alFiglio(figli.get(k), m)); }
    if (m.method === 'notifications/roots/list_changed') for (const [k, f] of figli) if (k && f.collegato) alFiglio(f, m);
    if (m.method !== 'tools/call') return verso0(m);
    const nome = m.params?.name, a = m.params?.arguments || {};
    let k = 0, args = a;
    if (nome === 'list_pages') {
      const ks = [...figli.keys()].filter(x => x > 0);
      if (ks.length) return elenca(m, verifica && !verifica() ? ks : [0, ...ks]);
    } else if (nome === 'new_page') k = instrada(a.isolatedContext) || 0;
    else if (Number.isInteger(a.pageId)) { const d = idLocale(a.pageId); k = d.k; if (k) args = {...a, pageId: d.locale}; }
    else k = figli.has(selezionata) ? selezionata : 0;
    if (k && !figli.has(k) && nome !== 'new_page') return errore(m.id, `La pagina ${a.pageId} non c'è più: il suo Chrome si è spento (il posto si è liberato, o il browser si è chiuso). Apri una pagina nuova con new_page.`);
    if (!k && verifica && !verifica()) {
      return errore(m.id, 'Il Chrome di questo container è spento o la porta appartiene a un altro browser. Controlla chrome.mjs stato e avvia il Chrome della skill.');
    }
    if (schede && m.id !== undefined) { chiamate.add(m.id); schede.registro.usa(a); }
    if (m.id !== undefined) inCorso.set(m.id, k);
    const x = args === a ? m : {...m, params: {...m.params, arguments: args}};
    if (k) invia(k, x); else verso0(x);
  });
  // La risposta a una chiusura mandata dall'intermediario. L'ultima pagina aperta Chrome MCP non la chiude: la si porta
  // su about:blank, che non disegna niente.
  function chiusa(m, k) {
    const p = inChiusura.get(m.id); inChiusura.delete(m.id);
    if (!schede || p === undefined) return;
    if (!m.result?.isError) {
      if (!schede.registro.aggiorna(rinumera(testo(m), k), k)) p.vuota ? schede.registro.vuota(p.id) : schede.registro.chiusa(p.id);
      schede.salva(); return;
    }
    if (p.vuota || !/last open page/i.test(testo(m))) return;
    const id = `${ID_CHIUDI}-${++chiusure}`, f = figli.get(k);
    if (!f?.collegato) return;
    inChiusura.set(id, {...p, vuota: true});
    alFiglio(f, {jsonrpc: '2.0', id, method: 'tools/call', params: {name: 'navigate_page', arguments: {pageId: idLocale(p.id).locale, type: 'url', url: 'about:blank'}}});
  }
  function chiudi(pagine) {
    let n = 0;
    for (const p of pagine) {
      const {k, locale} = idLocale(p.id), f = figli.get(k);
      if (!f?.collegato || p.url === 'about:blank') continue;
      if ([...inChiusura.values()].some(x => x.id === p.id)) continue;
      const id = `${ID_CHIUDI}-${++chiusure}`;
      inChiusura.set(id, {id: p.id, k});
      alFiglio(f, {jsonrpc: '2.0', id, method: 'tools/call', params: {name: 'close_page', arguments: {pageId: locale}}});
      n++;
    }
    return n;
  }
  // Spegne il server del Chrome k: un Chrome che nessun posto usa più, o che si è chiuso (alla prossima pagina si riaccende)
  function spegni(k, motivo = 'spento perché nessun posto lo usa più') {
    const f = figli.get(k);
    if (!k || !f) return false;
    perso(f, motivo);
    f.proc?.kill('SIGTERM');
    return true;
  }
  entrata.on('end', () => { for (const f of figli.values()) f.proc?.kill('SIGTERM'); esci(0); });
  // pronto: il server del Chrome k è partito (il Chrome era acceso quando è partito)
  return {figlio: (k = 0) => figli.get(k)?.proc || null, chiudi, spegni, attivi: () => [...figli.keys()], pronto: k => Boolean(figli.get(k)?.proc)};
}

// Il server Chrome MCP per Claude e Codex. Parte senza Chrome acceso e si collega alla prima richiesta (provato il
// 17/11: prima dice «Could not connect to Chrome», poi lavora quando Chrome c'è).
// La cartella del progetto: Claude la dà in CLAUDE_PROJECT_DIR. Codex non la dà e avvia il server dalla cartella del
// plugin (.mcp.json, «cwd»): lì è la cartella di lavoro di Codex, il processo padre (su Linux, /proc/<padre>/cwd).
export function cartellaProgetto({env = process.env, cwd = process.cwd(), radicePlugin = PLUGIN, padre = () => { try { return realpathSync(`/proc/${process.ppid}/cwd`); } catch { return null; } }} = {}) {
  if (env.CLAUDE_PROJECT_DIR) return env.CLAUDE_PROJECT_DIR;
  const dentro = d => resolve(d) === radicePlugin || resolve(d).startsWith(radicePlugin + sep);
  if (dentro(cwd)) { const p = padre(); if (p && !dentro(p)) return p; }
  return cwd;
}

// Accende il Chrome k (k > 0) per un posto: lo stesso «avvia --chrome=N», in un processo a parte perché qui l'uscita
// standard è il canale MCP. Risolve null quando il Chrome è acceso, altrimenti il motivo.
export function accendiPerPosto(k, {env = process.env} = {}) {
  if (accesoChrome(k, env)) return Promise.resolve(null);
  return new Promise(ok => {
    const p = spawn(process.execPath, [fileURLToPath(import.meta.url), 'avvia', `--chrome=${k + 1}`], {env, stdio: ['ignore', 'pipe', 'pipe']});
    let detto = '';
    p.stdout.on('data', d => { detto += d; }); p.stderr.on('data', d => { detto += d; });
    p.on('error', e => ok(`non si accende: ${e.message}`));
    p.on('exit', () => ok(accesoChrome(k, env) ? null : `non si accende: ${detto.trim().split('\n').pop() || 'nessun messaggio'}`));
  });
}
// Quanto un Chrome dei posti resta acceso senza posti: il coordinatore libera un posto e spesso ne prende subito un
// altro per il sito successivo; riaccenderlo costa qualche secondo, tenerlo fermo circa un GB.
export const RIPOSO_MS = 90000;

function mcp(args) {
  const c = cartelle(), progetto = opzione('progetto', args) || cartellaProgetto();
  const s = serverMcp({cartella: c.mcp});
  const avviaServer = k => spawn(s.comando, [...s.argomenti, ...argomentiMcp({porta: porta(process.env, k), progetto})],
    {stdio: ['pipe', 'pipe', 'inherit'], env: {...process.env, CHROME_DEVTOOLS_MCP_NO_USAGE_STATISTICS: '1'}});
  // SWISSKNIFE_CHROME_TRACCIA=<file>: scrive ogni messaggio che passa, per capire un collegamento che non riesce.
  const traccia = process.env.SWISSKNIFE_CHROME_TRACCIA, nota = (verso, d) => { if (traccia) try { writeFileSync(traccia, `${new Date().toISOString()} ${verso} ${String(d).trim()}\n`, {flag: 'a'}); } catch {} };
  if (traccia) process.stdin.on('data', d => nota('←', d));
  const uscita = traccia ? {write: d => { nota('→', d); return process.stdout.write(d); }} : process.stdout;
  const verifica = inContainer ? () => accesoChrome(0) : null;
  // Le schede di questa sessione: un file per processo in <cartella di Chrome>/schede, letto da sorveglia.mjs e da
  // «chrome.mjs schede». Ogni 5 s si chiudono le pagine dei posti Chrome liberati (lib/schede.mjs, daChiudere) e si
  // spengono i Chrome dei posti che nessun posto usa da RIPOSO_MS.
  let sporco = false;
  const registro = registroSchede({usata: () => { sporco = true; }}), fileSchede = join(c.schede, `${process.pid}.json`);
  const scrivi = () => {
    sporco = false;
    try { mkdirSync(c.schede, {recursive: true, mode: 0o700}); writeFileSync(fileSchede + '.tmp', JSON.stringify({pid: process.pid, aggiornato: Date.now(), pagine: registro.elenco()})); renameSync(fileSchede + '.tmp', fileSchede); } catch {}
  };
  const schede = {registro, salva: scrivi};
  const ids = idsChrome();
  const instrada = contesto => {
    if (!contesto) return 0;
    const k = ids.indexOf(postiChrome(cartellaRegistro(), ids).get(contesto));
    return k > 0 ? k : 0;
  };
  const i = intermediario({entrata: process.stdin, uscita, avviaServer, verifica, schede, instrada, preparaChrome: k => accendiPerPosto(k), copia: leggiCopia(),
    esci: codice => { try { rmSync(fileSchede, {force: true}); } catch {} process.exit(codice); }});
  const fermi = new Map();
  let giri = 0;
  setInterval(() => {
    const attivi = postiChrome(cartellaRegistro(), ids), usati = new Set(attivi.values());
    const via = registro.daChiudere(attivi);
    if (via.length) i.chiudi(via);
    for (let k = 1; k < ids.length; k++) {
      if (i.pronto(k) && !accesoChrome(k)) i.spegni(k, 'il browser si è chiuso; la prossima pagina del posto lo riaccende');
      if (usati.has(ids[k]) || !(accesoChrome(k) || i.attivi().includes(k))) { fermi.delete(k); continue; }
      if (!fermi.has(k)) { fermi.set(k, Date.now()); continue; }
      if (Date.now() - fermi.get(k) < RIPOSO_MS) continue;
      fermi.delete(k);
      i.spegni(k);
      spawn(process.execPath, [fileURLToPath(import.meta.url), 'ferma', `--chrome=${k + 1}`, '--se-libero'], {detached: true, stdio: 'ignore'}).unref();
    }
    if (++giri % 6 === 0 || sporco) scrivi();
  }, 5000).unref();
  for (const seg of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(seg, () => { for (const k of i.attivi()) i.figlio(k)?.kill(seg); try { rmSync(fileSchede, {force: true}); } catch {} process.exit(0); });
  return new Promise(() => {});
}

// Le schede che le sessioni di questo container tengono aperte nei Chrome della skill, con il Chrome, il contesto (il
// nome che il worker ha dato a new_page), da quanto non le usa nessuno e se il loro posto Chrome è ancora attivo.
function elencaSchede() {
  const c = cartelle(), attivi = postiChrome(cartellaRegistro(), idsChrome()), ora = Date.now();
  const tutte = schedeAperte(c.schede);
  if (!tutte.length) { console.log('Nessuna scheda registrata: Chrome MCP non è stato usato in questo container, o le sessioni sono chiuse.'); return 0; }
  for (const p of tutte.sort((a, b) => a.ultimo - b.ultimo)) {
    const ferma = Math.round((ora - p.ultimo) / 60000), posto = p.contesto ? (attivi.has(p.contesto) ? 'posto attivo' : 'nessun posto attivo') : 'contesto comune';
    console.log(`pagina ${p.id} · Chrome ${(p.chrome || 0) + 1} · ${p.contesto || '—'} · ${posto} · ferma da ${ferma} min · ${p.url}`);
  }
  console.log('Chiudi con close_page di Chrome MCP le pagine dei worker finiti; quelle di un posto si chiudono da sole quando il posto si libera.');
  return 0;
}

// Per chi mantiene il plugin, quando cambia MCP_VERSIONE: chiede al server vero (installato con «prepara») le risposte a
// initialize e tools/list e i protocolli che conosce, e le scrive in lib/chrome-mcp.json.
async function copia() {
  const c = cartelle(), s = serverMcp({cartella: c.mcp});
  if (s.comando === 'npx') { console.log(`Chrome MCP ${MCP_VERSIONE} non è installato nella cartella della skill → node chrome.mjs prepara`); return 2; }
  const radice = join(c.mcp, 'node_modules', 'chrome-devtools-mcp');
  const sdk = spawnSync('grep', ['-rhoE', 'LATEST_PROTOCOL_VERSION = "[^"]+"|SUPPORTED_PROTOCOL_VERSIONS = \\[[^]]*\\]', join(radice, 'out')], {encoding: 'utf8'}).stdout || '';
  const recente = /LATEST_PROTOCOL_VERSION = "([^"]+)"/.exec(sdk)?.[1];
  const elenco = spawnSync('grep', ['-rhzoE', 'SUPPORTED_PROTOCOL_VERSIONS = \\[[^]]*\\]', join(radice, 'out')], {encoding: 'utf8'}).stdout || '';
  const protocolli = [recente, ...[...elenco.matchAll(/"(\d{4}-\d{2}-\d{2})"/g)].map(x => x[1])].filter((v, i, a) => v && a.indexOf(v) === i);
  if (!recente || protocolli.length < 2) { console.log('Non trovo i protocolli del server nel pacchetto: controlla a mano'); return 2; }
  const f = spawn(s.comando, [...s.argomenti, ...argomentiMcp({porta: porta(), progetto: tmpdir()})], {stdio: ['pipe', 'pipe', 'ignore'], env: {...process.env, CHROME_DEVTOOLS_MCP_NO_USAGE_STATISTICS: '1'}});
  const risposte = {};
  await new Promise((ok, no) => {
    const t = setTimeout(() => no(new Error('il server non risponde')), 30000);
    righe(f.stdout, m => { risposte[m.id] = m.result; if (risposte[1] && risposte[2]) { clearTimeout(t); ok(); } });
    f.stdin.write(JSON.stringify({jsonrpc: '2.0', id: 1, method: 'initialize', params: {protocolVersion: recente, capabilities: {}, clientInfo: {name: 'swissknife', version: MCP_VERSIONE}}}) + '\n');
    f.stdin.write(JSON.stringify({jsonrpc: '2.0', method: 'notifications/initialized'}) + '\n');
    f.stdin.write(JSON.stringify({jsonrpc: '2.0', id: 2, method: 'tools/list'}) + '\n');
  });
  f.kill();
  const {protocolVersion: _, ...initialize} = risposte[1];
  const dati = {fonte: `chrome-devtools-mcp ${MCP_VERSIONE} (Google LLC, licenza Apache-2.0, https://www.apache.org/licenses/LICENSE-2.0): risposte a initialize e tools/list, salvate con «node chrome.mjs copia»`,
    versione: MCP_VERSIONE, protocolli, initialize, tools: risposte[2].tools};
  writeFileSync(FILE_COPIA, JSON.stringify(dati, null, 1) + '\n');
  console.log(`Scritta ${FILE_COPIA}: ${dati.tools.length} strumenti, protocolli ${protocolli.join(', ')}`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [cmd, ...args] = process.argv.slice(2);
  const fai = {
    stato: async () => { const st = await stato(); if (args.includes('--json')) console.log(JSON.stringify({...st, mancanze: mancanze(st)}, null, 1)); else stampaStato(st); return mancanze(st).some(x => x.blocca) ? 1 : 0; },
    prepara, avvia: () => avvia(args), ferma: () => ferma(args), suono: () => suono(args), mcp: () => mcp(args), copia, schede: () => elencaSchede(),
  }[cmd];
  if (!fai) { console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 25).map(l => l.replace(/^\/\/ ?/, '')).join('\n')); process.exit(2); }
  if (cmd === 'avvia' || cmd === 'ferma') {
    const fd = apriLock('.chrome-' + reteChrome().replace(/[^a-z0-9-]/gi, ''), 60);
    try { process.exitCode = await fai(); } finally { closeSync(fd); }
  } else process.exitCode = await fai();
}
