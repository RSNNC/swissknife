// «Le tendine» (presidi, sezione 4), su ogni pagina, al computer e al telefono:
// - con tendine: 'sistema' (o profilo: 'progetto-a'), cioè quando il progetto disegna le sue tendine, nessun <select> si
//   mostra da sé: ogni tendina è il pulsante del sistema (role=combobox) con il select vero nascosto. Si guarda tutto il
//   documento, non solo lo schermo: conta anche il select di una finestra chiusa o di un modulo più in basso (il 24/10
//   è sfuggito proprio così, in una finestra);
// - ogni tendina che si vede si apre con un clic: compare l'elenco (role=listbox) con le voci (role=option) e la
//   scelta segnata (aria-selected); freccia giù e Invio scelgono la voce dopo, e il select vero resta in pari; Esc chiude.
// Davide, 24/10/2026: «questo nel design system c'è perché l'avevamo già sistemato ma vedo che nel contact form della
// sezione documenti, in "motivo", non l'hai fatto». Per le tendine dentro una finestra, la pagina della configurazione
// la apre con «dopo». Uso: node scripts/tendine-qa.mjs [chromium|firefox|webkit] [filtro]
import {config, url, filtra, avvia, tocco, pagina, assesta} from './lib/comune.mjs';
const c = await config();
const [motore = 'chromium', filtro = ''] = process.argv.slice(2);
const sistema = (c.tendine ?? (c.profilo === 'progetto-a' ? 'sistema' : null)) === 'sistema';
const b = await avvia(motore);
const esiti = []; let no = 0;
const ok = (v, t) => { esiti.push(`${v ? 'ok ' : 'NO '} ${t}`); if (!v) no++; };

for (const [w, h] of [[1440, 900], [390, 844]]) for (const pg of filtra(c.pagine, filtro)) {
  const ctx = await b.newContext({viewport: {width: w, height: h}, locale: c.lingua, ...tocco(motore, w < 900)});
  const err = []; const p = pagina(await ctx.newPage(), err);
  await p.goto(url(c, pg), {waitUntil: 'networkidle'}).catch(e => err.push(e.message.split('\n')[0]));
  await p.waitForTimeout(pg.attesa ?? c.attesa); if (pg.dopo) await pg.dopo(p).catch(e => err.push(e.message)); await assesta(p);
  const dove = `${pg.nome} ${w}`;
  // 1. i select che si mostrano da sé (non nascosti dalla tendina del sistema)
  const nativi = await p.evaluate(() => [...document.querySelectorAll('select')].filter(s => !s.hidden && getComputedStyle(s).display !== 'none')
    .map(s => s.id || s.name || s.getAttribute('aria-label') || 'senza nome'));
  if (sistema && nativi.length) ok(false, `${dove}: tendine che aprono l'elenco del sistema operativo — ${nativi.join(', ')}`);
  // 2. le tendine del sistema che si vedono: si aprono, scelgono, restano in pari, si chiudono
  const quante = await p.locator('[role="combobox"][aria-haspopup="listbox"]').count();
  for (let i = 0; i < quante; i++) {
    const t = p.locator('[role="combobox"][aria-haspopup="listbox"]').nth(i);
    if (!(await t.isVisible())) continue;
    const nome = (await t.getAttribute('id')) || `tendina ${i + 1}`;
    await t.scrollIntoViewIfNeeded(); await t.click(); await p.waitForTimeout(250);
    const aperta = await t.evaluate(el => {
      const l = document.getElementById(el.getAttribute('aria-controls'));
      if (!l || l.hidden || !l.getClientRects().length) return null;
      const v = [...l.querySelectorAll('[role="option"]')];
      return {ruolo: l.getAttribute('role'), voci: v.length, scelta: v.findIndex(o => o.getAttribute('aria-selected') === 'true'), espansa: el.getAttribute('aria-expanded')};
    });
    ok(aperta && aperta.ruolo === 'listbox' && aperta.voci > 0 && aperta.scelta >= 0 && aperta.espansa === 'true', `${dove}: ${nome} apre l'elenco del sistema con la scelta segnata${aperta ? '' : ' — non si apre'}`);
    if (!aperta) continue;
    const prima = await t.evaluate(el => el.parentElement.querySelector('select')?.selectedIndex ?? -1);
    await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
    const dopo = await t.evaluate(el => { const s = el.parentElement.querySelector('select'); return {i: s?.selectedIndex ?? -1, n: s?.options.length ?? 0, testo: el.textContent.trim(), voce: s?.options[s.selectedIndex]?.textContent.trim(), espansa: el.getAttribute('aria-expanded')}; });
    const atteso = Math.min(prima + 1, dopo.n - 1);
    ok(dopo.i === atteso && dopo.testo === dopo.voce && dopo.espansa === 'false', `${dove}: ${nome} con freccia e Invio sceglie la voce dopo e il select resta in pari (${prima} → ${dopo.i}, «${dopo.testo}»)`);
    await t.click(); await p.waitForTimeout(200); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    const chiusa = await t.evaluate(el => { const l = document.getElementById(el.getAttribute('aria-controls')); return el.getAttribute('aria-expanded') === 'false' && (!l || l.hidden); });
    ok(chiusa, `${dove}: ${nome} si chiude con Esc`);
    // se Esc ha chiuso anche la finestra che la contiene, la si riapre per le tendine dopo
    if (pg.dopo && !(await t.isVisible())) await pg.dopo(p).catch(() => {});
  }
  if (err.length) ok(false, `${dove}: errori nella pagina — ${err.slice(0, 3).join(' | ')}`);
  await ctx.close();
}
await b.close();
console.log(esiti.join('\n') || 'Nessuna tendina nelle pagine');
console.log(no ? `${no} problemi con le tendine` : 'Le tendine si aprono tutte nel riquadro del sistema');
process.exitCode = no ? 1 : 0;
