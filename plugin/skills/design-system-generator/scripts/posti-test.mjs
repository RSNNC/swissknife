// Le prove dei conti dei posti (lib/posti.mjs) su un /proc e un cgroup finti: nessun browser, girano anche in CI.
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {occupazione, pressioneAlta, prenota, rinnova, rilascia, SCADENZA_MS} from './lib/registro.mjs';
import {chiConsuma} from './capacita.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {COSTO, COSTO_CHROME, COSTO_SCHEDA, GRAZIA_MS, decidi, prenotato, postiAncora, prossimoNumero, limiti, statoProcesso, consumo, proprietario, vivo} from './lib/posti.mjs';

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
  prova('un posto che non dice il consumo prenota il costo intero solo durante la grazia, poi niente', () => {
    const ora = Date.now(), l = {processi: {max: 2048, attuali: 1419}, liberaMB: 8000};
    const posti = [{tipo: 'build', preso: ora - 10 * 60000}, {tipo: 'build', preso: ora - 20 * 60000}];
    // 19/11/2026: due build e una visita, 1419 processi veri; prima si prevedevano 1419 + 3 × 250 = 2169 e si aspettava
    assert.equal(prenotato(posti[0], 'thread', 'thread', {ora}), 0);
    const d = decidi({limiti: l, posti, costo: COSTO_SCHEDA, ora});
    assert.equal(d.ammesso, true); assert.equal(d.processi.previsti, 1419 + COSTO_SCHEDA.thread);
    assert.equal(prenotato({preso: ora - GRAZIA_MS + 1000}, 'thread', 'thread', {ora}), COSTO.thread);
    assert.equal(prenotato({}, 'memoriaMB', 'rssMB', {ora}), 0, 'un posto di una versione precedente, già in corso, non prenota');
    assert.equal(prenotato({thread: 100, rssMB: 0}, 'thread', 'thread', {ora}), COSTO.thread - 100, 'chi dice il consumo prenota ciò che manca');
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
  process.env.SWISSKNIFE_REGISTRO_POSTI = path.join(radice, 'condivisi');
  delete process.env.SWISSKNIFE_PSI_CPU; delete process.env.SWISSKNIFE_PSI_MEMORIA;
  const macchina = {cpu: 8, processi: null, liberaMB: 8000, pressione: {cpu: 0, memoria: 0, swapOut: null}, ambiti: ['a']};
  const visita = {tipo: 'chrome', chi: 'visita', chrome: 'rete:porta'};
  prova('PSI e swap: mancanti restano sconosciuti, i valori reali si leggono distinti', () => {
    assert.equal(limiti({proc, radice: cg}).pressione.cpu, null);
    fs.mkdirSync(path.join(proc, 'pressure'));
    fs.writeFileSync(path.join(proc, 'pressure/cpu'), 'some avg10=3.25 avg60=1.0 total=100');
    fs.writeFileSync(path.join(proc, 'pressure/memory'), 'some avg10=20\nfull avg10=0.1 avg60=0.0 total=2');
    fs.appendFileSync(path.join(proc, 'meminfo'), 'SwapTotal: 10240 kB\nSwapFree: 4096 kB\n');
    fs.writeFileSync(path.join(proc, 'vmstat'), 'pswpout 23\n');
    assert.deepEqual(limiti({proc, radice: cg}).pressione, {cpu: 3.25, memoria: 0.1, cpu60: 1, memoria60: 0, swapMB: 6, swapOut: 23});
  });
  prova('si prenota il costo di ogni lavoro nel suo cgroup e nella memoria di tutta la macchina', () => {
    const remoti = [{costo: {memoriaMB: 2000, thread: 800}, ambiti: ['b'], preso: Date.now()}];
    const l = {liberaHostMB: 7000, liberaMB: 3000, vincoli: [{id: 'a', liberaMB: 3000, processi: {max: 1000, attuali: 100}}]};
    assert.equal(decidi({limiti: l, posti: remoti}).ammesso, true);
    assert.equal(decidi({limiti: {...l, liberaHostMB: 4000}, posti: remoti}).ammesso, false);
    assert.equal(decidi({limiti: l, posti: [{...remoti[0], ambiti: ['a']}]}).ammesso, false);
  });
  prova('la pressione respinge solo se è alta nell\'ultimo minuto e negli ultimi 10 s; lo swap solo occupato lascia passare', () => {
    const con = pressione => () => ({...macchina, pressione: {cpu: 0, cpu60: 0, memoria: 0, memoria60: 0, swapOut: null, ...pressione}});
    assert.match(prenota(visita, con({cpu: 55, cpu60: 54})).motivi.join(), /pressione CPU 55% negli ultimi 10 s e 54% nell'ultimo minuto \(soglia 20%\)/);
    assert.match(prenota(visita, con({memoria: 12, memoria60: 11})).motivi.join(), /MEMORIA/);
    for (const [nome, p] of [['un picco di 10 s', {cpu: 40, cpu60: 6}], ['una pressione che scende', {memoria: 4, memoria60: 15}],
      ['il carico normale del 19/11 (4,8% e 3,2%)', {cpu: 4.83, cpu60: 4.1, memoria: 3.17, memoria60: 3.2}]]) {
      const r = prenota(visita, con(p)); assert.ok(r.id, nome + ': ' + r.motivi); rilascia(r.id);
    }
    assert.throws(() => pressioneAlta({cpu: 1}, {SWISSKNIFE_PSI_CPU: '0'}), /SWISSKNIFE_PSI_CPU/);
    assert.deepEqual(pressioneAlta({cpu: 6, cpu60: 6}, {SWISSKNIFE_PSI_CPU: '5'}).length, 1, 'la soglia si cambia con la variabile');
    const misura = () => ({...macchina, liberaMB: 2600, pressione: {cpu: 0, memoria: 1, swapOut: 200, swapMB: 2000}});
    const r = prenota(visita, misura); assert.ok(r.id); rilascia(r.id);
    fs.writeFileSync(path.join(process.env.SWISSKNIFE_REGISTRO_POSTI, '.swap'), JSON.stringify({ora: Date.now()-8000, pagine: 180}));
    assert.match(prenota(visita, misura).motivi.join(), /swap in uscita/);
  });
  prova('prenotazioni CPU e ripresa esclusiva valgono anche prima che salga il carico', () => {
    const m = () => ({...macchina, cpu: 2});
    const r = prenota({...visita, solo: true}, m); assert.ok(r.id);
    assert.match(prenota(visita, m).motivi.join(), /esclusiva/);
    assert.match(prenota({tipo: 'build', chi: 'altra build'}, m).motivi.join(), /processori già prenotati/);
    rilascia(r.id);
    const v = prenota(visita, m); assert.ok(v.id);
    assert.match(prenota({...visita, solo: true}, m).motivi.join(), /esclusiva/);
    rilascia(v.id);
  });
  const esegui = promisify(execFile);
  const modulo = new URL('./lib/registro.mjs', import.meta.url).href;
  const codice = `import {prenota} from ${JSON.stringify(modulo)}; console.log(JSON.stringify(prenota(${JSON.stringify(visita)}, () => (${JSON.stringify(macchina)}))))`;
  const esiti = await Promise.all(Array.from({length: 8}, () => esegui(process.execPath, ['--input-type=module', '-e', codice], {cwd: radice})));
  const ammessi = esiti.map(e => JSON.parse(e.stdout)).filter(e => e.id);
  prova('otto richieste simultanee ottengono esattamente due posti sullo stesso Chrome', () => {
    assert.equal(ammessi.length, 2);
    const altro = prenota({...visita, chrome: 'altra-rete:porta'}, () => macchina); assert.ok(altro.id);
    assert.equal(occupazione().length, 3); rilascia(altro.id);
  });
  prova('un battito scaduto libera il posto; un vecchio segno non può rinnovare o liberare il sostituto', () => {
    const [a,b] = ammessi.map(r => r.id);
    const vecchio = new Date(Date.now() - SCADENZA_MS - 1);
    fs.utimesSync(path.join(process.env.SWISSKNIFE_REGISTRO_POSTI, a), vecchio, vecchio);
    assert.equal(rinnova(a), false);
    const c = prenota(visita, () => macchina); assert.ok(c.id);
    rilascia(a); assert.equal(rinnova(c.id), true); assert.equal(occupazione().length, 2);
    rilascia(b); rilascia(c.id); assert.deepEqual(occupazione(), []);
    assert.throws(() => rilascia('../altro'), /Segno/);
  });
  prova('più Chrome: prima uno acceso e libero, poi uno da accendere (costa un browser), per ultimo uno con una visita', () => {
    const c = [{id: 'r:1', acceso: true}, {id: 'r:2', acceso: false}, {id: 'r:3', acceso: false}];
    const presi = [], prendi = (m = () => macchina, extra = {}) => { const r = prenota({tipo: 'chrome', chi: 'v' + presi.length, chrome: c, costo: COSTO_SCHEDA, ...extra}, m); if (r.id) presi.push(r.id); return r; };
    assert.equal(prendi().chrome, 'r:1');
    const secondo = prendi(); assert.equal(secondo.chrome, 'r:2', 'il secondo worker ha un Chrome suo');
    const voce = JSON.parse(fs.readFileSync(path.join(process.env.SWISSKNIFE_REGISTRO_POSTI, secondo.id), 'utf8'));
    assert.deepEqual(voce.costo, {thread: COSTO_SCHEDA.thread + COSTO_CHROME.thread, memoriaMB: COSTO_SCHEDA.memoriaMB + COSTO_CHROME.memoriaMB});
    // Senza memoria per accendere un altro Chrome (2,9 GB liberi: la riserva, una scheda, ma non un browser) si divide
    const stretta = () => ({...macchina, liberaMB: 1536 + COSTO_SCHEDA.memoriaMB + 400});
    for (const id of presi.splice(0)) rilascia(id);
    assert.equal(prendi(stretta).chrome, 'r:1');
    assert.equal(prendi(stretta).chrome, 'r:1', 'una visita in più sullo stesso Chrome');
    assert.match(prendi(stretta).motivi.join(), /due worker stanno già usando questo Chrome|memoria/);
    for (const id of presi.splice(0)) rilascia(id);
    const solo = prendi(() => macchina, {solo: true}); assert.equal(solo.chrome, 'r:1');
    assert.equal(prendi(stretta, {solo: true}).motivi.length > 0, true, 'una ripresa esclusiva non divide un Chrome');
    assert.equal(prendi().chrome, 'r:2');
    for (const id of presi.splice(0)) rilascia(id);
    assert.deepEqual(occupazione(), []);
  });
  prova('chi consuma: i processi sommati per nome e le schede ferme senza posto', () => {
    const chrome = path.join(radice, 'chrome'); fs.mkdirSync(path.join(chrome, 'schede'), {recursive: true});
    process.env.SWISSKNIFE_CHROME_DIR = chrome;
    fs.writeFileSync(path.join(chrome, 'schede', `${process.pid}.json`), JSON.stringify({pagine: [
      {id: 1, url: 'about:blank', ultimo: 0}, {id: 7, url: 'https://3d/', contesto: 'ricerca', ultimo: 0}, {id: 8, url: 'https://x/', ultimo: Date.now()}]}));
    const righe = chiConsuma({ps: () => ' 150.0 300000 01:00 chrome\n 120.0 200000 01:00 chrome\n 99.0 4000 00:00 ps\n 5.0 1000 00:10 bash\n'});
    assert.match(righe[0], /chrome 270% in 2 processi \(488 MB\)/); assert.doesNotMatch(righe[0], /ps|bash/);
    assert.match(righe[1], /schede aperte nel Chrome della skill: 3, di cui 1 senza un posto attivo e ferme/);
    delete process.env.SWISSKNIFE_CHROME_DIR;
  });
  console.log(`${n} prove dei posti passate`);
} finally { fs.rmSync(radice, {recursive: true, force: true}); }
