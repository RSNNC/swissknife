#!/usr/bin/env node
// La base estetica del progetto (references/confronto.md, «La base estetica»): i colori, i caratteri, le forme dei
// pulsanti e il movimento misurati nei riferimenti con pagina/valori.js, riuniti con la fonte di ciascuno, più la
// visione del proprietario (references/progetto.md), tenuta a parte. Chi rende la direzione prende da qui i suoi
// valori; controlla-valori.mjs verifica poi che i token vengano da qui o da una scelta dichiarata.
//
//   node base-estetica.mjs <cartella dei riferimenti> [--visione visione.json] [--uscita base.json]
//
// Le misure stanno in <cartella dei riferimenti>/<riferimento>/valori/*.json: il nome della cartella del riferimento è
// il suo identificatore. Lo stesso colore si decide con stessoColore (lib/colore.mjs): vicini in OKLab e della stessa
// tinta; il valore che resta è quello che occupa più spazio.
import {existsSync, readdirSync, readFileSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {STESSO_COLORE, comeOklch, esadecimale, leggi, oklch, stessoColore} from './lib/colore.mjs';

export {STESSO_COLORE};

// misure: [{riferimento, file, dati}] → base
export function componiBase(misure, {visione = null} = {}) {
  const riferimenti = [...new Set(misure.map(m => m.riferimento))].sort();
  const voci = [];
  for (const {riferimento, file, dati} of misure) {
    const prendi = (elenco, ruolo) => { for (const x of elenco || []) { const c = leggi(x.valore); if (c && c.alfa > 0.2) voci.push({riferimento, file, ruolo, lab: c.lab, quota: x.quota}); } };
    prendi(dati.colori?.fondo, 'fondo'); prendi(dati.colori?.testo, 'testo'); prendi(dati.colori?.bordi, 'bordo');
    for (const p of dati.pulsanti || []) { const c = p.fondo && leggi(p.fondo); if (c && c.alfa > 0.2) voci.push({riferimento, file, ruolo: 'pulsante', lab: c.lab, quota: 0.05}); }
  }
  // gruppi di colori uguali, a partire dai più estesi
  const gruppi = [];
  for (const v of voci.sort((a, b) => b.quota - a.quota)) {
    const g = gruppi.find(x => stessoColore(x.lab, v.lab));
    if (g) g.voci.push(v); else gruppi.push({lab: v.lab, voci: [v]});
  }
  const colori = gruppi.map(g => {
    const per = {}, ruoli = {};
    for (const v of g.voci) { per[v.riferimento] = Math.max(per[v.riferimento] || 0, v.quota); ruoli[v.ruolo] = Math.max(ruoli[v.ruolo] || 0, v.quota); }
    const [L, c, h] = oklch(g.lab);
    return {valore: esadecimale(g.lab), oklch: comeOklch(g.lab), l: +L.toFixed(3), c: +c.toFixed(3), h: Math.round(h), ruoli, riferimenti: per, in: Object.keys(per).length,
      prove: [...new Set(g.voci.map(v => v.file))].slice(0, 6)};
  }).filter(x => Math.max(...Object.values(x.riferimenti)) >= 0.005).sort((a, b) => b.in - a.in || Math.max(...Object.values(b.ruoli)) - Math.max(...Object.values(a.ruoli)));
  // caratteri per famiglia
  const fam = new Map();
  for (const {riferimento, file, dati} of misure) for (const f of dati.caratteri || []) {
    const k = f.famiglia.toLowerCase(), x = fam.get(k) || {famiglia: f.famiglia, generica: f.generica, riferimenti: {}, pesi: new Set(), grandezze: new Set(), corsivo: 0, maiuscolo: 0, prove: new Set()};
    x.riferimenti[riferimento] = Math.max(x.riferimenti[riferimento] || 0, f.quota); x.generica ||= f.generica;
    for (const p of f.pesi || []) x.pesi.add(p); for (const g of f.grandezze || []) x.grandezze.add(g);
    x.corsivo = Math.max(x.corsivo, f.corsivo || 0); x.maiuscolo = Math.max(x.maiuscolo, f.maiuscolo || 0); x.prove.add(file); fam.set(k, x);
  }
  const caratteri = [...fam.values()].map(x => ({...x, in: Object.keys(x.riferimenti).length, pesi: [...x.pesi].sort(), grandezze: [...x.grandezze].sort((a, b) => a - b), prove: [...x.prove].slice(0, 6)}))
    .sort((a, b) => b.in - a.in || Math.max(...Object.values(b.riferimenti)) - Math.max(...Object.values(a.riferimenti)));
  // movimento: durate e curve, con il campo di ciascun riferimento
  const moti = new Map(), campo = {};
  for (const {riferimento, dati} of misure) for (const m of dati.movimento || []) {
    const k = `${m.durata_ms}|${m.curva}|${m.tipo}`, x = moti.get(k) || {durata_ms: m.durata_ms, curva: m.curva, tipo: m.tipo, volte: 0, riferimenti: new Set(), proprieta: new Set()};
    x.volte += m.volte || 1; x.riferimenti.add(riferimento); for (const p of m.proprieta || []) x.proprieta.add(p); moti.set(k, x);
    // il campo delle durate dei gesti e delle entrate: un'animazione continua (un caricatore, un nastro) non lo allarga
    if (m.tipo !== 'continua') { const c = campo[riferimento] ||= {min: Infinity, max: 0}; c.min = Math.min(c.min, m.durata_ms); c.max = Math.max(c.max, m.durata_ms); }
  }
  const movimento = [...moti.values()].map(x => ({...x, riferimenti: [...x.riferimenti], in: x.riferimenti.size, proprieta: [...x.proprieta].slice(0, 6)})).sort((a, b) => b.in - a.in || b.volte - a.volte);
  const forme = {};
  for (const {riferimento, dati} of misure) if (dati.quotaPillole !== null && dati.quotaPillole !== undefined) {
    const f = forme[riferimento] ||= {pillole: [], raggi: new Set()}; f.pillole.push(dati.quotaPillole); for (const p of dati.pulsanti || []) if (!p.pillola) f.raggi.add(p.raggio);
  }
  for (const f of Object.values(forme)) { f.pillole = +Math.max(...f.pillole).toFixed(2); f.raggi = [...f.raggi].sort((a, b) => a - b); }
  return {
    versione: 1, composta: new Date().toISOString(), riferimenti, misure: misure.length,
    nota: 'Valori misurati con pagina/valori.js. «in» = in quanti riferimenti compare; «riferimenti» = la quota più alta in quel riferimento. I colori delle immagini, dei video e dei canvas non sono qui: si guardano nelle foto.',
    colori, caratteri, movimento, campoDurate: Object.fromEntries(Object.entries(campo).map(([k, v]) => [k, [v.min, v.max]])), forme,
    visione: visione || null,
  };
}

export function leggiMisure(cartella) {
  const misure = [];
  for (const rif of readdirSync(cartella, {withFileTypes: true}).filter(d => d.isDirectory()).map(d => d.name).sort()) {
    const dir = join(cartella, rif, 'valori');
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir).filter(f => f.endsWith('.json')).sort()) {
      let dati; try { dati = JSON.parse(readFileSync(join(dir, f), 'utf8')); } catch (e) { throw new Error(`${join(dir, f)}: non è JSON (${e.message})`); }
      // Chrome MCP, con filePath, salva il risultato così com'è; se arriva come testo JSON dentro una stringa, si apre
      if (typeof dati === 'string') dati = JSON.parse(dati);
      misure.push({riferimento: rif, file: join(rif, 'valori', f), dati});
    }
  }
  return misure;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const args = process.argv.slice(2), opz = k => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : null; };
  const cartella = args.find((a, i) => !a.startsWith('--') && !['--visione', '--uscita'].includes(args[i - 1]));
  if (!cartella) { console.error('Uso: node base-estetica.mjs <cartella dei riferimenti> [--visione visione.json] [--uscita base.json]'); process.exit(2); }
  const misure = leggiMisure(cartella);
  if (!misure.length) { console.error(`Nessuna misura in ${cartella}/<riferimento>/valori/*.json: lancia pagina/valori.js durante le visite (references/browser.md)`); process.exit(2); }
  const visione = opz('visione') ? JSON.parse(readFileSync(opz('visione'), 'utf8')) : null;
  const base = componiBase(misure, {visione});
  const uscita = opz('uscita') || 'base.json';
  writeFileSync(uscita, JSON.stringify(base, null, 1) + '\n');
  const senza = base.riferimenti.length ? readdirSync(cartella, {withFileTypes: true}).filter(d => d.isDirectory() && !base.riferimenti.includes(d.name)).map(d => d.name) : [];
  console.log(`BASE scritta: ${uscita} · ${base.riferimenti.length} riferimenti, ${misure.length} misure · ${base.colori.length} colori, ${base.caratteri.length} caratteri, ${base.movimento.length} durate e curve${visione ? ' · con la visione del proprietario' : ' · senza la visione del proprietario'}`);
  if (senza.length) console.log(`  SENZA MISURE: ${senza.join(', ')} (la base non li contiene: misurali o dichiaralo)`);
  const comuni = base.colori.filter(c => c.in === base.riferimenti.length).length + base.caratteri.filter(c => c.in === base.riferimenti.length).length;
  console.log(`  in tutti i riferimenti: ${comuni} fra colori e caratteri`);
}
