// Una tavola per guardare le copie una per una prima di contarle (storico/LEGGIMI.md, «Le edizioni passate»): una riga
// per sito con il nome e le foto c-01, c-03, c-05, c-07 al computer e t-01 al telefono. Si guarda ogni riga e si
// segna nell'elenco dei siti `qualita`: buona, parziale o rotta. Nessuna dipendenza nuova: la tavola è una pagina
// disegnata da Chromium. Uso: node scripts/strisce-copie.mjs <cartella dei risultati> [siti per tavola, 13]
//   → strisce-1.jpg, strisce-2.jpg… nella cartella dei risultati
import {readdirSync, existsSync, writeFileSync, rmSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {avvia} from './lib/comune.mjs';

const cartella = resolve(process.argv[2] || '.');
const perTavola = +(process.argv[3] || 13);
const foto = join(cartella, 'foto');
if (!existsSync(foto)) { console.error(`Non c'è ${foto}: lancia prima misura-vincitori.mjs --foto`); process.exit(2); }
const SCELTE = ['c-01', 'c-03', 'c-05', 'c-07', 't-01'];
const siti = readdirSync(foto).sort();
const b = await avvia('chromium');
const p = await b.newPage({deviceScaleFactor: 1, viewport: {width: 1450, height: 400}});
let n = 0;
for (let i = 0; i < siti.length; i += perTavola) {
  const righe = siti.slice(i, i + perTavola).map(s => `<div class="r"><span>${s}</span>${SCELTE.map(f => {
    const nome = `${s}/${f}.jpg`;
    return existsSync(join(foto, nome)) ? `<img class="${f[0]}" src="${nome}">` : `<i class="${f[0]}">manca ${f}</i>`;
  }).join('')}</div>`).join('');
  const html = `<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#fff;font:12px sans-serif}
    .r{display:flex;align-items:center;height:150px;border-bottom:4px solid #fff}span{width:250px;flex:none;padding-left:4px}
    img,i{height:150px;object-fit:cover;object-position:top;display:block;flex:none}.c{width:240px}.t{width:69px}
    i{background:#eee;font-style:normal;display:grid;place-items:center}</style>${righe}`;
  // una pagina scritta in memoria non può leggere i file locali: la tavola si scrive accanto alle foto
  const pagina = join(foto, '.strisce.html'); writeFileSync(pagina, html);
  await p.goto(pathToFileURL(pagina).href, {waitUntil: 'load'}); rmSync(pagina);
  await p.screenshot({path: join(cartella, `strisce-${++n}.jpg`), type: 'jpeg', quality: 70, fullPage: true});
}
await b.close();
console.log(`${n} tavole in ${cartella}`);
