// Il registro condiviso contiene prenotazioni, mai PID o porte da usare per fermare altri progetti.
// Il lock resta sul descrittore fino a close(), anche se il comando cade durante l'ammissione.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {COSTO, MEMORIA_MINIMA_MB, QUOTA_CPU, decidi, limiti} from './posti.mjs';

const base = () => process.env.VIBE_REGISTRO_POSTI || path.join(os.homedir(), '.cache', 'vibe-next', 'posti');
export const cartellaRegistro = base;
export const SCADENZA_MS = 60000;
export const BATTITO_MS = 5000;
const nomePosto = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/;
function filePosto(id) {
  if (!nomePosto.test(id)) throw new Error('Segno del posto non valido');
  return path.join(base(), id);
}
export function apriLock(nome, secondi = 5) {
  fs.mkdirSync(base(), {recursive: true, mode: 0o700});
  const fd = fs.openSync(path.join(base(), nome), 'a', 0o600);
  try {
    const stdio = ['ignore', 'ignore', 'pipe', fd];
    let r = spawnSync('flock', ['-x', '-w', String(secondi), '3'], {stdio});
    if (r.error?.code === 'ENOENT') r = spawnSync('python3', ['-c', 'import fcntl; fcntl.flock(3, fcntl.LOCK_EX)'],
      {stdio, timeout: secondi * 1000});
    if (r.status !== 0) throw new Error('Lock non disponibile: ' + (r.error?.message || r.stderr || r.status));
    return fd;
  } catch (e) { fs.closeSync(fd); throw e; }
}
function conLock(f) {
  const fd = apriLock('.lock');
  try { return f(); } finally { fs.closeSync(fd); }
}
function scrivi(file, dati) {
  const tmp = path.join(base(), '.scrittura');
  fs.writeFileSync(tmp, JSON.stringify(dati), {mode: 0o600});
  fs.renameSync(tmp, file);
}
function attivi() {
  const posti = [];
  for (const id of fs.readdirSync(base()).filter(n => nomePosto.test(n))) {
    const f = filePosto(id);
    if (Date.now() - fs.statSync(f).mtimeMs >= SCADENZA_MS) fs.unlinkSync(f);
    else posti.push(JSON.parse(fs.readFileSync(f, 'utf8')));
  }
  return posti;
}
export const occupazione = () => conLock(attivi);

// Il contatore cresce anche con zswap. Solo l'aumento è significativo; dopo una pausa lunga
// non sappiamo quando siano state trasferite le pagine.
function swapRecente(pagine) {
  if (pagine === null) return false;
  const file = path.join(base(), '.swap');
  let prima;
  try { prima = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  const ora = Date.now(), intervallo = ora - (prima?.ora || 0);
  if (prima && intervallo >= 0 && intervallo < BATTITO_MS) return prima.attivo;
  const attivo = intervallo >= 0 && intervallo <= SCADENZA_MS && pagine > prima?.pagine;
  scrivi(file, {ora, pagine, attivo});
  return attivo;
}
// La pressione (PSI) dice che la macchina è già satura per lavoro che il registro non vede: altri programmi, schede
// dimenticate. Conta solo se è alta sia nell'ultimo minuto sia negli ultimi 10 secondi, come nella proposta Kubernetes
// per non mandare lavoro ai nodi sotto pressione (KEP-5394): un picco di 10 s di una build non ferma niente, e una
// pressione che sta scendendo lascia ripartire. Soglie (19/11/2026):
// - CPU «some» 20%: per un quinto del tempo c'è chi aspetta un processore. Qui, 12 CPU, carico fino a 11, il massimo
//   misurato in 10 minuti di lavoro normale era 5,5%; con diciotto schede dimenticate era 55%. Le soglie del 2,5% della
//   0.48.0 avrebbero respinto un posto nel 15% dei campioni.
// - memoria «full» 10%: per un decimo del tempo tutti i processi attivi aspettano la memoria. È fra lo stallo critico
//   portato ad esempio da Android lmkd (5% su 10 s) e il limite a cui systemd-oomd uccide (60% per 30 s). Con 8 GB di
//   swap occupati il lavoro normale stava al 3% (massimo 14% su 10 s, 8% sul minuto); il 2% della 0.48.0 avrebbe
//   respinto un posto nel 56% dei campioni.
// VIBE_PSI_CPU e VIBE_PSI_MEMORIA cambiano le soglie, in percentuale.
export const SOGLIE_PSI = {cpu: 20, memoria: 10};
export function pressioneAlta(p, env = process.env) {
  const motivi = [];
  for (const [segnale, nome] of [['cpu', 'CPU'], ['memoria', 'MEMORIA']]) {
    const chiave = 'VIBE_PSI_' + nome, soglia = Number(env[chiave] || SOGLIE_PSI[segnale]);
    if (!(soglia > 0 && soglia <= 100)) throw new Error(chiave + ' deve essere una percentuale fra 0 (escluso) e 100');
    const dieci = p[segnale], minuto = p[segnale + '60'], conMinuto = Number.isFinite(minuto);
    if (!Number.isFinite(dieci) || dieci < soglia || (conMinuto && minuto < soglia)) continue;
    motivi.push(`pressione ${nome} ${dieci}% negli ultimi 10 s${conMinuto ? ` e ${minuto}% nell'ultimo minuto` : ''} (soglia ${soglia}%)`);
  }
  return motivi;
}

// forza: la richiesta di chi altrimenti resterebbe fermo senza niente in corso (coda.mjs). Contano solo i limiti veri
// della macchina adesso (processi e memoria letti dal sistema, senza le prenotazioni degli altri): oltre quelli un
// browser in più fa cadere tutto (8/11/2026), mentre la pressione e le prenotazioni dicono soltanto che si va più piano.
function ammissione(l, posti, richiesta, swap) {
  const {tipo, chrome, solo, costo, forza} = richiesta;
  if (forza) return {peso: costo.processori ?? 1, motivi: decidi({limiti: l, posti: [], costo}).motivi};
  const {motivi, memoriaDopoMB} = decidi({limiti: l, posti, costo});
  if (tipo === 'chrome') {
    const visite = posti.filter(p => p.tipo === 'chrome' && p.chrome === chrome);
    if (visite.length >= 2) motivi.push('due worker stanno già usando questo Chrome');
    else if (visite.length && (solo || visite[0].solo)) motivi.push('la ripresa richiede il Chrome in esclusiva');
  }
  // Le richieste simultanee possono precedere di qualche secondo il primo segnale PSI.
  const cpu = [{cpu: l.cpu}, ...(l.vincoli || []).filter(v => v.cpu)];
  const peso = Math.min(...cpu.map(v => Math.max(1, v.cpu * QUOTA_CPU)), costo.processori ?? 1);
  const pieni = cpu.some(v => {
    const usati = posti.filter(p => !v.id || !p.ambiti || p.ambiti.includes(v.id)).reduce((n, p) => n + (p.peso ?? 1), 0);
    return usati + peso > Math.max(1, v.cpu * QUOTA_CPU);
  });
  if (pieni) motivi.push('processori già prenotati');
  motivi.push(...pressioneAlta(l.pressione));
  if (swap && l.pressione.memoria > 0 && memoriaDopoMB < MEMORIA_MINIMA_MB + costo.memoriaMB)
    motivi.push(`swap in uscita: ${memoriaDopoMB} MB residui, serve un margine di ${costo.memoriaMB} MB oltre la riserva`);
  return {peso, motivi};
}
export function prenota({tipo, chi, chrome, solo = false, costo = COSTO, locali = [], forza = false}, misura = limiti) {
  return conLock(() => {
    const l = misura(), richiesta = {tipo, chi, chrome, solo, costo};
    const {peso, motivi} = ammissione(l, [...attivi(), ...locali], {...richiesta, forza}, swapRecente(l.pressione.swapOut));
    if (motivi.length) return {motivi};
    const id = randomUUID();
    scrivi(filePosto(id), {...richiesta, progetto: process.cwd(), peso, ambiti: l.ambiti, preso: Date.now()});
    return {id, motivi};
  });
}
// La stessa decisione di «prendi», senza occupare posti. Il tetto è il numero di browser locali liberi.
export function disponibili(l, locali, tetto) {
  return conLock(() => {
    const posti = [...attivi(), ...locali], swap = swapRecente(l.pressione.swapOut);
    for (let n = 0; n < tetto; n++) {
      const {peso, motivi} = ammissione(l, posti, {tipo: 'passo', costo: COSTO}, swap);
      if (motivi.length) return n;
      posti.push({peso, costo: COSTO, ambiti: l.ambiti, thread: 0, rssMB: 0});
    }
    return tetto;
  });
}
export function rinnova(id, consumo) {
  return conLock(() => {
    const f = filePosto(id), st = fs.statSync(f, {throwIfNoEntry: false});
    if (!st || Date.now() - st.mtimeMs >= SCADENZA_MS) return false;
    if (consumo) scrivi(f, {...JSON.parse(fs.readFileSync(f, 'utf8')), thread: consumo.thread, rssMB: consumo.rssMB});
    else { const ora = new Date(); fs.utimesSync(f, ora, ora); }
    return true;
  });
}
export const rilascia = id => conLock(() => fs.rmSync(filePosto(id), {force: true}));
