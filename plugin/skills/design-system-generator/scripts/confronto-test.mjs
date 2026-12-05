import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {confronta, controllaOsservazioni} from './confronta-riferimenti.mjs';
let n = 0;
const prova = (nome, fn) => { fn(); console.log(`ok ${++n} ${nome}`); };
const obs = (caratteristica, valore, extra = {}) => ({caratteristica, ambito: 'apertura desktop', stato: 'presente', valore, evidenze: ['sequenza.json'], ...extra});
const input = {riferimenti: [
  {id: 'A', categoria: 'navigazione', osservazioni: [obs('comune', {asse: 'x', origine: 0}), obs('durata', 120), obs('unica', 'maschera'), obs('incerta', 'reveal')]},
  {id: 'B', categoria: 'navigazione', osservazioni: [obs('comune', {origine: 0, asse: 'x'}), obs('durata', 120), obs('unica', null, {stato: 'assente'}), obs('incerta', null, {stato: 'non_osservato', motivo: 'Bloccato'})]},
  {id: 'C', categoria: 'interazione', osservazioni: [obs('comune', {asse: 'x', origine: 0}), obs('durata', 450), obs('unica', null, {stato: 'assente'})]},
]};
const r = confronta(input), trova = nome => r.confronti.find(x => x.caratteristica === nome);
prova('intersezione esatta, indipendente dall’ordine delle chiavi', () => assert.deepEqual(r.comuni_identiche.map(x => x.caratteristica), ['comune']));
prova('meccanismo comune conserva tutte le varianti senza mediana', () => { const d = trova('durata'); assert.equal(d.meccanismo_comune, true); assert.equal(d.comune_identica, false); assert.deepEqual(d.varianti.map(v => v.valore), [120, 450]); });
prova('peculiarità singola non scartata e assenze verificate conservate', () => { assert.equal(r.peculiarita.find(x => x.caratteristica === 'unica').valore, 'maschera'); assert.deepEqual(trova('unica').assenti, ['B', 'C']); });
prova('non osservato e riga mancante non diventano assenze o identità', () => { const x = trova('incerta'); assert.equal(x.comune_identica, false); assert.equal(x.osservati, 1); assert.equal(x.non_osservati.length, 2); assert.equal(x.varianti[0].copertura_completa, false); });
prova('metadati, prove e osservazioni originali conservati', () => assert.deepEqual(r.riferimenti, input.riferimenti));
prova('un solo sito non prova una comunanza fra siti', () => assert.equal(confronta({riferimenti: [input.riferimenti[0]]}).comuni_identiche.length, 0));
prova('nessuna equivalenza approssimata fra numeri o tipi', () => { const x = structuredClone(input); x.riferimenti[2].osservazioni[0].valore.origine = '0'; assert.equal(confronta(x).comuni_identiche.length, 0); });
prova('campioni vuoti e identificatori duplicati rifiutati', () => { assert.throws(() => confronta({riferimenti: []})); assert.throws(() => confronta({riferimenti: [input.riferimenti[0], input.riferimenti[0]]})); });
prova('assenza senza evidenza non conta come osservata', () => { const x = structuredClone(input); x.riferimenti[1].osservazioni[2].evidenze = []; assert.throws(() => confronta(x), /evidenze/); });
prova('valori ignoti e righe duplicate richiedono correzione', () => { const x = structuredClone(input); x.riferimenti[0].osservazioni[0].valore = null; assert.throws(() => confronta(x), /ignoto/); x.riferimenti[0].osservazioni = [obs('x', 1), obs('x', 2)]; assert.throws(() => confronta(x), /duplicata/); });
prova('parametri ignoti annidati non diventano caratteristiche identiche', () => { const x = structuredClone(input); x.riferimenti[0].osservazioni[0].valore = {durata: 100, curva: null}; assert.throws(() => confronta(x), /ignoto/); });
prova('il controllo del worker elenca tutti gli errori insieme, con il posto', () => {
  const x = structuredClone(input); x.riferimenti[0].osservazioni[0].valore = {durata: 100, curva: null}; x.riferimenti[1].osservazioni[2].evidenze = [];
  const {errori} = controllaOsservazioni(x);
  assert.equal(errori.length, 2); assert.match(errori[0], /^A · «comune» \(apertura desktop\).*curva senza valore.*non_misurati/); assert.match(errori[1], /^B · «unica».*evidenze/);
});
prova('i parametri non misurati stanno in non_misurati, la prosa in descrizione', () => {
  const ok = {id: 'A', osservazioni: [obs('apertura', {durata_ms: 320}, {non_misurati: ['curva'], descrizione: 'il pannello sale dal basso e la lista entra dopo, una riga alla volta'})]};
  assert.deepEqual(controllaOsservazioni(ok), {errori: [], avvisi: []});
  const doppio = structuredClone(ok); doppio.osservazioni[0].valore.curva = 'ease-out'; assert.match(controllaOsservazioni(doppio).errori[0], /curva sia misurato sia in «non_misurati»/);
  const rotto = structuredClone(ok); rotto.osservazioni[0].non_misurati = 'curva'; assert.match(controllaOsservazioni(rotto).errori[0], /elenco di nomi/);
});
prova('assenze travestite da valore e prosa nel valore: avvisi', () => {
  const x = {id: 'A', osservazioni: [obs('suono', 'nessuno'), obs('video', false), obs('menu', {tipo: 'il menu si apre dal lato e copre metà della pagina con un velo scuro'})]};
  const {errori, avvisi} = controllaOsservazioni(x);
  assert.equal(errori.length, 0); assert.equal(avvisi.length, 3); assert.match(avvisi[0], /sembra un'assenza/); assert.match(avvisi[2], /prosa nel valore/);
});
prova('formati ammessi: elenco, riferimento singolo, oggetto con riferimenti', () => {
  for (const f of [input.riferimenti, input.riferimenti[0], input]) assert.equal(controllaOsservazioni(f).errori.length, 0);
  assert.match(controllaOsservazioni({}).errori[0], /non vuoti/);
});
prova('riga di comando --controlla: 2 con errori, 1 con avvisi, 0 pulito', () => {
  const dir = mkdtempSync(join(tmpdir(), 'swissknife-osservazioni-')), script = join(dirname(fileURLToPath(import.meta.url)), 'confronta-riferimenti.mjs');
  const corri = (...a) => spawnSync(process.execPath, [script, ...a], {encoding: 'utf8'});
  const scrivi = (nome, v) => { writeFileSync(join(dir, nome), JSON.stringify(v)); return join(dir, nome); };
  assert.equal(corri('--controlla', scrivi('ok.json', input.riferimenti[0])).status, 0);
  assert.equal(corri('--controlla', scrivi('avviso.json', {id: 'A', osservazioni: [obs('suono', 'none')]})).status, 1);
  const k = corri('--controlla', scrivi('ko.json', {id: 'A', osservazioni: [obs('x', null)]})); assert.equal(k.status, 2); assert.match(k.stdout, /ERRORE .*non_misurati/);
  assert.equal(corri('--controlla').status, 2);
});
console.log(`${n} prove del confronto passate`);
