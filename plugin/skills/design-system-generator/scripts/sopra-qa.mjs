// «Chi sta sopra e chi sta dietro si distinguono» (presidi, sezione 5), su ogni pagina, al computer e al telefono.
// Sempre:
// - con una finestra modale aperta le cose fisse non si spostano (un filtro o una trasformazione su chi le contiene le
//   sposterebbe) e la finestra resta accesa (il pixel del suo margine resta chiaro);
// - chiusa la finestra, la pagina torna com'era (filtro e trasparenza dei pezzi uguali a prima);
// - le cose della configurazione che vanno sopra («sopra»): aperte e chiuse (con «chiudi» o con Esc), la pagina torna
//   com'era.
// Le scelte del progetto, da metodo.config.mjs (con profilo: 'progetto-a' valgono quelle di progetto-a):
// - dietro: 'filtro' — il resto si spegne con un filtro sui pezzi: con la finestra aperta i pezzi sono tutti spenti,
//   la cosa sopra no, e i fogli di lato (dialog aperti con show(), e quelli di «fogli») non stanno dentro un pezzo
//   che si spegne;
// - copertura: 0.9 — al telefono ciò che va sopra copre al massimo quella quota dello schermo.
// I pezzi sono quelli di «pezzi» in metodo.config.mjs. Uso: node scripts/sopra-qa.mjs [chromium|firefox|webkit] [filtro]
import {config, url, filtra, avvia, tocco, pagina, assesta, inFoto} from './lib/comune.mjs';
const c = await config();
const [motore = 'chromium', filtro = ''] = process.argv.slice(2);
const dietro = c.dietro ?? (c.profilo === 'progetto-a' ? 'filtro' : null);
const copertura = c.copertura ?? (c.profilo === 'progetto-a' ? 0.9 : null);
const b = await avvia(motore);
const esiti = []; let no = 0;
const ok = (v, t) => { esiti.push(`${v ? 'ok ' : 'NO '} ${t}`); if (!v) no++; };
const P = c.pezzi;
// com'è ogni pezzo della pagina: filtro e trasparenza, per dire se torna com'era
const stato = p => p.evaluate(P => [...document.querySelectorAll(P)].filter(el => el.getClientRects().length).map(el => { const s = getComputedStyle(el); return `${s.filter}|${s.opacity}`; }).join(';'), P);
const spentiTra = (p, escluso) => p.evaluate(([P, sel]) => { const el = sel ? document.querySelector(sel) : null; const l = [...document.querySelectorAll(P)].filter(x => x.getClientRects().length && x !== el && !(el && x.contains(el))); return {spenti: l.filter(x => getComputedStyle(x).filter !== 'none').length, tutti: l.length, acceso: !el || getComputedStyle(el).filter === 'none'}; }, [P, escluso]);

for (const [w, h] of [[1440, 900], [390, 844]]) for (const pg of filtra(c.pagine, filtro)) {
  const ctx = await b.newContext({viewport: {width: w, height: h}, locale: c.lingua, ...tocco(motore, w < 900)});
  const err = []; const p = pagina(await ctx.newPage(), err);
  await p.goto(url(c, pg), {waitUntil: 'networkidle'}).catch(e => err.push(e.message.split('\n')[0]));
  await p.waitForTimeout(pg.attesa ?? c.attesa); if (pg.dopo) await pg.dopo(p).catch(e => err.push(e.message)); await assesta(p);
  const dove = `${pg.nome} ${w}`;
  // 1. con il filtro: i fogli di lato fuori dai pezzi che si spengono
  if (dietro === 'filtro') {
    const dentro = await p.evaluate(([P, fogli]) => [...document.querySelectorAll(['dialog[open]:not(:modal)', fogli].filter(Boolean).join(', '))].filter(d => { for (let a = d.parentElement; a && a !== document.body; a = a.parentElement) if (a.matches(P)) return true; return false; }).map(d => d.id || d.getAttribute('class')), [P, c.fogli || '']);
    ok(!dentro.length, `${dove}: nessun foglio di lato dentro un pezzo che si spegne${dentro.length ? ' — ' + dentro.join(', ') : ''}`);
  }
  // 2. una finestra modale: cose fisse ferme, finestra accesa, (con il filtro) pezzi spenti; chiusa, tutto com'era
  const fissi = () => p.evaluate(() => [...document.querySelectorAll('body *')].filter(el => !el.closest('dialog') && getComputedStyle(el).position === 'fixed' && el.getClientRects().length).map(el => { const r = el.getBoundingClientRect(); return `${(el.getAttribute('class') || el.tagName.toLowerCase()).split(' ')[0]} ${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.width)}×${Math.round(r.height)}`; }));
  const prima = await fissi();
  const statoPrima = await stato(p);
  await p.evaluate(() => { const d = document.createElement('dialog'); d.id = 'metodo-prova-sopra'; d.style.cssText = 'padding:32px;background:#fff;color:#000;border:0'; d.innerHTML = '<p>Prova</p><p>Prova</p>'; document.body.append(d); d.showModal(); });
  await p.waitForTimeout(800);
  const dopo = await fissi();
  const foto = await inFoto(p, () => p.locator('#metodo-prova-sopra').screenshot());
  const pixel = await p.evaluate(async src => { const im = new Image(); im.src = src; await im.decode(); const k = document.createElement('canvas'); k.width = im.width; k.height = im.height; const g = k.getContext('2d'); g.drawImage(im, 0, 0); return [...g.getImageData(6, im.height >> 1, 1, 1).data].slice(0, 3); }, 'data:image/png;base64,' + foto.toString('base64'));
  if (dietro === 'filtro') {
    const s = await spentiTra(p, null);
    ok(s.tutti > 0 && s.spenti === s.tutti, `${dove}: finestra aperta, pezzi spenti ${s.spenti} su ${s.tutti}`);
  }
  ok(pixel.every(v => v > 245), `${dove}: la finestra resta accesa (pixel del margine ${pixel})`);
  ok(JSON.stringify(prima) === JSON.stringify(dopo), `${dove}: le cose fisse non si spostano${JSON.stringify(prima) === JSON.stringify(dopo) ? '' : ` — ${prima.join(' | ')} → ${dopo.join(' | ')}`}`);
  await p.evaluate(() => { const d = document.getElementById('metodo-prova-sopra'); d.close(); d.remove(); }); await p.waitForTimeout(800);
  ok(await stato(p) === statoPrima, `${dove}: chiusa la finestra, la pagina torna com'era`);
  if (err.length) ok(false, `${dove}: errori nella pagina — ${err.join(' | ')}`);
  await ctx.close();
}
// 3. le cose che vanno sopra, dalla configurazione
for (const s of (c.sopra || []).filter(x => !filtro || x.nome.includes(filtro))) for (const [w, h] of s.telefono === false ? [[1440, 900]] : [[390, 844]]) {
  const ctx = await b.newContext({viewport: {width: w, height: h}, locale: c.lingua, ...tocco(motore, w < 900)});
  const err = []; const p = pagina(await ctx.newPage(), err);
  await p.goto(new URL(s.url, c.base).href, {waitUntil: 'networkidle'}); await p.waitForTimeout(c.attesa); await assesta(p);
  const statoPrima = await stato(p);
  await s.apri(p); await p.waitForTimeout(900);
  const quota = await p.evaluate(sel => { const el = document.querySelector(sel); return el ? +(el.getBoundingClientRect().height / innerHeight).toFixed(3) : null; }, s.elemento);
  ok(quota !== null, `${s.nome} ${w}: aperto (${s.elemento})`);
  if (dietro === 'filtro' && quota !== null) {
    const r = await spentiTra(p, s.elemento);
    ok(r.spenti === r.tutti && r.acceso, `${s.nome} ${w}: aperto, spenti ${r.spenti} su ${r.tutti}, lui acceso: ${r.acceso}`);
  }
  if (copertura && w < 640 && quota !== null) ok(quota <= copertura + .005, `${s.nome} ${w}: copre ${quota} dello schermo (al massimo ${copertura})`);
  // chiuso, la pagina torna com'era: con «chiudi» della configurazione, altrimenti con Esc (le finestre si chiudono così)
  if (s.chiudi) await s.chiudi(p).catch(e => err.push(e.message)); else await p.keyboard.press('Escape');
  await p.waitForTimeout(1200);
  ok(await stato(p) === statoPrima, `${s.nome} ${w}: chiuso${s.chiudi ? '' : ' con Esc'}, la pagina torna com'era${s.chiudi ? '' : ' (se non si chiude con Esc, indica «chiudi» in metodo.config.mjs)'}`);
  if (err.length) ok(false, `${s.nome} ${w}: errori nella pagina — ${err.join(' | ')}`);
  await ctx.close();
}
console.log(motore + (dietro ? '' : ' (dietro non dichiarato: non si controlla come si distingue il resto)') + '\n' + (process.env.TUTTI ? esiti : esiti.filter(e => e.startsWith('NO'))).join('\n') + `\n${esiti.length - no} ok, ${no} NO`);
await b.close();
process.exitCode = no ? 1 : 0;
