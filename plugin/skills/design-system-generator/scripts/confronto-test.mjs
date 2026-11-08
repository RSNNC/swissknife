import assert from 'node:assert/strict';
import {confronta} from './confronta-riferimenti.mjs';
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
console.log(`${n} prove del confronto passate`);
