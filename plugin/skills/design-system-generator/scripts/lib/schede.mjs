// Le schede che Chrome MCP tiene aperte per questa sessione, viste dall'intermediario di chrome.mjs: numero della
// pagina, indirizzo, contesto isolato (il nome che il worker passa a new_page), quando è comparsa e quando l'ha usata
// l'ultima volta uno strumento. Serve a chiudere le schede di un worker finito (19/11/2026: diciotto schede lasciate
// aperte, alcune in 3D rese in software, tenevano la CPU al 55% di pressione e hanno fermato le visite per un'ora).
//
// Chrome MCP 1.13.0 elenca le pagine in testa alle risposte di new_page, close_page, list_pages, select_page e
// navigate_page: «## Pages», poi una riga per pagina «<id>: <titolo> (<url>) [selected] isolatedContext=<nome>».
// L'elenco è completo per il Chrome che ha risposto, quindi ogni risposta che lo contiene sostituisce quello che
// sapevamo di quel Chrome. Con più Chrome (chrome.mjs mcp) i numeri delle pagine arrivano già resi unici
// dall'intermediario, e ogni pagina ricorda il suo Chrome (k, da 0).
import fs from 'node:fs';
import path from 'node:path';

export function leggiPagine(testo) {
  const i = testo.indexOf('## Pages\n');
  if (i < 0) return null;
  const pagine = [];
  for (const riga of testo.slice(i + 9).split('\n')) {
    if (riga.startsWith('## ')) break;
    const m = /^(\d+): (.*)$/.exec(riga);
    if (!m) continue;
    let resto = m[2];
    const contesto = / isolatedContext=(\S+)/.exec(resto)?.[1] || null;
    resto = resto.replace(/ webauthn=\S+$/, '').replace(/ isolatedContext=\S+$/, '');
    const selezionata = resto.endsWith(' [selected]');
    if (selezionata) resto = resto.slice(0, -11);
    const url = /\(([^()\s]*)\)$/.exec(resto)?.[1] || resto;
    pagine.push({id: Number(m[1]), url, contesto, selezionata});
  }
  return pagine;
}

export function registroSchede({ora = Date.now, usata = () => {}} = {}) {
  const pagine = new Map();
  const legati = new Set();
  let selezionata = null;
  return {
    // una chiamata dell'host: la pagina indicata (o quella selezionata, per gli strumenti senza pageId) è in uso adesso
    usa(argomenti = {}) {
      const id = Number.isInteger(argomenti.pageId) ? argomenti.pageId : selezionata;
      const p = pagine.get(id);
      if (p) { p.ultimo = ora(); usata(); }
    },
    // il risultato di una chiamata: se porta l'elenco delle pagine lo si prende per intero. true se è cambiato qualcosa
    aggiorna(testo, chrome = 0) {
      const elenco = leggiPagine(testo);
      if (!elenco) return false;
      const t = ora(), prima = new Set([...pagine.values()].filter(p => p.chrome === chrome).map(p => p.id));
      let cambiato = false;
      for (const x of elenco) {
        const p = pagine.get(x.id);
        if (!p) { pagine.set(x.id, {id: x.id, url: x.url, contesto: x.contesto, chrome, creato: t, ultimo: t}); cambiato = true; }
        else if (p.url !== x.url) { p.url = x.url; cambiato = true; }
        if (x.selezionata) selezionata = x.id;
        prima.delete(x.id);
      }
      for (const id of prima) { pagine.delete(id); cambiato = true; }
      return cambiato;
    },
    chiusa(id) { return pagine.delete(id); },
    // un Chrome spento: le sue pagine non ci sono più
    togli(chrome) { let n = 0; for (const p of [...pagine.values()]) if (p.chrome === chrome) { pagine.delete(p.id); n++; } return n > 0; },
    vuota(id) { const p = pagine.get(id); if (p) p.url = 'about:blank'; },
    elenco: () => [...pagine.values()].map(p => ({...p})),
    // Le pagine da chiudere: quelle di un contesto che è stato il nome di un posto Chrome attivo e non lo è più.
    // Un contesto che non è mai stato il nome di un posto non si tocca: lo chiude chi l'ha aperto.
    daChiudere(attivi) {
      for (const p of pagine.values()) if (p.contesto && attivi.has(p.contesto)) legati.add(p.contesto);
      const finiti = new Set([...legati].filter(c => !attivi.has(c)));
      for (const c of finiti) if (![...pagine.values()].some(p => p.contesto === c)) legati.delete(c);
      return [...pagine.values()].filter(p => p.contesto && finiti.has(p.contesto)).map(p => ({...p}));
    },
  };
}

// I posti Chrome attivi su questi browser nel registro condiviso: nome del posto → Chrome (il suo nome nel registro).
// chrome è un nome o un elenco di nomi. Legge senza lucchetto: un file a metà scrittura si salta e si rilegge al giro
// dopo; un posto senza battito da più di un minuto non conta.
export function postiChrome(cartella, chrome, {ora = Date.now(), scadenza = 60000} = {}) {
  const nomi = new Map(), nostri = new Set([chrome].flat());
  let voci = [];
  try { voci = fs.readdirSync(cartella); } catch { return nomi; }
  for (const v of voci) {
    if (!/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/.test(v)) continue;
    try {
      const f = path.join(cartella, v);
      if (ora - fs.statSync(f).mtimeMs >= scadenza) continue;
      const p = JSON.parse(fs.readFileSync(f, 'utf8'));
      if (p.tipo === 'chrome' && nostri.has(p.chrome) && p.chi) nomi.set(p.chi, p.chrome);
    } catch {}
  }
  return nomi;
}

// Le schede scritte dagli intermediari ancora vivi di questo container (una cartella per Chrome, un file per processo)
export function schedeAperte(cartella, {vivo = pid => { try { process.kill(pid, 0); return true; } catch { return false; } }} = {}) {
  const tutte = [];
  let voci = [];
  try { voci = fs.readdirSync(cartella); } catch { return tutte; }
  for (const v of voci) {
    const pid = Number(/^(\d+)\.json$/.exec(v)?.[1]);
    if (!pid || !vivo(pid)) continue;
    try { for (const p of JSON.parse(fs.readFileSync(path.join(cartella, v), 'utf8')).pagine || []) tutte.push({...p, pid}); } catch {}
  }
  return tutte;
}
