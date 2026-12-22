// Controprove di chrome.mjs senza browser: che cosa si accende e con quali argomenti, che cosa manca, e l'intermediario
// che fa partire Chrome MCP solo quando serve (con un server finto). Uso: node scripts/chrome-test.mjs
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {PassThrough} from 'node:stream';
import {audioDellaSkill, conAudio} from './lib/comune.mjs';
import {leggiPagine, postiChrome, registroSchede} from './lib/schede.mjs';
import {ID_INIZIO, MCP_VERSIONE, SALTO, idGlobale, idLocale, rinumera, unisciElenchi, cartellaProgetto, argomentiChrome, argomentiMcp, intermediario, leggiCopia, mancanze, pacchettiMancanti,
  piano, rispostaInizio, tipoGrafica, modiGrafica, descriviGrafica, schermoInUso, serverMcp, trovaChrome, FILE_COPIA} from './chrome.mjs';

let n = 0;
const prova = async (nome, fatto) => { await fatto(); n++; console.log(`ok  ${nome}`); };
const solo = (...f) => p => f.includes(p), niente = () => false;

await prova('piano: su Linux lo schermo è virtuale se non si chiede il proprio; l\'audio virtuale solo dove manca un\'uscita', () => {
  assert.deepEqual(piano({env: {}, esiste: niente, piattaforma: 'linux'}), {schermo: 'virtuale', audio: 'virtuale'});
  assert.deepEqual(piano({env: {DISPLAY: ':0'}, esiste: solo('/dev/snd'), piattaforma: 'linux'}), {schermo: 'virtuale', audio: 'presente'});
  assert.deepEqual(piano({env: {DISPLAY: ':0', PULSE_SERVER: 'unix:/x'}, esiste: niente, piattaforma: 'linux', schermo: 'mio'}), {schermo: 'mio', audio: 'presente'});
  assert.throws(() => piano({env: {}, esiste: niente, piattaforma: 'linux', schermo: 'mio'}), /non ha uno schermo/);
  assert.deepEqual(piano({env: {}, esiste: niente, piattaforma: 'darwin'}), {schermo: 'sistema', audio: 'sistema'});
});

await prova('argomenti di Chrome: profilo suo, porta solo locale, EGL solo se chiesto, ripiego in software sempre', () => {
  const solito = argomentiChrome({profilo: '/p', porta: 9400}), egl = argomentiChrome({profilo: '/p', porta: 9400, modo: 'egl'});
  for (const a of ['--user-data-dir=/p', '--remote-debugging-port=9400', '--remote-debugging-address=127.0.0.1', '--no-first-run']) assert.ok(solito.includes(a), a);
  assert.ok(!solito.some(a => a.startsWith('--use-angle'))); assert.ok(egl.includes('--use-angle=gl-egl'));
  for (const a of [solito, egl]) assert.ok(a.includes('--enable-unsafe-swiftshader'));
  assert.ok(![...solito, ...egl].some(a => /enable-automation|headless/.test(a)), 'niente che dichiari l\'automazione');
});

await prova('grafica: si giudica dal renderer misurato, non da /dev/dri', () => {
  assert.equal(tipoGrafica('ANGLE (AMD, AMD Radeon Graphics (radeonsi rembrandt ACO), OpenGL ES 3.2)'), 'vera');
  assert.equal(tipoGrafica('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)'), 'software');
  assert.equal(tipoGrafica('llvmpipe (LLVM 19.1.7, 256 bits)'), 'software');
  for (const nulla of [null, '']) assert.equal(tipoGrafica(nulla), 'assente');
  const dri = f => f === '/dev/dri';
  assert.deepEqual(modiGrafica({piattaforma: 'linux', esiste: dri, schermo: 'virtuale'}), ['egl', 'solito']);
  assert.deepEqual(modiGrafica({piattaforma: 'linux', esiste: dri, schermo: 'nessuno'}), ['egl', 'solito']);
  assert.deepEqual(modiGrafica({piattaforma: 'linux', esiste: () => false, schermo: 'nessuno'}), ['solito']);
  assert.deepEqual(modiGrafica({piattaforma: 'linux', esiste: dri, schermo: 'mio'}), ['solito']);
  assert.deepEqual(modiGrafica({piattaforma: 'linux', esiste: () => false, schermo: 'virtuale'}), ['solito']);
  assert.deepEqual(modiGrafica({piattaforma: 'darwin', esiste: dri, schermo: 'sistema'}), ['solito']);
  assert.match(descriviGrafica({tipo: 'assente'}), /WebGL spento/);
});

await prova('argomenti di Chrome MCP: collegato alla porta, senza statistiche né CrUX, file nel progetto e nella cartella temporanea', () => {
  const a = argomentiMcp({porta: 9400, progetto: '/lavoro/sito', temporanea: '/tmp', misure: '/skill/scripts/pagina'});
  assert.deepEqual(a, ['--browserUrl=http://127.0.0.1:9400', '--no-usage-statistics', '--no-performance-crux', '--workspace=/lavoro/sito', '--workspace=/tmp', '--workspace=/skill/scripts/pagina']);
  assert.deepEqual(argomentiMcp({porta: 1, progetto: '/tmp', temporanea: '/tmp', misure: null}).filter(x => x.startsWith('--workspace')), ['--workspace=/tmp']);
  assert.ok(argomentiMcp({porta: 1, progetto: '/p'}).at(-1).endsWith('/scripts/pagina'), 'le funzioni di misura della skill si leggono');
});

await prova('server MCP: quello installato se è la versione fissata, altrimenti npx con la versione fissata', () => {
  const pacchetto = v => JSON.stringify({version: v, bin: {'chrome-devtools-mcp': './out/bin/cdm.js'}});
  const loc = serverMcp({cartella: '/c', esiste: () => true, leggi: () => pacchetto(MCP_VERSIONE)});
  assert.equal(loc.comando, process.execPath); assert.deepEqual(loc.argomenti, ['/c/node_modules/chrome-devtools-mcp/out/bin/cdm.js']);
  assert.deepEqual(serverMcp({cartella: '/c', esiste: () => true, leggi: () => pacchetto('0.1.0')}), {comando: 'npx', argomenti: ['-y', `chrome-devtools-mcp@${MCP_VERSIONE}`]});
  assert.equal(serverMcp({cartella: '/c', esiste: () => false, leggi: () => pacchetto(MCP_VERSIONE)}).comando, 'npx');
  assert.equal(serverMcp({cartella: '/c', leggi: () => { throw new Error('no'); }}).comando, 'npx');
});

await prova('Chrome: solo Google Chrome, al posto solito o indicato; Chromium non conta', () => {
  assert.equal(trovaChrome({env: {}, piattaforma: 'linux', esiste: solo('/usr/bin/google-chrome-stable')}), '/usr/bin/google-chrome-stable');
  assert.equal(trovaChrome({env: {}, piattaforma: 'linux', esiste: solo('/usr/bin/chromium')}), null);
  assert.equal(trovaChrome({env: {SWISSKNIFE_CHROME: '/cft/chrome'}, piattaforma: 'linux', esiste: solo('/cft/chrome')}), '/cft/chrome');
  assert.equal(trovaChrome({env: {SWISSKNIFE_CHROME: '/manca'}, piattaforma: 'linux', esiste: niente}), null);
  assert.match(trovaChrome({env: {}, piattaforma: 'darwin', esiste: () => true}), /Google Chrome\.app/);
});

await prova('schermo occupato: socket nella cartella, file di blocco o socket astratto (container con /tmp/.X11-unix non scrivibile)', () => {
  assert.equal(schermoInUso(93, {esiste: niente, unix: () => ''}), false);
  assert.equal(schermoInUso(93, {esiste: solo('/tmp/.X93-lock'), unix: () => ''}), true);
  assert.equal(schermoInUso(93, {esiste: niente, unix: () => '0000: 00000002 0 1 @/tmp/.X11-unix/X93\n'}), true);
  assert.equal(schermoInUso(9, {esiste: niente, unix: () => '0000: 00000002 0 1 @/tmp/.X11-unix/X93\n'}), false);
});

await prova('mancanze: senza Chrome si blocca; senza audio, ffmpeg o Xvfb (con uno schermo) si va avanti dicendolo', () => {
  const st = {chrome: null, schermo: {xvfb: null, sessione: false}, audio: {presente: false, pulseaudio: null, pactl: null}, ffmpeg: null, mcp: {locale: false, npx: true}};
  const m = mancanze(st, 'linux');
  assert.ok(m.find(x => /Google Chrome/.test(x.cosa)).blocca); assert.ok(m.find(x => /Xvfb/.test(x.cosa)).blocca);
  assert.equal(m.find(x => /PulseAudio/.test(x.cosa)).blocca, false); assert.equal(m.find(x => /ffmpeg/.test(x.cosa)).blocca, false);
  assert.deepEqual(pacchettiMancanti(st), ['xvfb', 'pulseaudio', 'pulseaudio-utils', 'ffmpeg']);
  const pronto = {chrome: {eseguibile: 'x'}, schermo: {xvfb: '/usr/bin/Xvfb', sessione: true}, audio: {presente: true}, ffmpeg: '/usr/bin/ffmpeg', mcp: {locale: true, npx: true}};
  assert.deepEqual(mancanze(pronto, 'linux'), []); assert.deepEqual(pacchettiMancanti(pronto), []);
  assert.equal(mancanze({...pronto, schermo: {xvfb: null, sessione: true}}, 'linux')[0].blocca, false);
});

await prova('la copia delle risposte di Chrome MCP è della versione fissata e sceglie il protocollo come il server vero', () => {
  const c = leggiCopia();
  assert.ok(c, `${FILE_COPIA} manca o non è della versione ${MCP_VERSIONE}: node chrome.mjs copia`);
  assert.ok(c.tools.some(t => t.name === 'new_page') && c.tools.some(t => t.name === 'take_screenshot'));
  assert.equal(rispostaInizio(c, c.protocolli[1]).protocolVersion, c.protocolli[1]);
  assert.equal(rispostaInizio(c, '2099-01-01').protocolVersion, c.protocolli[0]);
  assert.equal(leggiCopia(FILE_COPIA, '0.0.1'), null);
});

await prova('gli strumenti usano l\'uscita audio virtuale del Chrome della skill solo se è accesa e manca un\'uscita vera', () => {
  const stato = JSON.stringify({audio: {tipo: 'virtuale', server: 'unix:/c/audio/pulse/native', sink: 'swissknife'}});
  const env = {SWISSKNIFE_CHROME_DIR: '/c'}, leggi = f => { assert.equal(f, '/c/stato.json'); return stato; };
  assert.equal(audioDellaSkill({env, esiste: solo('/c/audio/pulse/native'), leggi}), 'unix:/c/audio/pulse/native');
  assert.equal(audioDellaSkill({env, esiste: niente, leggi}), null, 'spenta: la presa non c\'è più');
  assert.equal(audioDellaSkill({env, esiste: () => true, leggi: () => JSON.stringify({spento: 'ieri'})}), null);
  assert.equal(audioDellaSkill({env, esiste: () => true, leggi: () => { throw new Error('manca'); }}), null);
  assert.equal(conAudio(env, {esiste: solo('/c/audio/pulse/native'), leggi, piattaforma: 'linux'}).PULSE_SERVER, 'unix:/c/audio/pulse/native');
  const vera = {...env, PULSE_SERVER: 'unix:/run/user/1000/pulse/native'};
  assert.equal(conAudio(vera, {esiste: () => true, leggi, piattaforma: 'linux'}).PULSE_SERVER, 'unix:/run/user/1000/pulse/native', 'un\'uscita vera resta quella');
});

await prova('la cartella del progetto: quella che dà Claude; sotto Codex, che parte dalla cartella del plugin, quella del processo padre', () => {
  assert.equal(cartellaProgetto({env: {CLAUDE_PROJECT_DIR: '/lavoro/sito'}, cwd: '/x', radicePlugin: '/p', padre: () => '/y'}), '/lavoro/sito');
  assert.equal(cartellaProgetto({env: {}, cwd: '/p', radicePlugin: '/p', padre: () => '/lavoro/sito'}), '/lavoro/sito');
  assert.equal(cartellaProgetto({env: {}, cwd: '/p/skills', radicePlugin: '/p', padre: () => '/p'}), '/p/skills', 'un padre dentro il plugin non vale');
  assert.equal(cartellaProgetto({env: {}, cwd: '/lavoro/sito', radicePlugin: '/p', padre: () => '/altro'}), '/lavoro/sito');
});

// Un server finto: registra ciò che riceve e risponde a initialize e a ogni richiesta con il suo id.
function finto() {
  const ricevuti = [], stdout = new PassThrough(), stdin = new PassThrough(), f = Object.assign(new EventEmitter(), {stdin, stdout, kill() {}});
  let resto = '';
  stdin.on('data', d => {
    resto += d; let i;
    while ((i = resto.indexOf('\n')) >= 0) {
      const m = JSON.parse(resto.slice(0, i)); resto = resto.slice(i + 1); ricevuti.push(m);
      if (m.id !== undefined) stdout.write(JSON.stringify({jsonrpc: '2.0', id: m.id, result: m.method === 'initialize' ? {protocolVersion: m.params.protocolVersion} : {fatto: m.method}}) + '\n');
    }
  });
  return {f, ricevuti};
}
function cliente(copia, verifica) {
  const entrata = new PassThrough(), uscita = new PassThrough(), arrivati = [], s = finto();
  let avvii = 0, resto = '';
  uscita.on('data', d => { resto += d; let i; while ((i = resto.indexOf('\n')) >= 0) { arrivati.push(JSON.parse(resto.slice(0, i))); resto = resto.slice(i + 1); } });
  intermediario({entrata, uscita, copia, verifica, avviaServer: () => { avvii++; return s.f; }});
  return {manda: m => entrata.write(JSON.stringify({jsonrpc: '2.0', ...m}) + '\n'), arrivati, ricevuti: s.ricevuti, avvii: () => avvii};
}
const passa = () => new Promise(r => setTimeout(r, 20));

await prova('intermediario: la sonda, initialize, l\'elenco degli strumenti e il livello dei messaggi non svegliano il server', async () => {
  const copia = leggiCopia(), c = cliente(copia);
  c.manda({id: 'server-discover-probe-1', method: 'server/discover', params: {}});
  c.manda({id: 0, method: 'initialize', params: {protocolVersion: '2025-11-25', capabilities: {roots: {listChanged: true}}, clientInfo: {name: 'claude-code'}}});
  c.manda({method: 'notifications/initialized'});
  c.manda({id: 1, method: 'tools/list'}); c.manda({id: 2, method: 'logging/setLevel', params: {level: 'info'}}); c.manda({id: 3, method: 'ping'});
  await passa();
  assert.equal(c.avvii(), 0);
  assert.deepEqual(c.arrivati[0], {jsonrpc: '2.0', id: 'server-discover-probe-1', error: {code: -32601, message: 'Method not found'}});
  assert.equal(c.arrivati[1].result.protocolVersion, '2025-11-25'); assert.deepEqual(c.arrivati[1].result.capabilities, copia.initialize.capabilities);
  assert.equal(c.arrivati[2].result.tools.length, copia.tools.length); assert.deepEqual(c.arrivati[3].result, {}); assert.deepEqual(c.arrivati[4].result, {});
});

await prova('intermediario: alla prima chiamata il server parte, riceve initialize del cliente e il livello, poi le richieste in ordine', async () => {
  const c = cliente(leggiCopia());
  c.manda({id: 0, method: 'initialize', params: {protocolVersion: '2025-11-25', capabilities: {roots: {}}, clientInfo: {name: 'claude-code'}}});
  c.manda({method: 'notifications/initialized'}); c.manda({id: 1, method: 'tools/list'}); c.manda({id: 2, method: 'logging/setLevel', params: {level: 'debug'}});
  c.manda({id: 3, method: 'tools/call', params: {name: 'list_pages', arguments: {}}});
  c.manda({id: 4, method: 'tools/call', params: {name: 'new_page', arguments: {url: 'about:blank'}}});
  await passa();
  assert.equal(c.avvii(), 1);
  assert.deepEqual(c.ricevuti.map(m => m.method), ['initialize', 'notifications/initialized', 'logging/setLevel', 'tools/call', 'tools/call']);
  assert.equal(c.ricevuti[0].id, ID_INIZIO); assert.deepEqual(c.ricevuti[0].params.clientInfo, {name: 'claude-code'});
  assert.deepEqual(c.ricevuti[2].params, {level: 'debug'});
  const risposte = c.arrivati.filter(m => m.id === 3 || m.id === 4);
  assert.deepEqual(risposte.map(m => m.result.fatto), ['tools/call', 'tools/call']);
  assert.ok(!c.arrivati.some(m => String(m.id).startsWith(ID_INIZIO)), 'le risposte alle richieste dell\'intermediario non arrivano al cliente');
  c.manda({id: 5, method: 'tools/call', params: {name: 'list_pages'}}); await passa();
  assert.equal(c.avvii(), 1); assert.equal(c.arrivati.at(-1).id, 5);
});

await prova('il collegamento rifiuta un browser estraneo e accetta il Chrome avviato successivamente', async () => {
  let nostro = false;
  const c = cliente(leggiCopia(), () => nostro);
  c.manda({id: 0, method: 'initialize', params: {protocolVersion: '2025-11-25', capabilities: {}}});
  const chiama = id => c.manda({id, method: 'tools/call', params: {name: 'list_pages', arguments: {}}});
  chiama(1); await passa();
  assert.equal(c.avvii(), 0); assert.equal(c.arrivati.at(-1).result.isError, true);
  nostro = true; chiama(2); await passa();
  assert.equal(c.avvii(), 1); assert.equal(c.arrivati.at(-1).result.fatto, 'tools/call');
  nostro = false; chiama(3); await passa();
  assert.equal(c.arrivati.at(-1).result.isError, true);
});

await prova('intermediario: senza copia tutto passa subito al server, così com\'è', async () => {
  const c = cliente(null);
  c.manda({id: 'server-discover-probe-1', method: 'server/discover'}); c.manda({id: 0, method: 'initialize', params: {protocolVersion: '2025-06-18'}});
  await passa();
  assert.equal(c.avvii(), 1); assert.deepEqual(c.ricevuti.map(m => m.id), ['server-discover-probe-1', 0]);
  assert.equal(c.arrivati.find(m => m.id === 0).result.protocolVersion, '2025-06-18');
});

const ELENCO = ids => `## Pages\n${ids.map(([id, url, ctx, sel]) => `${id}: Titolo (con parentesi) (${url})${sel ? ' [selected]' : ''}${ctx ? ` isolatedContext=${ctx}` : ''}`).join('\n')}`;

await prova('schede: l\'elenco di Chrome MCP con titoli fra parentesi, pagina selezionata e contesto isolato', () => {
  assert.deepEqual(leggiPagine('Successfully navigated.\n' + ELENCO([[1, 'about:blank'], [23, 'https://cosmos.so/', 'visite-sito', true]]) + '\n## Console\nx'), [
    {id: 1, url: 'about:blank', contesto: null, selezionata: false},
    {id: 23, url: 'https://cosmos.so/', contesto: 'visite-sito', selezionata: true}]);
  assert.equal(leggiPagine('Nessun elenco'), null);
});

await prova('schede: si chiudono le pagine di un posto Chrome liberato, mai quelle di un contesto senza posto', () => {
  let t = 1000;
  const r = registroSchede({ora: () => t});
  r.aggiorna(ELENCO([[1, 'about:blank'], [5, 'https://a/', 'visite-sito', true], [6, 'https://b/', 'ricerca'], [7, 'https://c/', 'altra-visita']]));
  t = 5000; r.usa({pageId: 5}); r.usa({});
  assert.equal(r.elenco().find(p => p.id === 5).ultimo, 5000);
  assert.deepEqual(r.daChiudere(new Set(['visite-sito', 'altra-visita'])), [], 'posti ancora attivi');
  assert.deepEqual(r.daChiudere(new Set(['altra-visita'])).map(p => p.id), [5], 'il posto «visite-sito» si è liberato');
  assert.deepEqual(r.daChiudere(new Set()).map(p => p.id).sort(), [5, 7]);
  r.aggiorna(ELENCO([[1, 'about:blank'], [6, 'https://b/', 'ricerca']]));
  assert.deepEqual(r.daChiudere(new Set()), [], '«ricerca» non è mai stato un posto: la chiude chi l\'ha aperta');
  r.aggiorna(ELENCO([[1, 'about:blank'], [6, 'https://b/', 'ricerca'], [8, 'https://d/', 'visite-sito']]));
  assert.deepEqual(r.daChiudere(new Set()), [], 'lo stesso nome, riaperto senza posto dopo la chiusura, non è più legato');
});

await prova('schede: un posto conta solo se è Chrome, dello stesso browser e con il battito', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'schede-test-'));
  try {
    const scrivi = (id, x, eta = 0) => { const f = path.join(d, id); fs.writeFileSync(f, JSON.stringify(x)); const v = new Date(Date.now() - eta); fs.utimesSync(f, v, v); };
    scrivi('11111111-1111-4111-8111-111111111111', {tipo: 'chrome', chrome: 'net:1:9', chi: 'visite-sito'});
    scrivi('22222222-2222-4222-8222-222222222222', {tipo: 'chrome', chrome: 'net:2:9', chi: 'altro-browser'});
    scrivi('33333333-3333-4333-8333-333333333333', {tipo: 'build', chi: 'build'});
    scrivi('44444444-4444-4444-8444-444444444444', {tipo: 'chrome', chrome: 'net:1:9', chi: 'scaduto'}, 120000);
    fs.writeFileSync(path.join(d, '55555555-5555-4555-8555-555555555555'), '{a metà');
    assert.deepEqual([...postiChrome(d, 'net:1:9')], [['visite-sito', 'net:1:9']]);
    assert.deepEqual([...postiChrome(d, ['net:1:9', 'net:2:9']).keys()].sort(), ['altro-browser', 'visite-sito'], 'con più Chrome, il Chrome di ogni posto');
  } finally { fs.rmSync(d, {recursive: true, force: true}); }
});

// Un server che risponde come Chrome MCP con l'elenco delle pagine; close_page dell'ultima pagina dà l'errore vero.
function chromeFinto(pagine) {
  const ricevuti = [], stdout = new PassThrough(), stdin = new PassThrough(), f = Object.assign(new EventEmitter(), {stdin, stdout, kill() {}});
  let resto = '';
  const rispondi = (id, text, isError = false) => stdout.write(JSON.stringify({jsonrpc: '2.0', id, result: {content: [{type: 'text', text}], ...(isError ? {isError} : {})}}) + '\n');
  stdin.on('data', d => {
    resto += d; let i;
    while ((i = resto.indexOf('\n')) >= 0) {
      const m = JSON.parse(resto.slice(0, i)); resto = resto.slice(i + 1); ricevuti.push(m);
      if (m.id === undefined) continue;
      if (m.method === 'initialize') { stdout.write(JSON.stringify({jsonrpc: '2.0', id: m.id, result: {protocolVersion: m.params.protocolVersion}}) + '\n'); continue; }
      const {name, arguments: a = {}} = m.params || {};
      if (name === 'close_page') {
        if (pagine.length === 1) { rispondi(m.id, 'The last open page cannot be closed. It is fine to keep it open.', true); continue; }
        pagine.splice(pagine.findIndex(p => p[0] === a.pageId), 1);
      }
      if (name === 'navigate_page') pagine.find(p => p[0] === a.pageId)[1] = a.url;
      if (name === 'new_page') pagine.push([Math.max(...pagine.map(p => p[0])) + 1, a.url, a.isolatedContext, true]);
      rispondi(m.id, ELENCO(pagine));
    }
  });
  return {f, ricevuti};
}

await prova('intermediario: impara le pagine dalle risposte, chiude quelle da chiudere senza che il cliente veda niente', async () => {
  const entrata = new PassThrough(), uscita = new PassThrough(), arrivati = [], s = chromeFinto([[1, 'about:blank']]);
  let salvate = 0, resto = '';
  uscita.on('data', d => { resto += d; let i; while ((i = resto.indexOf('\n')) >= 0) { arrivati.push(JSON.parse(resto.slice(0, i))); resto = resto.slice(i + 1); } });
  const registro = registroSchede();
  const i = intermediario({entrata, uscita, copia: null, schede: {registro, salva: () => salvate++}, avviaServer: () => s.f});
  const manda = m => entrata.write(JSON.stringify({jsonrpc: '2.0', ...m}) + '\n');
  manda({id: 0, method: 'initialize', params: {protocolVersion: '2025-11-25'}});
  manda({id: 1, method: 'tools/call', params: {name: 'new_page', arguments: {url: 'https://cosmos.so/', isolatedContext: 'visite-sito'}}});
  manda({id: 2, method: 'tools/call', params: {name: 'new_page', arguments: {url: 'https://bezier.com/', isolatedContext: 'visite-sito'}}});
  await passa();
  assert.deepEqual(registro.elenco().map(p => [p.id, p.contesto]), [[1, null], [2, 'visite-sito'], [3, 'visite-sito']]);
  assert.ok(salvate >= 2);
  assert.equal(i.chiudi(registro.daChiudere(new Set(['visite-sito']))), 0);
  assert.equal(i.chiudi(registro.daChiudere(new Set())), 2);
  await passa();
  assert.deepEqual(registro.elenco().map(p => p.id), [1]);
  assert.deepEqual(arrivati.map(m => m.id), [0, 1, 2], 'le risposte alle chiusure non arrivano al cliente');
  assert.deepEqual(s.ricevuti.filter(m => m.params?.name === 'close_page').map(m => m.params.arguments.pageId), [2, 3]);
});

await prova('intermediario: l\'ultima pagina, che non si può chiudere, va su about:blank e non si ritenta', async () => {
  const entrata = new PassThrough(), uscita = new PassThrough(), s = chromeFinto([[4, 'https://pesante.3d/', 'visita', true]]);
  const registro = registroSchede();
  const i = intermediario({entrata, uscita, copia: null, schede: {registro, salva() {}}, avviaServer: () => s.f});
  entrata.write(JSON.stringify({jsonrpc: '2.0', id: 0, method: 'initialize', params: {protocolVersion: '2025-11-25'}}) + '\n');
  entrata.write(JSON.stringify({jsonrpc: '2.0', id: 1, method: 'tools/call', params: {name: 'list_pages', arguments: {}}}) + '\n');
  await passa();
  registro.daChiudere(new Set(['visita']));
  assert.equal(i.chiudi(registro.daChiudere(new Set())), 1);
  await passa();
  assert.deepEqual(s.ricevuti.filter(m => m.params?.name === 'navigate_page').map(m => m.params.arguments), [{pageId: 4, type: 'url', url: 'about:blank'}]);
  assert.equal(registro.elenco()[0].url, 'about:blank');
  assert.equal(i.chiudi(registro.daChiudere(new Set())), 0, 'una pagina già vuota non si tocca più');
});

await prova('più Chrome: i numeri delle pagine dei Chrome dopo il primo si rendono unici negli elenchi e negli errori, mai nel testo dei siti', () => {
  assert.equal(idGlobale(0, 7), 7); assert.equal(idGlobale(2, 7), 2 * SALTO + 7); assert.deepEqual(idLocale(idGlobale(1, 3)), {k: 1, locale: 3});
  const t = 'Successfully navigated.\n## Pages\n1: about:blank (about:blank)\n3: Pagina 2 di 5 (https://x/) [selected] isolatedContext=v\n## Snapshot\nuid=1_2 link "page 2"';
  assert.equal(rinumera(t, 1), t.replace('1: about', '100001: about').replace('3: Pagina', '100003: Pagina'));
  assert.equal(rinumera(t, 0), t);
  assert.equal(rinumera('Page 4 is closed.', 1, true), 'Page 100004 is closed.');
  assert.equal(rinumera('Error: the active performance trace is running on page 2, not on page 3. Pass pageId: 2 to performance_stop_trace', 1),
    'Error: the active performance trace is running on page 100002, not on page 100003. Pass pageId: 100002 to performance_stop_trace');
  assert.equal(rinumera('Showing 1-20 of 50 (Page 1 of 3).', 1, true), 'Showing 1-20 of 50 (Page 1 of 3).');
});

await prova('più Chrome: list_pages unisce gli elenchi, con una sola pagina selezionata', () => {
  const u = unisciElenchi([{k: 0, testo: '## Pages\n1: a (about:blank) [selected]\n2: r (https://r/) isolatedContext=ricerca'},
    {k: 1, testo: '## Pages\n100001: b (about:blank)\n100002: v (https://v/) [selected] isolatedContext=visita'}, {k: 2, testo: 'Could not connect', errore: true}], 1);
  assert.equal(u.errore, false);
  assert.deepEqual(leggiPagine(u.testo).map(p => [p.id, p.selezionata]), [[1, false], [2, false], [100001, false], [100002, true]]);
  assert.match(u.testo, /Chrome 3 non ha risposto: Could not connect/);
});

// Più Chrome finti: uno per k, con i loro numeri di pagina; il Chrome 2 chiede le roots al cliente come Chrome MCP.
function chromeMultipli(iniziali) {
  const finti = new Map(), avviati = [];
  const avviaServer = k => {
    const pagine = structuredClone(iniziali[k] || [[1, 'about:blank', null, true]]), s = chromeFinto(pagine);
    s.pagine = pagine; finti.set(k, s); avviati.push(k);
    if (k) { const scrivi = s.f.stdin.write.bind(s.f.stdin); let chiesto = false;
      s.f.stdin.write = d => { const r = scrivi(d); if (!chiesto && String(d).includes('notifications/initialized')) { chiesto = true; s.f.stdout.write(JSON.stringify({jsonrpc: '2.0', id: 0, method: 'roots/list'}) + '\n'); } return r; }; }
    return s.f;
  };
  return {finti, avviati, avviaServer};
}
function clienteMultiplo({copia = leggiCopia(), instrada, prepara = async () => null, verifica, iniziali = []} = {}) {
  const entrata = new PassThrough(), uscita = new PassThrough(), arrivati = [], m = chromeMultipli(iniziali), registro = registroSchede(), preparati = [];
  let resto = '';
  uscita.on('data', d => { resto += d; let i; while ((i = resto.indexOf('\n')) >= 0) { arrivati.push(JSON.parse(resto.slice(0, i))); resto = resto.slice(i + 1); } });
  const i = intermediario({entrata, uscita, copia, verifica, avviaServer: m.avviaServer, schede: {registro, salva() {}}, instrada,
    preparaChrome: k => { preparati.push(k); return prepara(k); }});
  const manda = x => entrata.write(JSON.stringify({jsonrpc: '2.0', ...x}) + '\n');
  manda({id: 0, method: 'initialize', params: {protocolVersion: '2025-11-25', capabilities: {roots: {}}, clientInfo: {name: 'claude-code'}}});
  manda({method: 'notifications/initialized'});
  const chiama = (id, name, args = {}) => manda({id, method: 'tools/call', params: {name, arguments: args}});
  const risposta = id => arrivati.find(x => x.id === id);
  return {i, m, registro, arrivati, preparati, manda, chiama, risposta, testo: id => risposta(id)?.result?.content?.[0]?.text || ''};
}

await prova('più Chrome: new_page va al Chrome del posto, le chiamate seguono il pageId, le roots tornano al Chrome giusto', async () => {
  const c = clienteMultiplo({instrada: ctx => ctx === 'visita-a' ? 1 : 0});
  c.chiama(1, 'new_page', {url: 'https://ricerca/', isolatedContext: 'ricerca-x'});
  c.chiama(2, 'new_page', {url: 'https://cosmos.so/', isolatedContext: 'visita-a'});
  await passa();
  assert.deepEqual(c.m.avviati, [0, 1]); assert.deepEqual(c.preparati, [1], 'il Chrome 2 si accende prima del suo server');
  assert.equal(c.m.finti.get(1).ricevuti[0].method, 'initialize', 'il server del Chrome 2 riceve l\'inizializzazione del cliente');
  assert.match(c.testo(2), /^100002: .*\(https:\/\/cosmos\.so\/\) \[selected\] isolatedContext=visita-a$/m);
  assert.match(c.testo(1), /^2: .*isolatedContext=ricerca-x$/m);
  const domanda = c.arrivati.find(x => x.method === 'roots/list');
  assert.ok(domanda && domanda.id !== 0, 'l\'id della richiesta del Chrome 2 non si confonde con quelli del primo');
  c.manda({id: domanda.id, result: {roots: [{uri: 'file:///progetto'}]}}); await passa();
  assert.deepEqual(c.m.finti.get(1).ricevuti.find(x => x.result?.roots), {jsonrpc: '2.0', id: 0, result: {roots: [{uri: 'file:///progetto'}]}});
  c.chiama(3, 'emulate', {pageId: 100002, viewport: '390x844x3,mobile,touch'}); c.chiama(4, 'take_screenshot', {pageId: 2}); await passa();
  assert.equal(c.m.finti.get(1).ricevuti.find(x => x.id === 3).params.arguments.pageId, 2);
  assert.equal(c.m.finti.get(0).ricevuti.find(x => x.id === 4).params.arguments.pageId, 2);
  c.chiama(5, 'list_pages'); await passa();
  assert.deepEqual(leggiPagine(c.testo(5)).map(p => p.id), [1, 2, 100001, 100002]);
  assert.deepEqual(c.registro.elenco().map(p => [p.id, p.chrome, p.contesto]), [[1, 0, null], [2, 0, 'ricerca-x'], [100001, 1, null], [100002, 1, 'visita-a']]);
  c.registro.daChiudere(new Set(['visita-a']));
  assert.equal(c.i.chiudi(c.registro.daChiudere(new Set())), 1); await passa();
  assert.deepEqual(c.m.finti.get(1).ricevuti.filter(x => x.params?.name === 'close_page').map(x => x.params.arguments), [{pageId: 2}]);
  assert.deepEqual(c.registro.elenco().map(p => p.id), [1, 2, 100001]);
  assert.ok(!c.arrivati.some(x => !x.method && String(x.id).startsWith('swissknife')), 'le risposte alle richieste dell\'intermediario non arrivano al cliente');
});

await prova('più Chrome: un Chrome lento non ferma l\'altro', async () => {
  const c = clienteMultiplo({instrada: ctx => ctx === 'b' ? 1 : 0});
  c.chiama(1, 'new_page', {url: 'https://a/', isolatedContext: 'a'}); c.chiama(2, 'new_page', {url: 'https://b/', isolatedContext: 'b'}); await passa();
  const lento = c.m.finti.get(0), scrivi = lento.f.stdout.write.bind(lento.f.stdout);
  lento.f.stdout.write = d => { setTimeout(() => scrivi(d), 300); return true; };
  c.chiama(3, 'evaluate_script', {pageId: 2, function: '() => new Promise(r => setTimeout(r, 30000))'});
  c.chiama(4, 'emulate', {pageId: 100002, viewport: '390x844'});
  await passa();
  assert.ok(c.risposta(4) && !c.risposta(3), 'emulate sul Chrome 2 risponde mentre il primo lavora');
});

await prova('più Chrome: un Chrome che non si accende o un server che cade danno un errore a chi aspetta, e si riprova', async () => {
  let rifiuta = true;
  const c = clienteMultiplo({instrada: () => 1, prepara: async () => rifiuta ? 'Google Chrome non c\'è' : null});
  c.chiama(1, 'new_page', {url: 'https://a/', isolatedContext: 'a'}); await passa();
  assert.equal(c.risposta(1).result.isError, true); assert.match(c.testo(1), /Chrome 2: Google Chrome non c'è/);
  rifiuta = false; c.chiama(2, 'new_page', {url: 'https://a/', isolatedContext: 'a'}); await passa();
  assert.match(c.testo(2), /^100002: /m);
  const f = c.m.finti.get(1); f.f.stdin.removeAllListeners('data');
  c.chiama(3, 'evaluate_script', {pageId: 100002, function: '() => 1'}); await passa();
  assert.equal(c.risposta(3), undefined); f.f.emit('exit', 1, null); await passa();
  assert.match(c.testo(3), /Chrome 2: il server Chrome MCP è uscito/);
  c.chiama(4, 'take_screenshot', {pageId: 100002}); await passa();
  assert.match(c.testo(4), /non c'è più/); assert.deepEqual(c.registro.elenco().map(p => p.id), [], 'le pagine del Chrome caduto si dimenticano');
});

await prova('più Chrome: spegnere un Chrome senza posti ne toglie server e pagine; il primo resta', async () => {
  const c = clienteMultiplo({instrada: ctx => ctx === 'b' ? 1 : 0});
  c.chiama(1, 'new_page', {url: 'https://b/', isolatedContext: 'b'}); await passa();
  assert.deepEqual(c.i.attivi().sort(), [1]);
  assert.equal(c.i.spegni(0), false); assert.equal(c.i.spegni(1), true);
  assert.deepEqual(c.i.attivi(), []); assert.deepEqual(c.registro.elenco(), []);
  c.chiama(2, 'list_pages'); await passa();
  assert.deepEqual(c.m.avviati, [1, 0], 'list_pages con il solo primo Chrome va al primo, come prima');
});

console.log(`\n${n} controprove passate`);
