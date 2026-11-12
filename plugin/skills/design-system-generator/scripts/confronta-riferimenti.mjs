// Confronto senza perdita delle osservazioni. Non misura efficacia né motivi dei premi.
// Uso: node confronta-riferimenti.mjs ricerca.json [confronto.json]
//      node confronta-riferimenti.mjs --controlla osservazioni.json...   (il worker, prima di consegnare: tutti gli errori
//      e gli avvisi del formato, senza confrontare; uscita 2 con errori, 1 con soli avvisi, 0 pulito)
import {readFileSync, writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';

const canonico = v => JSON.stringify(v === null || typeof v !== 'object' ? v :
  Array.isArray(v) ? v.map(x => JSON.parse(canonico(x))) :
    Object.fromEntries(Object.keys(v).sort().map(k => [k, JSON.parse(canonico(v[k]))])));
const chiave = o => JSON.stringify([o.caratteristica, o.ambito]);
const testo = x => typeof x === 'string' && x.trim().length > 0;
// Un valore che dice «non c'è» è un'assenza travestita; un valore lungo in parole è prosa, che rende impossibile
// l'uguaglianza esatta: i parametri misurati o le categorie stanno in «valore», la prosa in «descrizione».
const ASSENZA = /^\s*(?:nessun[oa]?|niente|assente|non presente|non c'è|none|no|n\/?a|absent|not present|null)\s*[.!]?\s*$/i;
const PAROLE_MAX = 8;
const prosa = v => typeof v === 'string' && v.trim().split(/\s+/).length > PAROLE_MAX;
const ignoti = (v, via = []) => v === null || (typeof v === 'number' && !Number.isFinite(v)) ? [via.join('.') || 'valore'] :
  v && typeof v === 'object' ? Object.entries(v).flatMap(([k, x]) => ignoti(x, [...via, k])) : [];

// Le schede in uno dei formati ammessi: {riferimenti: [...]}, un riferimento solo {id, osservazioni}, un elenco
export const schede = input => Array.isArray(input) ? input : Array.isArray(input?.riferimenti) ? input.riferimenti :
  input && typeof input === 'object' && Array.isArray(input.osservazioni) ? [input] : null;

// Tutti i problemi del formato insieme, con il posto: il worker li corregge in un giro solo
export function controllaOsservazioni(input) {
  const errori = [], avvisi = [], riferimenti = schede(input);
  if (!riferimenti || !riferimenti.length) return {errori: ['Servono riferimenti non vuoti'], avvisi};
  const ids = new Set();
  for (const [i, sito] of riferimenti.entries()) {
    const nome = testo(sito?.id) ? sito.id : `riferimento #${i + 1}`;
    if (!testo(sito?.id) || ids.has(sito.id)) errori.push(`${nome}: ID del riferimento mancante o duplicato`);
    else ids.add(sito.id);
    if (!Array.isArray(sito?.osservazioni)) { errori.push(`${nome}: manca osservazioni`); continue; }
    const viste = new Set();
    for (const [j, o] of sito.osservazioni.entries()) {
      const dove = `${nome} · ${testo(o?.caratteristica) ? `«${o.caratteristica}»` : `osservazione #${j + 1}`}${testo(o?.ambito) ? ` (${o.ambito})` : ''}`;
      if (!testo(o?.caratteristica) || !testo(o?.ambito)) { errori.push(`${dove}: caratteristica e ambito obbligatori`); continue; }
      const k = chiave(o);
      if (viste.has(k)) errori.push(`${dove}: osservazione duplicata; distinguere gli ambiti`);
      viste.add(k);
      if (!['presente', 'assente', 'non_osservato'].includes(o.stato)) { errori.push(`${dove}: stato non valido (presente, assente, non_osservato)`); continue; }
      if (o.stato !== 'non_osservato' && (!Array.isArray(o.evidenze) || !o.evidenze.length || !o.evidenze.every(testo)))
        errori.push(`${dove}: presente/assente richiede evidenze`);
      if (o.stato === 'non_osservato' && !testo(o.motivo)) errori.push(`${dove}: spiegare la lacuna in «motivo»`);
      if (Object.hasOwn(o, 'non_misurati') && (!Array.isArray(o.non_misurati) || !o.non_misurati.every(testo)))
        errori.push(`${dove}: «non_misurati» è un elenco di nomi di parametri`);
      if (Object.hasOwn(o, 'descrizione') && typeof o.descrizione !== 'string') errori.push(`${dove}: «descrizione» è testo`);
      if (o.stato !== 'presente') continue;
      if (!Object.hasOwn(o, 'valore')) { errori.push(`${dove}: valore osservato obbligatorio, ignoto non equivale a identico`); continue; }
      const buchi = ignoti(o.valore);
      if (buchi.length) errori.push(`${dove}: valore osservato obbligatorio, ignoto non equivale a identico: ${buchi.join(', ')} senza valore. Togli il parametro dal valore e scrivilo in «non_misurati»`);
      const doppi = Array.isArray(o.non_misurati) && o.valore && typeof o.valore === 'object' && !Array.isArray(o.valore) ? o.non_misurati.filter(p => Object.hasOwn(o.valore, p) && o.valore[p] !== null) : [];
      if (doppi.length) errori.push(`${dove}: ${doppi.join(', ')} sia misurato sia in «non_misurati»`);
      const foglie = o.valore && typeof o.valore === 'object' ? Object.values(o.valore).flat(Infinity) : [o.valore];
      if (o.valore === false || (typeof o.valore === 'string' && ASSENZA.test(o.valore)))
        avvisi.push(`${dove}: il valore «${o.valore}» sembra un'assenza: usa stato «assente» con la sua evidenza`);
      if (foglie.some(prosa)) avvisi.push(`${dove}: prosa nel valore (più di ${PAROLE_MAX} parole): in «valore» solo parametri misurati o categorie, la descrizione in «descrizione»`);
    }
  }
  return {errori, avvisi};
}

export function confronta(input) {
  const {errori} = controllaOsservazioni(input);
  if (errori.length) throw new Error(errori.join('\n'));
  const riferimenti = schede(input), righe = new Map(), ids = new Set();
  for (const sito of riferimenti) {
    ids.add(sito.id);
    for (const o of sito.osservazioni) {
      const k = chiave(o);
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
    const args = process.argv.slice(2);
    if (args[0] === '--controlla') {
      const file = args.slice(1);
      if (!file.length) throw new Error('Uso: node confronta-riferimenti.mjs --controlla osservazioni.json...');
      let errori = 0, avvisi = 0;
      for (const f of file) {
        const r = controllaOsservazioni(JSON.parse(readFileSync(f, 'utf8')));
        for (const e of r.errori) console.log(`ERRORE ${f}: ${e}`);
        for (const a of r.avvisi) console.log(`AVVISO ${f}: ${a}`);
        errori += r.errori.length; avvisi += r.avvisi.length;
      }
      console.log(errori ? `${errori} errori, ${avvisi} avvisi: correggi prima di consegnare` : avvisi ? `Nessun errore; ${avvisi} avvisi da guardare` : 'Formato pulito');
      process.exitCode = errori ? 2 : avvisi ? 1 : 0;
    } else {
      const [input, output] = args;
      if (!input) throw new Error('Uso: node confronta-riferimenti.mjs ricerca.json [confronto.json]');
      const risultato = JSON.stringify(confronta(JSON.parse(readFileSync(input, 'utf8'))), null, 2) + '\n';
      if (output) writeFileSync(output, risultato); else process.stdout.write(risultato);
    }
  } catch (e) { console.error(e.message); process.exitCode = 2; }
}
