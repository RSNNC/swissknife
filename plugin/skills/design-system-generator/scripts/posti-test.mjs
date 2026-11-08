// Le prove dei conti dei posti (lib/posti.mjs) su un /proc e un cgroup finti: nessun browser, girano anche in CI.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {COSTO, decidi, postiAncora, prossimoNumero, limiti, statoProcesso, consumo, proprietario, vivo} from './lib/posti.mjs';

let n = 0;
const prova = (nome, fn) => { fn(); console.log(`ok ${++n} ${nome}`); };
const radice = fs.mkdtempSync(path.join(os.tmpdir(), 'posti-test-'));
const proc = path.join(radice, 'proc'), cg = path.join(radice, 'cgroup');
const stat = (pid, nome, ppid, pgid, thread, avvio, stato = 'S') => `${pid} (${nome}) ${stato} ${ppid} ${pgid} ${pgid} 0 -1 0 0 0 0 0 0 0 0 0 20 0 ${thread} 0 ${avvio} 0 0\n`;
const processo = (pid, nome, ppid, pgid, thread, avvio, {stato, pss, rss} = {}) => {
  const d = path.join(proc, String(pid)); fs.mkdirSync(d, {recursive: true});
  fs.writeFileSync(path.join(d, 'stat'), stat(pid, nome, ppid, pgid, thread, avvio, stato));
  if (rss) fs.writeFileSync(path.join(d, 'status'), `Name:\t${nome}\nThreads:\t${thread}\nVmRSS:\t${rss} kB\n`);
  if (pss) fs.writeFileSync(path.join(d, 'smaps_rollup'), `Rss: ${rss || pss} kB\nPss: ${pss} kB\n`);
};
try {
  // un albero: claude (2) → bash (20) → node (process.pid); un browser in un gruppo suo
  processo(2, 'claude', 1, 2, 25, '1000');
  processo(20, 'bash', 2, 20, 1, '5000');
  processo(process.pid, 'node', 20, 20, 7, '5001');
  fs.writeFileSync(path.join(proc, String(process.pid), 'cgroup'), '0::/docker/abc\n');
  fs.symlinkSync(String(process.pid), path.join(proc, 'self'));
  processo(300, 'chrome', 299, 300, 40, '6000', {pss: 204800, rss: 409600});
  processo(301, 'chrome', 300, 300, 20, '6001', {pss: 102400, rss: 307200});
  processo(302, 'chrome', 300, 300, 15, '6002', {stato: 'Z', pss: 9999});
  processo(400, 'altro', 1, 400, 99, '7000', {pss: 50000});
  fs.writeFileSync(path.join(proc, 'meminfo'), 'MemTotal: 16000000 kB\nMemAvailable: 8388608 kB\n');
  // cgroup v2 annidato: il livello più stretto vince
  for (const [d, max, cur] of [['', 'max', '900'], ['docker', '4096', '900'], ['docker/abc', '2048', '600']]) {
    fs.mkdirSync(path.join(cg, d), {recursive: true});
    fs.writeFileSync(path.join(cg, d, 'pids.max'), `${max}\n`); fs.writeFileSync(path.join(cg, d, 'pids.current'), `${cur}\n`);
  }
  fs.writeFileSync(path.join(cg, 'docker/abc', 'memory.max'), String(6 * 1073741824)); fs.writeFileSync(path.join(cg, 'docker/abc', 'memory.current'), String(5 * 1073741824));

  prova('stat: nome, padre, gruppo, thread, avvio', () => {
    assert.deepEqual(statoProcesso(300, proc), {nome: 'chrome', stato: 'S', ppid: 299, pgid: 300, thread: 40, avvio: '6000'});
    fs.writeFileSync(path.join(proc, '500'), ''); fs.rmSync(path.join(proc, '500'));
    processo(500, 'Web Content (x)', 1, 500, 3, '1'); assert.equal(statoProcesso(500, proc).thread, 3);
  });
  prova('limiti: livello più stretto del cgroup e memoria del cgroup sotto quella del sistema', () => {
    const l = limiti({radice: cg, proc, env: {}});
    assert.deepEqual(l.processi, {max: 2048, attuali: 600});
    assert.equal(l.liberaMB, 1024); // 6 GB di tetto, 5 usati: 1 GB, meno degli 8 GB liberi della macchina
  });
  prova('limiti: PASSO_LIMITE_PROCESSI fissa il tetto a mano', () => {
    assert.equal(limiti({radice: cg, proc, env: {PASSO_LIMITE_PROCESSI: '1000'}}).processi.max, 1000);
  });
  prova('limiti: senza cgroup il limite dei processi resta sconosciuto', () => {
    assert.equal(limiti({radice: path.join(radice, 'manca'), proc: path.join(radice, 'manca'), env: {}}).processi, null);
  });
  prova('consumo: solo i gruppi chiesti, senza zombi, con la PSS', () => {
    assert.deepEqual(consumo([300], proc), {processi: 2, thread: 60, rssMB: 300});
    assert.deepEqual(consumo([], proc), {processi: 0, thread: 0, rssMB: 0});
  });
  const l = {processi: {max: 2048, attuali: 400}, liberaMB: 8000};
  prova('decidi: un posto preso senza browser tiene prenotato il costo intero', () => {
    const d = decidi({limiti: l, posti: [{thread: 0, rssMB: 0}]});
    assert.equal(d.processi.previsti, 400 + 2 * COSTO.thread); assert.equal(d.ammesso, true);
  });
  prova('decidi: oltre l\'80% dei processi si rifiuta, dicendo perché', () => {
    const d = decidi({limiti: {processi: {max: 2048, attuali: 1400}, liberaMB: 8000}, posti: [{thread: 200, rssMB: 600}]});
    assert.equal(d.ammesso, false); assert.match(d.motivi[0], /processi: 1400\/2048, con questo posto si arriverebbe a circa 1700 \(tetto 1638\)/);
  });
  prova('decidi: la memoria che resterebbe sotto il minimo rifiuta', () => {
    const d = decidi({limiti: {processi: null, liberaMB: 2000}, posti: []});
    assert.equal(d.ammesso, false); assert.match(d.motivi[0], /memoria/);
  });
  prova('decidi: un posto già oltre il costo non prenota altro', () => {
    assert.equal(decidi({limiti: l, posti: [{thread: 400, rssMB: 900}]}).processi.previsti, 400 + COSTO.thread);
  });
  prova('postiAncora: quanti ne stanno adesso', () => {
    assert.equal(postiAncora({limiti: {processi: {max: 2048, attuali: 138}, liberaMB: 64000}, posti: []}), 6);
    assert.equal(postiAncora({limiti: {processi: {max: 2048, attuali: 1600}, liberaMB: 64000}, posti: []}), 0);
  });
  prova('prossimoNumero: riparte dopo il numero più alto, sequenze comprese', () => {
    assert.equal(prossimoNumero(['001-vai.jpg', '002-muovi-seq-01.jpg', '002-muovi.jpg', '010-foto.jpg', 'note.md']), 10);
    assert.equal(prossimoNumero([]), 0);
  });
  prova('proprietario: il processo dell\'host fra gli antenati', () => {
    assert.deepEqual(proprietario({proc, env: {}, da: 20}), {pid: 2, avvio: '1000', nome: 'claude'});
  });
  prova('proprietario: la sandbox di Codex non è il proprietario, Codex sì', () => {
    processo(30, 'codex', 1, 30, 9, '100'); processo(31, 'codex-linux-san', 30, 31, 1, '101'); processo(32, 'bash', 31, 32, 1, '102');
    assert.equal(proprietario({proc, env: {}, da: 32}).pid, 30);
  });
  prova('proprietario: nessun host fra gli antenati → null (vale solo la scadenza)', () => {
    processo(40, 'sshd', 1, 40, 1, '1'); processo(41, 'bash', 40, 41, 1, '2');
    assert.equal(proprietario({proc, env: {}, da: 41}), null);
  });
  prova('proprietario: /proc di un altro spazio dei PID → null', () => {
    fs.rmSync(path.join(proc, 'self')); fs.symlinkSync('99999', path.join(proc, 'self'));
    assert.equal(proprietario({proc, env: {}, da: 20}), null);
    fs.rmSync(path.join(proc, 'self')); fs.symlinkSync(String(process.pid), path.join(proc, 'self'));
  });
  prova('proprietario: PASSO_PROPRIETARIO lo indica a mano', () => {
    assert.equal(proprietario({proc, env: {PASSO_PROPRIETARIO: '400'}}).nome, 'altro');
  });
  prova('vivo: stesso PID e stesso avvio; un PID riusato o uno zombi no', () => {
    assert.equal(vivo({pid: 2, avvio: '1000'}, proc), true);
    assert.equal(vivo({pid: 2, avvio: '999'}, proc), false);
    assert.equal(vivo({pid: 302, avvio: '6002'}, proc), false);
    assert.equal(vivo({pid: 777, avvio: '1'}, proc), false);
    assert.equal(vivo(null, proc), false);
  });
  console.log(`${n} prove dei posti passate`);
} finally { fs.rmSync(radice, {recursive: true, force: true}); }
