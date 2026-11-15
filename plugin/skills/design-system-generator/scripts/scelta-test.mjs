// Controprove di confronta-scelta.mjs: il confronto fra due raccolte (senza browser) e, con PLAYWRIGHT, due pagine vere:
// la barra spostata per far posto a un pulsante che non c'è dev'essere trovata, la pagina uguale deve passare.
// Uso: [PLAYWRIGHT=/percorso/node_modules/playwright/index.mjs] node scripts/scelta-test.mjs
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {confronta} from './confronta-scelta.mjs';

let n = 0;
const prova = (nome, fatto) => { fatto(); n++; console.log(`ok  ${nome}`); };
const voce = (chi, x, y, extra = {}) => ({chi, tipo: 'testo', x, y, w: 80, h: 20, carattere: 'Lexend 500 16px', colore: 'rgb(255, 255, 255)', ...extra});
const righe = d => d.map(x => `${x.che} ${x.chi}${x.ammessa ? ' (ammessa)' : ''}`);

prova('uguale entro la tolleranza: nessuna differenza', () => {
  assert.deepEqual(confronta([voce('a «Aiuto»', 1286, 24)], [voce('a «Aiuto»', 1286.5, 25)]), []);
});
prova('spostato, cambiato di misura, di carattere e di colore: una riga per ognuno, con i valori', () => {
  const d = confronta([voce('a «Aiuto»', 1286, 24)], [voce('a «Aiuto»', 1051, 24, {w: 90, carattere: 'Lexend 400 16px', colore: 'rgb(0, 0, 0)'})]);
  assert.deepEqual(righe(d), ['SPOSTATO a «Aiuto»', 'MISURA a «Aiuto»', 'CARATTERE a «Aiuto»', 'COLORE a «Aiuto»']);
  assert.equal(d[0].dettaglio, 'x 1286→1051 (-235)');
});
prova('ciò che manca e ciò che è in più', () => {
  assert.deepEqual(righe(confronta([voce('a «Aiuto»', 0, 0), voce('p «Nota»', 0, 40)], [voce('a «Aiuto»', 0, 0), voce('button «Nuovo»', 0, 80)])), ['MANCA p «Nota»', 'IN PIÙ button «Nuovo»']);
});
prova('ciò che si muove di continuo non si confronta; una differenza voluta resta scritta ma è ammessa', () => {
  assert.deepEqual(confronta([voce('div.onde', 0, 0)], [voce('div.onde', 30, 0)], {inMovimento: ['div.onde']}), []);
  const d = confronta([voce('p «Ricostruzione»', 700, 843)], [voce('p «Ricostruzione»', 80, 720)], {ammesse: [{chi: 'Ricostruzione', perche: 'didascalia sotto la colonna sinistra'}]});
  assert.equal(d.length, 1); assert.equal(d[0].ammessa, 'didascalia sotto la colonna sinistra');
});

if (!process.env.PLAYWRIGHT) { console.log(`${n} controprove del confronto con la scelta passate (PLAYWRIGHT non indicato: la prova nel browser è saltata)`); process.exit(0); }
const qui = dirname(fileURLToPath(import.meta.url)), root = mkdtempSync(join(tmpdir(), 'metodo-scelta-'));
try {
  const pagina = (cartella, stileBarra, extra = '') => { mkdirSync(join(root, cartella), {recursive: true}); writeFileSync(join(root, cartella, 'index.html'), `<!doctype html><html lang="it"><meta charset="utf-8"><style>
body{margin:0;background:#3a0a1c;color:#fff;font:16px/1.4 sans-serif} header{display:flex;justify-content:flex-end;gap:32px;padding:24px 80px;${stileBarra}}
a{color:#fff} h1{margin:80px;font-size:56px} .onde{width:60px;height:60px;margin:0 80px;background:#f47;animation:va 1s linear infinite alternate} @keyframes va{to{transform:translateX(200px)}}
</style><body><header><a href="#">Ascolta</a><a href="#">Stato e limiti</a><a href="#">Installa</a><a href="#">In riunione</a><a href="#">Aiuto</a></header>
<h1>In riunione, alla pari.</h1><div class="onde"></div>${extra}</body></html>`); };
  pagina('scelta', ''); pagina('uguale', ''); pagina('buco', 'padding-right:315px'); pagina('nota', '', '<p style="margin:24px 80px">Una nota in più</p>');
  const lancia = (adesso, uscita, ...args) => spawnSync(process.execPath, [resolve(qui, 'confronta-scelta.mjs'), join(root, 'scelta'), join(root, adesso), join(root, uscita), '--misure', '1440x900', '--attesa', '300', ...args], {encoding: 'utf8', timeout: 240000, env: process.env});
  const u = lancia('uguale', 'u');
  prova('pagina uguale: passa, le foto ci sono, e ciò che si muove di continuo è elencato e non confrontato', () => {
    assert.equal(u.status, 0, u.stdout + u.stderr); assert.match(u.stdout, /CONFRONTO 1440×900: uguale su \d+ cose/); assert.match(u.stdout, /si muove, non confrontato: div\.onde/);
    for (const f of ['scelta-1440x900.png', 'adesso-1440x900.png', 'differenze-1440x900.png', 'confronto.json']) assert.ok(existsSync(join(root, 'u', f)), f);
  });
  const k = lancia('buco', 'k'), j = JSON.parse(readFileSync(join(root, 'k', 'confronto.json'), 'utf8'));
  prova('la barra spostata di 235 px per un pulsante che non c\'è: trovata, in una riga sola, e il confronto non regge', () => {
    assert.equal(k.status, 1, k.stdout + k.stderr); assert.match(k.stdout, /SPOSTATE 5 cose della stessa quantità, x -235 px: a «Ascolta»/);
    assert.equal(j.esiti[0].differenze.filter(x => x.che === 'SPOSTATO').length, 5); assert.ok(j.esiti[0].pixel_diversi_percento > 0);
  });
  const amm = join(root, 'ammesse.json'); writeFileSync(amm, JSON.stringify([{chi: 'Una nota in più', perche: 'nota aggiunta su richiesta'}]));
  const s = lancia('nota', 's'), a = lancia('nota', 'a', '--ammesse', amm);
  prova('una cosa in più è una differenza; dichiarata fra le ammesse resta scritta e il confronto passa', () => {
    assert.equal(s.status, 1, s.stdout); assert.match(s.stdout, /IN PIÙ p «Una nota in più»/);
    assert.equal(a.status, 0, a.stdout + a.stderr); assert.match(a.stdout, /solo differenze ammesse/); assert.match(a.stdout, /ammessa \(nota aggiunta su richiesta\): IN PIÙ p «Una nota in più»/);
  });
  const e = spawnSync(process.execPath, [resolve(qui, 'confronta-scelta.mjs'), join(root, 'scelta'), join(root, 'non-esiste'), join(root, 'e')], {encoding: 'utf8', timeout: 60000, env: process.env});
  prova('una cartella che non esiste è rifiutata', () => { assert.equal(e.status, 2); assert.match(e.stderr, /Non è un indirizzo né una cartella/); });
  console.log(`${n} controprove del confronto con la scelta passate`);
} finally { rmSync(root, {recursive: true, force: true}); }
