// Il repertorio dei meccanismi, codice di riferimento (references/repertorio.md). Viene dal design system progetto-a
// (src/client/base.mjs, backoffice.mjs, vetrina.mjs, 20-31/10/2026), senza i suoi valori: tempi e curve si leggono dai
// ruoli del progetto (ruoli.css: --d-medio, --curva-entra…), le forme da movimento.css. Si copia nel progetto e si
// adatta; il meccanismo (che cosa esce, quando, che cosa succede se si riapre, che cosa fa «riduci il movimento») resta.
// Con «riduci il movimento» (del sistema, o l'interruttore delle anteprime: <html data-movimento="ridotto">) tutto
// arriva subito e niente esce.

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const lento = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : {matches: false};
export const ridotto = () => lento.matches || document.documentElement.dataset.movimento === 'ridotto';
export const attendi = t => new Promise(r => setTimeout(r, ridotto() ? 0 : t));
// Rimette da capo un'animazione legata a un attributo (la spunta che si ridisegna, l'icona che rifà il gesto)
export const riavvia = (el, attr) => { if (!el) return; el.removeAttribute(attr); void el.getBoundingClientRect(); el.setAttribute(attr, ''); };
export const valore = nome => getComputedStyle(document.documentElement).getPropertyValue(nome).trim();
export const ms = nome => { const v = valore(nome); return v.endsWith('ms') ? parseFloat(v) : parseFloat(v) * 1000; };
export const esc = t => String(t).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));

// ---------- Entrare: una cosa nuova o cambiata sale e compare, una volta ----------
export const entra = el => { if (!el || ridotto()) return; el.classList.remove('entra'); void el.offsetWidth; el.classList.add('entra'); };

// ---------- Uscire: ogni cosa che entra ha la sua uscita ----------
// uscita(el, poi) mette data-uscita (la forma dell'uscita è in movimento.css), aspetta la fine dell'animazione di el,
// poi chiama poi() (chiudere, nascondere, togliere). Se si riapre durante l'uscita, annullaUscita(el) la ferma e la cosa
// resta aperta. Con «riduci il movimento» poi() parte subito. Una riserva chiude comunque se l'evento non arriva.
const inUscita = new WeakMap();
export function uscita(el, poi = () => {}) {
  if (!el) return Promise.resolve();
  if (inUscita.has(el)) return inUscita.get(el).promessa;
  if (ridotto() || !el.isConnected || el.hidden || getComputedStyle(el).display === 'none') { poi(); return Promise.resolve(); }
  const c = {};
  c.promessa = new Promise(ok => {
    let t = 0;
    const via = () => { clearTimeout(t); el.removeEventListener('animationend', suFine); inUscita.delete(el); el.removeAttribute('data-uscita'); };
    const fine = () => { if (!inUscita.has(el)) return; via(); poi(); ok(); };
    const suFine = e => { if (e.target === el && !e.pseudoElement) fine(); };
    c.annulla = () => { via(); ok(); };
    inUscita.set(el, c);
    el.addEventListener('animationend', suFine);
    el.setAttribute('data-uscita', '');
    const durate = getComputedStyle(el).animationDuration.split(',').map(x => parseFloat(x) * (x.trim().endsWith('ms') ? 1 : 1000));
    t = setTimeout(fine, Math.max(0, ...durate.filter(Number.isFinite)) + 80);
  });
  return c.promessa;
}
export const annullaUscita = el => { inUscita.get(el)?.annulla(); };
export const inUscitaOra = el => inUscita.has(el);
export const nascondi = el => uscita(el, () => { el.hidden = true; });
// Al posto di un'altra cosa: prima esce quella che c'era, poi entra la nuova
export async function scambia(vecchio, nuovo) {
  if (vecchio && !vecchio.hidden) await nascondi(vecchio);
  if (nuovo) { annullaUscita(nuovo); nuovo.hidden = false; entra(nuovo); }
}

// ---------- Le finestre: <dialog class="dialogo">, la crocetta, «Annulla», il clic fuori ed Esc passano dall'uscita ----------
export function apriFinestra(d) { if (typeof d === 'string') d = document.getElementById(d); annullaUscita(d); if (!d.open) d.showModal(); return d; }
export function chiudiFinestra(d, valore) { if (typeof d === 'string') d = document.getElementById(d); if (!d?.open) return Promise.resolve(); return uscita(d, () => d.close(valore)); }
export function finestre(root = document) {
  for (const b of $$('[data-apri-finestra]', root)) { if (b.dataset.apriPronto) continue; b.dataset.apriPronto = '1'; b.addEventListener('click', () => apriFinestra(b.dataset.apriFinestra)); }
  for (const d of $$('dialog.dialogo, dialog.foglio-lato', root)) {
    if (d.dataset.finestraPronta) continue; d.dataset.finestraPronta = '1';
    d.addEventListener('click', e => { if (e.target === d) chiudiFinestra(d, 'fuori'); else if (e.target.closest('[data-chiudi]')) chiudiFinestra(d, 'annulla'); });
    d.addEventListener('cancel', e => { e.preventDefault(); chiudiFinestra(d, 'esc'); });
  }
}

// ---------- Il menu di azioni: si apre sotto il pulsante, frecce per muoversi, Esc o clic fuori per chiudere ----------
let menuAperto = null;
export function chiudiMenu({focus = true} = {}) {
  if (!menuAperto) return;
  const {bottone, menu} = menuAperto; nascondi(menu); bottone.setAttribute('aria-expanded', 'false');
  if (focus) bottone.focus(); menuAperto = null;
}
const vociMenu = m => $$('[role="menuitem"]:not([aria-disabled="true"]), [role="menuitemcheckbox"]', m);
// Il menu sta sopra tutto, allineato al pulsante; se sotto non c'è spazio si apre verso l'alto; da destra a sinistra
// si allinea dall'altro lato
function posiziona(bottone, menu) {
  const r = bottone.getBoundingClientRect(), rtl = getComputedStyle(bottone).direction === 'rtl', margine = 8;
  Object.assign(menu.style, {position: 'fixed', insetInlineStart: 'auto', insetInlineEnd: 'auto', insetBlockStart: 'auto', left: '0px', top: '0px'});
  const w = menu.offsetWidth, h = menu.offsetHeight;
  let x = (menu.hasAttribute('data-a-sinistra') !== rtl) ? r.left : r.right - w;
  x = Math.max(margine, Math.min(x, innerWidth - w - margine));
  let y = r.bottom + 4; if (y + h > innerHeight - margine && r.top - h - 4 > margine) y = r.top - h - 4;
  menu.style.left = `${Math.round(x)}px`; menu.style.top = `${Math.round(y)}px`;
}
export function apriMenu(bottone) {
  const m = document.getElementById(bottone.getAttribute('aria-controls'));
  if (menuAperto?.menu === m) { chiudiMenu(); return; }
  chiudiMenu({focus: false});
  annullaUscita(m); m.hidden = false; bottone.setAttribute('aria-expanded', 'true'); menuAperto = {bottone, menu: m};
  posiziona(bottone, m); vociMenu(m)[0]?.focus();
}
export function menu(root = document) {
  for (const b of $$('[aria-haspopup="menu"][aria-controls]', root)) {
    if (b.dataset.menuPronto) continue; b.dataset.menuPronto = '1'; b.setAttribute('aria-expanded', 'false');
    b.addEventListener('click', e => { e.stopPropagation(); apriMenu(b); });
    const m = document.getElementById(b.getAttribute('aria-controls')); document.body.append(m);
    m.addEventListener('keydown', e => {
      const v = vociMenu(m), i = v.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); v[(i + 1) % v.length]?.focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); v[(i - 1 + v.length) % v.length]?.focus(); }
      else if (e.key === 'Home') { e.preventDefault(); v[0]?.focus(); }
      else if (e.key === 'End') { e.preventDefault(); v.at(-1)?.focus(); }
      else if (e.key === 'Escape' || e.key === 'Tab') { if (e.key === 'Escape') e.preventDefault(); chiudiMenu({focus: e.key === 'Escape'}); }
    });
    m.addEventListener('click', e => { if (e.target.closest('[role="menuitem"]')) chiudiMenu({focus: false}); });
  }
}
if (typeof document !== 'undefined') {
  document.addEventListener('click', e => { if (menuAperto && !menuAperto.menu.contains(e.target) && !menuAperto.bottone.contains(e.target)) chiudiMenu({focus: false}); });
  addEventListener('scroll', () => { if (menuAperto) posiziona(menuAperto.bottone, menuAperto.menu); }, {passive: true, capture: true});
}

// ---------- L'avviso dopo un'azione: cosa è successo, cosa succede dopo; resta finché ci si sta sopra ----------
let zona = null;
export function avvisa(titolo, dettaglio = '', {chiudi = 'Chiudi', dura = 6000} = {}) {
  if (!zona) { zona = document.createElement('div'); zona.className = 'avvisi'; zona.setAttribute('role', 'status'); zona.setAttribute('aria-live', 'polite'); document.body.append(zona); }
  const a = document.createElement('div'); a.className = 'avviso';
  a.innerHTML = `<svg class="iv iv-spunta" viewBox="0 0 24 24" aria-hidden="true"><path class="iv-traccia" pathLength="1" d="m4 12 5 5L20 6"/></svg><span><b>${esc(titolo)}</b>${dettaglio ? `<span>${esc(dettaglio)}</span>` : ''}</span><button type="button">${esc(chiudi)}</button>`;
  zona.append(a); riavvia(a.querySelector('.iv-spunta'), 'data-disegna');
  let sopra = false, scaduto = false;
  const via = () => { if (!a.isConnected) return; uscita(a, () => a.remove()); };
  a.addEventListener('pointerenter', () => { sopra = true; }); a.addEventListener('pointerleave', () => { sopra = false; if (scaduto) via(); });
  a.addEventListener('focusin', () => { sopra = true; }); a.addEventListener('focusout', () => { sopra = false; if (scaduto) via(); });
  a.querySelector('button').addEventListener('click', via);
  setTimeout(() => { scaduto = true; if (!sopra) via(); }, dura);
  return a;
}

// ---------- Le domande a fisarmonica: si aprono e si chiudono scorrendo ----------
// L'altezza segue (la riga sotto scende e risale), la risposta entra ed esce; aprendo una domanda dello stesso gruppo
// (<details name="…">) la prima esce mentre la seconda entra. Se si riapre mentre si chiude, la chiusura si ferma.
let fisarmonichePronte = false;
const chiudendo = new WeakMap();
const altezzaChiusa = d => { const s = getComputedStyle(d); return d.querySelector(':scope > summary').offsetHeight + ['borderBlockStartWidth', 'borderBlockEndWidth', 'paddingBlockStart', 'paddingBlockEnd'].reduce((t, k) => t + parseFloat(s[k]), 0); };
const scorriAltezza = (d, da, a, durata, curva) => { d.style.overflow = 'hidden'; return d.animate([{blockSize: `${da}px`}, {blockSize: `${a}px`}], {duration: durata, easing: curva, fill: 'forwards'}); };
function apriFisarmonica(d) {
  const da = d.offsetHeight; d.open = true; const a = d.offsetHeight;
  const anim = scorriAltezza(d, da, a, ms('--d-medio'), valore('--curva-entra'));
  anim.finished.then(() => { anim.cancel(); d.style.overflow = ''; }, () => {});
}
function chiudiFisarmonica(d, {staccaGruppo = false} = {}) {
  // aprendone un'altra dello stesso gruppo il browser chiuderebbe questa di colpo: le si toglie il gruppo finché esce
  const r = d.querySelector(':scope > .risposta'); const nome = staccaGruppo && d.getAttribute('name'); if (nome) d.removeAttribute('name');
  const anim = scorriAltezza(d, d.offsetHeight, altezzaChiusa(d), ms('--d-uscita'), valore('--curva-esce'));
  const fine = () => { chiudendo.delete(d); anim.cancel(); d.style.overflow = ''; if (nome) d.setAttribute('name', nome); };
  chiudendo.set(d, () => { annullaUscita(r); fine(); });
  return Promise.all([uscita(r), anim.finished.catch(() => {})]).then(() => { if (!chiudendo.has(d)) return; d.open = false; fine(); });
}
export function fisarmoniche() {
  if (fisarmonichePronte) return; fisarmonichePronte = true;
  document.addEventListener('click', e => {
    const sommario = e.target.closest('.fisarmonica details > summary'); if (!sommario || ridotto()) return;
    const d = sommario.parentElement; e.preventDefault();
    if (chiudendo.has(d)) { chiudendo.get(d)(); return; } // si riapre mentre si chiudeva
    if (d.open) { chiudiFisarmonica(d); return; }
    const nome = d.getAttribute('name');
    const altro = nome && $$(`details[name="${CSS.escape(nome)}"][open]`).find(x => x !== d && !chiudendo.has(x));
    if (altro) chiudiFisarmonica(altro, {staccaGruppo: true});
    if (nome) { d.removeAttribute('name'); apriFisarmonica(d); d.setAttribute('name', nome); } else apriFisarmonica(d);
  });
}

// ---------- Il segno della scelta: nelle schede e nei segmenti il fondo della scelta scorre da una voce all'altra ----------
// Senza script resta lo sfondo della voce scelta. Una lista che scorre di lato tiene in vista la voce scelta.
const SCELTA = ':scope > :is([aria-selected="true"], [aria-current="page"], [aria-checked="true"])';
export function segno(lista) {
  if (!lista || lista.querySelector(':scope > .segno-scelta')) return;
  const s = document.createElement('span'); s.className = 'segno-scelta'; s.setAttribute('aria-hidden', 'true'); lista.prepend(s);
  const metti = fermo => {
    const v = lista.querySelector(SCELTA); s.hidden = !v; if (!v) return;
    if (fermo || ridotto()) s.setAttribute('data-fermo', '');
    for (const [k, n] of [['--segno-x', v.offsetLeft], ['--segno-y', v.offsetTop], ['--segno-l', v.offsetWidth], ['--segno-a', v.offsetHeight]]) s.style.setProperty(k, `${n}px`);
    if (s.hasAttribute('data-fermo')) { void s.offsetWidth; s.removeAttribute('data-fermo'); }
  };
  const inVista = fermo => {
    const v = lista.querySelector(SCELTA); if (!v || lista.scrollWidth <= lista.clientWidth) return;
    const da = v.offsetLeft, a = da + v.offsetWidth; if (da >= lista.scrollLeft && a <= lista.scrollLeft + lista.clientWidth) return;
    lista.scrollTo({left: da - (lista.clientWidth - v.offsetWidth) / 2, behavior: fermo || ridotto() ? 'instant' : 'smooth'});
  };
  metti(true); inVista(true);
  new MutationObserver(() => { metti(false); inVista(false); }).observe(lista, {subtree: true, attributes: true, attributeFilter: ['aria-selected', 'aria-current', 'aria-checked']});
  new ResizeObserver(() => metti(true)).observe(lista);
}
export const segni = (root = document) => { for (const l of root.querySelectorAll('.schede, .segmenti')) segno(l); };
// Le schede: il pannello nuovo scivola dal lato della scheda scelta (avanti o indietro; al contrario da destra a sinistra)
export function schede(lista, {quando} = {}) {
  segno(lista);
  const tab = $$('[role="tab"]', lista);
  const scegli = (t, {focus = false} = {}) => {
    const prima = tab.findIndex(x => x.getAttribute('aria-selected') === 'true'), dopo = tab.indexOf(t);
    for (const x of tab) { const si = x === t; x.setAttribute('aria-selected', String(si)); x.tabIndex = si ? 0 : -1; const p = document.getElementById(x.getAttribute('aria-controls')); if (p) p.hidden = !si; }
    const p = document.getElementById(t.getAttribute('aria-controls'));
    if (p && prima !== dopo && !ridotto()) { p.setAttribute('data-scivola', dopo > prima ? 'avanti' : 'indietro'); p.addEventListener('animationend', () => p.removeAttribute('data-scivola'), {once: true}); }
    if (focus) t.focus(); quando?.(t);
  };
  for (const t of tab) {
    t.addEventListener('click', () => scegli(t));
    t.addEventListener('keydown', e => {
      const i = tab.indexOf(t), rtl = getComputedStyle(lista).direction === 'rtl';
      const k = {[rtl ? 'ArrowLeft' : 'ArrowRight']: i + 1, [rtl ? 'ArrowRight' : 'ArrowLeft']: i - 1, Home: 0, End: tab.length - 1}[e.key];
      if (k === undefined) return; e.preventDefault(); scegli(tab[(k + tab.length) % tab.length], {focus: true});
    });
  }
  return {scegli};
}

// ---------- La spunta si disegna e si cancella, ma solo dopo un tocco (le spunte già messe non si ridisegnano) ----------
export const toccata = el => el?.setAttribute('data-tocca', '');
if (typeof document !== 'undefined') document.addEventListener('change', e => { if (e.target.matches?.('.spunta')) toccata(e.target); }, true);
// La scelta si colora dal punto toccato (.pill-scelta), e la sua spunta si disegna
export function sceltaDalPunto(root = document) {
  for (const b of $$('.pill-scelta', root)) b.addEventListener('pointerdown', e => { const r = b.getBoundingClientRect(); b.style.setProperty('--x', `${((e.clientX - r.left) / r.width * 100).toFixed(0)}%`); b.style.setProperty('--y', `${((e.clientY - r.top) / r.height * 100).toFixed(0)}%`); });
}
export function scegliIn(gruppo, b) { for (const x of gruppo) x.setAttribute('aria-pressed', String(x === b)); riavvia(b.querySelector('.iv-spunta'), 'data-disegna'); }

// ---------- Le righe che scorrono di lato: le scelte restano su una riga, il bordo sfuma dove la riga continua ----------
export function rigaCheScorre(r) {
  if (!r || r.dataset.scorrePronta) return; r.dataset.scorrePronta = '';
  const metti = () => { const fine = r.scrollWidth - r.clientWidth; r.toggleAttribute('data-altro-prima', r.scrollLeft > 1); r.toggleAttribute('data-altro-dopo', r.scrollLeft < fine - 1); };
  r.addEventListener('scroll', metti, {passive: true}); new ResizeObserver(metti).observe(r); new MutationObserver(metti).observe(r, {childList: true}); metti();
}
export const righeCheScorrono = (root = document) => { for (const r of root.querySelectorAll('.riga-scorre')) rigaCheScorre(r); };

// ---------- I passaggi: da una vista all'altra non salta niente ----------
// cambiaVista: una webapp che ridisegna nello stesso posto. Il contenuto esce, si disegna il nuovo (rendi), entra; se
// arriva un altro cambio mentre esce, vale l'ultimo.
const cambi = new WeakMap();
export async function cambiaVista(contenuto, rendi) {
  const n = (cambi.get(contenuto) ?? 0) + 1; cambi.set(contenuto, n);
  await uscita(contenuto);
  if (cambi.get(contenuto) !== n) return false;
  rendi(); if (!ridotto()) riavvia(contenuto, 'data-pagina');
  return true;
}
// cambiaPasso: in un percorso a passi escono insieme la scena e il corpo del passo, si disegna il passo nuovo, entrano
// insieme; ciò che resta (il marchio, le tappe in cima) sta fermo e cambia sul posto (segnaTappe)
const passi = new WeakMap();
export async function cambiaPasso(percorso, rendi) {
  const n = (passi.get(percorso) ?? 0) + 1; passi.set(percorso, n);
  const scena = () => percorso.querySelector('.percorso-scena'), corpo = percorso.querySelector('.percorso-corpo');
  await Promise.all([uscita(corpo), uscita(scena())]);
  if (passi.get(percorso) !== n) return false;
  rendi(); if (!ridotto()) for (const el of [corpo, scena()]) riavvia(el, 'data-pagina');
  return true;
}
// Le tappe dicono dove sei e quanto manca: n è il passo di adesso, da 0
export function segnaTappe(ol, n, etichetta) {
  if (!ol) return;
  for (const [i, li] of [...ol.children].entries()) { li.toggleAttribute('data-fatta', i < n); if (i === n) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current'); }
  if (etichetta) ol.setAttribute('aria-label', etichetta);
}
// passaggi: fra le pagine di un sito la testata resta; il contenuto [data-pagina] esce, poi si va; la pagina nuova entra.
// Il segno delle schede va subito sulla voce toccata. Un link che non deve passare di qui: data-senza-passaggio.
export function passaggi(contenuto = document.querySelector('[data-pagina]')) {
  if (!contenuto) return;
  addEventListener('pageshow', e => { if (e.persisted) contenuto.removeAttribute('data-uscito'); });
  addEventListener('click', e => {
    const a = e.target.closest('a[href]');
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || (a.target && a.target !== '_self') || a.hasAttribute('download') || a.hasAttribute('data-senza-passaggio')) return;
    const u = new URL(a.href, location.href);
    if (u.origin !== location.origin || (u.pathname === location.pathname && u.search === location.search) || ridotto()) return;
    e.preventDefault();
    const lista = a.closest('.schede');
    if (lista) for (const x of $$(':scope > a', lista)) { if (x === a) x.setAttribute('aria-current', 'page'); else x.removeAttribute('aria-current'); }
    uscita(contenuto, () => { contenuto.setAttribute('data-uscito', ''); location.href = u.href; });
  });
}

// ---------- I pannelli che si alternano accanto al lavoro: cambiano solo le larghezze delle colonne ----------
// alterna(c, 'secondo' | 'primo' | ''): il pannello che si riapre compare quando la sua colonna è già larga.
export function alterna(c, aperto = '') {
  if (!c) return;
  const prima = c.getAttribute('data-alterna') ?? '';
  if (aperto) c.setAttribute('data-alterna', aperto); else c.removeAttribute('data-alterna');
  const riapre = aperto === 'secondo' && prima !== 'secondo' ? c.querySelector('.alterna-secondo') : aperto !== 'secondo' && prima === 'secondo' ? c.querySelector('.alterna-primo') : null;
  if (!riapre || ridotto()) return;
  riapre.setAttribute('data-apre', ''); clearTimeout(riapre._apre);
  riapre._apre = setTimeout(() => riapre.removeAttribute('data-apre'), ms('--d-lungo'));
}
// In Firefox una cosa che entra mentre le colonne scorrono può restare ferma a metà della sua entrata anche se la sua
// animazione risulta finita (trovato dalla prova dei dispositivi a progetto-a). Poco dopo che le colonne si fermano le
// entrate si richiudono (subito non basta: servono almeno 120 ms, misurato).
if (typeof document !== 'undefined') for (const tipo of ['transitionend', 'transitioncancel']) document.addEventListener(tipo, e => {
  if (e.propertyName !== 'grid-template-columns' || !e.target.matches?.('.alterna')) return;
  setTimeout(() => { for (const a of e.target.getAnimations({subtree: true})) { if (!a.animationName || a.effect?.getComputedTiming().iterations === Infinity) continue; if (a.playState === 'finished') a.finish(); else a.finished.then(() => a.finish(), () => {}); } }, ms('--d-medio'));
});

// ---------- La conversazione resta sull'ultima domanda (se la risposta non sta tutta, se ne vede l'inizio) ----------
export function allUltima(lista, {morbido = false} = {}) {
  if (!lista) return;
  const fondo = lista.scrollHeight - lista.clientHeight, ultima = lista.querySelector('.ultima');
  let top = fondo;
  if (ultima) { const da = ultima.offsetTop - (ultima.offsetParent === lista ? 0 : lista.offsetTop) - parseFloat(getComputedStyle(lista).paddingTop || 0); top = Math.max(0, Math.min(fondo, da)); }
  lista.scrollTo({top, behavior: morbido && !ridotto() ? 'smooth' : 'auto'});
}
export function seguiUltima(lista) { if (!lista) return; document.fonts?.ready.then(() => allUltima(lista)); new ResizeObserver(() => allUltima(lista)).observe(lista); }

// ---------- Al centro della finestra, non dello spazio che resta: --barra è la larghezza della barra di scorrimento ----------
export function misuraBarra() {
  const r = document.documentElement;
  const m = () => r.style.setProperty('--barra', `${Math.max(0, innerWidth - r.clientWidth)}px`);
  m(); addEventListener('resize', m); new ResizeObserver(m).observe(r);
}

// ---------- Il racconto: ciò che entra quando lo vedi, i numeri che salgono, la frase che si accende ----------
// Una volta sola, quando si vede: data-visto (senza script il contenuto si vede lo stesso: .senza-js)
export function quandoVisto(sel = '[data-entra], [data-osserva]', soglia = .2) {
  const io = new IntersectionObserver(voci => { for (const v of voci) if (v.isIntersecting) { v.target.setAttribute('data-visto', ''); io.unobserve(v.target); } }, {threshold: soglia});
  $$(sel).forEach(el => io.observe(el));
}
// I numeri salgono fino al valore vero quando si vedono (in --d-racconto, frenando); con «riduci» c'è subito il numero
export function numeriCheSalgono(sel = '[data-conta]') {
  const io = new IntersectionObserver(voci => { for (const v of voci) if (v.isIntersecting) { io.unobserve(v.target); if (ridotto()) continue;
    const el = v.target, fine = Number(el.dataset.conta), t0 = performance.now(), durata = ms('--d-racconto');
    const passo = ora => { const k = Math.min(1, (ora - t0) / durata); el.textContent = String(Math.round(fine * (1 - Math.pow(1 - k, 3)))); if (k < 1) requestAnimationFrame(passo); };
    el.textContent = '0'; requestAnimationFrame(passo); } }, {threshold: .6});
  $$(sel).forEach(el => io.observe(el));
}
// La frase si accende parola per parola mentre scorri
export function frasiCheSiAccendono(sel = '[data-accende]') {
  const frasi = $$(sel), inVista = new Set(); let raf = 0;
  for (const p of frasi) { const w = p.textContent.trim().split(/\s+/); p.textContent = ''; w.forEach((x, i) => { const s = document.createElement('span'); s.textContent = x; p.append(s); if (i < w.length - 1) p.append(' '); }); }
  const aggiorna = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { for (const p of inVista) { const r = p.getBoundingClientRect(), h = innerHeight; const k = Math.max(0, Math.min(1, (h * .85 - r.top) / (r.height + h * .35))); const s = $$('span', p), n = Math.round(k * s.length); s.forEach((x, i) => x.toggleAttribute('data-acceso', i < n)); } }); };
  const io = new IntersectionObserver(voci => { for (const v of voci) { if (v.isIntersecting) inVista.add(v.target); else inVista.delete(v.target); } aggiorna(); });
  frasi.forEach(p => io.observe(p));
  addEventListener('scroll', () => { if (inVista.size) aggiorna(); }, {passive: true});
}
// La domanda arriva parola per parola (ogni parola con il suo --i; il tetto è dei ruoli: --d-parola × parole)
export function parolaPerParola(el) {
  const w = el.textContent.trim().split(/\s+/); el.textContent = '';
  w.forEach((x, i) => { const s = document.createElement('span'); s.textContent = x; s.style.setProperty('--i', i); el.append(s); if (i < w.length - 1) el.append(' '); });
  el.classList.add('parole');
}

// ---------- L'interruttore delle anteprime: «Movimento: pieno / ridotto», ricordato fra le pagine ----------
export function interruttoreMovimento(b, {pieno = 'Movimento: pieno', ridottoTesto = 'Movimento: ridotto', chiave = 'movimento'} = {}) {
  const radice = document.documentElement;
  try { if (localStorage.getItem(chiave) === 'ridotto') radice.dataset.movimento = 'ridotto'; } catch {}
  const scrivi = () => { const r = radice.dataset.movimento === 'ridotto'; b.setAttribute('aria-pressed', String(r)); b.textContent = r ? ridottoTesto : pieno; };
  b.addEventListener('click', () => { if (radice.dataset.movimento === 'ridotto') delete radice.dataset.movimento; else radice.dataset.movimento = 'ridotto'; try { localStorage.setItem(chiave, radice.dataset.movimento || 'pieno'); } catch {} scrivi(); });
  scrivi();
}
