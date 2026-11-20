// I valori estetici di ciò che la pagina mostra adesso, misurati e non descritti (references/confronto.md, «La base
// estetica»): colori per superficie (fondo, testo, pulsanti, bordi) con la quota che occupano, caratteri per quantità
// di testo con pesi, grandezze e corsivo, forme dei pulsanti, durate e curve del movimento in corso o dichiarato.
// Misura la schermata, non tutta la pagina: si lancia a ogni stato che conta (primo schermo, dopo uno scorrimento, un
// menu aperto, al telefono). Con Chrome MCP, dalla visita:
//   evaluate_script {pageId, sourcePath: "<skill>/scripts/pagina/valori.js",
//                    filePath: "<cartella del riferimento>/valori/<stato>-<misura>.json", waitForStableDom: false}
// Le immagini, i video, i canvas e gli SVG grandi non si leggono pixel per pixel: la loro quota è in «media», e i loro
// colori restano da guardare nelle foto. Il movimento è quello che il browser conosce (transizioni CSS, animazioni CSS
// e Web Animations, con getAnimations): ciò che una libreria muove a ogni fotogramma da JavaScript (GSAP, Lenis, three.js)
// non compare qui, e si misura dalle sequenze (movimento.md). Non cambia niente nella pagina e non scorre.
() => {
  const W = innerWidth, H = innerHeight;
  const trasparente = c => !c || c === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(c) || /\/\s*0\)$/.test(c);
  const canali = c => (c.match(/[\d.]+/g) || []).map(Number);
  const hex = c => { const v = canali(c); return '#' + v.slice(0, 3).map(x => Math.round(x).toString(16).padStart(2, '0')).join('') + (v.length > 3 && v[3] < 1 ? Math.round(v[3] * 255).toString(16).padStart(2, '0') : ''); };
  const visibile = e => { const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1 || r.bottom <= 0 || r.top >= H || r.right <= 0 || r.left >= W) return false;
    const s = getComputedStyle(e); return s.visibility !== 'hidden' && +s.opacity > 0.05; };
  const MEDIA = 'img, picture, video, canvas, iframe, object, embed';
  const conta = (mappa, chiave, peso) => mappa.set(chiave, (mappa.get(chiave) || 0) + peso);
  // il fondo che si vede: una griglia di punti sulla schermata, in ognuno la prima superficie dall'alto
  const fondi = new Map(); let media = 0, punti = 0;
  const superficie = e => { const s = getComputedStyle(e); if (!trasparente(s.backgroundColor)) return hex(s.backgroundColor);
    if (/gradient\(/.test(s.backgroundImage)) { const c = (s.backgroundImage.match(/rgba?\([^)]*\)/g) || []).filter(x => !trasparente(x)); if (c.length) return hex(c[0]); }
    return null; };
  const radice = [document.body, document.documentElement].map(e => e && getComputedStyle(e).backgroundColor).find(c => c && !trasparente(c));
  for (let i = 0; i < 24; i++) for (let j = 0; j < 16; j++) {
    const pila = document.elementsFromPoint(W * (i + 0.5) / 24, H * (j + 0.5) / 16); punti++;
    if (pila[0]?.closest(MEDIA) || (pila[0]?.closest('svg') && pila[0].closest('svg').getBoundingClientRect().width * pila[0].closest('svg').getBoundingClientRect().height > W * H * 0.05)) { media++; continue; }
    const c = pila.map(superficie).find(Boolean) || (radice ? hex(radice) : '#ffffff');
    conta(fondi, c, 1);
  }
  // testo, bordi, pulsanti: gli elementi visibili con testo proprio o con un aspetto proprio
  const testi = new Map(), bordi = new Map(), famiglie = new Map(), pulsanti = [];
  const tutti = [...document.querySelectorAll('body *')].slice(0, 12000).filter(e => !e.closest('script, style, noscript') && visibile(e));
  const disponibile = f => { try { return document.fonts.check(`16px "${f}"`); } catch { return false; } };
  const GENERICI = /^(serif|sans-serif|monospace|cursive|fantasy|system-ui|ui-serif|ui-sans-serif|ui-monospace|ui-rounded|emoji|math|fangsong|-apple-system|blinkmacsystemfont)$/i;
  for (const e of tutti) {
    const s = getComputedStyle(e), r = e.getBoundingClientRect();
    const proprio = [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim();
    if (proprio) {
      const px = parseFloat(s.fontSize), peso = proprio.length * px * px / 256;
      conta(testi, hex(s.color), peso);
      const pila = s.fontFamily.split(',').map(x => x.trim().replace(/^["']|["']$/g, ''));
      const usata = pila.find(f => GENERICI.test(f) || disponibile(f)) || pila[0];
      const generica = pila.find(f => GENERICI.test(f)) || null;
      const k = usata, f = famiglie.get(k) || {famiglia: usata, generica, peso: 0, pesi: {}, grandezze: {}, corsivo: 0, maiuscolo: 0, spaziatura: {}};
      f.peso += peso; f.pesi[s.fontWeight] = (f.pesi[s.fontWeight] || 0) + peso; f.grandezze[Math.round(px)] = (f.grandezze[Math.round(px)] || 0) + peso;
      if (s.fontStyle !== 'normal') f.corsivo += peso;
      if (s.textTransform === 'uppercase') f.maiuscolo += peso;
      if (s.letterSpacing !== 'normal') f.spaziatura[s.letterSpacing] = (f.spaziatura[s.letterSpacing] || 0) + peso;
      famiglie.set(k, f);
    }
    for (const lato of ['Top', 'Bottom', 'Left', 'Right']) if (parseFloat(s[`border${lato}Width`]) >= 1 && s[`border${lato}Style`] !== 'none' && !trasparente(s[`border${lato}Color`])) conta(bordi, hex(s[`border${lato}Color`]), (lato === 'Top' || lato === 'Bottom' ? r.width : r.height) / 100);
    if (e.matches('button, [role=button], a, input[type=submit], input[type=button]') && r.height >= 20 && r.height <= 120 && r.width >= r.height * 1.2) {
      const fondo = trasparente(s.backgroundColor) ? null : hex(s.backgroundColor), bordo = parseFloat(s.borderTopWidth) >= 1 && s.borderTopStyle !== 'none';
      if (fondo || bordo) pulsanti.push({fondo, testo: hex(s.color), raggio: parseFloat(s.borderTopLeftRadius) || 0, altezza: Math.round(r.height), pillola: (parseFloat(s.borderTopLeftRadius) || 0) >= r.height / 2 - 1});
    }
  }
  // il movimento: le transizioni dichiarate sugli elementi in vista e le animazioni in corso nella pagina
  const moti = new Map();
  const secondi = d => parseFloat(d) * (/ms$/.test(d.trim()) ? 1 : 1000);
  for (const e of tutti) {
    const s = getComputedStyle(e); if (s.transitionDuration === '0s') continue;
    const durate = s.transitionDuration.split(','), curve = s.transitionTimingFunction.split(/,(?![^(]*\))/), proprieta = s.transitionProperty.split(',');
    durate.forEach((d, i) => { const ms = secondi(d); if (ms > 0) { const k = `${Math.round(ms)}|${(curve[i] || curve[0] || '').trim()}`; const v = moti.get(k) || {durata_ms: Math.round(ms), curva: (curve[i] || curve[0] || '').trim(), tipo: 'transizione', volte: 0, proprieta: new Set()}; v.volte++; v.proprieta.add((proprieta[i] || proprieta[0] || '').trim()); moti.set(k, v); } });
  }
  for (const a of document.getAnimations()) {
    const t = a.effect?.getTiming?.(); if (!t || !(t.duration > 0)) continue;
    const curva = t.easing === 'linear' && a.effect.getKeyframes?.().some(k => k.easing && k.easing !== 'linear') ? a.effect.getKeyframes().find(k => k.easing !== 'linear').easing : t.easing;
    const k = `${Math.round(t.duration)}|${curva}|${t.iterations === Infinity ? 'continua' : 'animazione'}`;
    const v = moti.get(k) || {durata_ms: Math.round(t.duration), curva, tipo: t.iterations === Infinity ? 'continua' : 'animazione', volte: 0, proprieta: new Set()};
    v.volte++; for (const f of a.effect.getKeyframes?.() || []) for (const p of Object.keys(f)) if (!['offset', 'easing', 'composite', 'computedOffset'].includes(p)) v.proprieta.add(p);
    moti.set(k, v);
  }
  const quote = (m, tot) => [...m].sort((a, b) => b[1] - a[1]).slice(0, 16).map(([valore, p]) => ({valore, quota: +(p / tot).toFixed(3)}));
  const totTesto = [...testi.values()].reduce((a, b) => a + b, 0) || 1, totBordi = [...bordi.values()].reduce((a, b) => a + b, 0) || 1;
  const pesiOrdinati = o => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k]) => isNaN(+k) ? k : +k);
  return {
    url: location.href, misura: {larghezza: W, altezza: H, densita: devicePixelRatio, scorrimento: Math.round(scrollY)}, quando: new Date().toISOString(),
    colori: {fondo: quote(fondi, punti - media || 1), testo: quote(testi, totTesto), bordi: quote(bordi, totBordi), media: +(media / punti).toFixed(3)},
    caratteri: [...famiglie.values()].sort((a, b) => b.peso - a.peso).slice(0, 8).map(f => ({famiglia: f.famiglia, generica: f.generica, quota: +(f.peso / totTesto).toFixed(3),
      pesi: pesiOrdinati(f.pesi).slice(0, 4), grandezze: pesiOrdinati(f.grandezze).slice(0, 8), corsivo: +(f.corsivo / f.peso).toFixed(2), maiuscolo: +(f.maiuscolo / f.peso).toFixed(2), spaziatura: pesiOrdinati(f.spaziatura).slice(0, 3)})),
    caricati: [...new Set([...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/["']/g, '')))].slice(0, 12),
    pulsanti: pulsanti.slice(0, 12), quotaPillole: pulsanti.length ? +(pulsanti.filter(p => p.pillola).length / pulsanti.length).toFixed(2) : null,
    movimento: [...moti.values()].sort((a, b) => b.volte - a.volte).slice(0, 16).map(v => ({...v, proprieta: [...v.proprieta].slice(0, 6)})),
  };
}
