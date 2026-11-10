import {createHash} from 'node:crypto';
import {readFileSync, statSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

// Contratto on-demand: inventari e runner generano le liste; nessun test viene eseguito o saltato qui.
const oggetto = (x, nome) => {
  if (!x || typeof x !== 'object' || Array.isArray(x) || Object.getPrototypeOf(x) !== Object.prototype)
    throw new Error(`${nome}: oggetto richiesto`);
};
const testo = (x, nome) => {
  if (typeof x !== 'string' || !x.trim()) throw new Error(`${nome}: testo non vuoto richiesto`);
};
const lista = (x, nome) => {
  if (!Array.isArray(x) || !x.length) throw new Error(`${nome}: elenco non vuoto richiesto`);
};
export function canonico(x) {
  if (x === null || typeof x === 'string' || typeof x === 'boolean') return JSON.stringify(x);
  if (typeof x === 'number' && Number.isFinite(x)) return JSON.stringify(x);
  if (Array.isArray(x)) return `[${Array.from(x, canonico).join(',')}]`;
  oggetto(x, 'valore JSON');
  return `{${Object.keys(x).sort().map(k => `${JSON.stringify(k)}:${canonico(x[k])}`).join(',')}}`;
}
const hash = x => createHash('sha256').update(x).digest('hex');

export function identitaCaso(caso) {
  oggetto(caso, 'caso');
  testo(caso.controllo, 'controllo');
  const c = caso.contesto;
  oggetto(c, 'contesto');
  for (const campo of ['scena', 'stato', 'motore', 'modo', 'lingua']) testo(c[campo], `contesto.${campo}`);
  oggetto(c.viewport, 'contesto.viewport');
  for (const campo of ['larghezza', 'altezza']) {
    if (!Number.isInteger(c.viewport[campo]) || c.viewport[campo] <= 0)
      throw new Error(`contesto.viewport.${campo}: intero positivo richiesto`);
  }
  for (const campo of ['preferenze', 'dati']) oggetto(c[campo], `contesto.${campo}`);
  return hash(canonico({controllo: caso.controllo, contesto: c}));
}

function improntaFile(percorso, baseDir, cache) {
  testo(percorso, 'percorso');
  const assoluto = resolve(baseDir, percorso);
  if (cache?.has(assoluto)) return cache.get(assoluto);
  if (!statSync(assoluto).isFile()) throw new Error(`File richiesto: ${percorso}`);
  const impronta = hash(readFileSync(assoluto));
  cache?.set(assoluto, impronta);
  return impronta;
}

function controllaProva(percorso, baseDir) {
  testo(percorso, 'percorso');
  const info = statSync(resolve(baseDir, percorso));
  if (!info.isFile()) throw new Error(`File richiesto: ${percorso}`);
  if (!info.size) throw new Error(`File vuoto: ${percorso}`);
}

// Il runner registra questo oggetto al momento della prova, non al momento della verifica successiva.
// Le fonti devono enumerare dipendenze certe: il checker non ne deduce la completezza.
export function fotografaCaso(caso, baseDir = process.cwd()) {
  return fotografa(caso, baseDir);
}

function fotografa(caso, baseDir, cache) {
  testo(caso.id, 'caso.id');
  const identita = identitaCaso(caso);
  oggetto(caso.fonti, 'fonti');
  const impronte = {};
  let totale = 0;
  for (const gruppo of ['input', 'config', 'dipendenze']) {
    const percorsi = caso.fonti[gruppo];
    if (!Array.isArray(percorsi)) throw new Error(`fonti.${gruppo}: elenco richiesto (vuoto se non applicabile)`);
    totale += percorsi.length;
    const visti = new Set();
    const contenuti = percorsi.map(p => {
      testo(p, `fonti.${gruppo}`);
      const assoluto = resolve(baseDir, p);
      if (visti.has(assoluto)) throw new Error(`Fonte duplicata: ${p}`);
      visti.add(assoluto);
      return [assoluto, improntaFile(p, baseDir, cache)];
    }).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
    impronte[gruppo] = hash(canonico(contenuti));
  }
  if (!totale) throw new Error('fonti: almeno un file richiesto');
  return {caso: caso.id, identita, impronte};
}

export function controllaPiano(piano, opzioni = {}) {
  const baseDir = opzioni.baseDir ?? process.cwd();
  oggetto(piano, 'piano');
  if (piano.versione !== 1) throw new Error('piano.versione: attesa 1');
  lista(piano.requisiti, 'requisiti');
  lista(piano.casi, 'casi');
  const attesi = new Map();
  for (const requisito of piano.requisiti) {
    oggetto(requisito, 'requisito');
    testo(requisito.id, 'requisito.id');
    if (attesi.has(requisito.id)) throw new Error(`Requisito duplicato: ${requisito.id}`);
    lista(requisito.casi, `requisito ${requisito.id}.casi`);
    const identita = requisito.casi.map(identitaCaso);
    if (new Set(identita).size !== identita.length) throw new Error(`Caso atteso duplicato: ${requisito.id}`);
    attesi.set(requisito.id, new Set(identita));
  }
  const correnti = new Map(), identitaViste = new Set(), coperti = new Map();
  // Solo questa invocazione: una verifica successiva rilegge sempre le fonti correnti.
  const impronteFile = new Map();
  for (const caso of piano.casi) {
    oggetto(caso, 'caso');
    testo(caso.id, 'caso.id');
    if (correnti.has(caso.id)) throw new Error(`ID caso duplicato: ${caso.id}`);
    const corrente = fotografa(caso, baseDir, impronteFile);
    if (identitaViste.has(corrente.identita)) throw new Error(`Caso+controllo duplicato: ${caso.id}`);
    identitaViste.add(corrente.identita);
    lista(caso.requisiti, `caso ${caso.id}.requisiti`);
    if (new Set(caso.requisiti).size !== caso.requisiti.length) throw new Error(`Requisito ripetuto: ${caso.id}`);
    for (const id of caso.requisiti) {
      testo(id, 'riferimento requisito');
      if (!attesi.get(id)?.has(corrente.identita)) throw new Error(`Caso non conforme al requisito ${id}: ${caso.id}`);
      if (!coperti.has(id)) coperti.set(id, new Set());
      coperti.get(id).add(corrente.identita);
    }
    correnti.set(caso.id, corrente);
  }
  for (const [id, casi] of attesi) {
    for (const identita of casi) if (!coperti.get(id)?.has(identita)) throw new Error(`Caso obbligatorio assente: ${id} (${identita})`);
  }
  const riepilogo = {requisiti: attesi.size, casi: correnti.size};
  if (!Object.hasOwn(opzioni, 'risultati')) return {esito: 'piano-coerente', ...riepilogo, verifica: 'non-eseguita'};
  const risultati = opzioni.risultati;
  oggetto(risultati, 'risultati');
  if (risultati.versione !== 1) throw new Error('risultati.versione: attesa 1');
  lista(risultati.risultati, 'risultati.risultati');
  const osservati = new Set();
  for (const risultato of risultati.risultati) {
    oggetto(risultato, 'risultato');
    testo(risultato.caso, 'risultato.caso');
    if (osservati.has(risultato.caso)) throw new Error(`Risultato duplicato: ${risultato.caso}`);
    osservati.add(risultato.caso);
    const corrente = correnti.get(risultato.caso);
    if (!corrente) throw new Error(`Risultato senza caso corrente: ${risultato.caso}`);
    if (risultato.identita !== corrente.identita) throw new Error(`Identità cambiata: ${risultato.caso}`);
    oggetto(risultato.impronte, 'risultato.impronte');
    if (canonico(risultato.impronte) !== canonico(corrente.impronte)) throw new Error(`Fonti cambiate o impronte mancanti: ${risultato.caso}`);
    if (risultato.esito !== 'passato') throw new Error(`Caso non passato: ${risultato.caso} (${risultato.esito})`);
    lista(risultato.prove, `prove ${risultato.caso}`);
    for (const percorso of risultato.prove) controllaProva(percorso, baseDir);
  }
  for (const id of correnti.keys()) if (!osservati.has(id)) throw new Error(`Risultato mancante: ${id}`);
  return {esito: 'verifica-passata', ...riepilogo, passati: osservati.size};
}

export function main(args = process.argv.slice(2)) {
  try {
    if (!(args.length === 1 || (args.length === 3 && args[1] === '--risultati')) || args[0].startsWith('--'))
      throw new Error('Uso: node controlla-piano.mjs piano.json [--risultati risultati.json]');
    const percorso = resolve(args[0]);
    const opzioni = {baseDir: dirname(percorso)};
    if (args.length === 3) {
      const percorsoRisultati = resolve(args[2]);
      opzioni.risultati = JSON.parse(readFileSync(percorsoRisultati, 'utf8'));
    }
    const esito = controllaPiano(JSON.parse(readFileSync(percorso, 'utf8')), opzioni);
    console.log(JSON.stringify(esito));
    return 0;
  } catch (errore) {
    console.error(JSON.stringify({esito: 'non-valido', errore: errore.message}));
    return 1;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main();
