import assert from 'node:assert/strict';
import {mkdtempSync, mkdirSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import {syncBuiltinESMExports} from 'node:module';
import {test} from 'node:test';
import {canonico, controllaPiano, fotografaCaso, identitaCaso} from './controlla-piano.mjs';

const script = join(dirname(fileURLToPath(import.meta.url)), 'controlla-piano.mjs');
const radice = mkdtempSync(join(tmpdir(), 'swissknife-piano-test-'));
let numero = 0;
function esempio() {
  const baseDir = join(radice, String(++numero));
  mkdirSync(baseDir);
  for (const [nome, contenuto] of Object.entries({
    'input.txt': 'sorgente prodotto', 'config.json': '{"zoom":1}',
    'dipendenze.txt': 'runner e lockfile', 'foto.txt': 'prova non vuota',
  })) writeFileSync(join(baseDir, nome), contenuto);
  const contesto = {scena: 'menu', stato: 'aperto', motore: 'chromium',
    viewport: {larghezza: 390, altezza: 844}, modo: 'chiaro', lingua: 'it',
    preferenze: {movimento: 'ridotto'}, dati: {utente: 'ospite'}};
  const identita = (controllo, extra = {}) => ({controllo, contesto: {...structuredClone(contesto), ...extra}});
  // Inventario degli obblighi: non derivato dai risultati del runner.
  const requisiti = [
    {id: 'layout', casi: [identita('overflow'), identita('overflow', {modo: 'scuro'}), identita('overflow', {lingua: 'en'})]},
    {id: 'tastiera', casi: [identita('focus')]},
    {id: 'contratto-condiviso', casi: [identita('focus')]},
  ];
  // Coda del runner, indipendente: il checker deve confrontarla con gli obblighi.
  const casi = [
    {id: 'it-chiaro', requisiti: ['layout'], ...identita('overflow')},
    {id: 'it-scuro', requisiti: ['layout'], ...identita('overflow', {modo: 'scuro'})},
    {id: 'en-chiaro', requisiti: ['layout'], ...identita('overflow', {lingua: 'en'})},
    {id: 'focus', requisiti: ['tastiera', 'contratto-condiviso'], ...identita('focus')},
  ].map(c => ({...c, fonti: {input: ['input.txt'], config: ['config.json'], dipendenze: ['dipendenze.txt']}}));
  const piano = {versione: 1, requisiti, casi};
  // Acquisito PRIMA delle prove; qui la fixture rappresenta un runner terminato con successo.
  const risultati = {versione: 1, risultati: casi.map(c => ({...fotografaCaso(c, baseDir), esito: 'passato', prove: ['foto.txt']}))};
  return {baseDir, piano, risultati};
}
const controlla = x => controllaPiano(x.piano, {baseDir: x.baseDir, risultati: x.risultati});
const guasto = (nome, muta, messaggio) => test(nome, () => {
  const x = esempio();
  muta(x);
  assert.throws(() => controlla(x), messaggio);
});

test('piano integro: modi, lingue e controlli distinti, caso condiviso fra requisiti', () => {
  const x = esempio();
  assert.deepEqual(controlla(x), {esito: 'verifica-passata', requisiti: 3, casi: 4, passati: 4});
  assert.deepEqual(controllaPiano(x.piano, {baseDir: x.baseDir}),
    {esito: 'piano-coerente', requisiti: 3, casi: 4, verifica: 'non-eseguita'});
});
test('ordine delle chiavi JSON irrilevante, ordine delle liste fonti irrilevante', () => {
  const x = esempio(), c = x.piano.casi[0];
  const inverti = o => Object.fromEntries(Object.entries(o).reverse());
  c.contesto = inverti(c.contesto);
  c.contesto.viewport = inverti(c.contesto.viewport);
  assert.equal(identitaCaso(c), x.risultati.risultati[0].identita);
  c.fonti.input.push('dipendenze.txt');
  const prima = fotografaCaso(c, x.baseDir);
  c.fonti.input.reverse();
  assert.deepEqual(fotografaCaso(c, x.baseDir), prima);
  assert.equal(canonico({b: 1, a: {d: 2, c: 3}}), canonico({a: {c: 3, d: 2}, b: 1}));
});
test('viewport, motore, stato, preferenze e dati incidono sull’identità', () => {
  const x = esempio(), c = x.piano.casi[0], originale = identitaCaso(c);
  for (const extra of [
    {viewport: {larghezza: 391, altezza: 844}}, {motore: 'webkit'}, {stato: 'chiuso'},
    {preferenze: {movimento: 'completo'}}, {dati: {utente: 'autenticato'}},
  ]) assert.notEqual(identitaCaso({...c, contesto: {...c.contesto, ...extra}}), originale);
});
test('fonti non applicabili vuote ammesse, con categorie esplicite', () => {
  const x = esempio();
  for (const c of x.piano.casi) { c.fonti.config = []; c.fonti.dipendenze = []; }
  assert.equal(controllaPiano(x.piano, {baseDir: x.baseDir}).esito, 'piano-coerente');
});
test('fonte vuota valida: una modifica successiva invalida il risultato', () => {
  const x = esempio();
  writeFileSync(join(x.baseDir, 'input.txt'), '');
  x.risultati.risultati = x.piano.casi.map(c => ({...fotografaCaso(c, x.baseDir), esito: 'passato', prove: ['foto.txt']}));
  assert.equal(controlla(x).esito, 'verifica-passata');
  writeFileSync(join(x.baseDir, 'input.txt'), 'nuovo contenuto');
  assert.throws(() => controlla(x), /Fonti cambiate/);
});
test('1004 casi: fonti condivise lette una volta per invocazione; prove senza letture', () => {
  const x = esempio(), letture = [];
  for (let i = 0; i < 1000; i++) {
    const c = structuredClone(x.piano.casi[0]);
    c.id = `caso-sintetico-${i}`;
    c.contesto.scena = `scena-${i}`;
    x.piano.requisiti[0].casi.push({controllo: c.controllo, contesto: structuredClone(c.contesto)});
    x.piano.casi.push(c);
    x.risultati.risultati.push({...fotografaCaso(c, x.baseDir), esito: 'passato', prove: ['foto.txt']});
  }
  const originale = fs.readFileSync;
  fs.readFileSync = (...args) => { letture.push(args[0]); return originale(...args); };
  syncBuiltinESMExports();
  try {
    assert.equal(controlla(x).esito, 'verifica-passata');
    assert.deepEqual(letture.sort(), ['input.txt', 'config.json', 'dipendenze.txt'].map(p => join(x.baseDir, p)).sort());
    letture.length = 0;
    assert.equal(controlla(x).esito, 'verifica-passata');
    assert.equal(letture.length, 3);
    letture.length = 0;
    fotografaCaso(x.piano.casi[0], x.baseDir);
    fotografaCaso(x.piano.casi[0], x.baseDir);
    assert.equal(letture.length, 6);
  } finally {
    fs.readFileSync = originale;
    syncBuiltinESMExports();
  }
});
guasto('duplicato con ID diverso intercettato', x => x.piano.casi.push({...structuredClone(x.piano.casi[0]), id: 'alias'}), /Caso\+controllo duplicato/);
guasto('combinazione obbligatoria mancante intercettata', x => x.piano.casi.splice(1, 1), /Caso obbligatorio assente/);
guasto('requisito senza alcun caso conforme intercettato', x => { x.piano.casi[3].requisiti = ['tastiera']; }, /Caso obbligatorio assente/);
guasto('caso dichiarato sotto requisito sbagliato rifiutato', x => { x.piano.casi[0].requisiti = ['tastiera']; }, /non conforme/);
guasto('requisito inesistente rifiutato', x => { x.piano.casi[0].requisiti = ['inesistente']; }, /non conforme/);
guasto('risultato mancante rifiutato', x => x.risultati.risultati.pop(), /Risultato mancante/);
guasto('risultato di caso non corrente rifiutato', x => { x.risultati.risultati[0].caso = 'vecchio'; }, /senza caso corrente/);
guasto('risultato duplicato rifiutato', x => x.risultati.risultati.push(structuredClone(x.risultati.risultati[0])), /Risultato duplicato/);
guasto('risultato di identità precedente rifiutato', x => { x.risultati.risultati[0].identita = 'precedente'; }, /Identità cambiata/);
for (const nome of ['input.txt', 'config.json', 'dipendenze.txt']) {
  guasto(`fonte mutata ${nome} invalida il risultato`, x => writeFileSync(join(x.baseDir, nome), 'mutato'), /Fonti cambiate/);
}
guasto('elenco delle dipendenze cambiato invalida il risultato', x => x.piano.casi[0].fonti.dipendenze.push('config.json'), /Fonti cambiate/);
guasto('impronte mancanti rifiutate', x => { delete x.risultati.risultati[0].impronte.input; }, /impronte mancanti/);
for (const esito of ['fallito', 'bloccato', 'non-osservato', '', true, 0, null]) {
  guasto(`esito ${JSON.stringify(esito)} non diventa passato`, x => { x.risultati.risultati[0].esito = esito; }, /non passato/);
}
guasto('prove mancanti rifiutate', x => { x.risultati.risultati[0].prove = []; }, /prove/);
guasto('file di prova inesistente rifiutato', x => { x.risultati.risultati[0].prove = ['assente.png']; }, /ENOENT/);
guasto('file di prova vuoto rifiutato', x => writeFileSync(join(x.baseDir, 'foto.txt'), ''), /File vuoto/);
guasto('directory come prova rifiutata', x => { x.risultati.risultati[0].prove = ['.']; }, /File richiesto/);
for (const [nome, muta] of [
  ['piano nullo', x => { x.piano = null; }],
  ['nessun requisito', x => { x.piano.requisiti = []; }],
  ['nessun caso', x => { x.piano.casi = []; }],
  ['nessun risultato', x => { x.risultati.risultati = []; }],
  ['risultati nulli', x => { x.risultati = null; }],
  ['requisito senza attese', x => { x.piano.requisiti[0].casi = []; }],
  ['id numerico', x => { x.piano.casi[0].id = 0; }],
  ['id vuoto', x => { x.piano.casi[0].id = ' '; }],
  ['id duplicato', x => { x.piano.casi[1].id = x.piano.casi[0].id; }],
  ['requisito duplicato', x => x.piano.requisiti.push(structuredClone(x.piano.requisiti[0]))],
  ['attesa duplicata', x => x.piano.requisiti[0].casi.push(structuredClone(x.piano.requisiti[0].casi[0]))],
  ['riferimenti vuoti', x => { x.piano.casi[0].requisiti = []; }],
  ['riferimento numerico', x => { x.piano.casi[0].requisiti = [0]; }],
  ['riferimento ripetuto', x => { x.piano.casi[0].requisiti = ['layout', 'layout']; }],
  ['viewport nullo', x => { x.piano.casi[0].contesto.viewport = null; }],
  ['viewport stringa', x => { x.piano.casi[0].contesto.viewport.larghezza = '390'; }],
  ['viewport zero', x => { x.piano.casi[0].contesto.viewport.altezza = 0; }],
  ['viewport frazionario', x => { x.piano.casi[0].contesto.viewport.larghezza = 390.5; }],
  ['preferenze assenti', x => { delete x.piano.casi[0].contesto.preferenze; }],
  ['preferenze booleane', x => { x.piano.casi[0].contesto.preferenze = false; }],
  ['dati array', x => { x.piano.casi[0].contesto.dati = []; }],
  ['lingua vuota', x => { x.piano.casi[0].contesto.lingua = ''; }],
  ['campo JSON indefinito', x => { x.piano.casi[0].contesto.dati.utente = undefined; }],
  ['numero JSON non finito', x => { x.piano.casi[0].contesto.dati.n = NaN; }],
  ['fonti tutte vuote', x => { x.piano.casi[0].fonti = {input: [], config: [], dipendenze: []}; }],
  ['categoria fonti assente', x => { delete x.piano.casi[0].fonti.config; }],
  ['fonti tipo errato', x => { x.piano.casi[0].fonti.input = 'input.txt'; }],
  ['fonte duplicata con alias', x => x.piano.casi[0].fonti.input.push('./input.txt')],
]) guasto(`malformato: ${nome}`, muta);

test('CLI reale: piano e risultati separati, percorsi dal piano, mutazione e JSON invalido', () => {
  const x = esempio(), pianoPath = join(x.baseDir, 'piano.json');
  const cartellaRisultati = join(x.baseDir, 'log');
  mkdirSync(cartellaRisultati);
  const risultatiPath = join(cartellaRisultati, 'risultati.json');
  writeFileSync(pianoPath, JSON.stringify(x.piano));
  writeFileSync(risultatiPath, JSON.stringify(x.risultati));
  const cli = (...args) => spawnSync(process.execPath, [script, ...args], {cwd: radice, encoding: 'utf8'});
  let r = cli(pianoPath);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(JSON.parse(r.stdout).verifica, 'non-eseguita');
  r = cli(pianoPath, '--risultati', risultatiPath);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(JSON.parse(r.stdout).passati, 4);
  writeFileSync(join(x.baseDir, 'input.txt'), 'mutazione dopo il run');
  r = cli(pianoPath, '--risultati', risultatiPath);
  assert.equal(r.status, 1);
  assert.equal(JSON.parse(r.stderr).esito, 'non-valido');
  writeFileSync(pianoPath, '{');
  assert.equal(cli(pianoPath).status, 1);
  assert.equal(cli().status, 1);
  assert.equal(cli(pianoPath, '--sconosciuto').status, 1);
  assert.equal(readFileSync(risultatiPath, 'utf8'), JSON.stringify(x.risultati));
});
test('importazione senza output, scritture o avvio CLI', () => {
  const prima = readdirSync(radice);
  const r = spawnSync(process.execPath, ['--input-type=module', '-e',
    `await import(${JSON.stringify(new URL('./controlla-piano.mjs', import.meta.url).href)})`],
  {cwd: radice, encoding: 'utf8'});
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout, '');
  assert.equal(r.stderr, '');
  assert.deepEqual(readdirSync(radice), prima);
});
console.log(`Fixture conservate per ispezione: ${radice}`);
