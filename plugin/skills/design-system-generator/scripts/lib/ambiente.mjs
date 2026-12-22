// I container possono condividere sia la home sia la rete. Il runtime vive nel loro /tmp,
// mentre il pacchetto MCP installato una volta rimane nella home.
import {existsSync, readlinkSync, statSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {homedir} from 'node:os';
import {join, resolve} from 'node:path';

export const cacheChrome = join(homedir(), '.cache', 'swissknife', 'chrome');
const marcatore = ['/run/.containerenv', '/.dockerenv'].find(f => existsSync(f));
export const inContainer = Boolean(marcatore);
function identita(file) {
  const s = statSync(file, {bigint: true});
  return `${s.dev}-${s.ino}`;
}
const locale = inContainer ? join('/tmp', `swissknife-chrome-${process.getuid()}-${identita(marcatore)}`) : cacheChrome;
export function reteChrome() {
  return process.platform === 'linux' ? readlinkSync('/proc/self/ns/net') : 'locale';
}
export const baseChrome = (env = process.env) => resolve(env.SWISSKNIFE_CHROME_DIR || locale);

// I Chrome della skill in un container: il primo (k = 0) per chi coordina, la ricerca e le pagine senza posto; gli altri
// si accendono per i posti di visita, uno per worker finché la macchina regge (capacita.mjs), e si spengono quando
// nessun posto li usa più. Ognuno ha la sua porta, il suo profilo e il suo server Chrome MCP, dietro un solo server per
// la sessione (chrome.mjs mcp). Il numero vero lo decide la capacità della macchina; questo è solo il tetto.
export const MAX_CHROME = 4;
export function portaChrome(env = process.env, k = 0) {
  if (Number(env.SWISSKNIFE_CHROME_PORTA)) return Number(env.SWISSKNIFE_CHROME_PORTA) + k;
  if (!inContainer) return 9339 + k;
  const id = createHash('sha256').update(identita('/tmp') + ':' + baseChrome(env) + (k ? ':' + k : '')).digest();
  return 20000 + id.readUInt32BE() % 20000;
}
// Il nome di un Chrome nel registro condiviso dei posti: la rete (i container possono condividerla) e la porta
export const idChrome = (k = 0, env = process.env) => reteChrome() + ':' + portaChrome(env, k);
export const idsChrome = (env = process.env) => Array.from({length: MAX_CHROME}, (_, k) => idChrome(k, env));

// La grafica non si deduce da /dev/dri: si misura nel Chrome acceso, con il renderer del WebGL (#7). Il 13/12 /dev/dri
// c'era, ma sullo schermo virtuale il WebGL era nullo e due riferimenti in 3D non si sono potuti vedere. Provato il
// 20/12 con Chrome 159 e una Radeon: su Xvfb Chrome ripiega su SwiftShader (5 fotogrammi al secondo su una scena di
// prova) e con --use-angle=gl-egl usa la GPU vera via EGL (60 al secondo; foto e screencast di Chrome giusti, la
// finestra su Xvfb invece resta bianca, e la skill non la registra); con --use-angle=gl il WebGL è nullo. Sullo schermo vero
// Chrome usa da solo la GPU. --enable-unsafe-swiftshader resta sempre: serve solo quando la GPU manca, e senza
// il WebGL in software è nullo (17/11).
export const tipoGrafica = renderer => !renderer ? 'assente'
  : /swiftshader|llvmpipe|softpipe|software rasterizer/i.test(renderer) ? 'software' : 'vera';
// I modi di accendere Chrome da provare in fila: con una scheda grafica, sullo schermo virtuale o senza finestra
// (schermo «nessuno», passo.mjs) prima EGL, poi quello solito. Senza finestra, misurato il 22/12 con una Radeon:
// WebGL leggero 14-17 fotogrammi al secondo in software e 60 con EGL, pesante 2-3 e 28-58.
export const modiGrafica = ({piattaforma = process.platform, esiste = existsSync, schermo} = {}) =>
  piattaforma === 'linux' && ['virtuale', 'nessuno'].includes(schermo) && esiste('/dev/dri') ? ['egl', 'solito'] : ['solito'];

// Il renderer del WebGL, da valutare in una pagina (null se il WebGL è spento).
export const LEGGI_RENDERER = `(() => { const g = document.createElement('canvas').getContext('webgl2') || document.createElement('canvas').getContext('webgl');
      if (!g) return null; const i = g.getExtension('WEBGL_debug_renderer_info'); return i ? g.getParameter(i.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER); })()`;

// Come si dice la grafica misurata, nello stato e all'avvio.
export function descriviGrafica(g) {
  const di = g.renderer ? ` (${g.renderer})` : '';
  return g.tipo === 'vera' ? `scheda grafica${di}`
    : g.tipo === 'software' ? `in software${di}: le scene 3D si muovono a pochi fotogrammi al secondo`
    : g.tipo === 'assente' ? 'WebGL spento: i siti in 3D non si vedono'
    : 'non misurata (questo Node non ha WebSocket)';
}
