// Il registro condiviso contiene prenotazioni, mai PID o porte da usare per fermare altri progetti.
// Il lock resta sul descrittore fino a close(), anche se il comando cade durante l'ammissione.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {COSTO, MEMORIA_MINIMA_MB, QUOTA_CPU, decidi, limiti} from './posti.mjs';

const base = () => process.env.VIBE_REGISTRO_POSTI || path.join(os.homedir(), '.cache', 'vibe-next', 'posti');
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
function ammissione(l, posti, richiesta, swap) {
  const {tipo, chrome, solo, costo} = richiesta;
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
  for (const [segnale, nome, predefinita] of [['cpu', 'CPU', 2.5], ['memoria', 'MEMORIA', 2]]) {
    const chiave = 'VIBE_PSI_' + nome, soglia = Number(process.env[chiave] || predefinita);
    if (!(soglia > 0 && soglia <= 100)) throw new Error(chiave + ' deve essere una percentuale fra 0 (escluso) e 100');
    if (l.pressione[segnale] !== null && l.pressione[segnale] >= soglia)
      motivi.push(`pressione ${nome} ${l.pressione[segnale]}% (soglia ${soglia}%)`);
  }
  if (swap && l.pressione.memoria > 0 && memoriaDopoMB < MEMORIA_MINIMA_MB + costo.memoriaMB)
    motivi.push(`swap in uscita: ${memoriaDopoMB} MB residui, serve un margine di ${costo.memoriaMB} MB oltre la riserva`);
  return {peso, motivi};
}
export function prenota({tipo, chi, chrome, solo = false, costo = COSTO, locali = []}, misura = limiti) {
  return conLock(() => {
    const l = misura(), richiesta = {tipo, chi, chrome, solo, costo};
    const {peso, motivi} = ammissione(l, [...attivi(), ...locali], richiesta, swapRecente(l.pressione.swapOut));
    if (motivi.length) return {motivi};
    const id = randomUUID();
    scrivi(filePosto(id), {...richiesta, progetto: process.cwd(), peso, ambiti: l.ambiti});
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
      posti.push({peso, costo: COSTO, ambiti: l.ambiti});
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
