#!/usr/bin/env node
// La sorveglianza del coordinatore mentre i worker lavorano in parallelo (references/esecuzione.md): una riga per evento,
// da far girare con lo strumento di monitoraggio dell'host (in Claude Code: Monitor), oppure una volta sola con
// --una-volta. Non registra niente: stampa e basta.
//
//   node sorveglia.mjs [--cartella=<transcript dei worker>]... [--claude] [--codex] [--ogni=20] [--fermo=10] [--pausa=120] [--una-volta]
//
// --ogni secondi fra un giro e l'altro · --fermo minuti senza scrivere prima di FERMO · --pausa secondi minimi di buco
// fra due giri per dire PAUSA DEL SISTEMA (almeno tre intervalli)
//
// --claude      la cartella subagents/ più recente della sessione di Claude Code di questa cartella di lavoro
// --codex       i rollout di Codex di oggi
// --cartella=…  una cartella di transcript (agent-*.jsonl, rollout-*.jsonl) indicata a mano; si può ripetere
//
// Eventi:
//   ALLARME risorse   processi oltre l'85% del limite o meno di 1,5 GB liberi (al massimo uno ogni 2 minuti)
//   FERMO             un worker non scrive da --fermo minuti e non ha finito: finito senza dirlo, oppure bloccato su una
//                     richiesta di permesso che vede solo l'utente (al coordinatore non arriva niente)
//   POSTO ABBANDONATO un posto di passo.mjs che «pulisci» libererebbe
//   PAUSA DEL SISTEMA la sorveglianza stessa non ha girato per molto più del suo intervallo: la macchina o il container
//                     erano sospesi. Si dice una volta, si azzerano i tempi di fermo e si indicano i worker rimasti con
//                     una richiesta all'API senza risposta (dopo una sospensione non ripartono: vanno rilanciati dal
//                     loro file di avanzamento)
//   stato             ogni 10 minuti: risorse, posti, worker ancora al lavoro
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {occupazione} from './lib/registro.mjs';
import {limiti} from './lib/posti.mjs';

const args = process.argv.slice(2);
const valore = (k, d) => Number(args.find(a => a.startsWith(`--${k}=`))?.split('=')[1] ?? d);
const ogni = valore('ogni', 20) * 1000, fermoMs = valore('fermo', 10) * 60000, pausaMinima = valore('pausa', 120) * 1000, unaVolta = args.includes('--una-volta');
const PASSO = path.join(path.dirname(fileURLToPath(import.meta.url)), 'passo.mjs');

function cartelle() {
  const c = args.filter(a => a.startsWith('--cartella=')).map(a => a.slice(11));
  if (args.includes('--claude')) {
    // la cartella della sessione è quella in cui è stata aperta: si cerca anche nelle cartelle sopra questa
    let progetto = null;
    for (let d = process.cwd(); ; d = path.dirname(d)) { const x = path.join(os.homedir(), '.claude', 'projects', d.replace(/[^a-zA-Z0-9]/g, '-')); if (fs.existsSync(x)) { progetto = x; break; } if (d === path.dirname(d)) break; }
    progetto ??= path.join(os.homedir(), '.claude', 'projects', process.cwd().replace(/[^a-zA-Z0-9]/g, '-'));
    const sub = fs.existsSync(progetto) ? fs.readdirSync(progetto).map(d => path.join(progetto, d, 'subagents')).filter(d => fs.existsSync(d)) : [];
    sub.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
    if (sub[0]) c.push(sub[0]); else console.log(`(nessuna cartella subagents/ in ${progetto})`);
  }
  if (args.includes('--codex')) {
    const d = new Date(), oggi = path.join(os.homedir(), '.codex', 'sessions', String(d.getFullYear()), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0'));
    if (fs.existsSync(oggi)) c.push(oggi); else console.log(`(nessuna sessione di Codex oggi in ${oggi})`);
  }
  return c;
}

// Finito: Claude lo scrive nei metadati del worker; altrimenti l'ultima risposta che chiude il turno
function finito(f) {
  const meta = f.replace(/\.jsonl$/, '.meta.json');
  try { const m = JSON.parse(fs.readFileSync(meta, 'utf8')); if (typeof m.finished === 'boolean') return m.finished; } catch {}
  try {
    const fd = fs.openSync(f, 'r'), n = fs.fstatSync(fd).size, b = Buffer.alloc(Math.min(n, 262144));
    fs.readSync(fd, b, 0, b.length, n - b.length); fs.closeSync(fd);
    let esito = false;
    for (const riga of b.toString('utf8').split('\n')) {
      if (!riga.startsWith('{')) continue;
      let x; try { x = JSON.parse(riga); } catch { continue; }
      if (x.type === 'assistant') esito = x.message?.stop_reason === 'end_turn';
      if (x.type === 'event_msg' && /task_complete|turn_complete/.test(x.payload?.type || '')) esito = true;
    }
    return esito;
  } catch { return false; }
}
// L'ultima voce del transcript di Claude Code: una richiesta all'API senza risposta, un comando in corso (o una
// richiesta di permesso), oppure niente di riconoscibile (Codex o formato sconosciuto)
export function ultimaVoce(righe) {
  let voce = null;
  for (const riga of righe) {
    if (!riga.startsWith('{')) continue;
    let x; try { x = JSON.parse(riga); } catch { continue; }
    if (/^api-request/.test(x.type || '')) voce = 'api';
    else if (x.type === 'assistant') voce = (x.message?.content || []).some?.(c => c?.type === 'tool_use') ? 'comando' : 'risposta';
    else if (x.type === 'user') voce = 'risultato';
  }
  return voce;
}
function coda(f) {
  try { const fd = fs.openSync(f, 'r'), n = fs.fstatSync(fd).size, b = Buffer.alloc(Math.min(n, 262144)); fs.readSync(fd, b, 0, b.length, n - b.length); fs.closeSync(fd); return b.toString('utf8').split('\n'); }
  catch { return []; }
}
const PERCHE = {api: 'l\'ultima voce è una richiesta all\'API senza risposta: se non riparte, fermalo e rilancialo dal suo file di avanzamento',
  comando: 'l\'ultima voce è un comando ancora senza risultato: forse aspetta una richiesta di permesso che vede solo l\'utente, o un comando che non finisce'};
const nome = f => { try { const m = JSON.parse(fs.readFileSync(f.replace(/\.jsonl$/, '.meta.json'), 'utf8')); if (m.description) return `«${m.description}»`; } catch {} return path.basename(f); };
const abbandonati = () => { try { return execFileSync(process.execPath, [PASSO, 'stato'], {encoding: 'utf8', timeout: 20000}).split('\n').filter(r => r.includes('ABBANDONATO')); } catch { return []; } };
const risorse = l => `processi ${l.processi ? `${l.processi.attuali}/${l.processi.max}` : 'senza limite noto'}, memoria libera ${l.liberaMB} MB, carico ${l.carico.toFixed(1)} su ${l.cpu} CPU`;

let dove = [];
let ultimoAllarme = 0, ultimoStato = 0, ultimoGiro = Date.now(), ripresa = 0; const avvisati = new Map(), visti = new Set();
// Una sospensione si riconosce dal proprio orologio: un giro arriva molto dopo il suo intervallo
export const pausa = (ora, prima, intervallo, minima = 120000) => ora - prima > Math.max(3 * intervallo, minima) ? ora - prima : 0;
function giro() {
  const ora = Date.now(), l = limiti();
  const sospesa = unaVolta ? 0 : pausa(ora, ultimoGiro, ogni, pausaMinima); ultimoGiro = ora;
  if (sospesa) {
    ripresa = ora; avvisati.clear();
    console.log(`PAUSA DEL SISTEMA di ${Math.round(sospesa / 60000)} minuti: niente ha girato, neppure questa sorveglianza (macchina o container sospesi). Azzero i tempi di fermo. Per lavori lunghi tieni la macchina sveglia.`);
  }
  const alto = (l.processi && l.processi.attuali > 0.85 * l.processi.max) || l.liberaMB < 1536;
  if (alto && ora - ultimoAllarme >= 120000) { console.log(`ALLARME risorse: ${risorse(l)}. Non avviare altri browser o script; libera i posti finiti.`); ultimoAllarme = ora; }
  const file = dove.flatMap(d => { try { return fs.readdirSync(d).filter(f => /\.jsonl$/.test(f)).map(f => path.join(d, f)); } catch { return []; } })
    .filter(f => ora - fs.statSync(f).mtimeMs < 6 * 3600000);
  const alLavoro = [];
  for (const f of file) {
    const scritto = fs.statSync(f).mtimeMs, fermo = ora - Math.max(scritto, ripresa);
    if (finito(f)) continue;
    alLavoro.push(nome(f));
    const voce = ultimaVoce(coda(f));
    if (sospesa && voce === 'api' && scritto < ora - sospesa + 60000) console.log(`DA RILANCIARE: ${nome(f)} aveva una richiesta all'API aperta quando il sistema si è sospeso; di solito non riparte. Fermalo e rilancialo dal suo file di avanzamento.`);
    if (fermo >= fermoMs && (!avvisati.has(f) || ora - avvisati.get(f) >= 900000)) {
      console.log(`FERMO: ${nome(f)} non scrive da ${Math.round((ora - scritto) / 60000)} minuti e non ha finito: ${PERCHE[voce] || 'forse aspetta una richiesta di permesso che vede solo l\'utente, o un evento che non arriva'}. Chiedi all'utente di guardare il terminale, o scrivi al worker.`);
      avvisati.set(f, ora);
    }
  }
  if (unaVolta || ora - ultimoStato >= 600000) {
    const condivisi = occupazione();
    console.log(`posti della macchina: ${condivisi.length ? condivisi.map(p => p.tipo + ' «' + p.chi + '» (' + p.progetto + ')').join(', ') : 'nessuno'}; PSI CPU ${l.pressione.cpu ?? '?'}%, memoria ${l.pressione.memoria ?? '?'}%, swap ${l.pressione.swapMB ?? '?'} MB`);
    const posti = abbandonati();
    for (const r of posti) if (!visti.has(r) || unaVolta) { console.log(`POSTO ABBANDONATO: ${r.trim()} (node passo.mjs pulisci)`); visti.add(r); }
    console.log(`stato: ${risorse(l)}; worker al lavoro: ${alLavoro.length ? alLavoro.join(', ') : 'nessuno'}`);
    ultimoStato = ora;
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  dove = cartelle();
  if (!dove.length) console.log('(nessuna cartella di transcript: sorveglio solo risorse e posti; usa --claude, --codex o --cartella=…)');
  giro();
  if (!unaVolta) setInterval(giro, ogni);
}
