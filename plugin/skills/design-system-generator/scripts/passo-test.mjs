// Le prove di passo.mjs con Chromium vero, su pagine locali, in una cartella dei posti sua (non tocca METODO_POSTI).
// Si lancia dalla cartella di un progetto con Playwright, o con PLAYWRIGHT=…: node scripts/passo-test.mjs (~2 minuti).
// Provano i casi del rapporto dell'8/11/2026: posti presi da un altro worker, foto sovrascritte, browser orfani,
// processi oltre il limite, emulazione che non deve cadere fra un comando e l'altro.
import assert from 'node:assert/strict';
import {spawnSync, spawn} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const PASSO = path.join(path.dirname(fileURLToPath(import.meta.url)), 'passo.mjs');
const radice = fs.mkdtempSync(path.join(os.tmpdir(), 'passo-test-'));
const BASE = path.join(radice, 'posti'), env = {...process.env, METODO_POSTI: BASE, SWISSKNIFE_PSI_CPU: '100', SWISSKNIFE_PSI_MEMORIA: '100', SWISSKNIFE_REGISTRO_POSTI: path.join(radice, 'registro')};
delete env.PASSO_PROPRIETARIO; delete env.PASSO_LIMITE_PROCESSI;
let n = 0;
const prova = (nome, fn) => { fn(); console.log(`ok ${++n} ${nome}`); };
const passo = (args, altro = {}) => { const r = spawnSync(process.execPath, [PASSO, ...args], {encoding: 'utf8', env: {...env, ...altro.env}, timeout: altro.timeout ?? 180000});
  return {codice: r.status, out: r.stdout || '', err: r.stderr || ''}; };
const prendi = (chi, altroEnv = {}) => { const r = passo(['prendi', 'leggero', chi], {env: altroEnv}); assert.equal(r.codice, 0, r.err); return r.out.trim(); };
const valuta = (posto, espr) => JSON.parse(passo([posto, 'valuta', espr]).out);
const stato = posto => JSON.parse(fs.readFileSync(path.join(BASE, posto.split(':')[0], 'stato.json'), 'utf8'));
const vivo = pid => { try { return !fs.readFileSync(`/proc/${pid}/stat`, 'utf8').includes(') Z'); } catch { return false; } };
const attendi = async (cond, ms) => { for (let t = 0; t < ms && !cond(); t += 250) await new Promise(r => setTimeout(r, 250)); return cond(); };
const dimensioni = f => { const d = fs.readFileSync(f); for (let i = 2; i < d.length;) { const m = d[i + 1], L = d.readUInt16BE(i + 2); if (m === 0xc0 || m === 0xc2) return [d.readUInt16BE(i + 7), d.readUInt16BE(i + 5)]; i += 2 + L; } return null; };
const pagina = path.join(radice, 'pagina.html');
fs.writeFileSync(pagina, '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Prova</title><style>body{margin:0;font:16px sans-serif}.b{transition:transform .3s ease-out}.b:hover{transform:scale(1.1)}</style><h1>Titolo</h1><button class="b">Premi</button><div style="height:3000px"></div>');
const URL_PAGINA = `file://${pagina}`;
const Q = '[innerWidth, innerHeight, matchMedia("(prefers-reduced-motion: reduce)").matches, matchMedia("(prefers-color-scheme: dark)").matches, getComputedStyle(document.documentElement).fontSize]';

try {
  const a = prendi('a');
  prova('prendi dà il posto con il suo segno', () => assert.match(a, /^l1:[0-9a-f]{8}$/));
  const fa = path.join(radice, 'foto-a');
  const avviata = passo([a, 'avvia', 'desktop', fa]);
  assert.equal(avviata.codice, 0, avviata.err);
  prova('avvia dice la grafica misurata nel browser', () => { assert.match(avviata.out, /grafica: (scheda grafica|in software) \(/); assert.ok(['vera', 'software'].includes(stato(a).grafica.tipo)); });
  passo([a, 'vai', URL_PAGINA, '300']);
  prova('la viewport è quella dichiarata (non 1440×757)', () => assert.deepEqual(valuta(a, Q).slice(0, 2), [1440, 900]));
  prova('la foto è grande quanto la viewport, senza ritaglio', () => assert.deepEqual(dimensioni(path.join(fa, '001-vai.jpg')), [1440, 900]));
  const muovi = passo([a, 'muovi', '25', '90']);
  prova('il gesto registra la transizione al passaggio del mouse', () => assert.match(muovi.out, /"prop": "transform"[\s\S]*"durata": 300/));
  prova('fra un comando e l\'altro il registratore è spento', () => assert.equal(valuta(a, 'window.__movimento.attivo'), false));
  prova('senza segno o con il segno di un altro: rifiutato', () => {
    assert.equal(passo(['l1', 'foto']).codice, 4); assert.equal(passo(['l1:00000000', 'foto']).codice, 4);
  });
  // F3: B libera, C prende lo stesso posto, B prova a riavviarlo con la sua cartella
  const b = prendi('b'); passo([b, 'avvia', 'desktop', path.join(radice, 'foto-b')]); passo([b, 'libera']);
  const c = prendi('c');
  prova('un posto liberato e ripreso non torna al vecchio proprietario', () => {
    assert.equal(c.split(':')[0], b.split(':')[0]); assert.notEqual(c, b);
    const r = passo([b, 'avvia', 'desktop', path.join(radice, 'foto-x')]);
    assert.equal(r.codice, 4); assert.match(r.err, /non è tuo: è di «c»/); assert.equal(stato(c).chi, 'c');
    assert.equal(fs.existsSync(path.join(radice, 'foto-x')), false);
  });
  // F4: un secondo avvia sulla stessa cartella continua la numerazione
  const prima = fs.statSync(path.join(fa, '001-vai.jpg')).mtimeMs;
  passo([a, 'avvia', 'desktop', fa]); const r2 = passo([a, 'foto', 'dopo']);
  prova('avvia sulla stessa cartella non sovrascrive: si continua da lì', () => {
    assert.match(r2.out, /003-dopo\.jpg/); assert.equal(fs.statSync(path.join(fa, '001-vai.jpg')).mtimeMs, prima);
  });
  // una scheda grafica che c'è ma non funziona: EGL dà Mesa in software oppure niente, e si torna a SwiftShader
  for (const [caso, guasta] of [['EGL in software', {LIBGL_ALWAYS_SOFTWARE: '1'}], ['EGL assente', {__EGL_VENDOR_LIBRARY_FILENAMES: '/nessuno.json'}]]) {
    const r = passo([c, 'avvia', 'desktop', path.join(radice, 'foto-c')], {env: guasta});
    prova(`${caso}: si torna al software, con il WebGL acceso`, () => { assert.equal(r.codice, 0, r.err); assert.match(stato(c).grafica.renderer, /SwiftShader/); });
  }
  passo([c, 'avvia', 'desktop', path.join(radice, 'foto-c'), '--ridotto', '--scuro', '--carattere=200', '--zoom=200']);
  passo([c, 'vai', URL_PAGINA, '300']); passo([c, 'scorri', '300', '200']);
  prova('l\'emulazione resta dopo altri comandi (zoom e carattere con la definizione delle prove)', () => assert.deepEqual(valuta(c, Q), [720, 450, true, true, '32px']));
  passo([c, 'avvia', 'mobile', path.join(radice, 'foto-c')]); passo([c, 'vai', URL_PAGINA, '300']);
  prova('il telefono è 430×932 con il tocco', () => assert.deepEqual(valuta(c, '[innerWidth, innerHeight, navigator.maxTouchPoints > 0]'), [430, 932, true]));
  const lento = spawn(process.execPath, [PASSO, a, 'aspetta', '4000'], {env, stdio: 'ignore'});
  await new Promise(r => setTimeout(r, 1500));
  prova('due comandi insieme sullo stesso posto: il secondo aspetta il suo turno', () => assert.equal(passo([a, 'foto']).codice, 5));
  await new Promise(r => lento.on('exit', r));
  // la sessione che ha preso il posto finisce: il servizio chiude browser e posto
  const finto = spawn('sleep', ['300']);
  const d = prendi('d', {PASSO_PROPRIETARIO: String(finto.pid)});
  passo([d, 'avvia', 'desktop', path.join(radice, 'foto-d')]); const browserD = stato(d).browser.pid;
  finto.kill();
  const liberato = await attendi(() => !fs.existsSync(path.join(BASE, d.split(':')[0])) && !vivo(browserD), 20000);
  prova('quando finisce la sessione proprietaria, posto e browser si chiudono da soli', () => assert.ok(liberato));
  // il servizio cade: il browser cade con lui, e il comando dopo lo dice
  const e = prendi('e'); passo([e, 'avvia', 'desktop', path.join(radice, 'foto-e')]);
  const {servizio, browser} = stato(e); process.kill(servizio.pid, 'SIGKILL');
  const caduto = await attendi(() => !vivo(browser.pid), 10000);
  prova('se il servizio cade, il browser non resta orfano', () => { assert.ok(caduto); const r = passo([e, 'foto']); assert.equal(r.codice, 1); assert.match(r.err, /si è fermato/); });
  prova('la macchina senza risorse: prendi aspetta e dice perché', () => {
    const r = passo(['prendi', 'leggero', 'troppi'], {env: {PASSO_LIMITE_PROCESSI: '300'}, timeout: 6000});
    assert.match(r.err, /in attesa: la macchina non regge un altro browser \(processi: /);
  });
  passo(['pulisci', '--tutti']);
  const rimasti = fs.readdirSync('/proc').filter(p => /^\d+$/.test(p)).filter(p => { try { return fs.readFileSync(`/proc/${p}/cmdline`, 'utf8').includes(`--user-data-dir=${BASE}/`); } catch { return false; } });
  prova('pulisci --tutti non lascia browser dei posti', () => assert.deepEqual(rimasti, []));
  console.log(`${n} prove di passo.mjs passate`);
} finally {
  spawnSync(process.execPath, [PASSO, 'pulisci', '--tutti'], {env, timeout: 60000});
  fs.rmSync(radice, {recursive: true, force: true});
}
