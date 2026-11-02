// Il registratore del movimento: gira nella pagina e annota ogni cosa che si muove, mentre si muove, con durata,
// ritardo, curva, ripetizioni, che cosa cambia e su quale elemento. Lo usano passo.mjs (la visita un gesto alla volta:
// dopo ogni gesto dice che cosa si è mosso) e misura-movimento.mjs (la misura uniforme dei riferimenti).
//
// Da dove viene: a progetto-a (21/10/2026) la misura guardava document.getAnimations() a intervalli: dopo 120 ms di mouse
// sopra un comando una risposta da 100 ms era già finita e non si vedeva. Qui si annota dagli eventi del browser
// (transitionrun, animationstart), da Element.animate, da GSAP e da ciò che cambia lo stile a ogni fotogramma.
//
// Che cosa non vede: le librerie impacchettate senza un nome globale non si riconoscono per nome; le loro animazioni si
// vedono lo stesso se passano da CSS o da Element.animate, e come «a fotogrammi» se cambiano lo stile in linea. Il
// movimento disegnato dentro un canvas (WebGL, 2D) non è nel DOM: lo dicono solo le foto in sequenza.

// Va passata così com'è a addInitScript (prima degli script della pagina) o a evaluate (su una pagina già aperta).
export function registra() {
  if (window.__movimento) return;
  const m = window.__movimento = {voci: [], gsap: [], lenis: [], cambi: new Map(), visti: new WeakSet()};
  const nome = el => {
    if (!el || !el.tagName) return '';
    const c = el.classList && el.classList.length ? '.' + [...el.classList].slice(0, 2).join('.') : '';
    return el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + c;
  };
  const tondo = v => typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : null;
  const chiavi = a => { try { return [...new Set((a.effect.getKeyframes() || []).flatMap(f => Object.keys(f)))].filter(k => !['offset', 'easing', 'composite', 'computedOffset'].includes(k)).join(' '); } catch { return ''; } };
  const metti = (tipo, a) => {
    if (!a || m.visti.has(a)) return; m.visti.add(a);
    const t = (a.effect && a.effect.getTiming && a.effect.getTiming()) || {};
    // nelle animazioni CSS la curva sta sui fotogrammi chiave (animation-timing-function), non sull'animazione intera
    let curva = t.easing || '';
    if (curva === 'linear') { try { const k = a.effect.getKeyframes(); if (k[0] && k[0].easing && k[0].easing !== 'linear') curva = k[0].easing; } catch {} }
    m.voci.push({t: Math.round(performance.now()), tipo, prop: a.transitionProperty || a.animationName || chiavi(a), cosa: a.transitionProperty || chiavi(a), durata: tondo(t.duration), ritardo: Math.round(t.delay || 0),
      curva, ripetizioni: t.iterations === Infinity ? 'infinite' : t.iterations, bersaglio: nome(a.effect && a.effect.target) + ((a.effect && a.effect.pseudoElement) || '')});
    if (m.voci.length > 5000) m.voci.splice(0, 1000);
  };
  m.metti = metti;
  const daEvento = e => {
    const el = e.target; if (!el || !el.getAnimations) return;
    const pseudo = e.pseudoElement || '';
    for (const a of el.getAnimations({subtree: true})) {
      if (!a.effect || a.effect.target !== el || (a.effect.pseudoElement || '') !== pseudo) continue;
      if (e.type === 'transitionrun' && a.transitionProperty === e.propertyName) metti('transizione', a);
      if (e.type === 'animationstart' && a.animationName === e.animationName) metti('animazione', a);
    }
  };
  addEventListener('transitionrun', daEvento, true);
  addEventListener('animationstart', daEvento, true);
  const anima = Element.prototype.animate;
  Element.prototype.animate = function (...x) { const a = anima.apply(this, x); try { metti('waapi', a); } catch {} return a; };
  // ciò che cambia lo stile in linea a ogni fotogramma (GSAP impacchettato, Framer Motion, scorrimenti fatti a mano)
  const PROP = /transform|translate|scale|rotate|opacity|clip-path|filter/;
  const osserva = () => {
    if (!document.documentElement) return;
    new MutationObserver(lista => {
      for (const r of lista) {
        const el = r.target; const s = el.getAttribute && el.getAttribute('style'); if (!s || !PROP.test(s)) continue;
        const k = m.cambi.get(el) || {n: 0, prop: new Set()};
        k.n++; for (const p of s.match(/(transform|translate|scale|rotate|opacity|clip-path|filter)(?=\s*:)/g) || []) k.prop.add(p);
        m.cambi.set(el, k);
        if (m.cambi.size > 3000) m.cambi.clear();
      }
    }).observe(document.documentElement, {subtree: true, attributes: true, attributeFilter: ['style']});
  };
  if (document.documentElement) osserva(); else addEventListener('DOMContentLoaded', osserva, {once: true});
  // GSAP e Lenis: ci si aggancia appena la pagina li mette in window, e ogni animazione chiesta si annota
  const tween = (tipo, a, b) => {
    try {
      const v = (b && typeof b === 'object') ? b : a; if (!v || typeof v !== 'object') return;
      m.gsap.push({tipo, durata: v.duration ?? null, curva: typeof v.ease === 'string' ? v.ease : (v.ease ? 'funzione' : null), ritardo: v.delay ?? null,
        sfalsa: typeof v.stagger === 'number' ? v.stagger : (v.stagger ? (v.stagger.each ?? v.stagger.amount ?? null) : null), scorrimento: !!v.scrollTrigger, ripeti: v.repeat ?? null,
        prop: Object.keys(v).filter(k => !['duration', 'ease', 'delay', 'stagger', 'scrollTrigger', 'repeat', 'yoyo', 'onComplete', 'onUpdate', 'onStart', 'overwrite', 'immediateRender', 'paused'].includes(k)).slice(0, 6)});
      if (m.gsap.length > 2000) m.gsap.splice(0, 500);
    } catch {}
  };
  const avvolgi = g => {
    if (!g || g.__avvolto) return g; try { g.__avvolto = true; } catch { return g; }
    for (const k of ['to', 'from', 'fromTo']) { const o = g[k] && g[k].bind(g); if (o) g[k] = (...x) => { tween(k, x[1], x[2]); return o(...x); }; }
    const tl = g.timeline && g.timeline.bind(g);
    if (tl) g.timeline = (...x) => { const t = tl(...x); for (const k of ['to', 'from', 'fromTo']) { const o = t[k] && t[k].bind(t); if (o) t[k] = (...y) => { tween('linea.' + k, y[1], y[2]); return o(...y); }; } return t; };
    return g;
  };
  if (window.gsap) avvolgi(window.gsap);
  else { let vero; try { Object.defineProperty(window, 'gsap', {configurable: true, get: () => vero, set: v => { vero = avvolgi(v); }}); } catch {} }
  if (!window.Lenis) { let L; try { Object.defineProperty(window, 'Lenis', {configurable: true, get: () => L, set: v => { L = typeof v === 'function' ? class extends v { constructor(o) { m.lenis.push(o || {}); super(o); } } : v; }}); } catch {} }
}

// Gira nella pagina: restituisce ciò che si è mosso dall'ultima lettura (azzera=true) o da sempre.
export function leggi(azzera = false) {
  const m = window.__movimento; if (!m) return null;
  // le animazioni già in corso quando il registratore è arrivato (installato dopo il caricamento)
  for (const a of document.getAnimations()) m.metti(a.constructor.name === 'CSSTransition' ? 'transizione' : a.constructor.name === 'CSSAnimation' ? 'animazione' : 'waapi', a);
  // le animazioni GSAP nate prima dell'aggancio
  try {
    const g = window.gsap; if (g && g.globalTimeline && !m.lettoGsap) {
      m.lettoGsap = true;
      for (const t of g.globalTimeline.getChildren(true, true, false)) m.gsap.push({tipo: 'già', durata: t.duration(), curva: typeof t.vars.ease === 'string' ? t.vars.ease : null, ritardo: t.vars.delay ?? null, sfalsa: typeof t.vars.stagger === 'number' ? t.vars.stagger : null, scorrimento: !!t.vars.scrollTrigger, ripeti: t.vars.repeat ?? null, prop: Object.keys(t.vars).slice(0, 6)});
    }
  } catch {}
  const nome = el => !el || !el.tagName ? '' : el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.classList.length ? '.' + [...el.classList].slice(0, 2).join('.') : '');
  const fotogrammi = [...m.cambi.entries()].filter(([, k]) => k.n >= 4).sort((a, b) => b[1].n - a[1].n).slice(0, 30).map(([el, k]) => ({bersaglio: nome(el), cambi: k.n, prop: [...k.prop].join(' ')}));
  const src = [...document.scripts].map(s => s.src).join(' ').toLowerCase(); const h = document.documentElement;
  const librerie = {gsap: !!window.gsap || /gsap|greensock/.test(src), scrollTrigger: !!window.ScrollTrigger || /scrolltrigger/.test(src), lenis: m.lenis.length > 0 || !!window.lenis || h.classList.contains('lenis') || /lenis/.test(src),
    locomotive: !!window.LocomotiveScroll || h.classList.contains('has-scroll-smooth') || /locomotive/.test(src), three: !!window.THREE || /three(\.module)?(\.min)?\.js|three@/.test(src),
    lottie: !!window.lottie || !!window.bodymovin || !!document.querySelector('lottie-player,dotlottie-player,dotlottie-wc,[data-lottie],[data-animation-type="lottie"]') || /lottie|bodymovin/.test(src),
    rive: !!window.rive || /\brive\b|@rive-app/.test(src), framer: !!document.querySelector('[data-framer-component-type],[data-framer-name]') || /framer/.test(src), webflow: !!window.Webflow || h.hasAttribute('data-wf-site'),
    barba: !!window.barba || /barba/.test(src), swiper: !!window.Swiper || !!document.querySelector('.swiper'), motion: /motion\.dev|@motionone|\/motion@|framer-motion/.test(src),
    canvas: document.querySelectorAll('canvas').length, video: document.querySelectorAll('video').length};
  const r = {voci: m.voci.slice(), gsap: m.gsap.slice(), lenis: m.lenis.slice(), fotogrammi, librerie};
  if (azzera) { m.voci.length = 0; m.gsap.length = 0; m.cambi.clear(); }
  return r;
}

// ---------- In Node: i conti ----------
export const mediana = v => { const s = v.filter(Number.isFinite).sort((a, b) => a - b); if (!s.length) return null; const k = (s.length - 1) / 2; return (s[Math.floor(k)] + s[Math.ceil(k)]) / 2; };
export const quartili = v => { const s = v.filter(Number.isFinite).sort((a, b) => a - b); if (!s.length) return null; const q = p => { const k = (s.length - 1) * p, i = Math.floor(k); return s[i] + (s[Math.min(i + 1, s.length - 1)] - s[i]) * (k - i); }; return [q(.25), q(.5), q(.75)]; };
// Le voci in gruppi leggibili: stessa cosa, stessa durata, stessa curva
export function raggruppa(voci, max = 15) {
  const g = new Map();
  for (const v of voci) { const k = `${v.tipo}|${v.prop}|${v.cosa}|${v.durata}|${v.ritardo}|${v.curva}|${v.ripetizioni}`; const x = g.get(k) || {...v, quante: 0, esempi: new Set()}; x.quante++; if (x.esempi.size < 2 && v.bersaglio) x.esempi.add(v.bersaglio); g.set(k, x); }
  return [...g.values()].sort((a, b) => b.quante - a.quante).slice(0, max).map(({t, bersaglio, esempi, ...x}) => ({...x, esempi: [...esempi]}));
}
