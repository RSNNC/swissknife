#!/usr/bin/env node
// I valori della direzione vengono dalla ricerca o da una scelta dichiarata (references/direzione.md §3). Legge il file
// dei token (le proprietà --nome: valore) e la base estetica (base-estetica.mjs): ogni colore e ogni carattere dei token
// deve essere nella base (misurato in un riferimento), nella visione del proprietario, oppure dichiarato sulla sua riga
// con un commento: /* scelta: <perché, per chi> */ o /* sostituto: <di quale carattere della base e perché> */.
//
//   node controlla-valori.mjs <token.css> [altri file di token] --base base.json [--json]
//
// Un colore è tracciato se è lo stesso di uno della base (meno di 0,035 in OKLab) o se ne è una variante più chiara o
// più scura della stessa tinta (meno di 12 gradi di tinta, per i colori con croma); un grigio puro (croma sotto 0,006)
// non ha tinta da tracciare. Un neutro tinto (fino a 0,03 di croma, come il crema) va tracciato sulla tinta (25 gradi).
// Le durate sono informative: fuori dal campo misurato nei riferimenti si segnalano e non bloccano.
// Uscita 0: tutto tracciato o dichiarato; 1: colori o caratteri senza fonte e senza dichiarazione; 2: errore d'uso.
// Il controllo dice da dove vengono i valori, non se sono belli: quello lo giudicano il giudice e il proprietario. Scorrere
// i colori del CSS prima di consegnare è anche ciò che chiede la guida frontend di OpenAI (2026).
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {GRIGIO, coloriNelTesto, comeOklch, distanza, leggi, oklch, scartoTinta, stessoColore} from './lib/colore.mjs';

const GENERICI = /^(serif|sans-serif|monospace|cursive|fantasy|system-ui|ui-serif|ui-sans-serif|ui-monospace|ui-rounded|emoji|math|fangsong|-apple-system|blinkmacsystemfont|inherit|initial)$/i;
const nomeFamiglia = f => f.trim().replace(/^["']|["']$/g, '');

// Le voci di un file di token: {nome, valore, nota (il commento sulla riga), riga}
export function leggiToken(testo) {
  const voci = [];
  testo.split('\n').forEach((r, i) => {
    for (const m of r.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
      const nota = /\/\*\s*(fonte|scelta|sostituto)\s*:\s*(.*?)\s*\*\//i.exec(r);
      voci.push({nome: m[1], valore: m[2].trim(), riga: i + 1, nota: nota ? {tipo: nota[1].toLowerCase(), testo: nota[2]} : null});
    }
  });
  return voci;
}

// I tratti dello stile di default dei modelli (giudizio.md, parte E; guide di Anthropic e di OpenAI per il frontend,
// 2025-2026) riconoscibili in un valore. Non sono errori: se vengono dalla base o da una scelta dichiarata restano, e il
// giudice li guarda con la loro fonte.
const CARATTERI_DI_DEFAULT = /^(inter|inter variable|roboto|arial|helvetica|helvetica neue|system-ui|-apple-system|segoe ui|space grotesk)$/i;
export function tratti(tipo, x) {
  if (tipo === 'colore') {
    const [L, c, h] = oklch(x.lab);
    if (L >= 0.9 && c >= 0.006 && c <= 0.045 && h >= 55 && h <= 105) return 'fondo chiaro caldo, crema o carta';
    if (L >= 0.72 && L < 0.9 && c >= 0.02 && c <= 0.07 && h >= 55 && h <= 95) return 'beige o sabbia';
    if (L >= 0.45 && L <= 0.75 && c >= 0.08 && h >= 25 && h <= 70) return 'accento terracotta, mattone o ambra';
    if (L >= 0.4 && L <= 0.75 && c >= 0.12 && h >= 265 && h <= 310) return 'viola o indaco';
    return null;
  }
  if (CARATTERI_DI_DEFAULT.test(x.famiglia || '')) return 'carattere di default dei modelli (Inter, Roboto, Arial, di sistema, Space Grotesk)';
  if (x.generica === 'monospace') return 'carattere a spaziatura fissa';
  if (x.generica === 'serif') return 'carattere con le grazie';
  return null;
}

export function controlla(voci, base) {
  const esiti = [], basiColore = [...(base.colori || []), ...(base.visione?.colori || []).map(v => ({...v, visione: true}))]
    .map(b => ({...b, lab: leggi(b.valore)?.lab})).filter(b => b.lab);
  const famiglie = new Map();
  for (const f of base.caratteri || []) famiglie.set(f.famiglia.toLowerCase(), {fonte: `misurato in ${Object.keys(f.riferimenti || {}).join(', ')}`, generica: f.generica});
  for (const f of base.visione?.caratteri || []) famiglie.set(String(f.famiglia || f).toLowerCase(), {fonte: `visione del proprietario${f.fonte ? ` (${f.fonte})` : ''}`});
  const campo = Object.values(base.campoDurate || {}), minimo = campo.length ? Math.min(...campo.map(c => c[0])) : null, massimo = campo.length ? Math.max(...campo.map(c => c[1])) : null;
  const visti = new Set();
  for (const v of voci) {
    // i colori
    for (const testo of coloriNelTesto(v.valore)) {
      const c = leggi(testo); if (!c) continue;
      const chiave = `${v.nome}|${testo}`; if (visti.has(chiave)) continue; visti.add(chiave);
      const [, croma, tinta] = oklch(c.lab);
      const vicino = basiColore.map(b => ({b, d: distanza(b.lab, c.lab)})).sort((a, b) => a.d - b.d)[0];
      let fonte = null;
      const uguale = basiColore.filter(b => stessoColore(b.lab, c.lab)).sort((a, b) => distanza(a.lab, c.lab) - distanza(b.lab, c.lab))[0];
      if (uguale) fonte = `${uguale.visione ? 'visione del proprietario' : 'base'}: ${uguale.valore}${uguale.riferimenti ? ` (${Object.keys(uguale.riferimenti).join(', ')})` : ''}`;
      else if (croma < GRIGIO) fonte = 'grigio puro, senza tinta';
      else {
        const soglia = croma < 0.03 ? 25 : 12;
        const stessa = basiColore.filter(b => { const [, cb, hb] = oklch(b.lab); return cb >= GRIGIO && scartoTinta(hb, tinta) <= soglia && (croma < 0.03 || cb >= 0.03); })
          .sort((a, b) => scartoTinta(oklch(a.lab)[2], tinta) - scartoTinta(oklch(b.lab)[2], tinta))[0];
        if (stessa) fonte = `variante della tinta di ${stessa.valore}${stessa.riferimenti ? ` (${Object.keys(stessa.riferimenti).join(', ')})` : ' (visione del proprietario)'}`;
      }
      esiti.push({tipo: 'colore', nome: v.nome, valore: testo, oklch: comeOklch(c.lab), riga: v.riga, fonte, nota: v.nota, vicino: vicino ? {valore: vicino.b.valore, distanza: +vicino.d.toFixed(3)} : null,
        stile: tratti('colore', c)});
    }
    // i caratteri: una pila di famiglie (con una famiglia generica, o in una proprietà che parla di caratteri)
    const pila = v.valore.split(',').map(nomeFamiglia).filter(Boolean);
    const generica = pila.find(f => GENERICI.test(f));
    if ((generica || /font|famiglia|carattere|typeface/i.test(v.nome)) && !/size|weight|feature|spacing|leading|height|style|variation|stretch|grandezz|peso|pesi|spaziatur|interlinea|scala/i.test(v.nome)
      && !/^(var\(|-?\d)/.test(v.valore) && !coloriNelTesto(v.valore).length) {
      const famiglia = pila.find(f => !GENERICI.test(f));
      if (famiglia) {
        const chiave = `${v.nome}|${famiglia}`;
        if (!visti.has(chiave)) {
          visti.add(chiave);
          const nota = famiglie.get(famiglia.toLowerCase());
          esiti.push({tipo: 'carattere', nome: v.nome, valore: famiglia, riga: v.riga, fonte: nota?.fonte || null, nota: v.nota, stile: tratti('carattere', {famiglia, generica: generica?.toLowerCase() || nota?.generica})});
        }
      }
    }
    // le durate: informative
    for (const m of v.valore.matchAll(/(?<![\w.-])(\d*\.?\d+)(ms|s)\b/g)) {
      if (minimo === null) break;
      const ms = parseFloat(m[1]) * (m[2] === 's' ? 1000 : 1);
      if (ms === 0) continue;
      esiti.push({tipo: 'durata', nome: v.nome, valore: m[0], riga: v.riga, fonte: ms >= minimo / 1.5 && ms <= massimo * 1.5 ? `nel campo misurato (${minimo}-${massimo} ms)` : null, nota: v.nota, informativo: true});
    }
  }
  return esiti;
}

const parla = e => {
  if (e.fonte) return `TRACCIATO ${e.tipo} ${e.nome} ${e.valore}: ${e.fonte}`;
  if (e.nota) return `DICHIARATO ${e.tipo} ${e.nome} ${e.valore}: ${e.nota.tipo}: ${e.nota.testo}`;
  if (e.informativo) return `FUORI CAMPO ${e.tipo} ${e.nome} ${e.valore}: i riferimenti misurati non arrivano a questa durata (informativo)`;
  return `NON TRACCIATO ${e.tipo} ${e.nome} ${e.valore}${e.oklch ? ` (${e.oklch})` : ''}, riga ${e.riga}: non è nella base né nella visione${e.vicino ? `; il più vicino nella base è ${e.vicino.valore}, a ${e.vicino.distanza}` : ''}. Prendilo dalla base o dichiaralo sulla riga con /* scelta: … */ o /* sostituto: … */`;
};

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const args = process.argv.slice(2), i = args.indexOf('--base');
  const fileBase = i >= 0 ? args[i + 1] : null, file = args.filter((a, k) => !a.startsWith('--') && k !== i + 1);
  if (!fileBase || !file.length) { console.error('Uso: node controlla-valori.mjs <token.css> [altri] --base base.json [--json]'); process.exit(2); }
  let base, voci;
  try { base = JSON.parse(readFileSync(fileBase, 'utf8')); voci = file.flatMap(f => leggiToken(readFileSync(f, 'utf8'))); } catch (e) { console.error(`controlla-valori: ${e.message}`); process.exit(2); }
  const esiti = controlla(voci, base);
  const senza = esiti.filter(e => !e.fonte && !e.nota && !e.informativo);
  if (args.includes('--json')) console.log(JSON.stringify({esiti, senzaFonte: senza.length}, null, 1));
  else {
    for (const e of [...esiti].sort((a, b) => (a.fonte ? 2 : a.nota ? 1 : 0) - (b.fonte ? 2 : b.nota ? 1 : 0))) console.log(parla(e));
    for (const e of esiti.filter(x => x.stile)) console.log(`STILE DI DEFAULT ${e.tipo} ${e.nome} ${e.valore}: ${e.stile} (giudizio.md, parte E)${e.fonte ? `; viene da ${e.fonte}` : e.nota ? '; dichiarato' : ''}: il giudice lo guarda`);
    const n = t => esiti.filter(e => e.tipo === t);
    console.log(`riepilogo: ${n('colore').length} colori e ${n('carattere').length} caratteri; ${esiti.filter(e => e.fonte && !e.informativo).length} tracciati, ${esiti.filter(e => !e.fonte && e.nota && !e.informativo).length} dichiarati, ${senza.length} senza fonte`);
  }
  process.exit(senza.length ? 1 : 0);
}
