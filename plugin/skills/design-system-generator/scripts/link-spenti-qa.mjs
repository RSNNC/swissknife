// Un link dentro una frase si vede come link (presidi, sezione 4): in ogni pagina, al computer e al telefono, i link
// che stanno in mezzo ad altro testo e non hanno né la sottolineatura né un colore diverso dal testo intorno. Le righe
// di elenco che sono tutte un link (il menu, l'indice, le domande con la freccia, i titoli delle voci) non contano: lì il
// link è la riga.
// Uso: node scripts/link-spenti-qa.mjs [chromium|firefox|webkit] [filtro]
import {config, url, filtra, avvia, tocco, pagina, assesta} from './lib/comune.mjs';
const c = await config();
const [motore = 'chromium', filtro = ''] = process.argv.slice(2);
const b = await avvia(motore); const trovati = new Set();
for (const [w, h] of [[1440, 900], [390, 844]]) for (const pg of filtra(c.pagine, filtro)) {
  const ctx = await b.newContext({viewport: {width: w, height: h}, locale: c.lingua, ...tocco(motore, w < 900)});
  const err = []; const p = pagina(await ctx.newPage(), err);
  await p.goto(url(c, pg), {waitUntil: 'networkidle'}).catch(() => {}); await p.waitForTimeout(pg.attesa ?? c.attesa);
  if (pg.dopo) await pg.dopo(p).catch(() => {});
  await assesta(p);
  const r = await p.evaluate(() => [...document.querySelectorAll('a[href]')].filter(a => {
    // un link che è una riga intera (menu, indice, righe con la freccia, titoli delle voci) non è «in linea»
    if (!a.getClientRects().length || /\bpill\b/.test(a.className) || getComputedStyle(a).display !== 'inline') return false;
    // il blocco di testo che contiene il link: se ha altro testo oltre al link, il link sta in una frase
    const blocco = a.parentElement.closest('p, li, dd, td, figcaption, blockquote, label');
    if (!blocco || blocco.closest('nav, header, [role=navigation]')) return false;
    // il testo che scorre con il link: quello del suo riquadro (il primo antenato che non è in linea) che arriva al link
    // senza attraversare riquadri. Il nome di una riga con la città sotto (.sotto è un blocco) non è una frase.
    const riquadro = (() => { let e = a.parentElement; while (e !== blocco && getComputedStyle(e).display === 'inline') e = e.parentElement; return e; })();
    const scorre = n => { for (let e = n.parentElement; e && e !== riquadro; e = e.parentElement) if (getComputedStyle(e).display !== 'inline') return false; return true; };
    const w = document.createTreeWalker(riquadro, NodeFilter.SHOW_TEXT); let resto = '';
    for (let n; (n = w.nextNode());) if (!a.contains(n) && scorre(n)) resto += n.textContent;
    if (resto.replace(/\s+/g, ' ').trim().length < 3) return false;
    const s = getComputedStyle(a), q = getComputedStyle(riquadro);
    return !s.textDecorationLine.includes('underline') && s.color === q.color;
  }).map(a => `«${a.textContent.trim().slice(0, 40)}» in ${a.parentElement.closest('[class]')?.className.split(' ')[0] ?? a.parentElement.tagName.toLowerCase()}`));
  for (const x of r) trovati.add(`${pg.nome} ${w}: ${x}`);
  await ctx.close();
}
await b.close();
console.log(trovati.size ? [...trovati].join('\n') + `\n${trovati.size} link dentro una frase non si vedono` : 'Ogni link dentro una frase si vede');
process.exitCode = trovati.size ? 1 : 0;
