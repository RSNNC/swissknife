#!/usr/bin/env node
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {build} from './build.mjs';

const tool = fileURLToPath(new URL('./build.mjs', import.meta.url));
const base = fs.mkdtempSync(path.join(os.tmpdir(), 'swissknife-build-t4-'));
let cases = 0;
function fixture(name) {
  const root = path.join(base, name);
  fs.mkdirSync(root);
  fs.writeFileSync(path.join(root, 'src.txt'), 'first');
  fs.writeFileSync(path.join(root, 'compile.mjs'), `
    import fs from 'node:fs';
    fs.mkdirSync('dist', {recursive:true});
    const count = '.swissknife-build/count';
    fs.writeFileSync(count, String(Number(fs.existsSync(count) ? fs.readFileSync(count) : 0) + 1));
    fs.writeFileSync('dist/started', 'yes');
    if (process.env.BUILD_PAUSE) await new Promise(r => setTimeout(r, 300));
    if (process.env.BUILD_FAIL) process.exit(7);
    fs.writeFileSync('dist/result.txt', fs.readFileSync('src.txt'));
  `);
  const cfg = {versione: 1, comando: [process.execPath, 'compile.mjs'], output: ['dist'],
    inputCompleti: true, outputCompleti: true, ambienteCompleto: true};
  const config = path.join(root, 'build.config.json');
  const save = () => fs.writeFileSync(config, JSON.stringify(cfg));
  save();
  return {root, cfg, config, save, count: () => Number(fs.readFileSync(path.join(root, '.swissknife-build/count')))};
}
function run(f, env = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn(process.execPath, [tool, f.config], {env: {...process.env, ...env}});
    let stdout = '', stderr = '';
    p.stdout.on('data', s => { stdout += s; });
    p.stderr.on('data', s => { stderr += s; });
    p.on('error', reject);
    p.on('exit', code => {
      try { resolve({...JSON.parse(stdout.trim().split('\n').at(-1)), exit: code, stderr}); }
      catch { reject(Error(`exit ${code}: ${stderr}\n${stdout}`)); }
    });
  });
}
async function check(name, fn) { await fn(); cases++; console.log(`PASS ${name}`); }
await check('seconda build e output intatti: un solo comando', async () => {
  const f = fixture('reuse');
  assert.equal((await run(f)).riutilizzabile, true);
  assert.equal((await run(f)).esito, 'riusata');
  assert.equal(f.count(), 1);
  fs.writeFileSync(path.join(f.root, 'src.txt'), 'worker B');
  assert.equal((await run(f)).esito, 'eseguita');
  assert.equal(fs.readFileSync(path.join(f.root, 'dist/result.txt'), 'utf8'), 'worker B');
  fs.writeFileSync(path.join(f.root, 'new-worker-file.txt'), 'new dependency');
  assert.equal((await run(f)).esito, 'eseguita');
  fs.writeFileSync(path.join(f.root, 'dist/result.txt'), 'broken');
  assert.equal((await run(f)).esito, 'eseguita');
  fs.renameSync(path.join(f.root, 'dist/result.txt'), path.join(f.root, 'dist/missing.txt'));
  assert.equal((await run(f)).esito, 'eseguita');
});
await check('ambiente, comando, contratto e dipendenza esterna invalidano', async () => {
  const f = fixture('identity');
  const ext = path.join(base, 'dependency.txt');
  fs.writeFileSync(ext, 'v1'); f.cfg.dipendenzeEsterne = [ext]; f.save();
  await run(f);
  assert.equal((await run(f, {BUILD_MODE: 'production'})).esito, 'eseguita');
  assert.equal((await run(f, {BUILD_MODE: 'production'})).esito, 'riusata');
  fs.writeFileSync(ext, 'v2');
  assert.equal((await run(f, {BUILD_MODE: 'production'})).esito, 'eseguita');
  f.cfg.comando.push('argument'); f.save();
  assert.equal((await run(f, {BUILD_MODE: 'production'})).esito, 'eseguita');
});
await check('fallimento invalida anche una ricevuta precedente', async () => {
  const f = fixture('failure'); await run(f);
  assert.equal((await run(f, {BUILD_FAIL: '1'})).exit, 7);
  assert.equal((await run(f)).esito, 'eseguita');
});
await check('input non dichiarabili e cicli eseguono sempre; link normali tracciati', async () => {
  const f = fixture('unknown'); f.cfg.ambienteCompleto = false; f.save();
  assert.equal((await run(f)).riutilizzabile, false);
  assert.equal((await run(f)).esito, 'eseguita');
  f.cfg.ambienteCompleto = true; f.save();
  fs.symlinkSync('src.txt', path.join(f.root, 'link'));
  assert.equal((await run(f)).riutilizzabile, true);
  assert.equal((await run(f)).esito, 'riusata');
  fs.symlinkSync('.', path.join(f.root, 'cycle'));
  assert.equal((await run(f)).riutilizzabile, false);
  assert.equal((await run(f)).esito, 'eseguita');
});
await check('modifica ripristinata durante il comando non produce ricevuta', async () => {
  const f = fixture('mid-command');
  const running = run(f, {BUILD_PAUSE: '1'});
  while (!fs.existsSync(path.join(f.root, 'dist/started'))) await new Promise(r => setTimeout(r, 5));
  fs.writeFileSync(path.join(f.root, 'src.txt'), 'temporary');
  await new Promise(r => setTimeout(r, 30));
  fs.writeFileSync(path.join(f.root, 'src.txt'), 'first');
  assert.equal((await running).riutilizzabile, false);
  assert.equal((await run(f)).esito, 'eseguita');
});
await check('due worker concorrenti condividono un comando', async () => {
  const f = fixture('concurrent');
  const result = await Promise.all([run(f, {BUILD_PAUSE: '1'}), run(f, {BUILD_PAUSE: '1'})]);
  assert.deepEqual(result.map(r => r.esito).sort(), ['eseguita', 'riusata']);
  assert.equal(f.count(), 1);
});
await check('riuso disabilitato: niente snapshot sorgenti né osservatori', async () => {
  const f = fixture('disabled-cost'); f.cfg.inputCompleti = false; f.save();
  const watch = fs.watch, open = fs.openSync;
  let watches = 0, sourceReads = 0;
  fs.watch = (...args) => { watches++; return watch(...args); };
  fs.openSync = (p, ...args) => { if (String(p) === path.join(f.root, 'src.txt')) sourceReads++; return open(p, ...args); };
  try { assert.equal((await build(f.config)).riutilizzabile, false); }
  finally { fs.watch = watch; fs.openSync = open; }
  assert.equal(watches, 0); assert.equal(sourceReads, 0);
});
await check('argv del comando mantiene il percorso invocato', async () => {
  const f = fixture('argv0');
  const script = path.join(f.root, 'actual.sh'), alias = path.join(f.root, 'build-alias');
  fs.writeFileSync(script, '#!/bin/sh\nmkdir -p dist\nprintf "%s" "$0" > dist/argv0\n'); fs.chmodSync(script, 0o755);
  fs.symlinkSync('actual.sh', alias); f.cfg.comando = [alias]; f.save();
  assert.equal((await run(f)).esito, 'eseguita');
  assert.equal(fs.readFileSync(path.join(f.root, 'dist/argv0'), 'utf8'), alias);
});
await check('alias nelle directory antenate di output/stato rifiutati', async () => {
  const f = fixture('output-alias');
  const target = path.join(base, 'outside'); fs.mkdirSync(target);
  fs.symlinkSync(target, path.join(f.root, 'alias'));
  f.cfg.output = ['alias/dist']; f.save();
  await assert.rejects(run(f), /alias di output\/stato/);
  f.cfg.output = ['dist']; f.cfg.stato = 'alias/state'; f.save();
  await assert.rejects(run(f), /alias di output\/stato/);
});
await check('wrapper interrotto: il compilatore mantiene il lock e la richiesta seguente ricostruisce', async () => {
  const f = fixture('interrupted-owner');
  fs.writeFileSync(path.join(f.root, 'compile.mjs'), `
    import fs from 'node:fs';
    const state = '.swissknife-build/';
    if (fs.existsSync(state + 'active')) process.exit(8);
    fs.writeFileSync(state + 'active', '');
    if (!fs.existsSync(state + 'interrupted')) {
      fs.writeFileSync(state + 'interrupted', '');
      process.kill(process.ppid, 'SIGKILL');
      await new Promise(resolve => setTimeout(resolve, 500));
    }
    fs.mkdirSync('dist', {recursive: true});
    fs.writeFileSync('dist/result.txt', 'complete');
    fs.unlinkSync(state + 'active');
  `);
  await assert.rejects(run(f), /exit null/);
  assert.equal((await run(f)).esito, 'eseguita');
  assert.equal((await run(f)).esito, 'riusata');
});
console.log(JSON.stringify({casi: cases, prove: base}));
