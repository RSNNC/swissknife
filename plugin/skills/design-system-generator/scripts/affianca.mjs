// Due foto una accanto all'altra alla stessa misura, per il giudizio a coppie (references/giudizio.md): un foglio con A
// a sinistra e B a destra e un secondo foglio con le posizioni scambiate, perché chi giudica tende a preferire un lato.
// Uso: node scripts/affianca.mjs <foto A> <foto B> <uscita senza estensione> [--nomi "nome di A,nome di B"] [--larghezza 760]
//   → <uscita>-ab.jpg e <uscita>-ba.jpg. Ogni foto è ridotta alla stessa larghezza; le altezze restano quelle vere.
import {existsSync, mkdirSync, rmSync, writeFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {avvia} from './lib/comune.mjs';

const opz = {}, posizionali = [];
for (let i = 2; i < process.argv.length; i++) { const a = process.argv[i]; if (a.startsWith('--')) opz[a.slice(2)] = process.argv[++i]; else posizionali.push(a); }
const [fa, fb, uscitaArg] = posizionali;
if (!fa || !fb || !uscitaArg) { console.error('Uso: node scripts/affianca.mjs <foto A> <foto B> <uscita senza estensione> [--nomi "A,B"] [--larghezza 760]'); process.exit(2); }
for (const f of [fa, fb]) if (!existsSync(f)) { console.error(`Non trovo la foto: ${f}`); process.exit(2); }
const [na = 'A', nb = 'B'] = (opz.nomi || '').split(',').map(x => x.trim()).filter(Boolean);
const larghezza = +(opz.larghezza || 760), uscita = resolve(uscitaArg);
if (!(larghezza >= 100)) { console.error('--larghezza: un numero di pixel, almeno 100'); process.exit(2); }
mkdirSync(dirname(uscita), {recursive: true});
const pulito = t => t.replace(/[<&]/g, '');
const b = await avvia('chromium'), p = await b.newPage({deviceScaleFactor: 1});
await p.setViewportSize({width: larghezza * 2 + 24, height: 100});
for (const [sigla, coppia] of [['ab', [[na, fa], [nb, fb]]], ['ba', [[nb, fb], [na, fa]]]]) {
  const html = `<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#1c1c1c;font:15px sans-serif;color:#fff}
    .g{display:grid;grid-template-columns:repeat(2,${larghezza}px);gap:8px;padding:8px;align-items:start}figure{margin:0}img{width:100%;display:block}figcaption{padding:0 0 4px;font-weight:600}</style>
    <div class="g">${coppia.map(([nome, foto], i) => `<figure><figcaption>${i ? 'Destra' : 'Sinistra'}: ${pulito(nome)}</figcaption><img src="${pathToFileURL(resolve(foto)).href}"></figure>`).join('')}</div>`;
  // una pagina scritta in memoria non può leggere i file locali: il foglio si scrive su disco e si apre da lì
  const pagina = `${uscita}.${sigla}.html`; writeFileSync(pagina, html);
  await p.goto(pathToFileURL(pagina).href, {waitUntil: 'load'}); rmSync(pagina);
  const rotte = await p.evaluate(() => [...document.images].filter(i => !i.naturalWidth).length);
  if (rotte) { console.error('Una foto non si apre come immagine'); await b.close(); process.exit(1); }
  await p.screenshot({path: `${uscita}-${sigla}.jpg`, type: 'jpeg', quality: 84, fullPage: true});
}
await b.close();
console.log(`Fogli a coppie: ${uscita}-ab.jpg (${na} a sinistra) e ${uscita}-ba.jpg (${nb} a sinistra)`);
