// Ogni lettera delle lingue del sito la disegna un carattere del sistema (presidi, sezione 2): in ogni pagina della
// configurazione si scrivono le lettere delle lingue servite e si chiede a Chromium con quale carattere le disegna
// (CSS.getPlatformFontsForNode). Le lingue: «lingue» della configurazione (codici, per esempio ['it', 'en', 'ru']);
// senza, quella della pagina (<html lang>) e l'inglese; con profilo: 'progetto-a', le 24 dell'UE. Più quelle di «alfabeti». Un carattere che non è scaricato dalla pagina è quello del telefono
// o del computer: la lettera esce in un altro disegno.
// Uso: node scripts/alfabeti-qa.mjs [filtro]   (solo Chromium: la domanda sui caratteri è del suo protocollo)
import {config, url, filtra, avvia, pagina} from './lib/comune.mjs';

// le lettere proprie di ogni lingua, minuscole e maiuscole; per il greco e il bulgaro l'alfabeto intero
const LETTERE = {
  bg: 'абвгдежзийклмнопрстуфхцчшщъьюя', cs: 'áčďéěíňóřšťúůýž', da: 'æøå', de: 'äöüß', el: 'αβγδεζηθικλμνξοπρσςτυφχψωάέήίόύώϊϋΐΰ',
  en: 'abcdefghijklmnopqrstuvwxyz', es: 'áéíñóúü¿¡', et: 'äöõüšž', fi: 'äöå', fr: 'àâæçéèêëîïôœùûüÿ', ga: 'áéíóú', hr: 'čćđšž',
  hu: 'áéíóöőúüű', it: 'àèéìòù', lt: 'ąčęėįšųūž', lv: 'āčēģīķļņšūž', mt: 'ċġħż', nl: 'éëï', pl: 'ąćęłńóśźż', pt: 'áâãàçéêíóôõú',
  ro: 'ăâîșț', sk: 'áäčďéíĺľňóôŕšťúýž', sl: 'čšž', sv: 'åäö',
};
const SEGNI = '«» „“ ”‚‘’ – — … € 0123456789';

const c = await config();
const [filtro = ''] = process.argv.slice(2);
const scelte = c.lingue ?? (c.profilo === 'progetto-a' ? Object.keys(LETTERE) : null);
const lettereDi = codici => ({...Object.fromEntries(codici.filter(l => LETTERE[l]).map(l => [l, LETTERE[l]])), ...(c.alfabeti ?? {})});
const mancanti = (scelte || []).filter(l => !LETTERE[l] && !(c.alfabeti ?? {})[l]);
if (mancanti.length) console.log(`Lingue senza lettere di prova: ${mancanti.join(', ')} — aggiungile in «alfabeti» nella configurazione`);
let lettere = lettereDi(scelte || ['en']);
const b = await avvia('chromium'); const trovati = new Set();
for (const pg of filtra(c.pagine, filtro)) {
  const ctx = await b.newContext({viewport: {width: 1440, height: 900}, locale: c.lingua});
  const err = []; const p = pagina(await ctx.newPage(), err);
  await p.goto(url(c, pg), {waitUntil: 'networkidle'}).catch(() => {}); await p.waitForTimeout(pg.attesa ?? c.attesa);
  if (!scelte) lettere = lettereDi([...new Set([(await p.evaluate(() => document.documentElement.lang || 'en')).slice(0, 2).toLowerCase(), 'en'])]);
  await p.evaluate(({lettere, segni}) => {
    const box = document.createElement('div'); box.id = 'prova-alfabeti';
    for (const [l, s] of Object.entries(lettere)) {
      const testo = s + s.toLocaleUpperCase(l).replace(/SS/g, '') + ' ' + segni;
      for (const peso of [400, 700]) { const q = document.createElement('p'); q.lang = l; q.dataset.prova = `${l} ${peso}`; q.style.fontWeight = peso; q.textContent = testo; box.append(q); }
    }
    document.body.append(box);
  }, {lettere, segni: SEGNI});
  await p.evaluate(async () => { await document.fonts.ready; await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); await document.fonts.ready; });
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('DOM.enable'); await cdp.send('CSS.enable');
  const {root} = await cdp.send('DOM.getDocument', {depth: -1});
  const {nodeIds} = await cdp.send('DOM.querySelectorAll', {nodeId: root.nodeId, selector: '#prova-alfabeti p'});
  for (const id of nodeIds) {
    const {attributes} = await cdp.send('DOM.getAttributes', {nodeId: id});
    const prova = attributes[attributes.indexOf('data-prova') + 1];
    const {fonts} = await cdp.send('CSS.getPlatformFontsForNode', {nodeId: id});
    for (const f of fonts.filter(f => !f.isCustomFont)) trovati.add(`${pg.nome}: ${prova} → ${f.familyName} (${f.glyphCount} lettere)`);
  }
  await ctx.close();
}
await b.close();
console.log(trovati.size ? [...trovati].join('\n') + `\n${trovati.size} casi con lettere disegnate da un carattere che non è del sistema` : `Ogni lettera delle ${Object.keys(lettere).length} lingue la disegna un carattere del sistema`);
process.exitCode = trovati.size ? 1 : 0;
