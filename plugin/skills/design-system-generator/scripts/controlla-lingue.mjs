// Controlla le traduzioni di una cartella di dizionari (it.mjs, en.mjs, de.mjs…: ognuno `export default {…}`) contro
// la lingua di partenza (l'italiano, o --base=xx): la stessa forma, le stesse chiavi intatte, gli stessi link e le stesse
// e-mail del progetto, le funzioni che usano ciò che ricevono; poi gli avvisi (testi uguali alla lingua di partenza,
// grassetti diversi). Nato per il trust e la pagina di stato di progetto-a (25/10/2026).
// Uso: node scripts/controlla-lingue.mjs <cartella dei dizionari> [xx] [--base=it] [--intatte=id,sezione]
//      [--domini=esempio.com,altro.it]   (le e-mail di questi domini restano uguali; senza, tutte quelle della lingua di
//      partenza tranne le chiavi «segnaposto»). Esce con 1 se c'è un errore.
import {readdir} from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const argomenti = process.argv.slice(2);
const cartella = path.resolve(argomenti.find(a => !a.startsWith('--') && !/^[a-z]{2}$/.test(a)) ?? '');
const BASE = argomenti.find(a => a.startsWith('--base='))?.slice(7) ?? 'it';
const DOMINI = (argomenti.find(a => a.startsWith('--domini='))?.slice(9) ?? '').split(',').filter(Boolean);
const solo = argomenti.find(a => /^[a-z]{2}$/.test(a));
const INTATTE = new Set((argomenti.find(a => a.startsWith('--intatte='))?.slice(10) ?? 'id').split(',').filter(Boolean));
const carica = async l => (await import(pathToFileURL(path.join(cartella, `${l}.mjs`)).href)).default;
const it = await carica(BASE);
const lingue = (await readdir(cartella)).filter(f => /^[a-z]{2}\.mjs$/.test(f) && f !== `${BASE}.mjs`).map(f => f.slice(0, 2)).filter(l => !solo || l === solo);

// le e-mail nostre restano uguali; gli esempi («nome@azienda.it») si adattano alla lingua
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const LINK = /\]\(([^()\s]+)\)/g, EMAIL = DOMINI.length ? new RegExp(`[\\w.+-]+@(?:${DOMINI.map(esc).join('|')})\\b`, 'g') : /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
// i valori di prova per le funzioni, dal nome del parametro: il risultato deve contenerli (le date sono stringhe già scritte)
const PROVA = {n: 14, m: 25, s: 30, ms: 87, o: '18:44', g: '23 ottobre', e: 'nome@esempio.eu', l: 'ELENCO-DI-PROVA', f: 'FUSO-DI-PROVA', z: 'Europe/Rome', v: '1.1', url: 'https://esempio.eu/prova', email: 'nome@esempio.eu', quanti: 'QUANTI-DI-PROVA', piu: true};
const tipo = v => v === null ? 'null' : v instanceof Date ? 'data' : Array.isArray(v) ? 'elenco' : typeof v;
const tutti = (re, s) => [...s.matchAll(re)].map(m => m[1] ?? m[0]);
const parametri = f => (String(f).match(/^\s*(?:async\s*)?\(?([^)=]*?)\)?\s*=>/)?.[1] ?? '').split(',').map(x => x.trim()).filter(Boolean);

let errori = 0;
for (const l of lingue) {
  const e = [], a = [];
  let xx;
  try { xx = await carica(l); } catch (err) { console.log(`\n${l}: il file non si carica: ${err.message}`); errori++; continue; }
  if (xx.lingua !== undefined && xx.lingua !== l) e.push(`lingua: «${xx.lingua}», deve essere «${l}»`);
  if (xx.locale !== undefined) { try { if (!new Intl.DateTimeFormat(xx.locale).resolvedOptions().locale.startsWith(l)) e.push(`locale: «${xx.locale}» non è della lingua ${l}`); } catch { e.push(`locale: «${xx.locale}» non è un codice valido`); } }
  (function giro(i, x, p, chiave) {
    const ti = tipo(i), tx = tipo(x);
    if (ti !== tx) return e.push(`${p}: è ${tx}, in ${BASE} è ${ti}`);
    if (ti === 'elenco') { if (i.length !== x.length) e.push(`${p}: ${x.length} voci, in ${BASE} ${i.length}`); return i.forEach((v, k) => k < x.length && giro(v, x[k], `${p}[${k}]`, chiave)); }
    if (ti === 'object') {
      for (const k of Object.keys(i)) if (!(k in x)) e.push(`${p ? p + '.' : ''}${k}: manca`);
      for (const k of Object.keys(x)) if (!(k in i)) e.push(`${p ? p + '.' : ''}${k}: in ${BASE} non c'è`);
      return Object.keys(i).forEach(k => k in x && giro(i[k], x[k], p ? `${p}.${k}` : k, k));
    }
    if (ti === 'function') {
      const nomi = parametri(i), arg = nomi.map(n => PROVA[n] ?? 'PROVA');
      let ri, rx;
      try { ri = i(...arg); rx = x(...arg); } catch (err) { return e.push(`${p}(): si rompe (${err.message})`); }
      const testo = [rx].flat().join(' ');
      if (/undefined|NaN|\[object /.test(testo)) e.push(`${p}(): scrive «undefined» o simili`);
      nomi.forEach((n, k) => { const v = String(arg[k]); if (/string|number/.test(typeof arg[k]) && v !== 'PROVA' && [ri].flat().join(' ').includes(v) && !testo.includes(v)) e.push(`${p}(): non usa ${n} («${v}»)`); });
      return giro(ri, rx, `${p}()`, '');
    }
    if (ti !== 'string' || chiave === 'lingua' || chiave === 'locale') return;
    if (INTATTE.has(chiave) && i !== x) return e.push(`${p}: «${x}» deve restare «${i}» (non si traduce)`);
    const li = tutti(LINK, i).sort().join(' '), lx = tutti(LINK, x).sort().join(' ');
    if (li !== lx) e.push(`${p}: i link sono «${lx || 'nessuno'}», in ${BASE} «${li || 'nessuno'}»`);
    const mi = tutti(EMAIL, i).sort().join(' '), mx = tutti(EMAIL, x).sort().join(' ');
    if (mi !== mx && chiave !== 'segnaposto') e.push(`${p}: le e-mail sono «${mx || 'nessuna'}», in ${BASE} «${mi || 'nessuna'}»`);
    if ((i.match(/\*\*/g) ?? []).length !== (x.match(/\*\*/g) ?? []).length) a.push(`${p}: i grassetti non sono quanti in ${BASE}`);
    if (i === x && i.split(/\s+/).length >= 3) a.push(`${p}: uguale a ${BASE} («${i.slice(0, 60)}»)`);
  })(it, xx, '', '');
  console.log(`\n${l}: ${e.length} errori, ${a.length} avvisi`);
  for (const x of e) console.log(`  ERRORE  ${x}`);
  for (const x of a) console.log(`  avviso  ${x}`);
  errori += e.length;
}
if (!lingue.length) console.log(solo ? `Non c'è ${solo}.mjs in ${cartella}` : `Solo l'italiano in ${cartella}`);
process.exitCode = errori ? 1 : 0;
