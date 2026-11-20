// Colori CSS in uno spazio percettivo (OKLab, OKLCH: Björn Ottosson, 2020, lo stesso di CSS Color 4) e la distanza fra
// due colori. Serve alla base estetica e al controllo dei valori (controlla-valori.mjs): «lo stesso colore» e «la stessa
// tinta» si decidono qui, non a occhio. Legge esadecimali, rgb()/rgba(), hsl()/hsla(), oklch(), oklab() e i nomi
// semplici; per il resto (color-mix, var, gradienti) dà null.

const NOMI = {black: '#000000', white: '#ffffff', transparent: null, red: '#ff0000', green: '#008000', blue: '#0000ff', gray: '#808080', grey: '#808080', silver: '#c0c0c0', currentcolor: null, inherit: null};
const lin = v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const gam = v => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
const num = (s, cento = 1) => s.endsWith('%') ? parseFloat(s) / 100 * cento : parseFloat(s);
const angolo = s => /turn$/.test(s) ? parseFloat(s) * 360 : /rad$/.test(s) ? parseFloat(s) * 180 / Math.PI : parseFloat(s);

export function srgbOklab([r, g, b]) {
  const [R, G, B] = [r, g, b].map(lin);
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
export function oklabSrgb([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map(v => Math.min(1, Math.max(0, gam(v))));
}
export const oklch = ([L, a, b]) => { const c = Math.hypot(a, b); return [L, c, c < 1e-4 ? 0 : (Math.atan2(b, a) * 180 / Math.PI + 360) % 360]; };
const daLch = (L, c, h) => [L, c * Math.cos(h * Math.PI / 180), c * Math.sin(h * Math.PI / 180)];

function hslRgb(h, s, l) {
  const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  return [0, 8, 4].map(n => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)));
}

// Un colore CSS → {lab: [L, a, b], alfa} oppure null
export function leggi(testo) {
  let t = String(testo || '').trim().toLowerCase();
  if (t in NOMI) { if (!NOMI[t]) return null; t = NOMI[t]; }
  let m = /^#([0-9a-f]{3,8})$/.exec(t);
  if (m) {
    let h = m[1];
    if (h.length === 3 || h.length === 4) h = [...h].map(c => c + c).join('');
    if (h.length !== 6 && h.length !== 8) return null;
    const v = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
    return {lab: srgbOklab(v), alfa: h.length === 8 ? parseInt(h.slice(6), 16) / 255 : 1};
  }
  m = /^(rgba?|hsla?|oklch|oklab)\(\s*([^)]*)\)$/.exec(t);
  if (!m) return null;
  const parti = m[2].replace(/\s*\/\s*/, ' / ').split(/[\s,]+/).filter(Boolean);
  const barra = parti.indexOf('/');
  const valori = barra >= 0 ? parti.slice(0, barra) : parti.slice(0, 3), alfaTesto = barra >= 0 ? parti[barra + 1] : parti[3];
  if (valori.length < 3 || valori.some(v => v === 'none' || !/^-?[\d.]/.test(v))) return null;
  const alfa = alfaTesto === undefined ? 1 : num(alfaTesto);
  if (m[1].startsWith('rgb')) return {lab: srgbOklab(valori.map(v => num(v, 255) / 255)), alfa};
  if (m[1].startsWith('hsl')) return {lab: srgbOklab(hslRgb(angolo(valori[0]), num(valori[1].endsWith('%') ? valori[1] : valori[1] + '%'), num(valori[2].endsWith('%') ? valori[2] : valori[2] + '%'))), alfa};
  if (m[1] === 'oklch') return {lab: daLch(num(valori[0]), num(valori[1], 0.4), angolo(valori[2])), alfa};
  return {lab: [num(valori[0]), num(valori[1], 0.4), num(valori[2], 0.4)], alfa};
}

export const distanza = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const esadecimale = lab => '#' + oklabSrgb(lab).map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
export const comeOklch = lab => { const [L, c, h] = oklch(lab); return `oklch(${L.toFixed(3)} ${c.toFixed(3)} ${Math.round(h)})`; };
// differenza di tinta in gradi, sul cerchio
export const scartoTinta = (h1, h2) => { const d = Math.abs(h1 - h2) % 360; return d > 180 ? 360 - d : d; };

// Lo stesso colore: vicini in OKLab (0,035: lo scarto più piccolo che si distingue è circa 0,02 secondo Chris Lilley,
// workshop W3C sul colore, 2021; Ottosson non dà soglie; il margine tiene conto della compressione delle foto e dei
// gradienti) e della stessa tinta. Vicino ai neutri
// la distanza non basta: un crema caldo (#f4f1ea) e un grigio azzurro (#e5edf5) stanno a 0,03 ma si vedono diversi.
// Sotto 0,006 di croma un colore è un grigio puro, senza tinta; un grigio puro non è lo stesso colore di un neutro tinto.
export const STESSO_COLORE = 0.035, GRIGIO = 0.006;
export function stessoColore(a, b, soglia = STESSO_COLORE) {
  if (distanza(a, b) > soglia) return false;
  const [, ca, ha] = oklch(a), [, cb, hb] = oklch(b);
  if (ca < GRIGIO && cb < GRIGIO) return true;
  if (ca < GRIGIO || cb < GRIGIO) return false;
  return scartoTinta(ha, hb) <= 30;
}

// I colori di un testo CSS (il valore di una proprietà): esadecimali e funzioni di colore
export const coloriNelTesto = testo => [...String(testo).matchAll(/#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab)\([^()]*\)/g)].map(x => x[0]);
