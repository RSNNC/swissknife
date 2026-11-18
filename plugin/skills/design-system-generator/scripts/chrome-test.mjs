// Controprove di chrome.mjs senza browser: che cosa si accende e con quali argomenti, che cosa manca, e l'intermediario
// che fa partire Chrome MCP solo quando serve (con un server finto). Uso: node scripts/chrome-test.mjs
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {PassThrough} from 'node:stream';
import {audioDellaSkill, conAudio} from './lib/comune.mjs';
import {ID_INIZIO, MCP_VERSIONE, cartellaProgetto, argomentiChrome, argomentiMcp, intermediario, leggiCopia, mancanze, pacchettiMancanti,
  piano, rispostaInizio, schermoInUso, serverMcp, trovaChrome, FILE_COPIA} from './chrome.mjs';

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

await prova('argomenti di Chrome: profilo suo, porta solo locale, WebGL in software solo senza scheda grafica', () => {
  const con = argomentiChrome({profilo: '/p', porta: 9400, grafica: true}), senza = argomentiChrome({profilo: '/p', porta: 9400, grafica: false});
  for (const a of ['--user-data-dir=/p', '--remote-debugging-port=9400', '--remote-debugging-address=127.0.0.1', '--no-first-run']) assert.ok(con.includes(a), a);
  assert.ok(!con.includes('--enable-unsafe-swiftshader')); assert.ok(senza.includes('--enable-unsafe-swiftshader'));
  assert.ok(!con.some(a => /enable-automation|headless/.test(a)), 'niente che dichiari l\'automazione');
});

await prova('argomenti di Chrome MCP: collegato alla porta, senza statistiche né CrUX, file nel progetto e nella cartella temporanea', () => {
  const a = argomentiMcp({porta: 9400, progetto: '/lavoro/sito', temporanea: '/tmp'});
  assert.deepEqual(a, ['--browserUrl=http://127.0.0.1:9400', '--no-usage-statistics', '--no-performance-crux', '--workspace=/lavoro/sito', '--workspace=/tmp']);
  assert.deepEqual(argomentiMcp({porta: 1, progetto: '/tmp', temporanea: '/tmp'}).filter(x => x.startsWith('--workspace')), ['--workspace=/tmp']);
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
  assert.equal(trovaChrome({env: {VIBE_CHROME: '/cft/chrome'}, piattaforma: 'linux', esiste: solo('/cft/chrome')}), '/cft/chrome');
  assert.equal(trovaChrome({env: {VIBE_CHROME: '/manca'}, piattaforma: 'linux', esiste: niente}), null);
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
  const stato = JSON.stringify({audio: {tipo: 'virtuale', server: 'unix:/c/audio/pulse/native', sink: 'vibe_next'}});
  const env = {VIBE_CHROME_DIR: '/c'}, leggi = f => { assert.equal(f, '/c/stato.json'); return stato; };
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

console.log(`\n${n} controprove passate`);
