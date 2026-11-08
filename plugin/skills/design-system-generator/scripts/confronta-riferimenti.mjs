// Confronto senza perdita delle osservazioni. Non misura efficacia né motivi dei premi.
// Uso: node confronta-riferimenti.mjs ricerca.json [confronto.json]
import {readFileSync, writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';

const canonico = v => JSON.stringify(v === null || typeof v !== 'object' ? v :
  Array.isArray(v) ? v.map(x => JSON.parse(canonico(x))) :
    Object.fromEntries(Object.keys(v).sort().map(k => [k, JSON.parse(canonico(v[k]))])));
const chiave = o => JSON.stringify([o.caratteristica, o.ambito]);
const testo = x => typeof x === 'string' && x.trim().length > 0;
const noto = v => v !== null && (typeof v === 'number' ? Number.isFinite(v) :
  typeof v === 'string' || typeof v === 'boolean' || (typeof v === 'object' && Object.values(v).every(noto)));

export function confronta(input) {
  const riferimenti = input.riferimenti;
  if (!Array.isArray(riferimenti) || !riferimenti.length) throw new Error('Servono riferimenti non vuoti');
  const ids = new Set(), righe = new Map();
  for (const sito of riferimenti) {
    if (!testo(sito.id) || ids.has(sito.id)) throw new Error('ID del riferimento mancante o duplicato');
    ids.add(sito.id);
    if (!Array.isArray(sito.osservazioni)) throw new Error(`${sito.id}: manca osservazioni`);
    const viste = new Set();
    for (const o of sito.osservazioni) {
      if (!testo(o.caratteristica) || !testo(o.ambito)) throw new Error(`${sito.id}: caratteristica e ambito obbligatori`);
      const k = chiave(o);
      if (viste.has(k)) throw new Error(`${sito.id}: osservazione duplicata; distinguere gli ambiti`);
      viste.add(k);
      if (!['presente', 'assente', 'non_osservato'].includes(o.stato)) throw new Error(`${sito.id}: stato non valido`);
      if (o.stato !== 'non_osservato' && (!Array.isArray(o.evidenze) || !o.evidenze.length || !o.evidenze.every(testo)))
        throw new Error(`${sito.id}: presente/assente richiede evidenze`);
      if (o.stato === 'presente' && (!Object.hasOwn(o, 'valore') || !noto(o.valore)))
        throw new Error(`${sito.id}: valore osservato obbligatorio, ignoto non equivale a identico`);
      if (o.stato === 'non_osservato' && !testo(o.motivo)) throw new Error(`${sito.id}: spiegare la lacuna`);
      if (!righe.has(k)) righe.set(k, {caratteristica: o.caratteristica, ambito: o.ambito, perSito: new Map()});
      righe.get(k).perSito.set(sito.id, o);
    }
  }
  const confronti = [...righe.values()].map(({caratteristica, ambito, perSito}) => {
    const osservazioni = riferimenti.map(sito => ({sito: sito.id, osservazione: perSito.get(sito.id) ||
      {caratteristica, ambito, stato: 'non_osservato', motivo: 'Osservazione mancante'}}));
    const presenti = osservazioni.filter(x => x.osservazione.stato === 'presente');
    const assenti = osservazioni.filter(x => x.osservazione.stato === 'assente').map(x => x.sito);
    const nonOsservati = osservazioni.filter(x => x.osservazione.stato === 'non_osservato').map(x => ({sito: x.sito, motivo: x.osservazione.motivo}));
    const gruppi = new Map();
    for (const {sito, osservazione: o} of presenti) {
      const k = canonico(o.valore);
      if (!gruppi.has(k)) gruppi.set(k, {valore: o.valore, fonti: []});
      gruppi.get(k).fonti.push({sito, evidenze: o.evidenze, osservazione: o});
    }
    const varianti = [...gruppi.values()].map(v => ({...v, siti: v.fonti.map(f => f.sito),
      singolare: v.fonti.length === 1, copertura_completa: !nonOsservati.length}));
    const comune = riferimenti.length > 1 && presenti.length === riferimenti.length;
    return {caratteristica, ambito, campione: riferimenti.length, osservati: presenti.length + assenti.length,
      presenti: presenti.map(x => x.sito), assenti, non_osservati: nonOsservati,
      comune_identica: comune && varianti.length === 1, meccanismo_comune: comune, varianti, osservazioni};
  });
  return {versione: 1, riferimenti, campione: [...ids],
    ambito_confronto: 'Intero campione dichiarato; non è una conclusione universale o condizionata alla categoria',
    contesto_campione: riferimenti.map(s => ({id: s.id, categorie: s.categorie ?? s.categoria ?? null,
      premio: s.premio ?? null, edizione: s.edizione ?? null})), confronti,
    comuni_identiche: confronti.filter(x => x.comune_identica),
    peculiarita: confronti.flatMap(x => x.varianti.filter(v => v.singolare).map(v =>
      ({caratteristica: x.caratteristica, ambito: x.ambito, ...v}))),
    limite: 'Comune riguarda solo il campione dichiarato. Le peculiarità con lacune sono singolari fra le osservazioni disponibili; frequenza e identità non provano efficacia.'};
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const [input, output] = process.argv.slice(2);
    if (!input) throw new Error('Uso: node confronta-riferimenti.mjs ricerca.json [confronto.json]');
    const risultato = JSON.stringify(confronta(JSON.parse(readFileSync(input, 'utf8'))), null, 2) + '\n';
    if (output) writeFileSync(output, risultato); else process.stdout.write(risultato);
  } catch (e) { console.error(e.message); process.exitCode = 2; }
}
