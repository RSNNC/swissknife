// Libera lo spazio delle prove che non servono più, senza cancellare niente subito (references/esecuzione.md, «Le prove
// che non servono più»). Tocca soltanto le cartelle che chi coordina ha segnato «superata» quando la fase si è chiusa: una
// cartella senza stato vale come aperta. Di una cartella superata toglie solo immagini: restano testi, JSON, codice, video
// e un'immagine per vista.
// Uso, dalla cartella del progetto:
//   node scripts/pulisci.mjs segna <cartella> <aperta|termine|superata> --decisione "chi ha deciso che cosa"
//        scrive <cartella>/stato-fase.json. «termine» è il termine di confronto scelto dal proprietario: non si tocca mai.
//   node scripts/pulisci.mjs [--giorni 14] [--dettagli]    elenca che cosa toglierebbe e quanto spazio libera; non tocca niente
//   node scripts/pulisci.mjs --applica [--giorni 14]       sposta quei file in .swissknife/cestino/<data>/, stessi percorsi
//   node scripts/pulisci.mjs ripristina <data>             li rimette dov'erano
//   node scripts/pulisci.mjs svuota [--conserva 30] [--applica]   elenca, e con --applica cancella, i cestini più vecchi
// Un'immagine resta se: è tracciata da git; una pagina o un documento la cita (i JSON e i log dentro la cartella superata
// non contano: elencano tutti i loro fotogrammi); sta fra le risorse di una pagina (immagini/, assets/…); è l'unica della
// sua vista; sta in una sottocartella con un altro stato. Lo spazio torna libero quando il cestino si svuota.
import {execFileSync} from 'node:child_process';
import {existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync} from 'node:fs';
import {basename, dirname, extname, join, relative, resolve, sep} from 'node:path';
import {pathToFileURL} from 'node:url';

export const STATI = ['aperta', 'termine', 'superata'], NOME_STATO = 'stato-fase.json';
const CESTINO = join('.swissknife', 'cestino'), GIORNO = 86400000;
const IMMAGINE = /\.(png|jpe?g|webp|avif|gif)$/i, TESTO = /\.(md|json|html?|css|m?js|svg|txt|log|ya?ml|toml|tsx?|jsx|svelte|vue)$/i;
const DATI = /\.(json|txt|log)$/i, SALTA = new Set(['.git', 'node_modules']);
const RISORSE = new Set(['immagini', 'images', 'img', 'assets', 'public', 'pubblico', 'static', 'media', 'icone', 'icons', 'fonts', 'caratteri']);
const MASSIMO_TESTO = 20e6;

function visita(dir, fuori) {
  for (const v of readdirSync(dir, {withFileTypes: true})) {
    const p = join(dir, v.name);
    if (v.isDirectory()) { if (!SALTA.has(v.name) && !p.endsWith(sep + CESTINO)) visita(p, fuori); }
    else if (v.isFile()) fuori.push(p); // i collegamenti simbolici non si seguono
  }
  return fuori;
}

// I file tracciati. Fuori da un repository nessuno; se git non risponde per un altro motivo ci si ferma.
function tracciati(radice) {
  const env = {...process.env, LC_ALL: 'C', LANGUAGE: 'C'}; // il messaggio si riconosce solo in inglese
  try { execFileSync('git', ['-C', radice, 'rev-parse', '--git-dir'], {stdio: ['ignore', 'pipe', 'pipe'], env}); }
  catch (e) { if (/not a git repository/i.test(String(e.stderr))) return new Set(); throw new Error(`git non risponde: ${String(e.stderr || e.message).trim()}`); }
  const r = execFileSync('git', ['-C', radice, 'ls-files', '-z', '--', '.'], {maxBuffer: 1 << 29, env});
  return new Set(r.toString('utf8').split('\0').filter(Boolean).map(f => resolve(radice, f)));
}

export function leggiStato(file) {
  const s = JSON.parse(readFileSync(file, 'utf8'));
  if (!STATI.includes(s.stato) || !Number.isFinite(Date.parse(s.data))) throw new Error(`${file}: stato o data non validi`);
  return s;
}

// La vista: stessa cartella, stesso nome senza misura, numero del fotogramma ed estensione.
export function vista(file) {
  const nome = basename(file).replace(/\.[^.]+$/, '').replace(/\d+x\d+(x\d+)?/g, '').replace(/([-_]?f?\d+)+$/i, '').replace(/[-_]+/g, '-');
  return join(dirname(file), nome);
}
const larghezza = f => +(/(\d+)x\d+/.exec(basename(f))?.[1] || 0);

export function piano(radice, {giorni = 14, adesso = Date.now()} = {}) {
  radice = resolve(radice);
  const tutti = visita(radice, []), stati = new Map();
  for (const f of tutti) if (basename(f) === NOME_STATO) stati.set(dirname(f), leggiStato(f));
  const statoDi = f => { for (let d = dirname(f); ; d = dirname(d)) { if (stati.has(d)) return {dir: d, ...stati.get(d)}; if (d === radice || d === dirname(d)) return null; } };
  const matura = s => s?.stato === 'superata' && adesso - Date.parse(s.data) >= giorni * GIORNO;
  const attese = [...stati].filter(([, s]) => s.stato === 'superata' && !matura(s)).map(([d]) => relative(radice, d));
  const immagini = tutti.filter(f => IMMAGINE.test(f)), candidate = immagini.filter(f => matura(statoDi(f)));
  if (!candidate.length) return {radice, togli: [], tenute: {}, attese, stati: stati.size, byte: 0};

  const git = tracciati(radice), citate = new Set(), perNome = new Map();
  for (const f of candidate) { const n = basename(f); perNome.set(n, [...(perNome.get(n) || []), f]); }
  const insieme = new Set(candidate);
  for (const t of tutti) {
    if (!TESTO.test(t) || basename(t) === NOME_STATO || (DATI.test(t) && matura(statoDi(t)))) continue;
    if (lstatSync(t).size > MASSIMO_TESTO) throw new Error(`${relative(radice, t)}: testo oltre 20 MB, non posso controllare che cosa cita`);
    const testo = readFileSync(t, 'utf8');
    for (const m of testo.matchAll(/[^\s"'`()<>|,;=\[\]{}]*\.(?:png|jpe?g|webp|avif|gif)\b/gi)) {
      let c = m[0]; try { c = decodeURIComponent(c); } catch {}
      c = c.replace(/^file:\/\//, '').replace(/^\.\//, '');
      if (c.includes('*')) { // «foto-*.png»: tutte quelle che corrispondono
        const re = new RegExp(`(^|/)${c.replace(/^(\.\.?\/)+/, '').replace(/[.+?^$\\]/g, '\\$&').replace(/\*+/g, '[^/]*')}$`);
        for (const f of candidate) if (re.test(f)) citate.add(f);
        continue;
      }
      const esatte = [resolve(dirname(t), c), resolve(radice, c.replace(/^\/+/, '')), c].filter(f => insieme.has(f));
      if (esatte.length) { esatte.forEach(f => citate.add(f)); continue; }
      // Un percorso scritto da un'altra cartella, o solo il nome: nel dubbio restano tutti quelli che finiscono così.
      const coda = c.replace(/^(\.\.?\/)+/, '').replace(/^\/+/, '');
      for (const f of perNome.get(basename(c)) || []) if (f.endsWith(sep + coda)) citate.add(f);
    }
  }
  const tenute = {}, togli = [], viste = new Map();
  const tieni = (f, perche) => { (tenute[perche] ||= []).push(f); };
  for (const f of candidate) { const v = vista(f); viste.set(v, [...(viste.get(v) || []), f]); }
  for (const gruppo of viste.values()) {
    const libere = [];
    for (const f of gruppo) {
      if (git.has(f)) tieni(f, 'tracciata da git');
      else if (citate.has(f)) tieni(f, 'citata');
      else if (relative(radice, dirname(f)).split(sep).some(p => RISORSE.has(p.toLowerCase()))) tieni(f, 'risorsa di una pagina');
      else libere.push(f);
    }
    // una per vista: la più larga, e fra i fotogrammi l'ultimo (la scena composta, come in cancello.mjs)
    if (libere.length === gruppo.length) { libere.sort((a, b) => larghezza(a) - larghezza(b) || a.localeCompare(b, 'en', {numeric: true})); tieni(libere.pop(), 'una per vista'); }
    togli.push(...libere);
  }
  const voci = togli.map(f => ({file: relative(radice, f), byte: lstatSync(f).size, fase: relative(radice, statoDi(f).dir) || '.'}));
  return {radice, togli: voci, tenute: Object.fromEntries(Object.entries(tenute).map(([k, v]) => [k, v.map(f => relative(radice, f))])), attese, stati: stati.size, byte: voci.reduce((n, v) => n + v.byte, 0)};
}

export function applica(p, adesso = new Date()) {
  const base = adesso.toISOString().replace(/[:.]/g, '-'), dir = join(p.radice, CESTINO, base);
  if (!p.togli.length) return null;
  mkdirSync(dir, {recursive: true});
  // il cestino non deve finire in git
  writeFileSync(join(p.radice, CESTINO, '.gitignore'), '*\n');
  writeFileSync(join(dir, 'elenco.json'), JSON.stringify({data: adesso.toISOString(), file: p.togli}, null, 1));
  for (const {file} of p.togli) { const a = join(dir, 'file', file); mkdirSync(dirname(a), {recursive: true}); renameSync(join(p.radice, file), a); }
  return base;
}

export function ripristina(radice, nome) {
  if (!nome || basename(nome) !== nome || nome.startsWith('.')) throw new Error('serve il nome del cestino');
  const dir = join(resolve(radice), CESTINO, nome), {file} = JSON.parse(readFileSync(join(dir, 'elenco.json'), 'utf8'));
  const esito = {rimessi: 0, occupati: []};
  for (const v of file) {
    const da = join(dir, 'file', v.file), a = join(resolve(radice), v.file);
    if (!existsSync(da)) continue;
    if (existsSync(a)) { esito.occupati.push(v.file); continue; } // non si sovrascrive un file nato dopo
    mkdirSync(dirname(a), {recursive: true}); renameSync(da, a); esito.rimessi++;
  }
  if (!esito.occupati.length) rmSync(dir, {recursive: true});
  return esito;
}

export function scaduti(radice, {conserva = 30, adesso = Date.now()} = {}) {
  const dir = join(resolve(radice), CESTINO);
  if (!existsSync(dir)) return [];
  return readdirSync(dir, {withFileTypes: true}).filter(v => v.isDirectory() && existsSync(join(dir, v.name, 'elenco.json'))).map(v => {
    const e = JSON.parse(readFileSync(join(dir, v.name, 'elenco.json'), 'utf8'));
    return {nome: v.name, dir: join(dir, v.name), data: e.data, byte: e.file.reduce((n, x) => n + x.byte, 0)};
  }).filter(c => adesso - Date.parse(c.data) >= conserva * GIORNO);
}

const mb = n => n >= 1e9 ? `${(n / 1e9).toFixed(1)} GB` : `${(n / 1e6).toFixed(1)} MB`;

// Le immagini lasciate nei worktree dei worker: si segnalano, non si toccano (possono avere lavoro non unito).
function neiWorktree(radice) {
  const dir = join(radice, '.claude', 'worktrees');
  if (!existsSync(dir)) return [];
  return readdirSync(dir, {withFileTypes: true}).filter(v => v.isDirectory()).map(v => {
    const f = visita(join(dir, v.name), []).filter(x => IMMAGINE.test(x));
    return {nome: join('.claude', 'worktrees', v.name), n: f.length, byte: f.reduce((s, x) => s + lstatSync(x).size, 0)};
  }).filter(v => v.n);
}

function principale(argv) {
  const opz = {}, pos = [], valore = new Set(['giorni', 'conserva', 'decisione']);
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith('--')) { pos.push(argv[i]); continue; }
    const k = argv[i].slice(2);
    if (valore.has(k)) opz[k] = argv[++i]; else if (['applica', 'dettagli'].includes(k)) opz[k] = true; else throw new Error(`opzione sconosciuta: --${k}`);
  }
  const numero = (k, d) => { const n = opz[k] === undefined ? d : Number(opz[k]); if (!(n >= 0)) throw new Error(`--${k} vuole un numero di giorni`); return n; };
  const radice = process.cwd(), [comando, ...resto] = pos;
  if (comando === 'segna') {
    const [cartella, stato] = resto, dir = resolve(radice, cartella || '');
    if (!cartella || !STATI.includes(stato) || !opz.decisione?.trim()) throw new Error('uso: segna <cartella> <aperta|termine|superata> --decisione "…"');
    if (!dir.startsWith(radice + sep) || !existsSync(dir)) throw new Error(`${cartella}: non è una cartella del progetto`);
    const file = join(dir, NOME_STATO), prima = existsSync(file) ? leggiStato(file) : null;
    if (prima?.stato === 'termine' && stato === 'superata') throw new Error(`${cartella} è il termine di confronto scelto dal proprietario: prima segnala «aperta», con la sua decisione`);
    writeFileSync(file, JSON.stringify({stato, data: new Date().toISOString(), decisione: opz.decisione.trim(), ...(prima ? {prima: {stato: prima.stato, data: prima.data, decisione: prima.decisione}} : {})}, null, 2) + '\n');
    console.log(`${cartella}: ${stato}`);
  } else if (comando === 'ripristina') {
    const e = ripristina(radice, resto[0]);
    console.log(`rimessi ${e.rimessi} file`);
    if (e.occupati.length) { console.log(`${e.occupati.length} restano nel cestino, al loro posto c'è già un file:\n  ${e.occupati.join('\n  ')}`); process.exitCode = 1; }
  } else if (comando === 'svuota') {
    const c = scaduti(radice, {conserva: numero('conserva', 30)});
    for (const x of c) { if (opz.applica) rmSync(x.dir, {recursive: true}); console.log(`${opz.applica ? 'cancellato' : 'da cancellare'} ${x.nome} (${mb(x.byte)})`); }
    if (!c.length) console.log('nessun cestino scaduto');
  } else if (comando) throw new Error(`comando sconosciuto: ${comando}`);
  else {
    const giorni = numero('giorni', 14), p = piano(radice, {giorni});
    if (!p.stati) console.log(`Nessuna cartella ha uno stato: niente da togliere. Si segna con «segna» quando una fase si chiude.`);
    const fasi = new Map();
    for (const v of p.togli) { const f = fasi.get(v.fase) || {n: 0, byte: 0}; f.n++; f.byte += v.byte; fasi.set(v.fase, f); }
    for (const [f, x] of fasi) console.log(`${f}: ${x.n} immagini, ${mb(x.byte)}`);
    if (opz.dettagli) for (const v of p.togli) console.log(`  ${v.file}`);
    for (const [k, v] of Object.entries(p.tenute)) console.log(`restano ${v.length}: ${k}`);
    if (p.attese.length) console.log(`superate da meno di ${giorni} giorni: ${p.attese.join(', ')}`);
    for (const w of neiWorktree(radice)) console.log(`WORKTREE ${w.nome}: ${w.n} immagini, ${mb(w.byte)}. Controlla che il lavoro sia unito, poi «git worktree remove»`);
    if (opz.applica && p.togli.length) { const n = applica(p); console.log(`SPOSTATE ${p.togli.length} immagini (${mb(p.byte)}) in ${join(CESTINO, n)}. Per tornare indietro: ripristina ${n}`); }
    else console.log(`${opz.applica ? 'Niente da spostare' : `In tutto ${p.togli.length} immagini, ${mb(p.byte)}. Non ho toccato niente: --applica le sposta nel cestino`}`);
    const s = scaduti(radice); if (s.length) console.log(`${s.length} cestini hanno più di 30 giorni: «svuota» li elenca`);
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try { principale(process.argv.slice(2)); } catch (e) { console.error(`pulisci: ${e.message}`); process.exitCode = 2; }
}
