// Le larghezze a cui l'impaginazione di una pagina cambia: le soglie delle sue regole @media (larghezza e altezza della
// finestra) e @container (larghezza di un contenitore), lette dai fogli di stile che il browser ha applicato. I difetti
// nascono lì e fra l'una e l'altra: una correzione guardata a due misure rompe quelle di mezzo, e l'elenco dei
// dispositivi non cade per forza su ogni soglia. Per le regole @container cerca a quale larghezza della finestra il
// contenitore attraversa la soglia.
// Uso: node scripts/soglie.mjs <indirizzo | cartella del sito> [--pagina index.html, solo con una cartella] [--da 320] [--a 1920] [--altezza 900] [--json]
//   stampa le soglie con le regole che le usano e le misure da provare: ogni soglia e il pixel prima, il mezzo di ogni
//   intervallo e i due estremi; l'elenco va com'è a esame-impaginazione.mjs (quarto argomento) e alle foto.
// Limiti: non vede i cambi decisi da uno script (matchMedia, ResizeObserver) né i fogli di un altro sito che il browser
// non lascia leggere (li elenca); em e rem valgono 16 px; le soglie d'altezza sono solo elencate.
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';

// ---------- leggere una condizione (senza browser) ----------
const PX = {px: 1, em: 16, rem: 16};
const numero = t => { const m = /^(-?[\d.]+)(px|em|rem)$/.exec(t.trim()); return m ? +m[1] * PX[m[2]] : null; };
const ASSE = {width: 'larghezza', 'inline-size': 'larghezza', height: 'altezza', 'block-size': 'altezza'};
// Il confine è la prima misura intera a cui vale il lato «da qui in su»: la regola cambia fra confine − 1 e confine.
const confine = (segno, v) => segno === '>=' || segno === '<' ? Math.ceil(v) : Math.floor(v) + 1;
const SPECCHIO = {'<': '>', '<=': '>=', '>': '<', '>=': '<='};
// Da «(min-width: 761px) and (width <= 63.125em)» a [{asse: 'larghezza', confine: 761}, {asse: 'larghezza', confine: 1011}]
export function leggiCondizione(testo) {
  const fuori = [];
  for (const [, dentro] of String(testo).matchAll(/\(([^()]+)\)/g)) {
    let m;
    if ((m = /^\s*(min|max)-(width|height|inline-size|block-size)\s*:\s*([^\s]+)\s*$/.exec(dentro))) {
      const v = numero(m[3]); if (v !== null) fuori.push({asse: ASSE[m[2]], confine: confine(m[1] === 'min' ? '>=' : '<=', v)});
    } else if ((m = /^\s*(width|height|inline-size|block-size)\s*(<=|>=|<|>)\s*([^\s]+)\s*$/.exec(dentro))) {
      const v = numero(m[3]); if (v !== null) fuori.push({asse: ASSE[m[1]], confine: confine(m[2], v)});
    } else if ((m = /^\s*([^\s<>=]+)\s*(<=|>=|<|>)\s*(width|height|inline-size|block-size)\s*(?:(<=|>=|<|>)\s*([^\s]+)\s*)?$/.exec(dentro))) {
      const v = numero(m[1]); if (v !== null) fuori.push({asse: ASSE[m[3]], confine: confine(SPECCHIO[m[2]], v)});
      const w = m[4] && numero(m[5]); if (m[4] && w !== null) fuori.push({asse: ASSE[m[3]], confine: confine(m[4], w)});
    }
  }
  return fuori;
}
// Le misure da provare: ogni confine e il pixel prima, il mezzo di ogni intervallo, i due estremi
export function misureDaProvare(confini, da, a) {
  const c = [...new Set(confini)].filter(x => x > da && x <= a).sort((x, y) => x - y), w = new Set([da, a]);
  for (const x of c) { w.add(x - 1); w.add(x); }
  const bordi = [da, ...c, a + 1];
  for (let i = 0; i + 1 < bordi.length; i++) if (bordi[i + 1] - bordi[i] >= 4) w.add(Math.floor((bordi[i] + bordi[i + 1] - 1) / 2));
  return [...w].filter(x => x >= da && x <= a).sort((x, y) => x - y);
}

// ---------- nella pagina ----------
const RACCOGLI = () => {
  const media = [], contenitori = [], illeggibili = [];
  // le regole di stile dentro una regola condizionata (una regola di stile ha anche lei cssRules, per quelle annidate)
  const quante = r => { let n = 0; for (const x of r.cssRules || []) n += (x.constructor.name === 'CSSStyleRule' ? 1 : 0) + (x.cssRules?.length ? quante(x) : 0); return n; };
  const scendi = (regole, da) => { for (const r of regole) {
    const tipo = r.constructor.name;
    if (tipo === 'CSSImportRule') { try { if (r.media?.mediaText) media.push({testo: r.media.mediaText, regole: quante(r.styleSheet || {}), da}); scendi(r.styleSheet?.cssRules || [], r.href || da); } catch { illeggibili.push(r.href || da); } }
    else if (tipo === 'CSSMediaRule') { media.push({testo: r.conditionText || r.media.mediaText, regole: quante(r), da}); scendi(r.cssRules, da); }
    else if (tipo === 'CSSContainerRule') { contenitori.push({testo: r.containerQuery || r.conditionText, nome: r.containerName || '', regole: quante(r), da}); scendi(r.cssRules, da); }
    else if (r.cssRules) scendi(r.cssRules, da);
  } };
  for (const f of document.styleSheets) {
    const da = f.href ? f.href.split('/').pop() : 'pagina';
    if (f.media?.mediaText && f.media.mediaText !== 'all') media.push({testo: f.media.mediaText, regole: 0, da});
    try { scendi(f.cssRules, da); } catch { illeggibili.push(f.href || 'foglio in linea'); }
  }
  for (const s of document.querySelectorAll('source[media]')) media.push({testo: s.media, regole: 0, da: 'immagine'});
  return {media, contenitori, illeggibili};
};
// I contenitori veri della pagina, con un nome per ritrovarli e la larghezza del loro contenuto
const CONTENITORI = () => [...document.querySelectorAll('body *')].filter(e => /inline-size|size/.test(getComputedStyle(e).containerType)).map(e => {
  const s = getComputedStyle(e);
  return {chi: `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : e.classList.length ? '.' + [...e.classList].slice(0, 2).join('.') : ''}`, nomi: s.containerName === 'none' ? [] : s.containerName.split(/\s+/),
    // la misura vera, con i decimali: a 999 px una colonna larga metà finestra misura 499,5 e la regola da 500 non vale
    largo: e.getBoundingClientRect().width - parseFloat(s.borderLeftWidth) - parseFloat(s.borderRightWidth) - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight)};
});

// ---------- lo strumento ----------
const principale = process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (principale) {
  const BANDIERE = ['json'], opz = {}, posizionali = [];
  for (let i = 2; i < process.argv.length; i++) { const x = process.argv[i]; if (!x.startsWith('--')) { posizionali.push(x); continue; } const k = x.slice(2); opz[k] = BANDIERE.includes(k) ? true : process.argv[++i]; }
  const da = +(opz.da ?? 320), a = +(opz.a ?? 1920), altezza = +(opz.altezza ?? 900);
  if (!posizionali[0] || !(da >= 200 && a > da && altezza >= 200)) { console.error('Uso: node scripts/soglie.mjs <indirizzo | cartella del sito> [--pagina index.html, solo con una cartella] [--da 320] [--a 1920] [--altezza 900] [--json]'); process.exit(2); }
  const {avvia} = await import('./lib/comune.mjs'), {origine} = await import('./lib/servi.mjs');
  let indirizzo, server;
  try { ({indirizzo, server} = await origine(posizionali[0], opz.pagina)); } catch (e) { console.error(e.message); process.exit(2); }
  const b = await avvia('chromium'), p = await b.newPage({viewport: {width: 1440, height: altezza}});
  let esito = 0;
  try {
    await p.goto(indirizzo, {waitUntil: 'load'}); await p.evaluate(() => document.fonts.ready);
    const {media, contenitori, illeggibili} = await p.evaluate(RACCOGLI);
    const soglie = new Map();   // «asse confine» → {asse, confine, regole: [testi], quante}
    const segna = (asse, c, testo, quante, extra = {}) => { const k = `${asse} ${c}`; const s = soglie.get(k) || {asse, confine: c, regole: [], quante: 0}; if (!s.regole.includes(testo)) s.regole.push(testo); s.quante += quante; Object.assign(s, extra); soglie.set(k, s); };
    for (const m of media) for (const c of leggiCondizione(m.testo)) segna(c.asse, c.confine, `@media ${m.testo}`, m.regole);
    // @container: a quale larghezza della finestra un contenitore attraversa la soglia. Si misura ogni contenitore a
    // passi di 16 px e si stringe a metà dove il lato cambia.
    const daCercare = contenitori.flatMap(k => leggiCondizione(k.testo).filter(c => c.asse === 'larghezza').map(c => ({...k, confine: c.confine})));
    const nonTrovate = [];
    if (daCercare.length) {
      const misura = async w => { await p.setViewportSize({width: w, height: altezza}); return p.evaluate(CONTENITORI); };
      const passi = []; for (let w = da; w <= a; w += 16) passi.push(w); if (passi.at(-1) !== a) passi.push(a);
      const campioni = []; for (const w of passi) campioni.push([w, await misura(w)]);
      for (const k of daCercare) {
        let trovata = false;
        for (let i = 0; i + 1 < campioni.length; i++) {
          const [w1, c1] = campioni[i], [w2, c2] = campioni[i + 1];
          for (let n = 0; n < Math.min(c1.length, c2.length); n++) {
            if (k.nome && !c1[n].nomi.includes(k.nome)) continue;
            if (c1[n].largo <= 0 || c2[n].largo <= 0 || (c1[n].largo < k.confine) === (c2[n].largo < k.confine)) continue;
            let sotto = w1, sopra = w2; const latoSotto = c1[n].largo < k.confine;
            while (sopra - sotto > 1) { const mezzo = Math.floor((sotto + sopra) / 2), c = (await misura(mezzo))[n]; if (c && (c.largo < k.confine) === latoSotto) sotto = mezzo; else sopra = mezzo; }
            segna('larghezza', sopra, `@container ${k.nome ? k.nome + ' ' : ''}${k.testo} su ${c1[n].chi}`, k.regole); trovata = true;
          }
        }
        if (!trovata) nonTrovate.push(`@container ${k.nome ? k.nome + ' ' : ''}${k.testo}`);
      }
    }
    const larghezze = [...soglie.values()].filter(s => s.asse === 'larghezza').sort((x, y) => x.confine - y.confine);
    const altezze = [...soglie.values()].filter(s => s.asse === 'altezza').sort((x, y) => x.confine - y.confine);
    const misure = misureDaProvare(larghezze.map(s => s.confine), da, a).map(w => `${w}x${altezza}`);
    if (opz.json) console.log(JSON.stringify({pagina: indirizzo, da, a, larghezze, altezze, non_trovate: nonTrovate, illeggibili, misure}, null, 1));
    else {
      console.log(`SOGLIE di ${indirizzo} (larghezze da ${da} a ${a} px)`);
      if (!larghezze.length) console.log('  nessuna soglia di larghezza nelle regole: l\'impaginazione cambia in modo continuo, o la decide uno script');
      for (const s of larghezze) console.log(`  ${String(s.confine).padStart(5)} px  cambia fra ${s.confine - 1} e ${s.confine}${s.confine <= da || s.confine > a ? ' (fuori dalle larghezze chieste)' : ''} · ${s.quante} ${s.quante === 1 ? 'regola' : 'regole'} · ${s.regole.join(' · ')}`);
      for (const s of altezze) console.log(`  altezza ${s.confine} px  cambia fra ${s.confine - 1} e ${s.confine} · ${s.regole.join(' · ')}`);
      for (const x of nonTrovate) console.log(`  NON TROVATA fra ${da} e ${a} px: ${x} (il contenitore non attraversa la soglia, o non è in pagina)`);
      for (const x of [...new Set(illeggibili)]) console.log(`  NON LETTO: ${x} (foglio di un altro sito)`);
      console.log(`Misure da provare (ogni soglia e il pixel prima, il mezzo di ogni intervallo, gli estremi):\n${misure.join(',')}`);
      if (altezze.length) console.log(`Ci sono soglie d'altezza: prova anche gli schermi bassi (${altezze.map(s => `${s.confine - 1} e ${s.confine}`).join(', ')} px).`);
    }
  } catch (e) { console.error(`ERRORE ${e.message.split('\n')[0]}`); esito = 1; }
  await b.close(); server?.close();
  process.exitCode = esito;
}
