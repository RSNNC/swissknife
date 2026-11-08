// Il controllo verifica il contratto dichiarato, anche quando prevede un cambiamento istantaneo.
import {mkdtempSync, writeFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve, dirname} from 'node:path';
import {pathToFileURL, fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
const root = mkdtempSync(join(tmpdir(), 'gesti-contratti-'));
const script = resolve(dirname(fileURLToPath(import.meta.url)), 'gesti-meta.mjs');
try {
  writeFileSync(join(root, 'index.html'), '<!doctype html><html><body><div id="risposta" style="opacity:0">Risposta</div></body></html>');
  const esegui = (valore, verifica) => {
    const config = `export default {base:${JSON.stringify(pathToFileURL(root + '/').href)},attesa:0,gesti:[{
      nome:'stato dichiarato',url:'index.html',misura:'#risposta',proprieta:'opacity',tempi:[0,60],
      fai:async p=>p.evaluate(()=>{document.querySelector('#risposta').style.opacity='${valore}'}),
      ${verifica ? 'verifica:({campioni})=>campioni.every(c=>c.valore===1)' : ''}}]}`;
    const file = join(root, 'config.mjs'); writeFileSync(file, config);
    return spawnSync(process.execPath, [script], {encoding: 'utf8', timeout: 30000, env: {...process.env, METODO_CONFIG: file}});
  };
  let r = esegui(1, true);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.equal(r.stdout.split('\n').filter(l => l.includes('"stato":"passato"')).length, 2);
  console.log('ok cambiamento istantaneo dichiarato accettato, normale e ridotto');
  r = esegui(.5, true);
  assert.equal(r.status, 1, r.stdout + r.stderr); assert.match(r.stdout, /"stato":"fallito"/);
  console.log('ok controprova: valore finale sbagliato rifiutato');
  r = esegui(1, false);
  assert.equal(r.status, 2, r.stdout + r.stderr); assert.match(r.stdout, /"stato":"non_verificato"/);
  console.log('ok senza contratto non dichiara successo');
  console.log('3 prove dei contratti di movimento passate');
} finally { rmSync(root, {recursive: true, force: true}); }
