// Le prove del repertorio (references/repertorio.md): repertorio/prova.html in un browser vero, meccanismo per
// meccanismo, a metà gesto e dopo. Poi la controprova: le stesse prove su copie del repertorio guastate apposta
// (l'uscita tolta, il segno che non scivola, la fisarmonica che scatta, l'icona ferma, «riduci il movimento» ignorato)
// devono trovare il guasto. Chromium sempre; Firefox e WebKit se si avviano (prepara-motori.sh firefox, webkit).
// Uso: PLAYWRIGHT=/percorso/node_modules/playwright/index.mjs node scripts/repertorio-test.mjs
import {createServer} from 'node:http';
import {readFileSync, writeFileSync, mkdtempSync, cpSync, rmSync, existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve, dirname, extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {avvia} from './lib/comune.mjs';

const qui = dirname(fileURLToPath(import.meta.url));
const REPERTORIO = resolve(qui, '../repertorio');
const TIPI = {'.html': 'text/html; charset=utf-8', '.css': 'text/css', '.mjs': 'text/javascript', '.js': 'text/javascript'};
const servi = cartella => new Promise(ok => {
  const s = createServer((q, r) => { const f = join(cartella, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!f.startsWith(cartella) || !existsSync(f)) { r.writeHead(404); r.end(); return; } r.writeHead(200, {'content-type': TIPI[extname(f)] || 'application/octet-stream'}); r.end(readFileSync(f)); });
  s.listen(0, '127.0.0.1', () => ok({s, url: `http://127.0.0.1:${s.address().port}/prova.html`}));
});
const aspetta = ms => new Promise(r => setTimeout(r, ms));

// ---------- Le prove: ognuna restituisce null se va, o il difetto in parole ----------
async function apri(browser, url, opz = {}) {
  const ctx = await browser.newContext({viewport: {width: 1280, height: 900}, ...opz}); const p = await ctx.newPage();
  const errori = []; p.on('pageerror', e => errori.push(e.message));
  await p.goto(url); await p.waitForFunction(() => document.documentElement.hasAttribute('data-pronta'), null, {timeout: 10000});
  await aspetta(400); // l'entrata della pagina
  return {ctx, p, errori};
}
const PROVE = {
  'finestra: resta in vista mentre esce, poi si chiude': async p => {
    await p.click('#apri-f1'); await aspetta(400);
    const [aperta, esce] = await p.evaluate(() => { document.querySelector('#f1-annulla').click(); const d = document.querySelector('#f1'); return [d.open, d.hasAttribute('data-uscita')]; });
    if (!aperta || !esce) return `subito dopo «Annulla» aperta=${aperta}, in uscita=${esce}: si è chiusa di colpo`;
    await aspetta(500); if (await p.evaluate(() => document.querySelector('#f1').open)) return 'dopo l\'uscita è ancora aperta';
    return null;
  },
  'finestra: riaperta mentre esce, resta aperta': async p => {
    await p.click('#apri-f1'); await aspetta(400);
    await p.evaluate(() => { document.querySelector('#f1-annulla').click(); window.repertorio.apriFinestra('f1'); });
    await aspetta(500); const [aperta, esce] = await p.evaluate(() => { const d = document.querySelector('#f1'); return [d.open, d.hasAttribute('data-uscita')]; });
    if (!aperta || esce) return `riaperta durante l'uscita: aperta=${aperta}, ancora in uscita=${esce}`;
    await p.evaluate(() => window.repertorio.chiudiFinestra('f1')); await aspetta(400); return null;
  },
  'finestra: Esc e il clic fuori passano dall\'uscita': async p => {
    await p.click('#apri-f1'); await aspetta(400); await p.keyboard.press('Escape');
    const esc = await p.evaluate(() => [document.querySelector('#f1').open, document.querySelector('#f1').hasAttribute('data-uscita')]);
    await aspetta(500); await p.click('#apri-f1'); await aspetta(400); await p.mouse.click(8, 8);
    const fuori = await p.evaluate(() => [document.querySelector('#f1').open, document.querySelector('#f1').hasAttribute('data-uscita')]);
    await aspetta(500);
    if (!(esc[0] && esc[1])) return `con Esc: aperta=${esc[0]}, in uscita=${esc[1]}`;
    if (!(fuori[0] && fuori[1])) return `con il clic fuori: aperta=${fuori[0]}, in uscita=${fuori[1]}`;
    return null;
  },
  'scambia: prima esce la vecchia, poi entra la nuova': async p => {
    const subito = await p.evaluate(() => { document.querySelector('#scambia').click(); return [document.querySelector('#vecchio').hasAttribute('data-uscita'), document.querySelector('#nuovo').hidden]; });
    await aspetta(500); const dopo = await p.evaluate(() => [document.querySelector('#vecchio').hidden, document.querySelector('#nuovo').hidden, document.querySelector('#nuovo').classList.contains('entra')]);
    if (!subito[0] || !subito[1]) return `subito: la vecchia in uscita=${subito[0]}, la nuova ancora nascosta=${subito[1]}`;
    if (!dopo[0] || dopo[1] || !dopo[2]) return `dopo: vecchia nascosta=${dopo[0]}, nuova nascosta=${dopo[1]}, nuova entrata=${dopo[2]}`;
    return null;
  },
  'menu: esce prima di sparire': async p => {
    await p.click('#menu-b'); await aspetta(300);
    const subito = await p.evaluate(() => { window.repertorio.chiudiMenu({focus: false}); const m = document.querySelector('#m1'); return [m.hidden, m.hasAttribute('data-uscita')]; });
    await aspetta(400); const dopo = await p.evaluate(() => document.querySelector('#m1').hidden);
    if (subito[0] || !subito[1]) return `subito dopo la chiusura: nascosto=${subito[0]}, in uscita=${subito[1]}`;
    if (!dopo) return 'dopo l\'uscita il menu è ancora lì';
    return null;
  },
  'fisarmonica: si apre scorrendo, la riga sotto scende': async p => {
    const h0 = await p.evaluate(() => document.querySelector('#d1').offsetHeight);
    await p.evaluate(() => document.querySelector('#d1 > summary').click()); await aspetta(90);
    const meta = await p.evaluate(() => document.querySelector('#d1').getBoundingClientRect().height);
    await aspetta(500); const h1 = await p.evaluate(() => document.querySelector('#d1').offsetHeight);
    if (!(meta > h0 + 1 && meta < h1 - 1)) return `a metà gesto alta ${Math.round(meta)} px, chiusa ${h0}, aperta ${h1}: è scattata`;
    return null;
  },
  'fisarmonica: riaperta mentre si chiude, resta aperta': async p => {
    if (!await p.evaluate(() => document.querySelector('#d1').open)) { await p.evaluate(() => document.querySelector('#d1 > summary').click()); await aspetta(500); }
    await p.evaluate(() => document.querySelector('#d1 > summary').click()); await aspetta(40);
    await p.evaluate(() => document.querySelector('#d1 > summary').click()); await aspetta(500);
    return await p.evaluate(() => document.querySelector('#d1').open) ? null : 'riaperta durante la chiusura, si è chiusa lo stesso';
  },
  'fisarmonica: nello stesso gruppo la prima esce mentre la seconda entra': async p => {
    if (!await p.evaluate(() => document.querySelector('#d1').open)) { await p.evaluate(() => document.querySelector('#d1 > summary').click()); await aspetta(500); }
    const subito = await p.evaluate(() => { document.querySelector('#d2 > summary').click(); return [document.querySelector('#d1').open, document.querySelector('#d2').open]; });
    await aspetta(500); const dopo = await p.evaluate(() => [document.querySelector('#d1').open, document.querySelector('#d2').open]);
    if (!subito[0] || !subito[1]) return `subito: la prima aperta=${subito[0]}, la seconda aperta=${subito[1]} (la prima si è chiusa di colpo?)`;
    if (dopo[0] || !dopo[1]) return `dopo: la prima aperta=${dopo[0]}, la seconda aperta=${dopo[1]}`;
    return null;
  },
  'schede: il segno della scelta scivola, il pannello arriva dal lato giusto': async p => {
    const x = () => p.evaluate(() => new DOMMatrix(getComputedStyle(document.querySelector('#tabs > .segno-scelta')).transform).m41);
    const [da, a] = await p.evaluate(() => [document.querySelector('#t1').offsetLeft, document.querySelector('#t3').offsetLeft]);
    const lato = await p.evaluate(() => { document.querySelector('#t3').click(); return document.querySelector('#p3').getAttribute('data-scivola'); });
    await aspetta(90); const meta = await x(); await aspetta(500); const fine = await x();
    await p.evaluate(() => document.querySelector('#t1').click()); await aspetta(400);
    if (!(meta > da + 1 && meta < a - 1)) return `a metà gesto il segno è a ${Math.round(meta)} px (da ${da} a ${a}): è saltato`;
    if (Math.abs(fine - a) > 1) return `alla fine il segno è a ${Math.round(fine)} px, la scheda scelta a ${a}`;
    if (lato !== 'avanti') return `il pannello della scheda a destra arriva da «${lato}»`;
    return null;
  },
  'spunta: si disegna dopo un tocco, quella già messa no': async p => {
    const r = await p.evaluate(() => { const c = document.querySelector('#c1'); c.click(); return [c.hasAttribute('data-tocca'), getComputedStyle(c, '::before').animationName, document.querySelector('#c2').hasAttribute('data-tocca')]; });
    await p.evaluate(() => document.querySelector('#c1').click()); await aspetta(300);
    if (!r[0] || r[1] !== 'disegna-spunta') return `toccata: data-tocca=${r[0]}, animazione «${r[1]}»`;
    if (r[2]) return 'la spunta già messa si ridisegna all\'apertura';
    return null;
  },
  'icone vive: la freccia accenna al passaggio': async p => {
    await p.hover('#vai'); await aspetta(350);
    const t = await p.evaluate(() => getComputedStyle(document.querySelector('#vai .iv-spinge')).transform);
    await p.mouse.move(5, 5); await aspetta(300);
    return t && t !== 'none' ? null : 'al passaggio la freccia resta ferma';
  },
  'cambiaVista: se ne arriva un altro mentre esce, vale l\'ultimo': async p => {
    const r = await p.evaluate(async () => { const v = document.querySelector('#vista'); let n = 0; const a = window.repertorio.cambiaVista(v, () => { n++; v.textContent = 'X'; }); const b = window.repertorio.cambiaVista(v, () => { n++; v.textContent = 'Y'; }); await Promise.all([a, b]); return [v.textContent, n]; });
    return r[0] === 'Y' && r[1] === 1 ? null : `testo «${r[0]}», disegnate ${r[1]} viste`;
  },
  'percorso: le tappe restano ferme, vale l\'ultimo passo': async p => {
    const r = await p.evaluate(async () => { const t = document.querySelector('#percorso .tappe'); t.__stessa = true; window.vaiAlPasso(1); await window.vaiAlPasso(2); const s = document.querySelector('#percorso .tappe'); return [s.__stessa === true, s.children[2].getAttribute('aria-current'), document.querySelector('#scena').textContent]; });
    await p.evaluate(() => window.vaiAlPasso(0)); await aspetta(500);
    if (!r[0]) return 'le tappe sono state ridisegnate';
    if (r[1] !== 'step' || r[2] !== 'Fatto') return `dopo due passi di fila: tappa corrente ${r[1]}, scena «${r[2]}»`;
    return null;
  },
  'dietro: si spegne solo se il progetto lo sceglie, e si riaccende': async p => {
    // si spengono i pezzi della pagina, i nipoti di body (qui le sezioni di main), non main: le cose fisse stanno a quel livello
    const filtro = () => p.evaluate(() => getComputedStyle(document.querySelector('#sez-uscite')).filter);
    await p.click('#apri-f1'); await aspetta(600); const senza = await filtro();
    await p.evaluate(() => window.repertorio.chiudiFinestra('f1')); await aspetta(400);
    await p.evaluate(() => { document.documentElement.dataset.dietro = 'spento'; });
    await p.click('#apri-f1'); await aspetta(700); const con = await filtro();
    await p.evaluate(() => window.repertorio.chiudiFinestra('f1')); await aspetta(800); const dopo = await filtro();
    await p.evaluate(() => { delete document.documentElement.dataset.dietro; });
    if (senza !== 'none') return `senza la scelta del progetto il resto si spegne lo stesso (${senza})`;
    if (con === 'none') return 'con la scelta del progetto il resto non si spegne';
    if (dopo !== 'none') return `chiusa la finestra il resto resta spento (${dopo})`;
    return null;
  },
  'foglio dal basso: lascia in vista la pagina di partenza, toccarla riporta lì': async p => {
    await p.click('#apri-basso'); await aspetta(500);
    const [hb, hp] = await p.evaluate(() => [document.querySelector('#basso').getBoundingClientRect().height, document.querySelector('#palco').getBoundingClientRect().height]);
    const palco = await p.evaluate(() => { const r = document.querySelector('#palco').getBoundingClientRect(); return [r.left + 20, r.top + 6]; });
    await p.mouse.click(...palco); await aspetta(500);
    const chiuso = await p.evaluate(() => !document.querySelector('#basso').hasAttribute('data-aperto'));
    if (hb > hp * .9 + 1) return `il foglio copre ${Math.round(hb / hp * 100)}% del palco`;
    if (!chiuso) return 'toccando la pagina di partenza il foglio resta';
    return null;
  },
};
// «Riduci il movimento» (del sistema, e con l'interruttore): tutto arriva subito, niente esce, niente accenna
async function provaRidotto(browser, url) {
  const difetti = [];
  for (const [nome, opz, prima] of [['del sistema', {reducedMotion: 'reduce'}, null], ['con l\'interruttore', {}, '#movimento']]) {
    const {ctx, p} = await apri(browser, url, opz);
    try {
      if (prima) await p.click(prima);
      await p.click('#apri-f1'); await aspetta(100);
      const r = await p.evaluate(() => { document.querySelector('#f1-annulla').click(); const d = document.querySelector('#f1'); return [d.open, d.hasAttribute('data-uscita')]; });
      if (r[0] || r[1]) difetti.push(`${nome}: subito dopo «Annulla» la finestra è ancora aperta (in uscita=${r[1]})`);
      await p.hover('#vai'); await aspetta(300);
      const t = await p.evaluate(() => getComputedStyle(document.querySelector('#vai .iv-spinge')).transform);
      if (t && t !== 'none') difetti.push(`${nome}: la freccia si sposta lo stesso (${t})`);
    } finally { await ctx.close(); }
  }
  return difetti.length ? difetti.join('; ') : null;
}

async function tutte(browser, url) {
  const esiti = {};
  const {ctx, p, errori} = await apri(browser, url);
  try { for (const [nome, prova] of Object.entries(PROVE)) { try { esiti[nome] = await prova(p); } catch (e) { esiti[nome] = `la prova si è fermata: ${String(e).split('\n')[0]}`; } } }
  finally { await ctx.close(); }
  esiti['riduci il movimento: tutto subito, niente accenna'] = await provaRidotto(browser, url);
  if (errori.length) esiti['nessun errore nella pagina'] = errori.join(' | ');
  else esiti['nessun errore nella pagina'] = null;
  return esiti;
}

// ---------- Le copie guastate apposta: ogni guasto deve far fallire la sua prova ----------
const GUASTI = [
  {nome: 'l\'uscita tolta', file: 'movimento.mjs', da: "if (ridotto() || !el.isConnected", a: "if (true || !el.isConnected", fallisce: ['finestra: resta in vista mentre esce, poi si chiude', 'scambia: prima esce la vecchia, poi entra la nuova', 'menu: esce prima di sparire']},
  {nome: 'il segno che non scivola', file: 'movimento.css', da: 'pointer-events: none; transition: transform var(--d-medio)', a: 'pointer-events: none; --spenta: transform var(--d-medio)', fallisce: ['schede: il segno della scelta scivola, il pannello arriva dal lato giusto']},
  {nome: 'la fisarmonica che scatta', file: 'movimento.mjs', da: "{duration: durata, easing: curva, fill: 'forwards'}", a: "{duration: 0, easing: curva, fill: 'forwards'}", fallisce: ['fisarmonica: si apre scorrendo, la riga sotto scende']},
  {nome: 'l\'icona ferma', file: 'movimento.css', da: ':is(a, button, summary):is(:hover, :focus-visible) .iv-spinge { transform', a: '.mai-cosi .iv-spinge { transform', fallisce: ['icone vive: la freccia accenna al passaggio']},
  {nome: '«riduci il movimento» ignorato', file: 'movimento.mjs', da: "if (ridotto() || !el.isConnected", a: "if (!el.isConnected", fallisce: ['riduci il movimento: tutto subito, niente accenna']},
  {nome: 'il resto sempre spento', file: 'movimento.css', da: '[data-dietro="spento"]:has(dialog:modal:not([data-uscita]))', a: ':root:has(dialog:modal:not([data-uscita]))', fallisce: ['dietro: si spegne solo se il progetto lo sceglie, e si riaccende']},
];

let falliti = 0, fatti = 0;
const motori = ['chromium', 'firefox', 'webkit'];
for (const motore of motori) {
  let browser;
  try { browser = await avvia(motore); } catch (e) { if (motore === 'chromium') throw e; console.log(`${motore}: non si avvia qui (${String(e).split('\n')[0].slice(0, 120)}): saltato, si prepara con prepara-motori.sh ${motore}`); continue; }
  try {
    const {s, url} = await servi(REPERTORIO);
    try {
      for (const [nome, difetto] of Object.entries(await tutte(browser, url))) { fatti++; if (difetto) { falliti++; console.log(`NO  ${motore}: ${nome} — ${difetto}`); } else console.log(`ok  ${motore}: ${nome}`); }
    } finally { s.close(); }
    if (motore !== 'chromium') continue; // la controprova basta in un motore: prova gli strumenti, non il browser
    for (const g of GUASTI) {
      const d = mkdtempSync(join(tmpdir(), 'repertorio-guasto-')); cpSync(REPERTORIO, d, {recursive: true});
      const f = join(d, g.file), t = readFileSync(f, 'utf8');
      if (!t.includes(g.da)) { falliti++; console.log(`NO  controprova «${g.nome}»: il punto da guastare non c'è più in ${g.file} (aggiornare il guasto)`); rmSync(d, {recursive: true, force: true}); continue; }
      writeFileSync(f, t.replace(g.da, g.a));
      const {s, url} = await servi(d);
      try {
        const esiti = await tutte(browser, url); fatti++;
        const mancati = g.fallisce.filter(n => !esiti[n]);
        if (mancati.length) { falliti++; console.log(`NO  controprova «${g.nome}»: non se ne accorge ${mancati.map(n => `«${n}»`).join(', ')}`); }
        else console.log(`ok  controprova «${g.nome}»: ${g.fallisce.map(n => `«${n.split(':')[0]}» lo trova`).join(', ')}`);
      } finally { s.close(); rmSync(d, {recursive: true, force: true}); }
    }
  } finally { await browser.close(); }
}
console.log(`\n${fatti - falliti}/${fatti} ${falliti ? 'con difetti' : 'tutte a posto'}`);
process.exit(falliti ? 1 : 0);
