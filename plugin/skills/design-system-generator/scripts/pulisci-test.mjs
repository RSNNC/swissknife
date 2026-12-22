// Controprove di pulisci.mjs, su un progetto finto in una cartella temporanea.
import assert from 'node:assert/strict';
import {execFileSync, spawnSync} from 'node:child_process';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {applica, piano, ripristina, scaduti, vista} from './pulisci.mjs';

const r = mkdtempSync(join(tmpdir(), 'pulisci-')), script = join(dirname(fileURLToPath(import.meta.url)), 'pulisci.mjs');
const f = (p, t = 'x') => { mkdirSync(dirname(join(r, p)), {recursive: true}); writeFileSync(join(r, p), t); };
const stato = (d, s, giorni) => f(`${d}/stato-fase.json`, JSON.stringify({stato: s, data: new Date(Date.now() - giorni * 86400000).toISOString(), decisione: 'prova'}));
const cli = (...a) => spawnSync(process.execPath, [script, ...a], {cwd: r, encoding: 'utf8'});
const prova = (nome, fn) => { fn(); console.log(`ok ${nome}`); };
try {
  execFileSync('git', ['init', '-q', r]);
  for (const n of ['01', '02', '10']) f(`vecchia/seq/f-${n}.jpg`);
  for (const m of ['390x844', '1440x900']) f(`vecchia/casa-${m}.png`);
  f('vecchia/citata-1.png'); f('vecchia/citata-2.png'); f('vecchia/citata-3.png'); f('vecchia/glob-a-1.png'); f('vecchia/glob-a-2.png'); f('vecchia/glob-a-3.png');
  f('vecchia/elenco.json', '["seq/f-01.jpg"]'); f('vecchia/arrivo.mp4'); f('vecchia/scheda.md', 'Vedi `citata-1.png`.');
  f('vecchia/pagina/immagini/n-1.webp'); f('vecchia/pagina/immagini/n-2.webp');
  f('vecchia/scelta/s-1.png'); f('vecchia/scelta/s-2.png'); stato('vecchia/scelta', 'termine', 90);
  f('vecchia/git-1.png'); f('vecchia/git-2.png'); execFileSync('git', ['-C', r, 'add', 'vecchia/git-1.png']);
  f('decisioni.md', '![x](vecchia/citata-2.png) e vecchia/glob-a-*.png');
  f('recente/a-1.png'); f('recente/a-2.png'); stato('recente', 'superata', 3);
  f('senza/a-1.png'); f('senza/a-2.png');
  stato('vecchia', 'superata', 20);
  const p = piano(r), via = p.togli.map(v => v.file).sort();
  prova('la vista ignora misura e fotogramma', () => { assert.equal(vista('a/casa-390x844.png'), vista('a/casa-1440x900.png')); assert.notEqual(vista('a/casa-390x844.png'), vista('a/menu-390x844.png')); });
  prova('toglie solo i doppioni della cartella superata da abbastanza tempo', () => assert.deepEqual(via, ['vecchia/casa-390x844.png', 'vecchia/citata-3.png', 'vecchia/git-2.png', 'vecchia/seq/f-01.jpg', 'vecchia/seq/f-02.jpg']));
  prova('di default elenca soltanto', () => { const e = cli(); assert.equal(e.status, 0, e.stderr); assert.match(e.stdout, /Non ho toccato niente/); assert.ok(via.every(x => existsSync(join(r, x)))); });
  const nome = applica(p);
  prova('applica sposta nel cestino, ignorato da git', () => {
    assert.ok(via.every(x => !existsSync(join(r, x)) && existsSync(join(r, '.swissknife/cestino', nome, 'file', x))));
    assert.doesNotMatch(execFileSync('git', ['-C', r, 'status', '--porcelain', '-uall'], {encoding: 'utf8'}), /cestino/);
    assert.equal(piano(r).togli.length, 0);
  });
  prova('ripristina non sovrascrive un file nato dopo', () => {
    f(via[0], 'nuovo'); const e = ripristina(r, nome);
    assert.deepEqual([e.rimessi, e.occupati], [via.length - 1, [via[0]]]); assert.equal(readFileSync(join(r, via[0]), 'utf8'), 'nuovo');
    rmSync(join(r, via[0])); assert.equal(ripristina(r, nome).rimessi, 1); assert.ok(!existsSync(join(r, '.swissknife/cestino', nome)));
  });
  prova('svuota cancella solo i cestini scaduti e solo con --applica', () => {
    const v = applica(piano(r), new Date(Date.now() - 40 * 86400000));
    assert.equal(scaduti(r, {conserva: 50}).length, 0); cli('svuota'); assert.ok(existsSync(join(r, '.swissknife/cestino', v)));
    cli('svuota', '--applica'); assert.ok(!existsSync(join(r, '.swissknife/cestino', v)));
  });
  prova('segna vuole una decisione e non declassa il termine di confronto', () => {
    assert.equal(cli('segna', 'senza', 'superata').status, 2);
    assert.equal(cli('segna', 'vecchia/scelta', 'superata', '--decisione', 'x').status, 2);
    assert.equal(cli('segna', '..', 'superata', '--decisione', 'x').status, 2);
    assert.equal(cli('segna', 'senza', 'superata', '--decisione', 'respinta il 22/12').status, 0);
    assert.equal(JSON.parse(readFileSync(join(r, 'senza/stato-fase.json'), 'utf8')).stato, 'superata');
  });
  prova('fuori da git funziona, anche con git in un\'altra lingua', () => {
    const q = mkdtempSync(join(tmpdir(), 'pulisci-fuori-'));
    try {
      for (const n of [1, 2]) writeFileSync(join(q, `a-${n}.png`), 'x');
      mkdirSync(join(q, 'v')); for (const n of [1, 2]) writeFileSync(join(q, 'v', `a-${n}.png`), 'x');
      writeFileSync(join(q, 'v', 'stato-fase.json'), JSON.stringify({stato: 'superata', data: '2020-01-01', decisione: 'x'}));
      const e = spawnSync(process.execPath, [script], {cwd: q, encoding: 'utf8', env: {...process.env, LANG: 'it_IT.UTF-8', LANGUAGE: 'it'}});
      assert.equal(e.status, 0, e.stderr); assert.match(e.stdout, /In tutto 1 immagini/);
    } finally { rmSync(q, {recursive: true, force: true}); }
  });
  prova('uno stato illeggibile ferma tutto', () => { f('rotta/stato-fase.json', '{'); assert.equal(cli('--applica').status, 2); });
  console.log('controprove di pulisci passate');
} finally { rmSync(r, {recursive: true, force: true}); }
