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
//   node chrome.mjs ferma                           spegne ciò che ha acceso
//   node chrome.mjs suono <file.wav> [--secondi=10] registra ciò che il Chrome della skill sta suonando e dice il livello
//   node chrome.mjs mcp [--progetto=<cartella>]     il server Chrome MCP collegato a questo Chrome (lo avviano Claude e
//                                                   Codex dalla configurazione del plugin; non si lancia a mano)
//   node chrome.mjs schede                          le schede aperte con Chrome MCP, di chi sono e da quanto sono ferme
//   node chrome.mjs copia                           per chi mantiene il plugin: riscrive lib/chrome-mcp.json dal server vero
//
// Variabili: VIBE_CHROME_DIR (cartella di profilo e stato), VIBE_CHROME_PORTA
// (automatica nei container, altrimenti 9339), VIBE_CHROME (il Chrome da usare, se non è al posto solito).
import {spawn, spawnSync} from 'node:child_process';
import {closeSync, existsSync, mkdirSync, mkdtempSync, openSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {delimiter, dirname, join, resolve, sep} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {apriLock, cartellaRegistro} from './lib/registro.mjs';
import {postiChrome, registroSchede, schedeAperte} from './lib/schede.mjs';
import {baseChrome, cacheChrome, inContainer, portaChrome, reteChrome} from './lib/ambiente.mjs';
import {uscitaAudio} from './lib/comune.mjs';

// La versione di Chrome MCP è fissata: cambia con una versione del plugin, dopo averla provata.
export const MCP_VERSIONE = '1.13.0';
export const PORTA = 9339;
export const SINK = 'vibe_next';
// La radice del plugin (scripts → design-system-generator → skills → plugin).
const PLUGIN = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

export const cartelle = (env = process.env) => {
  const base = baseChrome(env);
  return {base, profilo: join(base, 'profilo'), giro: join(base, 'audio'), stato: join(base, 'stato.json'), registro: join(base, 'registro'), schede: join(base, 'schede'), mcp: join(env.VIBE_CHROME_DIR ? base : cacheChrome, 'mcp')};
};
export const porta = portaChrome;

export function trova(nome, {env = process.env, esiste = existsSync} = {}) {
  for (const d of (env.PATH || '').split(delimiter)) if (d && esiste(join(d, nome))) return join(d, nome);
  return null;
}

// Solo Google Chrome: Chrome MCP lavora con Chrome e con Chrome for Testing, non con Chromium. Chrome for Testing si
// indica con VIBE_CHROME.
export function trovaChrome({env = process.env, piattaforma = process.platform, esiste = existsSync} = {}) {
  if (env.VIBE_CHROME) return esiste(env.VIBE_CHROME) ? env.VIBE_CHROME : null;
  const posti = piattaforma === 'darwin' ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
    : piattaforma === 'linux' ? ['/usr/bin/google-chrome-stable', '/usr/bin/google-chrome', '/opt/google/chrome/chrome'] : [];
  return posti.find(p => esiste(p)) || null;
}

// Senza /dev/dri un container Linux non ha scheda grafica: il WebGL va in software, e Chrome con la finestra lo spegne
// del tutto se non glielo si chiede (--enable-unsafe-swiftshader; senza, il renderer WebGL è nullo: provato il 17/11).
export const graficaVera = ({piattaforma = process.platform, esiste = existsSync} = {}) => piattaforma !== 'linux' || esiste('/dev/dri');

// Che cosa accendere. Lo schermo virtuale è la scelta di partenza su Linux, così le finestre dei worker non si aprono
// sullo schermo di chi lavora; «mio» usa lo schermo della sessione. Fuori da Linux Chrome usa lo schermo e l'audio
// del sistema.
export function piano({env = process.env, piattaforma = process.platform, esiste = existsSync, schermo = 'virtuale'} = {}) {
  if (piattaforma !== 'linux') return {schermo: 'sistema', audio: 'sistema'};
  const mio = Boolean(env.DISPLAY || env.WAYLAND_DISPLAY);
  if (schermo === 'mio' && !mio) throw new Error('--schermo=mio: questa sessione non ha uno schermo (né DISPLAY né WAYLAND_DISPLAY)');
  return {schermo: schermo === 'mio' ? 'mio' : 'virtuale', audio: uscitaAudio({env, esiste, piattaforma}) ? 'presente' : 'virtuale'};
}

export function argomentiChrome({profilo, porta: p = PORTA, grafica = true, larghezza = 1440, altezza = 900}) {
  return [`--user-data-dir=${profilo}`, `--remote-debugging-port=${p}`, '--remote-debugging-address=127.0.0.1',
    '--no-first-run', '--no-default-browser-check', `--window-size=${larghezza},${altezza}`,
    ...(grafica ? [] : ['--enable-unsafe-swiftshader']), 'about:blank'];
}

// Il server MCP non manda statistiche d'uso né indirizzi al servizio CrUX di Google (CLAUDE.md: niente telemetria).
// Scrive file (foto, video, tracce) solo nella cartella del progetto e in quella temporanea.
export function argomentiMcp({porta: p = PORTA, progetto, temporanea = tmpdir()}) {
  return [`--browserUrl=http://127.0.0.1:${p}`, '--no-usage-statistics', '--no-performance-crux',
    `--workspace=${resolve(progetto)}`, ...(resolve(temporanea) === resolve(progetto) ? [] : [`--workspace=${resolve(temporanea)}`])];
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
    grafica: graficaVera() ? 'vera' : 'software', ffmpeg: trova('ffmpeg', {env}),
    mcp: {versione: MCP_VERSIONE, locale: mcp.comando !== 'npx', npx: Boolean(trova('npx', {env}))},
    acceso: acceso ? {porta: p, browser: acceso.Browser, nostro, dal: nostro ? s.acceso : null, schermo: s.schermo, audio: s.audio} : null,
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
  console.log(`Grafica: ${st.grafica === 'vera' ? 'scheda grafica' : 'in software (niente /dev/dri): le scene 3D si muovono a pochi fotogrammi al secondo'}`);
  console.log(`ffmpeg: ${st.ffmpeg || 'manca'}`);
  console.log(`Chrome MCP ${st.mcp.versione}: ${st.mcp.locale ? 'installato' : st.mcp.npx ? 'si scarica con npx al primo avvio' : 'MANCA npx'}`);
  if (st.acceso) console.log(`Acceso: ${st.acceso.browser} sulla porta ${st.acceso.porta}${st.acceso.nostro ? `, dal ${st.acceso.dal}; schermo ${st.acceso.schermo?.tipo}, audio ${st.acceso.audio?.tipo}` : ' — NON è il Chrome della skill: la porta è di un altro programma (cambiala con VIBE_CHROME_PORTA, per tutti)'}`);
  else console.log(`Acceso: no (porta ${st.porta}) → node chrome.mjs avvia`);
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
        deb = join(mkdtempSync(join(tmpdir(), 'vibe-chrome-')), 'google-chrome-stable_current_amd64.deb');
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
    console.log('Su questo sistema la skill non prepara il browser: installa Google Chrome e indicalo con VIBE_CHROME'); esito = 2;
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
  const c = cartelle(), p = porta(), s = leggiStato(c.stato);
  mkdirSync(c.base, {recursive: true, mode: 0o700});
  mkdirSync(c.registro, {recursive: true, mode: 0o700});
  const gia = await versioneAccesa(p);
  if (gia) {
    if (s.porta === p && delProfilo(s.chrome?.pid, c.profilo)) { console.log(`Già acceso: ${gia.Browser} sulla porta ${p} (schermo ${s.schermo?.tipo}, audio ${s.audio?.tipo})`); return 0; }
    console.log(`La porta ${p} è già di un altro programma (${gia.Browser || 'sconosciuto'}): non è il Chrome della skill. Scegli con VIBE_CHROME_PORTA una porta libera per le sessioni di questo browser`);
    return 2;
  }
  if (s.porta && s.porta !== p && delProfilo(s.chrome?.pid, c.profilo)) {
    console.log(`Il profilo è già aperto sulla porta ${s.porta}. Usa quella porta oppure spegni prima il Chrome di questo profilo.`);
    return 2;
  }
  const chrome = trovaChrome();
  if (!chrome) { console.log('Google Chrome non c\'è → node chrome.mjs prepara'); return 2; }
  const pi = piano({schermo: opzione('schermo', args) || 'virtuale'});
  const env = {...process.env}, nuovo = {acceso: new Date().toISOString(), porta: p};
  if (pi.schermo === 'virtuale') {
    const xvfb = trova('Xvfb');
    if (!xvfb) { console.log('Manca Xvfb per lo schermo virtuale → node chrome.mjs prepara (oppure --schermo=mio)'); return 2; }
    let x = s.schermo?.tipo === 'virtuale' && vivo(s.schermo.pid) && riga(s.schermo.pid).includes('Xvfb') ? s.schermo : null;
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
        const sink = spawnSync(pactl, ['list', 'short', 'sinks'], {env: penv, encoding: 'utf8'}).stdout || '';
        if (!sink.split('\n').some(l => l.split('\t')[1] === SINK)) spawnSync(pactl, ['load-module', 'module-null-sink', `sink_name=${SINK}`, `sink_properties=device.description=${SINK}`], {env: penv});
        spawnSync(pactl, ['set-default-sink', SINK], {env: penv});
        env.PULSE_SERVER = server;
        nuovo.audio = {tipo: 'virtuale', server, sink: SINK};
      }
    }
  } else nuovo.audio = {tipo: pi.audio};
  const grafica = graficaVera();
  const log = openSync(join(c.registro, 'chrome.log'), 'a');
  const ch = spawn(chrome, argomentiChrome({profilo: c.profilo, porta: p, grafica}), {detached: true, env, stdio: ['ignore', log, log]});
  ch.unref(); closeSync(log);
  let v = null;
  for (let i = 0; i < 100 && !(v = await versioneAccesa(p)); i++) await aspetta(200);
  if (!v) { console.log(`Chrome non risponde sulla porta ${p}: ${join(c.registro, 'chrome.log')}`); return 2; }
  nuovo.chrome = {pid: ch.pid, eseguibile: chrome, versione: v.Browser};
  nuovo.grafica = grafica ? 'vera' : 'software';
  writeFileSync(c.stato, JSON.stringify(nuovo, null, 1) + '\n');
  console.log(`Acceso: ${v.Browser} sulla porta ${p}, profilo ${c.profilo}`);
  console.log(`Schermo: ${nuovo.schermo.tipo === 'virtuale' ? `virtuale :${nuovo.schermo.numero}` : nuovo.schermo.tipo}; audio: ${nuovo.audio.tipo}; grafica: ${nuovo.grafica === 'vera' ? 'scheda grafica' : 'in software'}`);
  return 0;
}

async function ferma() {
  const c = cartelle(), s = leggiStato(c.stato), fatti = [];
  if (s.chrome && vivo(s.chrome.pid) && delProfilo(s.chrome.pid, c.profilo)) {
    process.kill(s.chrome.pid, 'SIGTERM'); fatti.push('Chrome');
    for (let i = 0; i < 50 && vivo(s.chrome.pid); i++) await aspetta(100);
  }
  if (s.schermo?.tipo === 'virtuale' && vivo(s.schermo.pid) && riga(s.schermo.pid).includes('Xvfb')) { process.kill(s.schermo.pid, 'SIGTERM'); fatti.push('schermo virtuale'); }
  if (s.audio?.tipo === 'virtuale' && trova('pulseaudio')) {
    const r = spawnSync(trova('pulseaudio'), ['--kill'], {env: {...process.env, XDG_RUNTIME_DIR: c.giro, PULSE_SERVER: s.audio.server}});
    if (r.status === 0) fatti.push('audio virtuale');
  }
  if (existsSync(c.stato)) writeFileSync(c.stato, JSON.stringify({spento: new Date().toISOString()}) + '\n');
  console.log(fatti.length ? `Spenti: ${fatti.join(', ')}` : 'Niente da spegnere');
  return 0;
}

// Registra dall'uscita su cui suona il Chrome della skill e dice il livello: un file muto o a -90 dB vuol dire che la
// pagina non stava suonando (o che il suono è finito).
async function suono(args) {
  const file = args.find(a => !a.startsWith('--'));
  if (!file) { console.log('Uso: node chrome.mjs suono <file.wav> [--secondi=10]'); return 2; }
  const secondi = Number(opzione('secondi', args)) || 10, s = leggiStato(cartelle().stato), ffmpeg = trova('ffmpeg');
  if (!ffmpeg) { console.log('Manca ffmpeg → node chrome.mjs prepara'); return 2; }
  const env = {...process.env};
  let sorgente;
  if (s.audio?.tipo === 'virtuale') { env.PULSE_SERVER = s.audio.server; sorgente = `${s.audio.sink}.monitor`; }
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
export const ID_INIZIO = 'vibe-next-inizio';
export const FILE_COPIA = fileURLToPath(new URL('./lib/chrome-mcp.json', import.meta.url));

// Come il server vero sceglie il protocollo: quello chiesto se lo conosce, altrimenti il suo più recente.
export const rispostaInizio = (copia, chiesto) => ({...copia.initialize, protocolVersion: copia.protocolli.includes(chiesto) ? chiesto : copia.protocolli[0]});

export function leggiCopia(file = FILE_COPIA, versione = MCP_VERSIONE) {
  try {
    const c = JSON.parse(readFileSync(file, 'utf8'));
    return c.versione === versione && c.initialize && Array.isArray(c.tools) && Array.isArray(c.protocolli) && c.protocolli.length ? c : null;
  } catch { return null; }
}

// schede: il registro delle pagine (lib/schede.mjs) e salva(), chiamata quando cambia. L'intermediario legge l'elenco
// delle pagine dalle risposte e manda lui stesso close_page per le pagine da chiudere (chiudi): le risposte a queste
// richieste non arrivano al cliente.
export const ID_CHIUDI = 'vibe-next-chiudi';
export function intermediario({entrata, uscita, avviaServer, copia = null, verifica, schede = null, esci = () => {}}) {
  let figlio = null, collegato = false, inizio = null, livello = null, attesa = [], chiusure = 0;
  const chiamate = new Set(), inChiusura = new Map();
  const testo = m => (m.result?.content || []).filter(c => c?.type === 'text').map(c => c.text).join('\n');
  const manda = m => uscita.write(JSON.stringify(m) + '\n');
  const alServer = m => figlio.stdin.write(JSON.stringify(m) + '\n');
  const svuota = () => { collegato = true; for (const x of attesa) alServer(x); attesa = []; };
  function avvia(replica) {
    figlio = avviaServer();
    righe(figlio.stdout, m => {
      if (m.id === ID_INIZIO) {
        alServer({jsonrpc: '2.0', method: 'notifications/initialized'});
        if (livello) alServer({jsonrpc: '2.0', id: `${ID_INIZIO}-livello`, method: 'logging/setLevel', params: livello});
        svuota(); return;
      }
      if (m.id === `${ID_INIZIO}-livello`) return;
      if (typeof m.id === 'string' && m.id.startsWith(ID_CHIUDI)) return void chiusa(m);
      if (schede && chiamate.delete(m.id) && schede.registro.aggiorna(testo(m))) schede.salva();
      manda(m);
    });
    figlio.on('exit', (codice, segnale) => esci(codice ?? (segnale ? 1 : 0)));
    if (replica) alServer({jsonrpc: '2.0', id: ID_INIZIO, method: 'initialize', params: inizio});
    else svuota();
  }
  righe(entrata, m => {
    if (m.method === 'tools/call' && verifica && !verifica()) {
      return manda({jsonrpc: '2.0', id: m.id, result: {isError: true,
        content: [{type: 'text', text: 'Il Chrome di questo container è spento o la porta appartiene a un altro browser. Controlla chrome.mjs stato e avvia il Chrome della skill.'}]}});
    }
    if (m.method === 'tools/call' && schede && m.id !== undefined) { chiamate.add(m.id); schede.registro.usa(m.params?.arguments); }
    if (collegato) return alServer(m);
    if (figlio) return void attesa.push(m);
    if (!copia) { attesa.push(m); return avvia(false); }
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
    attesa.push(m); avvia(true);
  });
  // La risposta a una chiusura mandata dall'intermediario. L'ultima pagina aperta Chrome MCP non la chiude: la si porta
  // su about:blank, che non disegna niente.
  function chiusa(m) {
    const p = inChiusura.get(m.id); inChiusura.delete(m.id);
    if (!schede || p === undefined) return;
    if (!m.result?.isError) {
      if (!schede.registro.aggiorna(testo(m))) p.vuota ? schede.registro.vuota(p.id) : schede.registro.chiusa(p.id);
      schede.salva(); return;
    }
    if (p.vuota || !/last open page/i.test(testo(m))) return;
    const id = `${ID_CHIUDI}-${++chiusure}`;
    inChiusura.set(id, {...p, vuota: true});
    alServer({jsonrpc: '2.0', id, method: 'tools/call', params: {name: 'navigate_page', arguments: {pageId: p.id, type: 'url', url: 'about:blank'}}});
  }
  function chiudi(pagine) {
    if (!collegato) return 0;
    let n = 0;
    for (const p of pagine) {
      if ([...inChiusura.values()].some(x => x.id === p.id)) continue;
      if (p.url === 'about:blank') continue;
      const id = `${ID_CHIUDI}-${++chiusure}`;
      inChiusura.set(id, {id: p.id});
      alServer({jsonrpc: '2.0', id, method: 'tools/call', params: {name: 'close_page', arguments: {pageId: p.id}}});
      n++;
    }
    return n;
  }
  entrata.on('end', () => { if (figlio) figlio.kill('SIGTERM'); esci(0); });
  return {figlio: () => figlio, chiudi};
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

function mcp(args) {
  const c = cartelle(), progetto = opzione('progetto', args) || cartellaProgetto();
  const s = serverMcp({cartella: c.mcp});
  const avviaServer = () => spawn(s.comando, [...s.argomenti, ...argomentiMcp({porta: porta(), progetto})],
    {stdio: ['pipe', 'pipe', 'inherit'], env: {...process.env, CHROME_DEVTOOLS_MCP_NO_USAGE_STATISTICS: '1'}});
  // VIBE_CHROME_TRACCIA=<file>: scrive ogni messaggio che passa, per capire un collegamento che non riesce.
  const traccia = process.env.VIBE_CHROME_TRACCIA, nota = (verso, d) => { if (traccia) try { writeFileSync(traccia, `${new Date().toISOString()} ${verso} ${String(d).trim()}\n`, {flag: 'a'}); } catch {} };
  if (traccia) process.stdin.on('data', d => nota('←', d));
  const uscita = traccia ? {write: d => { nota('→', d); return process.stdout.write(d); }} : process.stdout;
  const verifica = inContainer ? () => {
    const s = leggiStato(c.stato);
    return s.porta === porta() && delProfilo(s.chrome?.pid, c.profilo);
  } : null;
  // Le schede di questa sessione: un file per processo in <cartella di Chrome>/schede, letto da sorveglia.mjs e da
  // «chrome.mjs schede». Ogni 5 s si chiudono le pagine dei posti Chrome liberati (lib/schede.mjs, daChiudere).
  let sporco = false;
  const registro = registroSchede({usata: () => { sporco = true; }}), fileSchede = join(c.schede, `${process.pid}.json`);
  const scrivi = () => {
    sporco = false;
    try { mkdirSync(c.schede, {recursive: true, mode: 0o700}); writeFileSync(fileSchede + '.tmp', JSON.stringify({pid: process.pid, aggiornato: Date.now(), pagine: registro.elenco()})); renameSync(fileSchede + '.tmp', fileSchede); } catch {}
  };
  const schede = {registro, salva: scrivi};
  const i = intermediario({entrata: process.stdin, uscita, avviaServer, verifica, schede, copia: leggiCopia(), esci: codice => { try { rmSync(fileSchede, {force: true}); } catch {} process.exit(codice); }});
  const chi = reteChrome() + ':' + porta();
  let giri = 0;
  setInterval(() => {
    const via = registro.daChiudere(postiChrome(cartellaRegistro(), chi));
    if (via.length) i.chiudi(via);
    if (++giri % 6 === 0 || sporco) scrivi();
  }, 5000).unref();
  for (const seg of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(seg, () => { i.figlio()?.kill(seg); try { rmSync(fileSchede, {force: true}); } catch {} process.exit(0); });
  return new Promise(() => {});
}

// Le schede che le sessioni di questo container tengono aperte nel Chrome della skill, con il contesto (il nome che il
// worker ha dato a new_page), da quanto non le usa nessuno e se il loro posto Chrome è ancora attivo.
function elencaSchede() {
  const c = cartelle(), attivi = postiChrome(cartellaRegistro(), reteChrome() + ':' + porta()), ora = Date.now();
  const tutte = schedeAperte(c.schede);
  if (!tutte.length) { console.log('Nessuna scheda registrata: Chrome MCP non è stato usato in questo container, o le sessioni sono chiuse.'); return 0; }
  for (const p of tutte.sort((a, b) => a.ultimo - b.ultimo)) {
    const ferma = Math.round((ora - p.ultimo) / 60000), posto = p.contesto ? (attivi.has(p.contesto) ? 'posto attivo' : 'nessun posto attivo') : 'contesto comune';
    console.log(`pagina ${p.id} · ${p.contesto || '—'} · ${posto} · ferma da ${ferma} min · ${p.url}`);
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
    f.stdin.write(JSON.stringify({jsonrpc: '2.0', id: 1, method: 'initialize', params: {protocolVersion: recente, capabilities: {}, clientInfo: {name: 'vibe-next', version: MCP_VERSIONE}}}) + '\n');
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
    prepara, avvia: () => avvia(args), ferma, suono: () => suono(args), mcp: () => mcp(args), copia, schede: () => elencaSchede(),
  }[cmd];
  if (!fai) { console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 21).map(l => l.replace(/^\/\/ ?/, '')).join('\n')); process.exit(2); }
  if (cmd === 'avvia' || cmd === 'ferma') {
    const fd = apriLock('.chrome-' + reteChrome().replace(/[^a-z0-9-]/gi, ''), 60);
    try { process.exitCode = await fai(); } finally { closeSync(fd); }
  } else process.exitCode = await fai();
}
