// Prove della coda senza browser: ordine per priorità, cartella nuova per corsa, esiti e FATTO, ripresa, --entro,
// stima dalle corse precedenti, rifiuto di una corsa esistente, stop quando finisce la sessione proprietaria.
import assert from 'node:assert/strict';
import {spawn, spawnSync} from 'node:child_process';
import {existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {lavoriDa, stima, discendenti} from './coda.mjs';

let n = 0;
const prova = async (nome, fn) => { await fn(); console.log(`ok ${++n} ${nome}`); };
const script = join(dirname(fileURLToPath(import.meta.url)), 'coda.mjs');
const dir = mkdtempSync(join(tmpdir(), 'swissknife-coda-'));
process.env.SWISSKNIFE_REGISTRO_POSTI = join(dir, 'registro');
process.env.SWISSKNIFE_PSI_CPU = '100';
process.env.SWISSKNIFE_PSI_MEMORIA = '100'; // i casi temporizzati della coda isolano il carico esterno; posti-test verifica il PSI
const nodo = codice => [process.execPath, '-e', codice];
const scrivi = (nome, lavori) => { writeFileSync(join(dir, nome), JSON.stringify({versione: 1, lavori})); return join(dir, nome); };
const corri = (...a) => spawnSync(process.execPath, [script, ...a], {encoding: 'utf8', cwd: dir, env: {...process.env, PASSO_PROPRIETARIO: ''}});
const esito = (corsa, id) => JSON.parse(readFileSync(join(dir, 'metodo-corse', corsa, `${id}.esito.json`), 'utf8'));

await prova('lavori: priorità poi ordine del file; id e comando validati', () => {
  assert.deepEqual(lavoriDa([{id: 'b', comando: ['x'], priorita: 2}, {id: 'a', comando: ['x'], priorita: 1}, {id: 'c', comando: ['x'], priorita: 1}]).map(l => l.id), ['a', 'c', 'b']);
  assert.throws(() => lavoriDa([{id: 'a b', comando: ['x']}]), /id obbligatorio/);
  assert.throws(() => lavoriDa([{id: 'a', comando: 'node x'}]), /elenco di stringhe/);
  assert.throws(() => lavoriDa([{id: 'a', comando: ['x']}, {id: 'a', comando: ['x']}]), /duplicato/);
  assert.throws(() => lavoriDa({lavori: []}), /Servono lavori/);
});
await prova('stima: mediana delle corse precedenti simulando le corsie parallele', () => {
  const l = [{id: 'a'}, {id: 'b'}, {id: 'c'}, {id: 'd'}];
  assert.equal(stima(l, {a: 10, b: 10, c: 10, d: 10}, 2).secondi, 20);
  assert.equal(stima(l, {a: 30}, 1).secondi, 120);
  assert.equal(stima(l, {}, 2), null);
});
await prova('discendenti: il comando e i processi che lancia, anche in un altro gruppo', async () => {
  const p = spawn(process.execPath, ['-e', "require('child_process').spawn(process.execPath, ['-e', 'setTimeout(()=>{}, 3000)'], {detached: true, stdio: 'ignore'}); setTimeout(()=>{}, 3000)"], {stdio: 'ignore'});
  await new Promise(r => setTimeout(r, 700));
  const d = discendenti([p.pid]); p.kill();
  assert.ok(d.size >= 2, `trovati ${d.size}`); assert.ok(new Set([...d.values()].map(i => i.pgid)).size >= 2);
});
await prova('corsa completa: log ed esiti per lavoro, riepilogo, FATTO, uscita 1 se un lavoro non dà 0', () => {
  const f = scrivi('lavori.json', [{id: 'ok', comando: nodo("console.log('ciao')"), priorita: 1}, {id: 'difetti', comando: nodo('process.exit(1)'), priorita: 2}, {id: 'manca', comando: ['/non/esiste/programma']}]);
  const r = corri(f, '--corsa=prima', '--massimo=2');
  assert.equal(r.status, 1, r.stdout + r.stderr); assert.match(r.stdout, /PIANO prima: 3 lavori/); assert.match(r.stdout, /stima non disponibile/);
  assert.match(r.stdout, /ordine per priorità: 0: senza motore · 1: senza motore · 2: senza motore/);
  assert.equal(readFileSync(join(dir, 'metodo-corse/prima/ok.log'), 'utf8').trim(), 'ciao');
  assert.equal(esito('prima', 'ok').codice, 0); assert.equal(esito('prima', 'difetti').codice, 1); assert.notEqual(esito('prima', 'manca').codice, 0);
  assert.ok(existsSync(join(dir, 'metodo-corse/prima/FATTO')));
  const rie = JSON.parse(readFileSync(join(dir, 'metodo-corse/prima/riepilogo.json'), 'utf8')); assert.equal(rie.completa, true); assert.equal(rie.codici_diversi_da_zero.length, 2);
});
await prova('una corsa esistente non si sovrascrive; --riprendi senza --corsa è un errore', () => {
  const f = join(dir, 'lavori.json');
  assert.equal(corri(f, '--corsa=prima').status, 2); assert.equal(corri(f, '--riprendi').status, 2); assert.equal(corri().status, 2);
});
await prova('--piano: stima dai tempi delle corse precedenti, nessuna esecuzione', () => {
  const r = corri(join(dir, 'lavori.json'), '--corsa=seconda', '--piano');
  assert.equal(r.status, 0); assert.match(r.stdout, /stima \d+ s dai tempi di 3\/3 lavori/); assert.equal(existsSync(join(dir, 'metodo-corse/seconda')), false);
});
await prova('--entro: smette di ammettere, aspetta i lavori in corso, esce con 3; --riprendi completa senza rifare', () => {
  const lenti = Array.from({length: 4}, (_, i) => ({id: `l${i}`, comando: nodo('setTimeout(()=>{}, 2500)')}));
  const f = scrivi('lenti.json', lenti);
  const r = corri(f, '--corsa=pezzi', '--massimo=1', '--entro=0.02');
  assert.equal(r.status, 3, r.stdout); assert.match(r.stdout, /ENTRO/); assert.match(r.stdout, /INCOMPLETA/);
  const primi = readdirSync(join(dir, 'metodo-corse/pezzi')).filter(x => x.endsWith('.esito.json')).length;
  assert.ok(primi >= 1 && primi < 4, `fatti ${primi}`); assert.equal(existsSync(join(dir, 'metodo-corse/pezzi/FATTO')), false);
  const r2 = corri(f, '--corsa=pezzi', '--riprendi', '--massimo=4');
  assert.equal(r2.status, 0, r2.stdout); assert.match(r2.stdout, new RegExp(`${4 - primi} lavori \\(${primi} già fatti\\)`)); assert.ok(existsSync(join(dir, 'metodo-corse/pezzi/FATTO')));
});
await prova('finita la sessione proprietaria, i lavori si fermano e restano da riprendere', async () => {
  const padrone = spawn('sleep', ['2'], {stdio: 'ignore'});
  const segno = `orfano${process.pid}${Date.now()}`; // generato qui: la riga di comando di chi lancia la prova non lo contiene
  const f = scrivi('orfani.json', [{id: 'lungo', comando: nodo(`setTimeout(()=>{}, 60000) // ${segno}`)}]);
  const r = await new Promise(res => { const p = spawn(process.execPath, [script, f, '--corsa=orfana'], {cwd: dir, env: {...process.env, PASSO_PROPRIETARIO: String(padrone.pid)}}); let o = ''; p.stdout.on('data', d => { o += d; }); p.on('close', c => res({status: c, stdout: o})); });
  assert.equal(r.status, 3, r.stdout); assert.match(r.stdout, /STOP: la sessione che ha lanciato la coda/);
  assert.equal(esito('orfana', 'lungo').interrotto, true);
  const ps = spawnSync('ps', ['-eo', 'args='], {encoding: 'utf8'}).stdout; assert.equal(ps.includes(segno), false);
});
await prova('senza lavori in corso la pressione non ferma la coda: parte un lavoro solo, con un avviso', () => {
  const f = scrivi('pressione.json', [{id: 'p1', comando: nodo('')}, {id: 'p2', comando: nodo('')}]);
  // La coda reagisce se superano la soglia sia la media di 10 s sia quella di 60 s. Su una macchina scarica possono essere
  // zero alla partenza e salire dopo (CI del 22/12/2026): il caso vale solo se c'è pressione prima e dopo la corsa.
  const premuta = () => { const m = /some avg10=([\d.]+) avg60=([\d.]+)/.exec(readFileSync('/proc/pressure/cpu', 'utf8')); return +m[1] > 0 && +m[2] > 0; };
  const prima = premuta();
  // una soglia minima: qualunque pressione sulla macchina respinge, come una macchina carica per lavoro che il registro non vede
  const r = spawnSync(process.execPath, [script, f, '--corsa=pressione'], {encoding: 'utf8', cwd: dir,
    env: {...process.env, PASSO_PROPRIETARIO: '', SWISSKNIFE_PSI_CPU: '0.000001', SWISSKNIFE_PSI_MEMORIA: '0.000001'}});
  assert.equal(r.status, 0, r.stdout + r.stderr);
  if (!prima || !premuta()) { console.log('  (macchina senza pressione: l\'avviso non si può provare qui)'); return; }
  assert.match(r.stdout, /ATTENZIONE: pressione .* Avvio comunque un lavoro solo per non restare fermi/);
  assert.equal(esito('pressione', 'p1').codice, 0); assert.equal(esito('pressione', 'p2').codice, 0);
});
console.log(`${n} prove della coda passate`);
