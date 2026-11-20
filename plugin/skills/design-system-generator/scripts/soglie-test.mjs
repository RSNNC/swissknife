// Controprove di soglie.mjs: la lettura delle condizioni (senza browser) e, con PLAYWRIGHT, le soglie di una pagina vera
// con regole @media e @container. Uso: [PLAYWRIGHT=/percorso/node_modules/playwright/index.mjs] node scripts/soglie-test.mjs
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {leggiCondizione, misureDaProvare} from './soglie.mjs';
import {origine} from './lib/servi.mjs';

let n = 0;
const prova = (nome, fatto) => { fatto(); n++; console.log(`ok  ${nome}`); };
const confini = t => leggiCondizione(t).map(c => `${c.asse} ${c.confine}`);

prova('min-width e max-width: il confine è la prima misura del lato «da qui in su»', () => {
  assert.deepEqual(confini('(min-width: 761px)'), ['larghezza 761']);
  assert.deepEqual(confini('(max-width: 1010px)'), ['larghezza 1011']);
  assert.deepEqual(confini('screen and (min-width: 761px) and (max-width: 1180px)'), ['larghezza 761', 'larghezza 1181']);
});
prova('la forma a intervallo, nei due versi, e con due confini', () => {
  assert.deepEqual(confini('(width >= 600px)'), ['larghezza 600']); assert.deepEqual(confini('(width > 600px)'), ['larghezza 601']);
  assert.deepEqual(confini('(width <= 600px)'), ['larghezza 601']); assert.deepEqual(confini('(width < 600px)'), ['larghezza 600']);
  assert.deepEqual(confini('(600px <= width)'), ['larghezza 600']); assert.deepEqual(confini('(600px < width)'), ['larghezza 601']);
  assert.deepEqual(confini('(400px <= width < 900px)'), ['larghezza 400', 'larghezza 900']);
});
prova('em e rem valgono 16 px; l\'altezza e le misure del contenitore si riconoscono', () => {
  assert.deepEqual(confini('(min-width: 48em)'), ['larghezza 768']); assert.deepEqual(confini('(max-width: 63.9375rem)'), ['larghezza 1024']);
  assert.deepEqual(confini('(max-height: 699px)'), ['altezza 700']); assert.deepEqual(confini('(min-inline-size: 790px)'), ['larghezza 790']);
});
prova('ciò che non è una misura non diventa una soglia', () => {
  assert.deepEqual(confini('(prefers-reduced-motion: reduce)'), []); assert.deepEqual(confini('(hover: hover) and (pointer: fine)'), []);
  assert.deepEqual(confini('(min-width: 50vw)'), []); assert.deepEqual(confini('print'), []);
});
prova('le misure da provare: ogni soglia e il pixel prima, il mezzo di ogni intervallo, gli estremi', () => {
  assert.deepEqual(misureDaProvare([761, 1011, 761], 320, 1440), [320, 540, 760, 761, 885, 1010, 1011, 1225, 1440]);
  assert.deepEqual(misureDaProvare([200, 3000], 320, 1440), [320, 880, 1440]);
  assert.deepEqual(misureDaProvare([321, 322], 320, 400), [320, 321, 322, 361, 400]);
});

// La pagina vale solo per una cartella (lib/servi.mjs, usata da soglie, sequenza e confronta-scelta): con un indirizzo
// la si rifiuta invece di leggere in silenzio la radice del sito (20/11/2026).
{
  const cartella = mkdtempSync(join(tmpdir(), 'metodo-origine-'));
  try {
    await assert.rejects(origine('http://127.0.0.1:9/', 'it/installa/index.html'), /--pagina vale solo con una cartella.*http:\/\/127\.0\.0\.1:9\/it\/installa\/index\.html/);
    await assert.rejects(origine('http://127.0.0.1:9', 'index.html'), /--pagina vale solo con una cartella/);
    const u = await origine('http://127.0.0.1:9/it/installa/');
    const c = await origine(cartella), d = await origine(cartella, 'it/installa/index.html');
    try {
      prova('con un indirizzo e --pagina si ferma e dice l\'indirizzo da passare; senza, l\'indirizzo resta com\'è', () => {
        assert.deepEqual(u, {indirizzo: 'http://127.0.0.1:9/it/installa/', server: null});
      });
      prova('una cartella si serve da sé: index.html se non si dice altro, altrimenti la pagina chiesta', () => {
        assert.match(c.indirizzo, /^http:\/\/127\.0\.0\.1:\d+\/index\.html$/); assert.match(d.indirizzo, /\/it\/installa\/index\.html$/);
      });
    } finally { c.server.close(); d.server.close(); }
  } finally { rmSync(cartella, {recursive: true, force: true}); }
}

if (!process.env.PLAYWRIGHT) { console.log(`${n} controprove delle soglie passate (PLAYWRIGHT non indicato: la prova nel browser è saltata)`); process.exit(0); }
const qui = dirname(fileURLToPath(import.meta.url)), root = mkdtempSync(join(tmpdir(), 'metodo-soglie-'));
try {
  // la colonna è larga metà finestra da 900 px e tutta la finestra sotto: attraversa i 500 px tre volte
  writeFileSync(join(root, 'index.html'), `<!doctype html><html lang="it"><meta charset="utf-8"><style>
body{margin:0} .colonna{container-type:inline-size;width:100%} @media (min-width: 900px){.colonna{width:50%}}
@media (max-width: 600px){p{color:red} h1{color:red}} @media (max-height: 500px){p{margin:0}}
@container (min-width: 500px){p{font-weight:700}} @media (prefers-reduced-motion: reduce){p{transition:none}}
</style><body><div class="colonna"><h1>Titolo</h1><p>Testo</p></div></body></html>`);
  const lancia = (...args) => spawnSync(process.execPath, [resolve(qui, 'soglie.mjs'), ...args], {encoding: 'utf8', timeout: 240000, env: process.env});
  const r = lancia(root, '--json', '--da', '320', '--a', '1440'), j = JSON.parse(r.stdout.slice(r.stdout.indexOf('{')));
  prova('pagina vera: soglie @media con il numero delle regole, e la soglia d\'altezza a parte', () => {
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const l = Object.fromEntries(j.larghezze.map(s => [s.confine, s]));
    assert.ok(l[601] && l[601].quante === 2 && l[900] && l[900].regole.includes('@media (min-width: 900px)'), JSON.stringify(j.larghezze));
    assert.deepEqual(j.altezze.map(s => s.confine), [501]);
  });
  prova('pagina vera: una regola @container diventa le larghezze della finestra a cui il contenitore attraversa la soglia', () => {
    const c = j.larghezze.filter(s => s.regole.some(x => x.startsWith('@container'))).map(s => s.confine);
    // la colonna è larga quanto la finestra fino a 899 px, poi metà: arriva a 500 px a 500, scende sotto a 900 (450) e ci torna a 1000
    assert.deepEqual(c, [500, 900, 1000], JSON.stringify(j.larghezze));
    assert.ok(j.larghezze.find(s => s.confine === 500).regole[0].includes('div.colonna'));
  });
  prova('pagina vera: le misure coprono ogni soglia e il pixel prima', () => {
    for (const w of [499, 500, 600, 601, 899, 900, 999, 1000, 320, 1440]) assert.ok(j.misure.includes(`${w}x900`), `${w}: ${j.misure}`);
  });
  const t = lancia(root, '--da', '320', '--a', '1440');
  prova('il testo dice fra quali misure cambia e dà l\'elenco pronto per l\'esame', () => {
    assert.match(t.stdout, /900 px {2}cambia fra 899 e 900/); assert.match(t.stdout, /Misure da provare[^\n]*\n320x900,/); assert.match(t.stdout, /soglie d'altezza/);
  });
  const e = lancia(join(root, 'non-esiste'));
  prova('una cartella che non esiste è rifiutata', () => { assert.equal(e.status, 2); assert.match(e.stderr, /Non è un indirizzo né una cartella/); });
  console.log(`${n} controprove delle soglie passate`);
} finally { rmSync(root, {recursive: true, force: true}); }
