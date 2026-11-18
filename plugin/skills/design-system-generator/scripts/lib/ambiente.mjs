// I container possono condividere sia la home sia la rete. Il runtime vive nel loro /tmp,
// mentre il pacchetto MCP installato una volta rimane nella home.
import {existsSync, readlinkSync, statSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {homedir} from 'node:os';
import {join, resolve} from 'node:path';

export const cacheChrome = join(homedir(), '.cache', 'vibe-next', 'chrome');
const marcatore = ['/run/.containerenv', '/.dockerenv'].find(f => existsSync(f));
export const inContainer = Boolean(marcatore);
function identita(file) {
  const s = statSync(file, {bigint: true});
  return `${s.dev}-${s.ino}`;
}
const locale = inContainer ? join('/tmp', `vibe-chrome-${process.getuid()}-${identita(marcatore)}`) : cacheChrome;
export function reteChrome() {
  return process.platform === 'linux' ? readlinkSync('/proc/self/ns/net') : 'locale';
}
export const baseChrome = (env = process.env) => resolve(env.VIBE_CHROME_DIR || locale);

export function portaChrome(env = process.env) {
  if (Number(env.VIBE_CHROME_PORTA)) return Number(env.VIBE_CHROME_PORTA);
  if (!inContainer) return 9339;
  const id = createHash('sha256').update(identita('/tmp') + ':' + baseChrome(env)).digest();
  return 20000 + id.readUInt32BE() % 20000;
}
