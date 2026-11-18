// Le foto da guardare: ogni pagina a ogni misura, schermata per schermata (la foto «pagina intera» rimette il
// carattere a 16 px e nasconde i difetti del testo grande), più un'immagine con le schermate affiancate per pagina e
// misura. Si guardano a grandezza vera, tutte: le miniature servono solo da indice.
// Uso: node scripts/foto.mjs [chromium|firefox|webkit] [filtro] [misure: 1440x900,390x844,… | dispositivi]
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {config, url, filtra, avvia, tocco, pagina, cartella, assesta} from './lib/comune.mjs';
import {DISPOSITIVI} from './dispositivi.mjs';
const DEFAULT = '1440x900,1024x768,820x1180,390x844,360x740,326x326';
const slug = name => name.replace(/[^\w-]/g, '_');
export function linguaCompatibile(richiesta, resa) {
  try {
    const want = new Intl.Locale(richiesta), got = new Intl.Locale(resa);
    return want.language === got.language && (!want.script || want.script === got.script) &&
      (!want.region || !got.region || want.region === got.region);
  } catch { return false; }
}
async function acquisisci(p, {out, nome, w, h, stabile = false, registra = () => {}}) {
  let alto = await p.evaluate(() => document.documentElement.scrollHeight);
  const scorri = async height => {
    for (let y = 0; y < height; y += h / 2) { await p.evaluate(y => scrollTo(0, y), y); await p.waitForTimeout(40); }
  };
  await scorri(alto);
  if (stabile) {
    await assesta(p);
    const nuovo = await p.evaluate(() => document.documentElement.scrollHeight);
    if (nuovo !== alto) { alto = nuovo; await scorri(alto); await assesta(p); }
    if (await p.evaluate(() => document.documentElement.scrollHeight) !== alto) throw Error('pagina ancora in crescita: acquisizione incompleta');
  }
  const files = [];
  for (let y = 0, i = 1; y < alto && (stabile || i <= 30); y += h, i++) {
    await p.evaluate(y => scrollTo(0, y), y); await p.waitForTimeout(250);
    const f = path.join(out, `${slug(nome)}-${w}x${h}-${String(i).padStart(2, '0')}.png`);
    await p.screenshot({path: f}); files.push(f); registra(f);
  }
  if (stabile && await p.evaluate(() => document.documentElement.scrollHeight) !== alto) throw Error('pagina cambiata durante le foto: acquisizione incompleta');
  return files;
}
export function pianoFoto(c, args) {
  const matrix = args.includes('--matrice');
  const positional = args.filter(a => a !== '--matrice');
  if (positional.length > 3 || positional.some(a => a.startsWith('--'))) throw Error('uso: foto.mjs [motore] [filtro] [misure|dispositivi] [--matrice]');
  const [motore = 'chromium', filtro = '', measures] = positional;
  if (!['chromium', 'firefox', 'webkit'].includes(motore)) throw Error('motore non riconosciuto');
  const raw = measures ?? (matrix ? c.foto?.misure : DEFAULT);
  const list = raw === 'dispositivi' ? DISPOSITIVI.map(d => `${d.w}x${d.h}`) : Array.isArray(raw) ? raw : typeof raw === 'string' ? raw.split(',') : [];
  const seen = new Set();
  const misure = list.map(v => {
    const match = /^(\d+)x(\d+)$/.exec(String(v).trim());
    if (!match || !match.slice(1).every(n => Number(n) > 0 && Number(n) <= 16384)) throw Error(`misura non valida: ${v}`);
    const pair = match.slice(1).map(Number), key = pair.join('x');
    if (seen.has(key)) throw Error(`misura duplicata: ${key}`);
    seen.add(key); return pair;
  });
  if (!misure.length) throw Error('matrice senza misure esplicite');
  const varianti = matrix ? c.foto?.varianti : [{id: 'predefinita', lingua: c.lingua}];
  if (!Array.isArray(varianti) || !varianti.length) throw Error('matrice senza varianti esplicite');
  const ids = new Set();
  for (const v of varianti) {
    if (!v || !/^[A-Za-z0-9_-]+$/.test(v.id) || ids.has(v.id.toLowerCase())) throw Error('id variante assente, non sicuro o duplicato');
    ids.add(v.id.toLowerCase());
    if (typeof v.lingua !== 'string' || !v.lingua || !Intl.getCanonicalLocales(v.lingua).length) throw Error(`locale mancante: ${v.id}`);
    if (v.direzione && !['ltr', 'rtl'].includes(v.direzione)) throw Error(`direzione non valida: ${v.id}`);
    for (const key of ['url', 'dopo', 'verifica']) if (v[key] !== undefined && typeof v[key] !== 'function') throw Error(`${v.id}.${key} deve essere una funzione`);
  }
  const pagine = filtra(c.pagine, filtro), names = new Set();
  if (!pagine.length) throw Error('nessuna pagina selezionata');
  for (const pg of pagine) {
    if (typeof pg.nome !== 'string' || !pg.nome || names.has(slug(pg.nome).toLowerCase())) throw Error('nomi delle pagine assenti o in collisione dopo normalizzazione');
    names.add(slug(pg.nome).toLowerCase());
  }
  return {motore, matrix, misure, varianti, pagine};
}

// Preserve the positional command's paths and context sharing for existing project helpers.
async function fotoStoriche(c, args) {
  const [motore = 'chromium', filtro = '', misureArg = DEFAULT] = args;
  const misure = misureArg === 'dispositivi' ? DISPOSITIVI.map(d => [d.w, d.h]) : misureArg.split(',').map(x => x.split('x').map(Number));
  const out = cartella(c, `foto/${motore}`), b = await avvia(motore);
  try {
    for (const [w, h] of misure) {
      const ctx = await b.newContext({viewport: {width: w, height: h}, locale: c.lingua, ...tocco(motore, w < 900)});
      try {
        for (const pg of filtra(c.pagine, filtro)) {
          const err = [], p = pagina(await ctx.newPage(), err);
          await p.goto(url(c, pg), {waitUntil: 'networkidle'}).catch(e => err.push(e.message));
          await p.waitForTimeout(pg.attesa ?? c.attesa);
          if (pg.dopo) await pg.dopo(p).catch(e => err.push(e.message));
          await assesta(p);
          const nomi = await acquisisci(p, {out, nome: pg.nome, w, h});
          console.log(`${pg.nome} ${w}×${h}: ${nomi.length} schermate${err.length ? ' · ERRORI ' + err.join(' | ') : ''}`);
          await p.close();
        }
      } finally { await ctx.close(); }
    }
  } finally { await b.close(); }
  console.log(`Foto in ${out}. Guardale tutte a grandezza vera: spazi vuoti, blocchi non allineati, pulsanti più alti degli altri, scritte che sembrano pulsanti, testi da rileggere.`);
  return {out, failed: false};
}

export async function fotografa(c, args = []) {
  if (!args.includes('--matrice')) return fotoStoriche(c, args);
  const plan = pianoFoto(c, args);
  const out = fs.mkdtempSync(path.join(cartella(c, `foto/${plan.motore}`), 'corsa-'));
  const manifest = {versione: 1, motore: plan.motore, matrice: plan.matrix, risultati: []};
  const save = () => fs.writeFileSync(path.join(out, 'risultati.json'), JSON.stringify(manifest, null, 2));
  save();
  let b;
  try { b = await avvia(plan.motore); }
  catch (e) { manifest.erroreAvvio = e.message; save(); console.log(`Risultati: ${path.join(out, 'risultati.json')}`); throw e; }
  try {
    for (const variant of plan.varianti) for (const [w, h] of plan.misure) for (const pg of plan.pagine) {
      const result = {pagina: pg.nome, variante: variant.id, lingua: variant.lingua,
        viewport: {larghezza: w, altezza: h}, esito: 'in-corso', foto: [], errori: []};
      manifest.risultati.push(result); save();
      let ctx;
      try {
        ctx = await b.newContext({viewport: {width: w, height: h}, locale: variant.lingua, ...tocco(plan.motore, w < 900)});
        const p = pagina(await ctx.newPage(), result.errori);
        p.setDefaultTimeout(c.foto?.timeout ?? 15000);
        const target = variant.url ? await variant.url(pg) : pg.url;
        if (typeof target !== 'string' || !target) throw Error('route variante assente');
        const response = await p.goto(url(c, {url: target}), {waitUntil: 'networkidle'});
        if (response && response.status() >= 400) throw Error(`HTTP ${response.status()}`);
        await p.waitForTimeout(pg.attesa ?? c.attesa);
        if (variant.dopo && await variant.dopo(p, pg) === false) throw Error('cambio lingua non applicabile');
        if (pg.dopo && await pg.dopo(p) === false) {
          result.esito = 'non-applicabile';
        } else {
          await assesta(p);
          result.url = p.url();
          result.osservato = await p.evaluate(() => ({lingua: document.documentElement.lang, direzione: getComputedStyle(document.documentElement).direction}));
          if (variant.verifica) {
            if (await variant.verifica(p, pg) === false) throw Error('verifica variante fallita');
          } else if (!linguaCompatibile(variant.lingua, result.osservato.lingua)) {
            throw Error(`lingua resa ${result.osservato.lingua || '(assente)'}, richiesta ${variant.lingua}`);
          }
          if (variant.direzione && result.osservato.direzione !== variant.direzione) throw Error(`direzione resa ${result.osservato.direzione}, richiesta ${variant.direzione}`);
          const dir = path.join(out, variant.id);
          fs.mkdirSync(dir, {recursive: true});
          await acquisisci(p, {out: dir, nome: pg.nome, w, h, stabile: true, registra: f => result.foto.push(path.relative(out, f))});
          result.esito = result.errori.length ? 'fallito' : 'passato';
        }
      } catch (e) { result.errori.push(e.message); result.esito = 'fallito'; }
      finally { await ctx?.close().catch(() => {}); save(); }
      console.log(`${pg.nome} · ${variant.id} · ${w}×${h}: ${result.esito}, ${result.foto.length} schermate${result.errori.length ? ' · ERRORI ' + result.errori.join(' | ') : ''}`);
    }
  } finally { await b.close(); save(); }
  const failed = manifest.risultati.some(r => r.esito === 'fallito' || r.esito === 'in-corso');
  console.log(`Foto in ${out}. Guardale tutte a grandezza vera. Risultati: ${path.join(out, 'risultati.json')}`);
  return {out, manifest, failed};
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { const result = await fotografa(await config(), process.argv.slice(2)); process.exitCode = result.failed ? 1 : 0; }
  catch (e) { console.error(e.message); process.exitCode = 1; }
}
