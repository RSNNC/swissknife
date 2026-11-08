// Fixture sintetiche: dettagli osservabili e limiti, senza un modello estetico da trasferire.
import assert from 'node:assert/strict';
import {avvia} from './lib/comune.mjs';
import {registra, leggi} from './lib/movimento.mjs';
const motore = process.argv[2] || 'chromium';
const b = await avvia(motore);
let n = 0;
const prova = (nome, fn) => { fn(); console.log(`ok ${++n} ${motore}: ${nome}`); };
try {
  const ctx = await b.newContext();
  await ctx.addInitScript(registra);
  const p = await ctx.newPage();
  await p.goto('data:text/html,<body><div id="x">Esempio</div><svg><path id="tratto" d="M0 0 L1 1"/></svg><canvas></canvas>');
  await p.evaluate(() => {
    const el = document.querySelector('#x');
    window.__movimento.gesto = {comando: 'apri'};
    window.animazione = el.animate([
      {opacity: 0, transform: 'translateX(0px)', offset: 0, easing: 'steps(2, end)'},
      {opacity: .6, transform: 'translateX(35px)', offset: .25, easing: 'ease-in'},
      {opacity: 1, transform: 'translateX(100px)', offset: 1},
    ], {duration: 380, delay: 25, endDelay: 40, iterations: 3, direction: 'alternate', fill: 'both'});
    window.animazione.pause();
  });
  const r = await p.evaluate(leggi);
  const v = r.voci.find(x => x.tipo === 'waapi');
  prova('keyframe completi, valori intermedi, offset ed easing per tratto', () => {
    assert.equal(v.keyframes.length, 3); assert.equal(v.keyframes[1].offset, .25);
    assert.equal(Number(v.keyframes[1].opacity), .6); assert.match(v.keyframes[1].transform, /35px/);
    assert.match(v.keyframes[0].easing, /steps/);
  });
  prova('timing conserva ritardi, ripetizioni, direzione e fill', () => {
    assert.equal(v.durata, 380); assert.equal(v.ritardo, 25); assert.equal(v.timing.endDelay, 40);
    assert.equal(v.ripetizioni, 3); assert.equal(v.direzione, 'alternate'); assert.equal(v.fill, 'both');
  });
  prova('bersaglio, geometria, timeline e gesto conservati', () => {
    assert.equal(v.bersaglio, 'div#x'); assert.ok(v.geometria.w > 0);
    assert.equal(v.timeline.tipo, 'DocumentTimeline'); assert.equal(v.gesto.comando, 'apri');
  });
  await p.evaluate(() => window.animazione.cancel());
  await p.waitForTimeout(80);
  const annullata = await p.evaluate(leggi, true);
  prova('annullamento riconducibile alla stessa animazione', () => {
    assert.ok(annullata.eventi.some(e => e.evento === 'cancel' && e.avvio === v.t));
  });
  await p.addStyleTag({content: '#x::before{content:"";display:block;width:4px;height:4px;animation:traccia 60ms ease-in-out 2 alternate both}@keyframes traccia{from{opacity:.1}to{opacity:.9}}'});
  await p.waitForTimeout(180);
  const css = await p.evaluate(leggi, true);
  prova('animazione CSS breve su pseudo-elemento conserva keyframe e identità', () => {
    const x = css.voci.find(x => x.prop === 'traccia'); assert.ok(x);
    assert.equal(x.pseudo, '::before'); assert.match(x.bersaglio, /#x.*::before/);
    assert.equal(x.durata, 60); assert.equal(x.ripetizioni, 2); assert.equal(x.direzione, 'alternate');
    assert.equal(Number(x.keyframes[0].opacity), .1);
  });
  await p.evaluate(async () => {
    const el = document.querySelector('#x');
    for (let i = 0; i < 5; i++) {
      el.style.height = `${10 + i}px`; el.style.color = `rgb(${i * 20}, 0, 0)`;
      document.querySelector('#tratto').setAttribute('d', `M0 0 L${i + 2} 4`);
      await new Promise(resolve => requestAnimationFrame(resolve));
    }
  });
  const mut = await p.evaluate(leggi, true);
  prova('campioni di valori layout/colore e tracciati SVG', () => {
    const x = mut.fotogrammi.find(x => x.bersaglio === 'div#x');
    assert.match(x.prop, /height/); assert.match(x.prop, /color/);
    assert.ok(x.campioni.some(s => s.valori.height === '14px'));
    assert.ok(mut.fotogrammi.find(x => x.bersaglio === 'path#tratto').campioni.some(s => s.valori.d === 'M0 0 L6 4'));
  });
  await p.evaluate(() => {
    // Contratto del wrapper, senza fingere un rendering della libreria reale.
    window.gsap = {to(t, v) { return {duration: () => v.duration}; }, timeline() { return {duration() { return 99; }, fromTo() { return this; }}; }};
    const vars = {duration: .7, ease: 'back.out(2)', repeat: 2, repeatDelay: .1, yoyo: true,
      stagger: {each: .03, from: 'center'}, scrollTrigger: {trigger: '#x', start: 'top 80%', end: 'bottom 20%', scrub: .4, pin: true},
      x: 80, y: 20, opacity: .4, scale: .8, rotate: 30, color: '#123456', width: 200, height: 100};
    gsap.to('#x', vars);
    gsap.timeline({defaults: {duration: .2}}).fromTo('#x', {opacity: 0}, {opacity: 1, duration: .5}, '<+=0.1');
  });
  const gs = await p.evaluate(leggi, true);
  prova('configurazione GSAP conserva proprietà oltre la sesta, repeat e scroll trigger', () => {
    const x = gs.gsap.find(x => x.tipo === 'to'); assert.ok(x.prop.includes('height'));
    assert.equal(x.configurazione.repeatDelay, .1); assert.equal(x.yoyo, true);
    assert.equal(x.configurazione.scrollTrigger.start, 'top 80%'); assert.equal(x.configurazione.scrollTrigger.scrub, .4);
    assert.equal(x.configurazione.stagger.from, 'center');
  });
  prova('timeline conserva partenza, arrivo, posizione e configurazione', () => {
    const x = gs.gsap.find(x => x.tipo === 'linea.fromTo'); assert.deepEqual(x.da, {opacity: 0});
    assert.equal(x.posizione, '<+=0.1'); assert.equal(x.linea.configurazione.defaults.duration, .2);
    assert.equal(x.durata, .5, 'la durata del padre non è quella del tween');
  });
  prova('canvas dichiarato come limite, non spacciato per misurato', () => {
    assert.equal(gs.librerie.canvas, 1); assert.ok(gs.limiti.some(x => /interno non misurato/.test(x)));
  });
  await p.emulateMedia({reducedMotion: 'reduce'});
  await p.evaluate(() => document.querySelector('#x').animate([{opacity: 0}, {opacity: 1}], {duration: 1}));
  const rid = await p.evaluate(leggi, true);
  prova('variante ridotta conserva valori e condizione, non solo conteggi', () => {
    assert.equal(rid.voci[0].ridotto, true); assert.equal(rid.voci[0].durata, 1); assert.equal(rid.voci[0].keyframes.length, 2);
  });
  await p.waitForTimeout(40);
  await p.evaluate(leggi, true);
  const fermo = await p.evaluate(leggi);
  prova('controprova: pagina ferma non inventa animazioni né campioni', () => {
    assert.equal(fermo.voci.length, 0); assert.equal(fermo.fotogrammi.length, 0);
  });
  const timeline = await p.evaluate(() => {
    if (!window.ScrollTimeline) return false;
    document.querySelector('#x').animate([{opacity: .2}, {opacity: .8}], {timeline: new ScrollTimeline({source: document.documentElement, axis: 'block'})});
    return true;
  });
  if (timeline) {
    const t = await p.evaluate(leggi, true);
    prova('timeline di scorrimento riconosciuta con sorgente e asse', () => {
      const a = t.voci.find(v => v.timeline?.tipo === 'ScrollTimeline'); assert.ok(a); assert.equal(a.timeline.asse, 'block'); assert.equal(a.timeline.source, 'html');
    });
  } else console.log(`non supportato ${motore}: ScrollTimeline`);
  // Il limite deve essere osservabile: non eliminare record senza dichiararlo.
  await p.evaluate(() => { for (let i = 0; i < 5010; i++) document.querySelector('#x').animate([{opacity: 0}, {opacity: 1}], {duration: 0}); });
  const limite = await p.evaluate(leggi, true);
  prova('tagli alla raccolta dichiarati esplicitamente', () => { assert.equal(limite.voci.length, 5000); assert.ok(limite.tagli.voci >= 10); });
  // Fra un gesto e l'altro (passo.mjs) la registrazione si spegne: niente cresce finché non si riaccende.
  await p.evaluate(() => { window.__movimento.spegni(); const el = document.querySelector('#x');
    el.animate([{opacity: 0}, {opacity: 1}], {duration: 300}); el.style.transform = 'translateX(7px)'; });
  await p.waitForTimeout(40);
  const spento = await p.evaluate(leggi, true);
  await p.evaluate(() => { window.__movimento.accendi(); const el = document.querySelector('#x');
    el.animate([{opacity: 0}, {opacity: 1}], {duration: 300}); el.style.transform = 'translateX(9px)'; });
  await p.waitForTimeout(40);
  const acceso = await p.evaluate(leggi, true);
  prova('spenta non registra nulla, riaccesa riprende', () => {
    assert.equal(spento.voci.length, 0); assert.equal(spento.fotogrammi.length, 0);
    assert.ok(acceso.voci.some(v => v.tipo === 'waapi')); assert.ok(acceso.fotogrammi.some(f => f.bersaglio === 'div#x'));
  });
  // Un elemento tolto dalla pagina resta nel resoconto con il suo nome, senza che la registrazione lo tenga in memoria.
  await p.evaluate(() => { const el = Object.assign(document.createElement('i'), {id: 'via'}); document.body.append(el); el.style.opacity = '.5'; });
  await p.waitForTimeout(20);
  await p.evaluate(() => document.querySelector('#via').remove());
  const tolto = await p.evaluate(leggi, true);
  prova('elementi tolti riconoscibili per nome', () => { assert.ok(tolto.fotogrammi.some(f => f.bersaglio === 'i#via')); });
  await ctx.close();
  console.log(`${n} prove motion passate in ${motore}`);
} finally { await b.close(); }
