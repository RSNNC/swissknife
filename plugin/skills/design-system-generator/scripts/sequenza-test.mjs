// Controprove di sequenza.mjs e di affianca.mjs: i fotogrammi devono mostrare ciò che la pagina mostra a quell'istante
// (arrivo, gesto, scorrimento), con il foglio, i tempi e il video; un gesto impossibile deve fallire; con il processore
// rallentato la fluidità misurata scende; i fogli a coppie mettono le due foto alla stessa larghezza e scambiano le
// posizioni.
// Uso: PLAYWRIGHT=/percorso/node_modules/playwright/index.mjs node scripts/sequenza-test.mjs
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {avvia} from './lib/comune.mjs';

if (!process.env.PLAYWRIGHT) { console.log('PLAYWRIGHT non indicato: prove nel browser saltate'); process.exit(0); }
const qui = dirname(fileURLToPath(import.meta.url)), root = mkdtempSync(join(tmpdir(), 'metodo-sequenza-'));
let n = 0;
const prova = (nome, fatto) => { fatto(); n++; console.log(`ok  ${nome}`); };
const lancia = (...args) => spawnSync(process.execPath, [resolve(qui, 'sequenza.mjs'), ...args], {encoding: 'utf8', timeout: 120000, env: process.env});
const leggi = (uscita, base) => JSON.parse(readFileSync(join(uscita, `${base}.json`), 'utf8'));
try {
  // Il fondo è rosso fino a 0,8 s e verde da 1,2 s; il pulsante lo rende blu; la pagina è alta tre schermate.
  const sito = join(root, 'sito');
  spawnSync('mkdir', ['-p', sito]);
  writeFileSync(join(sito, 'index.html'), `<!doctype html><html lang="it"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Prova</title><style>
@keyframes cambia { 0%, 40% { background: rgb(255, 0, 0); } 60%, 100% { background: rgb(0, 128, 0); } }
html { animation: cambia 2s linear forwards; } html.blu { animation: none; background: rgb(0, 0, 255); }
html { scroll-behavior: smooth; } body { margin: 0; height: 900px; } button { position: fixed; left: 8px; top: 8px; }</style>
<body><button id="b" onclick="document.documentElement.className = 'blu'">Cambia</button></body></html>`);
  const b = await avvia('chromium'), p = await b.newPage();
  const colore = async file => { await p.goto(pathToFileURL(file).href); return p.evaluate(() => { const i = document.images[0], c = document.createElement('canvas');
    c.width = i.naturalWidth; c.height = i.naturalHeight; const x = c.getContext('2d'); x.drawImage(i, 0, 0); return [...x.getImageData(c.width / 2, c.height / 2, 1, 1).data].slice(0, 3); }); };

  const u1 = join(root, 'arrivo'), a = lancia(sito, u1, '--misure', '400x300', '--istanti', '0.2,2');
  const j1 = leggi(u1, 'arrivo-400x300');
  const rosso = await colore(join(u1, 'fotogrammi', j1.fotogrammi[0].file)), verde = await colore(join(u1, 'fotogrammi', j1.fotogrammi[1].file));
  prova('arrivo: i fotogrammi mostrano la pagina a quell\'istante (rosso a 0,2 s, verde a 2 s)', () => {
    assert.equal(a.status, 0, a.stdout + a.stderr); assert.equal(j1.fotogrammi.length, 2);
    assert.ok(rosso[0] > 200 && rosso[1] < 70, `a 0,2 s: ${rosso}`); assert.ok(verde[1] > 90 && verde[0] < 70, `a 2 s: ${verde}`);
  });
  prova('arrivo: ogni fotogramma porta l\'istante chiesto e quello vero, vicini', () => {
    for (const f of j1.fotogrammi) assert.ok(f.scattato >= f.chiesto && f.scattato - f.chiesto < 0.6, JSON.stringify(f));
  });
  prova('arrivo: foglio, video e risultati ci sono', () => {
    assert.ok(statSync(join(u1, j1.foglio)).size > 2000); assert.equal(j1.video, 'arrivo-400x300.webm'); assert.ok(statSync(join(u1, j1.video)).size > 1000);
    assert.match(a.stdout, /SEQUENZA arrivo 400×300: 2 fotogrammi · foglio arrivo-400x300-foglio\.jpg · video arrivo-400x300\.webm/);
    assert.deepEqual(j1.errori, []); assert.ok(Math.abs(j1.orologio.pagina - 1) < 0.15, JSON.stringify(j1.orologio));
  });

  const u2 = join(root, 'premi'), g = lancia(sito, u2, '--misure', '400x300', '--istanti', '0.3', '--gesto', 'premi:#b', '--attesa', '300', '--nome', 'premuto', '--senza-video');
  const j2 = leggi(u2, 'premuto-400x300'), blu = await colore(join(u2, 'fotogrammi', j2.fotogrammi[0].file));
  prova('gesto: dopo «premi» il fotogramma mostra l\'effetto del gesto; senza video non resta nessun video', () => {
    assert.equal(g.status, 0, g.stdout + g.stderr); assert.ok(blu[2] > 200 && blu[0] < 70, String(blu));
    assert.equal(j2.video, null); assert.equal(j2.gesto, 'premi:#b'); assert.ok(!existsSync(join(u2, 'premuto-400x300.webm')));
  });

  const u3 = join(root, 'scorri'), s = lancia(sito, u3, '--misure', '400x300', '--istanti', '0,0.5,1.2', '--gesto', 'scorri', '--attesa', '200', '--senza-video');
  const j3 = leggi(u3, 'scorri-400x300');
  prova('scorrimento: la pagina scende a velocità costante fino in fondo, anche con scroll-behavior: smooth', () => {
    assert.equal(s.status, 0, s.stdout + s.stderr);
    const y = j3.fotogrammi.map(f => f.scorrimento); assert.ok(y[0] < y[1] && y[1] < y[2], String(y)); assert.equal(y[2], 600, String(y));
  });

  const u4 = join(root, 'manca'), m = lancia(sito, u4, '--misure', '400x300', '--istanti', '0.2', '--gesto', 'premi:#non-esiste', '--attesa', '100', '--senza-video');
  prova('un gesto impossibile fallisce e lo dice, senza fotogrammi inventati', () => {
    assert.equal(m.status, 1, m.stdout + m.stderr); assert.match(m.stdout, /ERRORE/); assert.equal(leggi(u4, 'premi-400x300').fotogrammi.length, 0);
  });
  const x = lancia(sito, join(root, 'no'), '--gesto', 'salta');
  prova('un gesto sconosciuto e una cartella che non esiste sono rifiutati', () => {
    assert.equal(x.status, 2); assert.match(x.stderr, /Gesto non riconosciuto/);
    const y = lancia(join(root, 'non-c-e'), join(root, 'no')); assert.equal(y.status, 2); assert.match(y.stderr, /Non è un indirizzo né una cartella/);
  });

  // Un avviso dei cookie nero copre tutto finché non lo si accetta; la scelta resta nei dati salvati del sito.
  const cookie = join(root, 'cookie'); spawnSync('mkdir', ['-p', cookie]);
  writeFileSync(join(cookie, 'index.html'), `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Cookie</title>
<style>html { background: rgb(0, 128, 0); } body { margin: 0; } #a { position: fixed; inset: 0; background: rgb(0, 0, 0); color: #fff; padding: 40px; }</style>
<body><div id="a"><p>We use cookies to improve this site.</p><button onclick="localStorage.setItem('ok', '1'); this.parentElement.remove()">Accept all cookies</button></div>
<script>if (localStorage.getItem('ok')) document.getElementById('a').remove();</script></body></html>`);
  const u5 = join(root, 'con-avviso'), c5 = lancia(cookie, u5, '--misure', '400x300', '--istanti', '0.5', '--senza-video');
  const u6 = join(root, 'senza-avviso'), c6 = lancia(cookie, u6, '--misure', '400x300', '--istanti', '0.5', '--senza-video', '--consenso', '--attesa', '200');
  const j6 = leggi(u6, 'arrivo-400x300');
  const coperto = await colore(join(u5, 'fotogrammi', leggi(u5, 'arrivo-400x300').fotogrammi[0].file)), libero = await colore(join(u6, 'fotogrammi', j6.fotogrammi[0].file));
  prova('consenso: senza l\'opzione l\'avviso copre la pagina; con l\'opzione è chiuso prima di registrare e lo si dice', () => {
    assert.equal(c5.status, 0, c5.stdout + c5.stderr); assert.equal(c6.status, 0, c6.stdout + c6.stderr);
    assert.ok(coperto[1] < 40, String(coperto)); assert.ok(libero[1] > 90 && libero[0] < 70, String(libero));
    assert.equal(j6.consenso, 'Accept all cookies'); assert.match(c6.stdout, /avviso dei cookie chiuso prima di registrare: «Accept all cookies»/);
  });

  // ---------- la macchina lenta: la stessa sequenza con il processore rallentato, e la fluidità ----------
  // Un lavoro fisso a ogni fotogramma, che non guarda l'orologio: un processore più lento ci mette davvero di più.
  const pesante = join(root, 'pesante'); spawnSync('mkdir', ['-p', pesante]);
  writeFileSync(join(pesante, 'index.html'), `<!doctype html><html lang="it"><meta charset="utf-8"><title>Pesante</title><style>body { margin: 0; height: 900px; background: rgb(0, 128, 0); }</style>
<body><script>const giro = () => { let s = 0; for (let i = 0; i < 8e5; i++) s += Math.sqrt(i ^ (s & 7)); document.body.dataset.s = s; requestAnimationFrame(giro); }; requestAnimationFrame(giro);</script></body></html>`);
  const u7 = join(root, 'fluidita');
  const piena = lancia(pesante, u7, '--misure', '400x300', '--istanti', '0,2.5', '--fluidita');
  const lenta = lancia(pesante, u7, '--misure', '400x300', '--istanti', '0,2.5', '--fluidita', '--lento', '12');
  const fp = JSON.parse(readFileSync(join(u7, 'arrivo-400x300-fluidita.json'), 'utf8')), fl = JSON.parse(readFileSync(join(u7, 'arrivo-400x300-lento12-fluidita.json'), 'utf8'));
  prova('fluidità: con il processore rallentato la pagina disegna meno fotogrammi e passa più tempo a scatti', () => {
    assert.equal(piena.status, 0, piena.stdout + piena.stderr); assert.equal(lenta.status, 0, lenta.stdout + lenta.stderr);
    assert.equal(fp.lento, 1); assert.equal(fl.lento, 12);
    assert.ok(fp.fluidita.fotogrammi > 20 && fp.fluidita.al_secondo > 0, JSON.stringify(fp.fluidita));
    assert.ok(fl.fluidita.al_secondo < fp.fluidita.al_secondo * 0.7, `${fl.fluidita.al_secondo} contro ${fp.fluidita.al_secondo}`);
    assert.ok(fl.fluidita.a_scatti > fp.fluidita.a_scatti, `${fl.fluidita.a_scatti} contro ${fp.fluidita.a_scatti}`);
    assert.ok(fl.fluidita.intervallo_ms.mediana > fp.fluidita.intervallo_ms.mediana);
    assert.match(lenta.stdout, /FLUIDITÀ arrivo 400×300 \(processore 12× più lento\): [\d,]+ fotogrammi al secondo/);
  });
  prova('fluidità: dice che cosa ha tenuto occupata la pagina, e non lascia foto né video', () => {
    assert.ok(fl.fluidita.fotogrammi_lunghi.quanti > 0, JSON.stringify(fl.fluidita.fotogrammi_lunghi));
    assert.equal(fl.fluidita.fotogrammi_lunghi.peggiori[0].script[0].funzione, 'giro');
    assert.ok(!existsSync(join(u7, 'arrivo-400x300.json')) && !existsSync(join(u7, 'arrivo-400x300.webm')) && !existsSync(join(u7, 'arrivo-400x300-foglio.jpg')));
  });
  const u8 = join(root, 'lenta'), l4 = lancia(sito, u8, '--misure', '400x300', '--istanti', '0.3,2', '--lento', '4', '--senza-video');
  const j8 = leggi(u8, 'arrivo-400x300-lento4'), verdeLento = await colore(join(u8, 'fotogrammi', j8.fotogrammi[1].file));
  prova('macchina lenta: i file della sequenza rallentata portano il fattore nel nome e mostrano la stessa pagina', () => {
    assert.equal(l4.status, 0, l4.stdout + l4.stderr); assert.equal(j8.lento, 4); assert.equal(j8.fotogrammi.length, 2);
    assert.equal(j8.foglio, 'arrivo-400x300-lento4-foglio.jpg'); assert.match(l4.stdout, /SEQUENZA arrivo 400×300 \(processore 4× più lento\): 2 fotogrammi/);
    assert.ok(verdeLento[1] > 90 && verdeLento[0] < 70, `a 2 s, rallentata: ${verdeLento}`);
  });
  prova('un fattore di rallentamento impossibile è rifiutato', () => {
    const z = lancia(sito, join(root, 'no'), '--lento', '0'); assert.equal(z.status, 2); assert.match(z.stderr, /--lento/);
  });

  // ---------- affianca.mjs: le due foto alla stessa larghezza, e il secondo foglio con le posizioni scambiate ----------
  const fa = join(u1, 'fotogrammi', j1.fotogrammi[0].file), fb = join(u2, 'fotogrammi', j2.fotogrammi[0].file);
  const af = spawnSync(process.execPath, [resolve(qui, 'affianca.mjs'), fa, fb, join(root, 'coppie', 'prova'), '--nomi', 'rosso,blu', '--larghezza', '200'], {encoding: 'utf8', timeout: 60000, env: process.env});
  const lati = async file => { await p.goto(pathToFileURL(file).href); return p.evaluate(() => { const i = document.images[0], c = document.createElement('canvas');
    c.width = i.naturalWidth; c.height = i.naturalHeight; const x = c.getContext('2d'); x.drawImage(i, 0, 0); const y = c.height - 40;
    return [[...x.getImageData(c.width * 0.25, y, 1, 1).data].slice(0, 3), [...x.getImageData(c.width * 0.75, y, 1, 1).data].slice(0, 3), c.width]; }); };
  const ab = await lati(join(root, 'coppie', 'prova-ab.jpg')), ba = await lati(join(root, 'coppie', 'prova-ba.jpg'));
  prova('affianca: due fogli alla stessa larghezza, il secondo con le posizioni scambiate', () => {
    assert.equal(af.status, 0, af.stdout + af.stderr); assert.equal(ab[2], 424); assert.equal(ba[2], 424);
    assert.ok(ab[0][0] > 200 && ab[0][2] < 70 && ab[1][2] > 200 && ab[1][0] < 70, JSON.stringify(ab));
    assert.ok(ba[0][2] > 200 && ba[0][0] < 70 && ba[1][0] > 200 && ba[1][2] < 70, JSON.stringify(ba));
    const no = spawnSync(process.execPath, [resolve(qui, 'affianca.mjs'), fa, join(root, 'manca.jpg'), join(root, 'coppie', 'no')], {encoding: 'utf8', timeout: 60000, env: process.env});
    assert.equal(no.status, 2); assert.match(no.stderr, /Non trovo la foto/);
  });
  await b.close();
  console.log(`${n} controprove della sequenza e dei fogli a coppie passate`);
} finally { rmSync(root, {recursive: true, force: true}); }
