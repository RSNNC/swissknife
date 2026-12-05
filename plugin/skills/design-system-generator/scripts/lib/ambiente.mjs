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
