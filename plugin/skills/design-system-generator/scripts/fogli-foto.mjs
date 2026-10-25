// Monta le foto di misura-vincitori.mjs --foto in due fogli per sito, leggibili da chi compila la scheda dalle foto
// (storico/scheda-da-foto.md): foglio-computer.jpg (le foto al computer, due per riga, ognuna con il suo nome) e
// foglio-telefono.jpg (le foto al telefono in fila). Nessuna dipendenza nuova: il foglio è una pagina disegnata da
// Chromium. Uso: node scripts/fogli-foto.mjs <cartella dei risultati> (quella che contiene foto/)
import {readdirSync, existsSync, writeFileSync, rmSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {avvia} from './lib/comune.mjs';

const cartella = resolve(process.argv[2] || '.');
const foto = join(cartella, 'foto');
if (!existsSync(foto)) { console.error(`Non c'è ${foto}: lancia prima misura-vincitori.mjs --foto`); process.exit(2); }
const b = await avvia('chromium');
const p = await b.newPage({deviceScaleFactor: 1});
let fatti = 0;
for (const sito of readdirSync(foto).sort()) {
  const dir = join(foto, sito);
  const tutte = readdirSync(dir).filter(f => /^[ct]-\d+\.jpg$/.test(f)).sort();
  for (const [lato, prefisso, colonne, larghezza] of [['computer', 'c-', 2, 720], ['telefono', 't-', 4, 300]]) {
    const scelte = tutte.filter(f => f.startsWith(prefisso));
    if (!scelte.length) continue;
    const html = `<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#222;font:14px sans-serif;color:#fff}
      .g{display:grid;grid-template-columns:repeat(${colonne},${larghezza}px);gap:8px;padding:8px}figure{margin:0}img{width:100%;display:block}
      figcaption{padding:2px 0 4px}</style><div class="g">${scelte.map(f => `<figure><figcaption>${sito} · ${f.replace('.jpg', '')}</figcaption><img src="${f}"></figure>`).join('')}</div>`;
    await p.setViewportSize({width: colonne * larghezza + 8 * (colonne + 1), height: 400});
    // una pagina scritta in memoria non può leggere i file locali: il foglio si scrive accanto alle foto e si apre da lì
    const pagina = join(dir, `.foglio-${lato}.html`); writeFileSync(pagina, html);
    await p.goto(pathToFileURL(pagina).href, {waitUntil: 'load'}); rmSync(pagina);
    await p.screenshot({path: join(dir, `foglio-${lato}.jpg`), type: 'jpeg', quality: 72, fullPage: true});
    fatti++;
  }
}
await b.close();
console.log(`${fatti} fogli in ${foto}`);
