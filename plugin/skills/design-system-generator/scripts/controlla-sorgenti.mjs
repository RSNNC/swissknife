// I sorgenti seguono il sistema (presidi, sezione 9). Sempre: i valori stanno solo nel file dei token (colori, misure,
// tempi, caratteri); nessun font-size scritto a mano; ogni pagina costruita ha <meta name="text-scale" content="scale">;
// ogni variabile usata è definita nei token (o è una variabile per elemento dichiarata in «perElemento»).
// I vincoli sono dichiarati dal progetto in «sorgenti.vincoli»: effettiVietati (elenco di proprietà CSS),
// fontUnico (solo var(--font)), maxAnimazioniContinue. Nessun valore estetico implicito.
// Legge «sorgenti» di metodo.config.mjs. Uso: node scripts/controlla-sorgenti.mjs
import {readFileSync, globSync} from 'node:fs';
import {resolve} from 'node:path';
import {config} from './lib/comune.mjs';
const c = await config();
const s = {token: 'src/styles/tokens.css', css: ['src/**/*.css'], html: ['dist/**/*.html'], perElemento: [], ...(c.sorgenti || {})};
const vincoli = (s.vincoli || {});
if (vincoli.effettiVietati !== undefined && (!Array.isArray(vincoli.effettiVietati) || vincoli.effettiVietati.some(x => typeof x !== 'string' || !/^[a-z-]+$/.test(x)))) throw new Error('effettiVietati richiede un elenco esplicito di proprietà CSS');
const no = [];
const tokens = readFileSync(s.token, 'utf8');
const definite = new Set([...tokens.matchAll(/(--[\w-]+)\s*:/g)].map(m => m[1]));
const fogli = s.css.flatMap(g => globSync(g)).filter(f => resolve(f) !== resolve(s.token));
// anche gli stili dentro le pagine
const pagineSorgente = (s.pagine || ['src/**/*.html']).flatMap(g => globSync(g));
const blocchi = [...fogli.map(f => [f, readFileSync(f, 'utf8')]), ...pagineSorgente.flatMap(f => [...readFileSync(f, 'utf8').matchAll(/<style>([\s\S]*?)<\/style>/g)].map(m => [f, m[1]]))];
// Le variabili definite: quelle dei token, quelle che un componente si dà da sé (--stato-pieno dentro .cartello), quelle
// date elemento per elemento nelle pagine (style="--i: 3"), quelle che mettono gli script (setProperty('--x') o
// `--x: …` in un modello) e quelle dichiarate a mano in «perElemento»
for (const [, css] of blocchi) for (const m of css.matchAll(/(--[\w-]+)\s*:/g)) definite.add(m[1]);
for (const f of pagineSorgente) for (const m of readFileSync(f, 'utf8').matchAll(/style="[^"]*?(--[\w-]+)\s*:/g)) definite.add(m[1]);
for (const f of (s.script || ['src/**/*.{js,mjs,ts,tsx,jsx}']).flatMap(g => globSync(g))) for (const m of readFileSync(f, 'utf8').matchAll(/(?:['"`](?=--[\w-]+['"`])|['"`;{\s](?=--[\w-]+\s*:))(--[\w-]+)/g)) definite.add(m[1]);
let infinite = 0;
for (const [f, css] of blocchi) {
  const senzaCommenti = css.replace(/\/\*[\s\S]*?\*\//g, '');
  // una variabile con il valore di riserva (var(--x, 0)) è data elemento per elemento: non deve stare nei token
  for (const m of senzaCommenti.matchAll(/var\((--[\w-]+)\s*\)/g)) if (!definite.has(m[1]) && !s.perElemento.includes(m[1])) no.push(`${f}: variabile non definita nei token ${m[1]}`);
  if (/#[a-f0-9]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab|lab|lch)\(/i.test(senzaCommenti)) no.push(`${f}: un colore scritto a mano (i colori stanno solo nei token)`);
  // lo zero non è una misura (0s, 0px)
  // le soglie delle domande sui media uguali a quelle dei token (@custom-media) non sono misure nuove: servono scritte
  // per esteso dove la catena CSS non le espande (Tailwind)
  // (se la copia dei token le ha già espanse, si elencano in «soglie» nella configurazione)
  const soglie = new Set([...[...tokens.matchAll(/@custom-media[^;]*/g)].flatMap(m => m[0].match(/\d*\.?\d+(?:px|rem|em)/g) || []), ...(s.soglie || [])]);
  const senzaSoglie = senzaCommenti.replace(/@(?:media|container)[^{]*/g, q => q.replace(/\d*\.?\d+(?:px|rem|em)/g, v => soglie.has(v) ? '' : v));
  // Il meno davanti a una misura è un segno (margin: -14px, translate(-2rem)), non un pezzo di nome (--spazio-2px,
  // .col-12px): prima del 15/11/2026 ogni misura negativa scritta a mano passava senza essere vista.
  const misura = senzaSoglie.match(/(?<![\w.])(?<![\w-]-)(?!0+(?:\.0+)?(?:px|rem|ms|dvh|vh|vw|ch|s)\b)(?:\d*\.)?\d+(?:px|rem|ms|dvh|vh|vw|ch|s)\b/);
  if (misura) no.push(`${f}: una misura o un tempo scritto a mano («${misura[0]}»: stanno solo nei token)`);
  for (const prop of vincoli.effettiVietati || []) if (new RegExp(`(?:^|[;{])\\s*${prop}\\s*:`, 'i').test(senzaCommenti)) no.push(`${f}: ${prop} (vincolo del progetto)`);
  // Dentro @font-face il nome del carattere si dichiara e non può essere una variabile: non è un uso scritto a mano
  const senzaFacce = senzaCommenti.replace(/@font-face\s*\{[^}]*\}/g, '');
  if (vincoli.fontUnico ? /font-family\s*:(?!\s*var\(--font\s*\))/i.test(senzaFacce) : /font-family\s*:(?!\s*(?:var\(--|inherit|initial|unset))/i.test(senzaFacce)) no.push(vincoli.fontUnico ? `${f}: un carattere fuori dalla variabile --font (vincolo del progetto: un carattere solo)` : `${f}: un carattere scritto a mano (i caratteri stanno solo nei token)`);
  if (/font-size\s*:\s*(?:calc\()?(?!100%)[\d.]+(?:px|rem|em|%)/.test(senzaCommenti)) no.push(`${f}: un font-size scritto a mano (il testo passa dai token, con la regola del testo grande)`);
  infinite += [...senzaCommenti.matchAll(/animation:[^;]*infinite/g)].length;
}
if (Number.isFinite(vincoli.maxAnimazioniContinue) && infinite > vincoli.maxAnimazioniContinue) no.push(`${infinite} animazioni continue: il progetto ne ammette ${vincoli.maxAnimazioniContinue}`);
for (const f of s.html.flatMap(g => globSync(g))) if (!readFileSync(f, 'utf8').includes('<meta name="text-scale" content="scale">')) no.push(`${f}: manca <meta name="text-scale" content="scale">`);
const unici = [...new Set(no)];
console.log(no.length ? unici.join('\n') + `\n${unici.length} cose da sistemare${no.length > unici.length ? ` (${no.length} volte in tutto)` : ''}` : `Sorgenti in ordine: ${blocchi.length} fogli di stile, valori solo nei token`);
process.exitCode = no.length ? 1 : 0;
