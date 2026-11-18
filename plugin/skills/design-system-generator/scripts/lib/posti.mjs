// I conti dei posti di passo.mjs: quante risorse ha la macchina, quanto costa un browser, chi possiede un posto,
// da che numero ripartono le foto. Le funzioni che decidono sono pure (posti-test.mjs le prova senza browser);
// quelle che leggono /proc e /sys/fs/cgroup restituiscono null dove la macchina non le ha (macOS, cgroup assente).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Un posto aperto costa fino a ~250 processi/thread e ~700 MB su un sito pesante (misurati l'8/11/2026: 150-250 thread
// per browser su siti veri, 5,2 GB per una decina di browser). Il limite dei processi del container conta i thread.
export const COSTO = {thread: 250, memoriaMB: 700};
export const QUOTA_CPU = 0.85;
export const QUOTA_PROCESSI = 0.8;   // i posti non portano la macchina oltre l'80% del limite dei processi
export const MEMORIA_MINIMA_MB = 1536; // e lasciano sempre almeno 1,5 GB liberi a tutto il resto

const leggi = f => { try { return fs.readFileSync(f, 'utf8'); } catch { return null; } };
const numero = v => (v === null || v === undefined || String(v).trim() === 'max' ? null : Number(String(v).trim()));

// /proc/<pid>/stat: i campi dopo il nome tra parentesi (il nome può contenere spazi)
export function statoProcesso(pid, proc = '/proc') {
  const s = leggi(`${proc}/${pid}/stat`); if (!s) return null;
  const x = s.slice(s.lastIndexOf(')') + 2).split(' ');
  return {nome: s.slice(s.indexOf('(') + 1, s.lastIndexOf(')')), stato: x[0], ppid: +x[1], pgid: +x[2], thread: +x[17], avvio: x[19]};
}

// I limiti della macchina: processi (cgroup v2 o v1, il livello più stretto) e memoria libera (la minore fra quella del
// sistema e quella rimasta al cgroup). PASSO_LIMITE_PROCESSI fissa a mano il limite dove il cgroup non lo dice.
export function limiti({radice = '/sys/fs/cgroup', proc = '/proc', env = process.env} = {}) {
  const righe = (leggi(`${proc}/self/cgroup`) || '').split('\n');
  const v2 = righe.find(r => r.startsWith('0::'))?.slice(3);
  const v1 = righe.find(r => /^\d+:pids:/.test(r))?.split(':')[2];
  const livelli = []; // dal cgroup del processo fino alla radice
  const base = v2 !== undefined ? radice : v1 !== undefined ? `${radice}/pids` : null;
  if (base) for (let p = (v2 ?? v1) || '/'; ; p = path.posix.dirname(p)) { livelli.push(path.posix.join(base, p)); if (p === '/' || p === '.' || p === '') break; }
  const vincoli = livelli.flatMap(d => {
    let st;
    try { st = fs.statSync(d, {bigint: true}); } catch { return []; }
    const id = String(st.dev) + ':' + String(st.ino);
    const max = numero(leggi(`${d}/pids.max`)), attuali = numero(leggi(`${d}/pids.current`));
    const memoria = numero(leggi(`${d}/memory.max`)), usata = numero(leggi(`${d}/memory.current`));
    const [quota, periodo] = (leggi(`${d}/cpu.max`) || '').trim().split(/\s+/).map(Number);
    return [{id, processi: max && Number.isFinite(attuali) ? {max, attuali} : null,
      liberaMB: memoria && Number.isFinite(usata) ? Math.round((memoria - usata) / 1048576) : null,
      cpu: quota > 0 && periodo > 0 ? quota / periodo : null}];
  });
  const ambiti = vincoli.map(v => v.id);
  const meminfo = leggi(`${proc}/meminfo`) || '';
  const mi = meminfo.match(/MemAvailable:\s+(\d+)/);
  const liberaHostMB = Math.round(mi ? +mi[1] / 1024 : os.freemem() / 1048576);
  const liberaMB = Math.min(liberaHostMB, ...vincoli.map(v => v.liberaMB ?? Infinity));
  let processi = null;
  for (const v of vincoli) {
    const p = v.processi;
    if (p && (!processi || p.max - p.attuali < processi.max - processi.attuali)) processi = p;
  }
  if (env.PASSO_LIMITE_PROCESSI) {
    processi = {max: Number(env.PASSO_LIMITE_PROCESSI), attuali: processi?.attuali ?? threadTotali(proc)};
    vincoli.push({processi, id: ambiti[0]});
  }
  const psi = (file, tipo) => {
    const riga = leggi(file)?.split('\n').find(x => x.startsWith(tipo + ' '));
    return numero(riga?.match(/avg10=([\d.]+)/)?.[1]);
  };
  const vmstat = leggi(`${proc}/vmstat`) || '';
  const pswpout = numero(vmstat.match(/^pswpout (\d+)/m)?.[1]);
  const zswpout = numero(vmstat.match(/^zswpout (\d+)/m)?.[1]);
  const totale = numero(meminfo.match(/SwapTotal:\s+(\d+)/)?.[1]), libera = numero(meminfo.match(/SwapFree:\s+(\d+)/)?.[1]);
  const pressione = {cpu: psi(`${proc}/pressure/cpu`, 'some'), memoria: psi(`${proc}/pressure/memory`, 'full'),
    swapMB: totale === null || libera === null ? null : Math.round((totale - libera) / 1024),
    swapOut: pswpout === null && zswpout === null ? null : (pswpout || 0) + (zswpout || 0)};
  return {processi, liberaMB, liberaHostMB, ambiti, vincoli, pressione, carico: os.loadavg()[0], cpu: os.cpus().length || 1};
}

// Tutti i thread visibili (dove non c'è un cgroup che li conti): la somma di /proc/*/stat
export function threadTotali(proc = '/proc') {
  let n = 0; for (const p of elencoPid(proc)) n += statoProcesso(p, proc)?.thread || 0; return n;
}
export const elencoPid = (proc = '/proc') => { try { return fs.readdirSync(proc).filter(x => /^\d+$/.test(x)).map(Number); } catch { return []; } };

// Processi, thread e memoria dei gruppi di processi indicati (il servizio del posto e il suo browser). La memoria è la
// PSS, che divide fra i processi le pagine condivise: la somma degli RSS conterebbe il binario di Chromium una volta per
// processo (1 GB per una pagina vuota). Dove manca smaps_rollup si usa l'RSS.
export function consumo(gruppi, proc = '/proc') {
  const g = new Set(gruppi.filter(Boolean)); const r = {processi: 0, thread: 0, rssMB: 0};
  if (!g.size) return r;
  for (const p of elencoPid(proc)) {
    const s = statoProcesso(p, proc); if (!s || !g.has(s.pgid) || s.stato === 'Z') continue;
    r.processi++; r.thread += s.thread;
    const m = leggi(`${proc}/${p}/smaps_rollup`)?.match(/^Pss:\s+(\d+)/m) || leggi(`${proc}/${p}/status`)?.match(/VmRSS:\s+(\d+)/);
    if (m) r.rssMB += +m[1] / 1024;
  }
  r.rssMB = Math.round(r.rssMB); return r;
}

// La decisione, pura. Ogni posto già preso tiene prenotato ciò che gli manca per arrivare al costo pieno (un posto appena
// preso non ha ancora il browser: senza la prenotazione otto worker che controllano insieme passerebbero tutti).
export function decidi({limiti: l, posti = [], costo = COSTO, quota = QUOTA_PROCESSI, memoriaMinimaMB = MEMORIA_MINIMA_MB}) {
  const riservati = (ambito, risorsa, usata) => posti.reduce((somma, p) => {
    if (ambito && p.ambiti && !p.ambiti.includes(ambito)) return somma;
    return somma + Math.max(0, (p.costo || costo)[risorsa] - (p[usata] || 0));
  }, costo[risorsa]);
  const motivi = [];
  let processi = null, memoriaDopoMB = (l.liberaHostMB ?? l.liberaMB) - riservati(null, 'memoriaMB', 'rssMB');
  for (const v of l.vincoli || [{processi: l.processi}]) {
    if (Number.isFinite(v.liberaMB)) memoriaDopoMB = Math.min(memoriaDopoMB, v.liberaMB - riservati(v.id, 'memoriaMB', 'rssMB'));
    if (v.processi) {
      const {attuali, max} = v.processi;
      const tetto = Math.floor(max * quota), previsti = attuali + riservati(v.id, 'thread', 'thread');
      if (!processi || tetto - previsti < processi.tetto - processi.previsti) processi = {attuali, previsti, tetto, max};
    }
  }
  if (processi && processi.previsti > processi.tetto) {
    const {attuali, max, previsti, tetto} = processi;
    motivi.push(`processi: ${attuali}/${max}, con questo posto si arriverebbe a circa ${previsti} (tetto ${tetto})`);
  }
  if (memoriaDopoMB < memoriaMinimaMB) motivi.push(`memoria: ${l.liberaMB} MB liberi, con questo posto ne resterebbero circa ${memoriaDopoMB} (minimo ${memoriaMinimaMB})`);
  return {ammesso: !motivi.length, motivi, processi, memoriaDopoMB};
}

// Quanti posti in più starebbero adesso (per «stato»): si aggiunge un posto alla volta finché la decisione regge
export function postiAncora(args) {
  const posti = [...(args.posti || [])]; let n = 0;
  while (n < 20 && decidi({...args, posti}).ammesso) { posti.push({thread: 0, rssMB: 0}); n++; }
  return n;
}

// Le foto di una cartella ripartono dopo il numero più alto già presente (001-…, 002-…-seq-01, …)
export function prossimoNumero(nomi) {
  let n = 0; for (const f of nomi) { const m = /^(\d{3,})-/.exec(f); if (m) n = Math.max(n, +m[1]); } return n;
}

// Il proprietario di un posto è il processo dell'host (Claude Code o Codex) da cui discende il comando: vive quanto la
// sessione, mentre la shell di ogni comando muore subito. Se non si trova (altro host, sandbox con un altro spazio dei
// PID) resta null e vale solo la scadenza per inattività. PASSO_PROPRIETARIO=<pid> lo indica a mano.
export const HOST = nome => nome === 'claude' || (/^codex/.test(nome) && !/sandbox|linux-san/.test(nome));
export function proprietario({proc = '/proc', env = process.env, da = process.ppid} = {}) {
  if (env.PASSO_PROPRIETARIO) { const s = statoProcesso(Number(env.PASSO_PROPRIETARIO), proc); return s ? {pid: Number(env.PASSO_PROPRIETARIO), avvio: s.avvio, nome: s.nome} : null; }
  // /proc di un altro spazio dei PID (la sandbox di Codex): i numeri non sarebbero i nostri
  let io = null; try { io = Number(fs.readlinkSync(`${proc}/self`)); } catch {}
  if (io !== process.pid) return null;
  for (let pid = da, giri = 0; pid > 1 && giri < 40; giri++) {
    const s = statoProcesso(pid, proc); if (!s) return null;
    if (HOST(s.nome)) return {pid, avvio: s.avvio, nome: s.nome};
    pid = s.ppid;
  }
  return null;
}
// Vivo = lo stesso processo di allora (stesso PID e stesso istante di avvio: un PID riusato non conta)
export function vivo(p, proc = '/proc') {
  if (!p?.pid) return false;
  const s = statoProcesso(p.pid, proc);
  if (s) return s.stato !== 'Z' && (!p.avvio || s.avvio === p.avvio);
  if (fs.existsSync(proc)) return false;
  try { process.kill(p.pid, 0); return true; } catch { return false; }
}
