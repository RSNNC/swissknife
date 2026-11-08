// Registrazione osservabile di CSS/WAAPI, GSAP e mutazioni di stili/attributi.
// Si installa con addInitScript o evaluate. Non legge gli shader o tutti i frame di canvas/iframe/shadow DOM.
// Registra da subito; spegni() la ferma fra un gesto e l'altro e accendi() la riprende (passo.mjs: sulle pagine pesanti
// la registrazione continua cresceva di ~60 MB al minuto). Gli elementi si ricordano per nome, non per riferimento: un
// elemento tolto dalla pagina non resta in memoria con tutto il suo sottoalbero.
export function registra() {
  if (window.__movimento) return;
  const m = window.__movimento = {voci: [], gsap: [], lenis: [], eventi: [], cambi: new Map(), visti: new WeakSet(),
    tagli: {}, gesto: null, versione: 3, attivo: true, campioni: 0};
  const ids = new WeakMap(); let prossimo = 0;
  const idDi = el => { let i = ids.get(el); if (i === undefined) { i = ++prossimo; ids.set(el, i); } return i; };
  const nome = el => !el?.tagName ? '' : el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') +
    (el.classList?.length ? '.' + [...el.classList].slice(0, 2).join('.') : '');
  const ora = () => performance.now();
  const serializza = (v, profondita = 0, visti = new WeakSet()) => {
    if (typeof v === 'number') return Number.isFinite(v) ? v : String(v);
    if (typeof v === 'function') return '[funzione non ispezionata]';
    if (v === undefined) return null;
    if (!v || typeof v !== 'object') return v;
    if (v instanceof Element) return nome(v);
    if (profondita > 8 || visti.has(v)) return '[oggetto non espanso]';
    visti.add(v);
    if (Array.isArray(v)) return v.map(x => serializza(x, profondita + 1, visti));
    if (v.constructor?.name?.startsWith('CSS')) return String(v);
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, serializza(x, profondita + 1, visti)]));
  };
  const aggiungi = (campo, dato, max) => {
    if (!m.attivo) return;
    if (m[campo].length < max) m[campo].push(dato);
    else m.tagli[campo] = (m.tagli[campo] || 0) + 1;
  };
  const contesto = () => ({gesto: m.gesto, scroll: {x: scrollX, y: scrollY}, viewport: {w: innerWidth, h: innerHeight},
    ridotto: matchMedia('(prefers-reduced-motion: reduce)').matches});
  const metti = (tipo, a) => {
    if (!m.attivo || !a || m.visti.has(a)) return;
    m.visti.add(a);
    const e = a.effect, t = e?.getTiming?.() || {}, k = e?.getKeyframes?.() || [];
    const proprieta = [...new Set(k.flatMap(f => Object.keys(f)))].filter(x => !['offset', 'easing', 'composite', 'computedOffset'].includes(x));
    const el = e?.target, box = el?.getBoundingClientRect?.(), cs = el instanceof Element ? getComputedStyle(el, e.pseudoElement || null) : null;
    let curva = t.easing || '';
    if (curva === 'linear' && k[0]?.easing && k[0].easing !== 'linear') curva = k[0].easing;
    const tl = a.timeline;
    const voce = {t: ora(), tipo, prop: a.transitionProperty || a.animationName || proprieta.join(' '), cosa: proprieta.join(' '),
      durata: typeof t.duration === 'number' && Number.isFinite(t.duration) ? t.duration : null,
      ritardo: t.delay ?? 0, curva, ripetizioni: t.iterations === Infinity ? 'infinite' : t.iterations,
      bersaglio: nome(el) + (e?.pseudoElement || ''), pseudo: e?.pseudoElement || null,
      proprieta, keyframes: serializza(k), timing: serializza(t), calcolato: serializza(e?.getComputedTiming?.()),
      direzione: t.direction, fill: t.fill, playbackRate: a.playbackRate, stato: a.playState,
      startTime: serializza(a.startTime), currentTime: serializza(a.currentTime),
      timeline: tl ? {tipo: tl.constructor.name, currentTime: serializza(tl.currentTime), source: nome(tl.source || tl.subject),
        asse: tl.axis || null, inset: serializza(tl.inset), rangeStart: serializza(a.rangeStart), rangeEnd: serializza(a.rangeEnd)} : null,
      geometria: box ? {x: box.x, y: box.y, w: box.width, h: box.height, origine: cs?.transformOrigin,
        prospettiva: cs?.perspective, composizione: e?.composite} : null, ...contesto()};
    aggiungi('voci', voce, 5000);
    for (const evento of ['finish', 'cancel', 'remove']) a.addEventListener(evento, () =>
      aggiungi('eventi', {t: ora(), evento, bersaglio: voce.bersaglio, avvio: voce.t, currentTime: serializza(a.currentTime), ...contesto()}, 5000), {once: true});
  };
  m.metti = metti;
  const daEvento = e => {
    const el = e.target;
    if (!m.attivo || !el?.getAnimations) return;
    for (const a of el.getAnimations({subtree: true})) {
      if (!a.effect || a.effect.target !== el || (a.effect.pseudoElement || '') !== (e.pseudoElement || '')) continue;
      if (e.type === 'transitionrun' && a.transitionProperty === e.propertyName) metti('transizione', a);
      if (e.type === 'animationstart' && a.animationName === e.animationName) metti('animazione', a);
    }
  };
  addEventListener('transitionrun', daEvento, true);
  addEventListener('animationstart', daEvento, true);
  addEventListener('animationiteration', e => aggiungi('eventi', {t: ora(), evento: e.type, bersaglio: nome(e.target), nome: e.animationName, elapsedTime: e.elapsedTime, ...contesto()}, 5000), true);
  const anima = Element.prototype.animate;
  Element.prototype.animate = function (...args) { const a = anima.apply(this, args); try { metti('waapi', a); } catch {} return a; };

  // Campioni alle mutazioni, non una registrazione di ogni frame renderizzato. Al massimo 1000 elementi, 400 campioni per
  // elemento e 20000 in tutto.
  let osservatore = null;
  const OSSERVA = {subtree: true, attributes: true, attributeOldValue: true,
    attributeFilter: ['style', 'transform', 'd', 'points', 'viewBox', 'opacity', 'fill', 'stroke']};
  const osserva = () => {
    const vecchioStile = document.createElement('span').style;
    osservatore = new MutationObserver(lista => {
      if (!m.attivo) return;
      for (const r of lista) {
        const el = r.target, attr = r.attributeName, id = idDi(el);
        let k = m.cambi.get(id);
        if (!k && m.cambi.size >= 1000) { m.tagli.bersagli = (m.tagli.bersagli || 0) + 1; continue; }
        if (!k) { k = {n: 0, prop: new Set(), campioni: [], bersaglio: el.tagName.toLowerCase() + (el.id ? '#' + el.id : '')}; m.cambi.set(id, k); }
        const valori = {}, prima = {};
        if (attr === 'style') {
          vecchioStile.cssText = r.oldValue || '';
          for (const p of new Set([...el.style, ...vecchioStile])) {
            const v = el.style.getPropertyValue(p), old = vecchioStile.getPropertyValue(p);
            if (v !== old) { valori[p] = v; prima[p] = old; }
          }
        } else { valori[attr] = el.getAttribute(attr); prima[attr] = r.oldValue; }
        if (!Object.keys(valori).length) continue;
        k.n++; for (const p of Object.keys(valori)) k.prop.add(p);
        if (k.campioni.length < 400 && m.campioni < 20000) { k.campioni.push({t: ora(), prima, valori, ...contesto()}); m.campioni++; }
        else m.tagli.campioni = (m.tagli.campioni || 0) + 1;
      }
    });
    if (m.attivo) osservatore.observe(document.documentElement, OSSERVA);
  };
  if (document.documentElement) osserva(); else addEventListener('DOMContentLoaded', osserva, {once: true});
  m.spegni = () => { m.attivo = false; osservatore?.disconnect(); };
  m.accendi = () => { if (m.attivo) return; m.attivo = true; if (osservatore && document.documentElement) osservatore.observe(document.documentElement, OSSERVA); };

  const tween = (tipo, args, risultato, linea = null) => {
    if (!m.attivo) return;
    try {
      const fromTo = tipo.endsWith('fromTo'), v = args[fromTo ? 2 : 1];
      if (!v || typeof v !== 'object') return;
      const prop = Object.keys(v).filter(k => !['duration', 'ease', 'delay', 'stagger', 'scrollTrigger', 'repeat', 'repeatDelay', 'yoyo', 'onComplete', 'onUpdate', 'onStart', 'overwrite', 'immediateRender', 'paused'].includes(k));
      aggiungi('gsap', {t: ora(), tipo, bersaglio: serializza(args[0]), durata: (typeof risultato?.duration === 'function' ? risultato.duration() : v.duration) ?? null,
        curva: typeof v.ease === 'string' ? v.ease : v.ease ? '[funzione]' : null, ritardo: v.delay ?? null,
        sfalsa: typeof v.stagger === 'number' ? v.stagger : v.stagger?.each ?? v.stagger?.amount ?? null,
        scorrimento: !!v.scrollTrigger, ripeti: v.repeat ?? null, yoyo: v.yoyo ?? null, prop,
        da: fromTo ? serializza(args[1]) : null, configurazione: serializza(v),
        posizione: serializza(args[fromTo ? 3 : 2]), linea, ...contesto()}, 2000);
    } catch {}
  };
  m.tween = tween;
  let lineaId = 0;
  const avvolgi = g => {
    if (!g || g.__avvolto) return g;
    try { g.__avvolto = true; } catch { return g; }
    for (const k of ['to', 'from', 'fromTo']) {
      const o = g[k]?.bind(g);
      if (o) g[k] = (...args) => { const r = o(...args); tween(k, args, r); return r; };
    }
    const tl = g.timeline?.bind(g);
    if (tl) g.timeline = (...args) => {
      const t = tl(...args), linea = {id: ++lineaId, configurazione: serializza(args[0])};
      for (const k of ['to', 'from', 'fromTo']) {
        const o = t[k]?.bind(t);
        if (o) t[k] = (...y) => { const r = o(...y); tween('linea.' + k, y, null, linea); return r; };
      }
      return t;
    };
    return g;
  };
  if (window.gsap) avvolgi(window.gsap);
  else { let vero; try { Object.defineProperty(window, 'gsap', {configurable: true, get: () => vero, set: v => { vero = avvolgi(v); }}); } catch {} }
  if (!window.Lenis) { let L; try { Object.defineProperty(window, 'Lenis', {configurable: true, get: () => L,
    set: v => { L = typeof v === 'function' ? class extends v { constructor(o) { super(o); m.lenis.push(serializza(o || {})); } } : v; }}); } catch {} }
}

export function leggi(azzera = false) {
  const m = window.__movimento;
  if (!m) return null;
  for (const a of document.getAnimations()) m.metti(a.constructor.name === 'CSSTransition' ? 'transizione' : a.constructor.name === 'CSSAnimation' ? 'animazione' : 'waapi', a);
  try {
    const g = window.gsap;
    if (g?.globalTimeline && !m.lettoGsap && m.attivo) {
      m.lettoGsap = true;
      for (const t of g.globalTimeline.getChildren(true, true, false)) m.tween('già', [t.targets?.() || [], t.vars], t);
    }
  } catch {}
  const fotogrammi = [...m.cambi.values()].filter(k => k.n).map(k =>
    ({bersaglio: k.bersaglio, cambi: k.n, prop: [...k.prop].join(' '), campioni: k.campioni}));
  const src = [...document.scripts].map(s => s.src).join(' ').toLowerCase(), h = document.documentElement;
  const librerie = {gsap: !!window.gsap || /gsap|greensock/.test(src), scrollTrigger: !!window.ScrollTrigger || /scrolltrigger/.test(src),
    lenis: m.lenis.length > 0 || !!window.lenis || h.classList.contains('lenis') || /lenis/.test(src),
    locomotive: !!window.LocomotiveScroll || h.classList.contains('has-scroll-smooth') || /locomotive/.test(src),
    three: !!window.THREE || /three/.test(src), lottie: !!window.lottie || !!window.bodymovin || !!document.querySelector('lottie-player,dotlottie-player,dotlottie-wc,[data-lottie]') || /lottie|bodymovin/.test(src),
    rive: !!window.rive || /rive/.test(src), framer: !!document.querySelector('[data-framer-component-type],[data-framer-name]') || /framer/.test(src),
    webflow: !!window.Webflow || h.hasAttribute('data-wf-site'), barba: !!window.barba || /barba/.test(src),
    swiper: !!window.Swiper || !!document.querySelector('.swiper'), motion: /motion.dev|@motionone|framer-motion/.test(src),
    canvas: document.querySelectorAll('canvas').length, video: document.querySelectorAll('video').length};
  const limiti = ['La visita deve attivare ogni scena: nessuna garanzia di copertura automatica',
    'Mutazioni campionate: non tutti i frame renderizzati; classi e fogli CSS richiedono confronto visivo',
    'Iframe, shadow DOM e librerie non esposte possono non essere ispezionati',
    'La registrazione e le foto possono alterare prestazioni e tempi'];
  if (librerie.canvas || librerie.video) limiti.push('Canvas/video: contenuto interno non misurato, serve una sequenza visiva');
  const r = {versione: m.versione, voci: m.voci.slice(), gsap: m.gsap.slice(), lenis: m.lenis.slice(), eventi: m.eventi.slice(),
    fotogrammi, librerie, tagli: {...m.tagli}, limiti};
  if (azzera) { m.voci.length = 0; m.gsap.length = 0; m.eventi.length = 0; m.cambi.clear(); m.tagli = {}; m.campioni = 0; }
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
