// Ciò che sembra un pulsante lo è (presidi, sezione 4): in ogni pagina, al computer e al telefono, le scritte che hanno
// l'aspetto dei pulsanti e non si toccano né contengono niente da toccare.
// L'aspetto si ricava dai pulsanti veri della pagina (bordo tutto intorno o fondo pieno, angoli, colori): una scritta
// con lo stesso aspetto che non si tocca richiede revisione. Se mancano pulsanti reali, il controllo dichiara
// la lacuna e non usa un modello visivo predefinito. I risultati sono indizi da verificare nel contesto.
// Il ritratto di un'altra interfaccia (la finestra di un'app ricostruita nella pagina, uno schermo d'esempio) contiene
// per forza cose che sembrano pulsanti. Il progetto lo dichiara in «ricostruzioni» (un selettore): ciò che contiene è
// elencato a parte e non conta come conflitto, ma resta da guardare che alla persona si presenti come un ritratto
// (una cornice, una didascalia) e che dentro non ci sia niente che si aspetti di poter premere.
// Uso: node scripts/pulsanti-finti-qa.mjs [chromium|firefox|webkit] [filtro]
import {config, url, filtra, avvia, tocco, pagina, assesta} from './lib/comune.mjs';
const c = await config();
const [motore = 'chromium', filtro = ''] = process.argv.slice(2);
const b = await avvia(motore); const trovati = new Set(); const ritratti = new Set(); const senzaEsempi = new Set();
for (const [w, h] of [[1440, 900], [390, 844]]) for (const pg of filtra(c.pagine, filtro)) {
  const ctx = await b.newContext({viewport: {width: w, height: h}, locale: c.lingua, ...tocco(motore, w < 900)});
  const err = []; const p = pagina(await ctx.newPage(), err);
  await p.goto(url(c, pg), {waitUntil: 'networkidle'}).catch(() => {}); await p.waitForTimeout(pg.attesa ?? c.attesa);
  if (pg.dopo) await pg.dopo(p).catch(() => {});
  await assesta(p);
  const r = await p.evaluate(ricostruzioni => {
    const tocca = 'a, button, [role=button], [role=radio], [role=tab], [role=menuitem], [role=option], [role=switch], [role=checkbox], label, summary, input, select, textarea, [tabindex], [onclick]';
    const trasparente = v => v === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(v);
    // l'aspetto di un elemento: bordo tutto intorno (con il suo colore), fondo, angoli tondi come una pillola o no
    // l'aspetto lo può disegnare l'elemento, il suo ::before o ::after (molti siti fanno così il fondo dei pulsanti)
    const aspetto = el => {
      const q = el.getBoundingClientRect();
      // un ::before o ::after conta solo se copre quasi tutto l'elemento (un pallino o una barretta non sono il fondo)
      const copre = s => parseFloat(s.width) >= q.width * .8 && parseFloat(s.height) >= q.height * .8;
      const strati = [getComputedStyle(el), getComputedStyle(el, '::before'), getComputedStyle(el, '::after')].filter((s, k) => !k || (s.content && s.content !== 'none' && copre(s)));
      const ha = s => !trasparente(s.backgroundColor) || ['Top', 'Right', 'Bottom', 'Left'].every(k => parseFloat(s[`border${k}Width`]) >= 1 && s[`border${k}Style`] !== 'none');
      const s = strati.find(ha) || strati[0];
      const bordo = ['Top', 'Right', 'Bottom', 'Left'].every(k => parseFloat(s[`border${k}Width`]) >= 1 && s[`border${k}Style`] !== 'none');
      const fondo = trasparente(s.backgroundColor) ? '' : s.backgroundColor;
      return {bordo, colore: bordo ? s.borderTopColor : '', fondo, pillola: parseFloat(s.borderTopLeftRadius) >= q.height / 2 - 1, q};
    };
    const chiave = a => `${a.bordo ? 'bordo ' + a.colore : ''}|${a.fondo}|${a.pillola}`;
    // i pulsanti veri: solo quelli con un aspetto proprio (un bordo o un fondo), non i link nel testo
    const veri = new Set([...document.querySelectorAll('button, [role=button], a')].filter(el => el.getClientRects().length).map(aspetto)
      .filter(a => (a.bordo || a.fondo) && a.q.height <= 72 && a.q.width > a.q.height * 1.2).map(chiave));
    const finti = [...document.querySelectorAll('body *')].filter(el => {
      if (!el.getClientRects().length || el.closest(tocca) || el.querySelector(tocca)) return false;
      const testo = el.textContent.trim(); if (!testo || testo.length >= 40) return false;
      const a = aspetto(el);
      if (a.q.height > 56 || a.q.width <= a.q.height * 1.6) return false;
      return veri.has(chiave(a)) && (a.bordo || a.fondo);
    }).map(el => ({ritratto: !!(ricostruzioni && el.closest(ricostruzioni)), nome: `${el.tagName.toLowerCase()}.${(el.getAttribute('class') || '').split(' ').join('.')} «${el.textContent.trim().slice(0, 30)}»`}));
    return {finti, aspetti: veri.size};
  }, c.ricostruzioni || '');
  for (const x of r.finti) (x.ritratto ? ritratti : trovati).add(`${pg.nome} ${w}: ${x.nome}`);
  if (!r.aspetti) senzaEsempi.add(pg.nome);
  await ctx.close();
}
await b.close();
if (ritratti.size) console.log(`Dentro una ricostruzione dichiarata (${c.ricostruzioni}), da guardare che si presenti come un ritratto:\n${[...ritratti].map(x => '  ' + x).join('\n')}`);
if (senzaEsempi.size) console.log(`Nessun pulsante da cui imparare l'aspetto in: ${[...senzaEsempi].join(', ')}; analisi non eseguibile senza esempi, serve revisione visiva`);
console.log(trovati.size ? [...trovati].join('\n') + `\n${trovati.size} scritte sembrano pulsanti e non lo sono` : senzaEsempi.size ? 'Nessun conflitto rilevato nelle pagine confrontabili; copertura incompleta' : 'Nessun conflitto rilevato con i pulsanti osservati');
process.exitCode = trovati.size ? 1 : 0;
