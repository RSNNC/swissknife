// Controprove della base estetica: i colori in OKLab, la base dalle misure, il controllo dei valori dei token e, con
// PLAYWRIGHT, la misura nella pagina (pagina/valori.js) su una pagina di cui si conoscono colori, caratteri e tempi.
// Uso: [PLAYWRIGHT=/percorso/node_modules/playwright/index.mjs] node scripts/valori-test.mjs
import assert from 'node:assert/strict';
import {mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {distanza, esadecimale, leggi, oklch, stessoColore} from './lib/colore.mjs';
import {componiBase, leggiMisure} from './base-estetica.mjs';
import {controlla, leggiToken} from './controlla-valori.mjs';

let n = 0;
const prova = async (nome, f) => { await f(); n++; console.log(`ok ${n} ${nome}`); };

await prova('colori: le scritture CSS dello stesso colore danno lo stesso punto in OKLab', () => {
  const rosso = leggi('#ff0000').lab;
  for (const x of ['rgb(255 0 0)', 'rgba(255, 0, 0, 1)', 'hsl(0 100% 50%)', 'oklch(0.628 0.2577 29.23)', 'red']) assert.ok(distanza(leggi(x).lab, rosso) < 0.002, x);
  assert.equal(esadecimale(leggi('oklch(0.628 0.2577 29.23)').lab), '#ff0000');
  assert.equal(leggi('rgb(0 0 0 / 0.5)').alfa, 0.5); assert.equal(leggi('#0008').alfa, 0x88 / 255);
  assert.equal(leggi('var(--x)'), null); assert.equal(leggi('transparent'), null);
  const [L, c] = oklch(leggi('#f4f1ea').lab); assert.ok(L > 0.95 && c > 0.006 && c < 0.02, 'il crema è un neutro tinto');
  assert.equal(stessoColore(leggi('#f4f1ea').lab, leggi('#e5edf5').lab), false, 'crema caldo e grigio azzurro: vicini, ma di tinta opposta');
  assert.equal(stessoColore(leggi('#ffffff').lab, leggi('#f4f1ea').lab), false, 'il bianco non è il crema');
  assert.equal(stessoColore(leggi('#ffffff').lab, leggi('#fafafa').lab), true);
  assert.equal(stessoColore(leggi('#0b0d10').lab, leggi('#0c0e11').lab), true);
});

const misura = (fondo, testo, caratteri, movimento = []) => ({colori: {fondo, testo, bordi: []}, caratteri, pulsanti: [], quotaPillole: null, movimento});
await prova('base: colori uguali fra riferimenti si uniscono, con la fonte e in quanti compaiono', () => {
  const base = componiBase([
    {riferimento: 'R01', file: 'R01/valori/a.json', dati: misura([{valore: '#0b0d10', quota: 0.7}, {valore: '#ffffff', quota: 0.3}], [{valore: '#f2f2f2', quota: 1}], [{famiglia: 'Inter', generica: 'sans-serif', quota: 1, pesi: [400], grandezze: [16]}], [{durata_ms: 300, curva: 'ease', tipo: 'transizione', volte: 4}])},
    {riferimento: 'R02', file: 'R02/valori/a.json', dati: misura([{valore: '#0c0e11', quota: 0.9}], [{valore: '#635bff', quota: 0.2}], [{famiglia: 'inter', generica: 'sans-serif', quota: 0.6}, {famiglia: 'Söhne', generica: 'sans-serif', quota: 0.4}], [{durata_ms: 600, curva: 'ease', tipo: 'transizione', volte: 1}])},
  ], {visione: {parole: 'notturno'}});
  const scuro = base.colori.find(c => c.riferimenti.R01 && c.riferimenti.R02);
  assert.ok(scuro && scuro.in === 2 && scuro.valore === '#0c0e11', 'due neri a meno della soglia sono lo stesso colore, il valore è il più esteso');
  assert.equal(base.caratteri[0].famiglia, 'Inter'); assert.equal(base.caratteri[0].in, 2);
  assert.deepEqual(base.campoDurate, {R01: [300, 300], R02: [600, 600]});
  assert.deepEqual(base.visione, {parole: 'notturno'});
});

await prova('base: le misure si leggono dalle cartelle dei riferimenti, anche se Chrome MCP le salva come testo', () => {
  const d = mkdtempSync(join(tmpdir(), 'valori-test-'));
  try {
    mkdirSync(join(d, 'R01', 'valori'), {recursive: true}); mkdirSync(join(d, 'R02'), {recursive: true});
    writeFileSync(join(d, 'R01', 'valori', 'primo.json'), JSON.stringify(JSON.stringify(misura([{valore: '#000000', quota: 1}], [], []))));
    const m = leggiMisure(d);
    assert.equal(m.length, 1); assert.equal(m[0].riferimento, 'R01'); assert.equal(m[0].dati.colori.fondo[0].valore, '#000000');
  } finally { rmSync(d, {recursive: true, force: true}); }
});

await prova('controllo: tracciati, varianti della stessa tinta, dichiarati e senza fonte; lo stile di default si nomina', () => {
  const base = {colori: [{valore: '#0a2540', riferimenti: {R01: 0.6}}, {valore: '#635bff', riferimenti: {R01: 0.05}}],
    caratteri: [{famiglia: 'Inter', generica: 'sans-serif', riferimenti: {R01: 1}}], campoDurate: {R01: [150, 600]},
    visione: {colori: [{valore: '#2e7d32', fonte: 'proprietario'}], caratteri: [{famiglia: 'Atkinson Hyperlegible Next'}]}};
  const token = `:root {
  --fondo: #0a2541;
  --accento: oklch(0.7 0.12 280); /* più chiaro del viola di R01 */
  --grigio: #808080;
  --carta: #f4f1ea;
  --mattone: oklch(0.6 0.14 40); /* scelta: il colore del logo che il proprietario ha già */
  --verde: #2e7d32;
  --font-testo: "Inter", system-ui, sans-serif;
  --font-titoli: "Fraunces", Georgia, serif;
  --font-voce: "Atkinson Hyperlegible Next", sans-serif;
  --font-codice: "JetBrains Mono", monospace; /* sostituto: il carattere di R01 non è libero */
  --font-size-base: 16px;
  --durata: 300ms;
  --durata-lenta: 2s;
}`;
  const e = controlla(leggiToken(token), base), di = nome => e.find(x => x.nome === nome);
  assert.match(di('--fondo').fonte, /base: #0a2540 \(R01\)/);
  assert.match(di('--accento').fonte, /variante della tinta di #635bff/);
  assert.match(di('--grigio').fonte, /grigio puro/);
  assert.equal(di('--carta').fonte, null, 'il crema non ha una tinta nella base'); assert.match(di('--carta').stile, /crema/);
  assert.equal(di('--mattone').fonte, null); assert.equal(di('--mattone').nota.tipo, 'scelta'); assert.match(di('--mattone').stile, /terracotta/);
  assert.match(di('--verde').fonte, /visione del proprietario/);
  assert.match(di('--font-testo').fonte, /misurato in R01/);
  assert.equal(di('--font-titoli').fonte, null); assert.match(di('--font-titoli').stile, /grazie/);
  assert.match(di('--font-voce').fonte, /visione del proprietario/);
  assert.equal(di('--font-codice').nota.tipo, 'sostituto'); assert.match(di('--font-codice').stile, /spaziatura fissa/);
  assert.equal(di('--font-size-base'), undefined, 'una grandezza non è un carattere');
  assert.match(di('--font-testo').stile, /carattere di default/, 'Inter viene dalla base, e il giudice lo vede nominato');
  assert.match(e.find(x => x.nome === '--durata').fonte, /nel campo/); assert.equal(e.find(x => x.nome === '--durata-lenta').fonte, null);
  const senza = e.filter(x => !x.fonte && !x.nota && !x.informativo).map(x => x.nome).sort();
  assert.deepEqual(senza, ['--carta', '--font-titoli']);
  assert.match(di('--accento').stile, /viola o indaco/);
  const sabbia = controlla(leggiToken(':root { --sabbia: oklch(0.82 0.04 80); }'), {colori: []})[0];
  assert.match(sabbia.stile, /beige o sabbia/);
});

await prova('controllo: da riga di comando, uscita 1 con valori senza fonte, 0 quando sono tutti tracciati o dichiarati', async () => {
  const {spawnSync} = await import('node:child_process');
  const d = mkdtempSync(join(tmpdir(), 'valori-test-'));
  try {
    writeFileSync(join(d, 'base.json'), JSON.stringify({colori: [{valore: '#101010', riferimenti: {R01: 1}}], caratteri: []}));
    writeFileSync(join(d, 'a.css'), ':root { --fondo: #101010; --carta: #f4f1ea; }');
    writeFileSync(join(d, 'b.css'), ':root { --fondo: #101010; --carta: #f4f1ea; /* scelta: la carta della busta, nel progetto */ }');
    const cli = f => spawnSync(process.execPath, [fileURLToPath(new URL('./controlla-valori.mjs', import.meta.url)), join(d, f), '--base', join(d, 'base.json')], {encoding: 'utf8'});
    const a = cli('a.css'), b = cli('b.css');
    assert.equal(a.status, 1); assert.match(a.stdout, /NON TRACCIATO colore --carta #f4f1ea/); assert.match(a.stdout, /STILE DI DEFAULT colore --carta/);
    assert.equal(b.status, 0); assert.match(b.stdout, /DICHIARATO colore --carta #f4f1ea: scelta: la carta della busta/);
  } finally { rmSync(d, {recursive: true, force: true}); }
});

if (!process.env.PLAYWRIGHT) { console.log(`${n} controprove della base estetica passate (PLAYWRIGHT non indicato: la misura nella pagina è saltata)`); process.exit(0); }

await prova('misura nella pagina: fondo, testo, caratteri, pulsanti e movimento di una pagina nota', async () => {
  const {chromium} = await import(process.env.PLAYWRIGHT);
  const b = await chromium.launch();
  try {
    const p = await (await b.newContext({viewport: {width: 1200, height: 800}})).newPage();
    await p.setContent(`<!doctype html><style>
      body{margin:0;background:#0b1d2a;color:#f0ece4;font:18px/1.5 serif}
      header{height:200px;background:#e9dcc3;color:#3a2a1a;font:italic 40px Georgia, serif}
      main{font-family:monospace;font-size:14px}
      a.cta{display:inline-block;background:#d2691e;color:#fff;border-radius:22px;height:44px;line-height:44px;padding:0 24px;transition:transform .25s cubic-bezier(.2,.8,.2,1)}
      .gira{width:40px;height:40px;background:#fff;animation:g 1.2s linear infinite} @keyframes g{to{transform:rotate(1turn)}}
    </style><header>Un titolo in corsivo</header><main><p>Testo lungo in monospazio, abbastanza da pesare nel conto delle famiglie e dei colori del testo.</p><a class="cta" href="#">Prova</a><div class="gira"></div></main>`);
    const sorgente = readFileSync(fileURLToPath(new URL('./pagina/valori.js', import.meta.url)), 'utf8');
    const v = await p.evaluate(`(${sorgente.replace(/^\s*\/\/.*$/gm, '').trim()})()`);
    const fondo = v.colori.fondo.map(x => x.valore);
    assert.equal(fondo[0], '#0b1d2a'); assert.ok(fondo.includes('#e9dcc3'), 'la testata');
    const crema = v.colori.fondo.find(x => x.valore === '#e9dcc3').quota; assert.ok(crema > 0.2 && crema < 0.3, `la testata occupa un quarto: ${crema}`);
    assert.ok(v.colori.testo.some(x => x.valore === '#3a2a1a') && v.colori.testo.some(x => x.valore === '#f0ece4'));
    const generiche = v.caratteri.map(c => c.generica);
    assert.ok(generiche.includes('serif') && generiche.includes('monospace'));
    assert.ok(v.caratteri.find(c => c.generica === 'serif' && c.corsivo === 1), 'il titolo in corsivo');
    assert.deepEqual(v.pulsanti.map(x => [x.fondo, x.pillola]), [['#d2691e', true]]); assert.equal(v.quotaPillole, 1);
    assert.ok(v.movimento.some(m => m.durata_ms === 250 && /cubic-bezier\(0\.2, 0\.8, 0\.2, 1\)/.test(m.curva) && m.tipo === 'transizione'));
    assert.ok(v.movimento.some(m => m.durata_ms === 1200 && m.tipo === 'continua' && m.proprieta.includes('transform')));
    assert.equal(v.misura.larghezza, 1200);
  } finally { await b.close(); }
});

console.log(`${n} controprove della base estetica passate`);
