#!/usr/bin/env node
// La sorveglianza del coordinatore mentre i worker lavorano in parallelo (references/esecuzione.md): una riga per evento,
// da far girare con lo strumento di monitoraggio dell'host (in Claude Code: Monitor), oppure una volta sola con
// --una-volta. Non registra niente: stampa e basta.
//
//   node sorveglia.mjs [--cartella=<transcript dei worker>]... [--claude] [--codex] [--progresso=<file>]... [--ogni=20]
//                      [--fermo=10] [--scheda-ferma=15] [--pausa=120] [--giro=150] [--una-volta]
//
// --ogni secondi fra un giro e l'altro · --fermo minuti senza scrivere prima di FERMO · --scheda-ferma minuti senza uso
// prima di SCHEDA FERMA · --pausa secondi minimi di buco fra due giri per dire PAUSA DEL SISTEMA (almeno tre intervalli)
// --progresso=… il file di avanzamento di un worker (progresso.md); si può ripetere
// --giro minuti di un giro normale, oltre i quali un worker che non ha consegnato è un INCARICO LUNGO (150: su 227
//               incarichi di design misurati il 20/11/2026 la mediana è 85 minuti e tre su quattro finiscono entro 164;
//               se l'incarico dichiara un altro tempo, si passa quello)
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
//   SCHEDA FERMA      una scheda del Chrome della skill che nessuno strumento usa da --scheda-ferma minuti e che non è di
//                     un posto Chrome attivo: se il worker che l'ha aperta ha finito, va chiusa (una scheda aperta continua
//                     a disegnare; 19/11/2026: diciotto schede dimenticate hanno fermato le visite per un'ora)
//   INCARICO LUNGO    un worker lavora da più di un giro e non ha consegnato: si fa chiudere su ciò che è su disco, e ciò
//                     che manca diventa un incarico a parte (esecuzione.md, «Un incarico ha il tempo di un giro»); si ripete
//                     ogni 30 minuti. 20/11/2026: un incarico di ripresa allargato tre volte da chi coordina è andato avanti
//                     sei ore, mentre lo stato diceva soltanto «worker al lavoro»
//   AVANZAMENTO       le righe nuove o cambiate di un file --progresso: è da lì che si dice al proprietario a che punto è
//   PAUSA DEL SISTEMA la sorveglianza stessa non ha girato per molto più del suo intervallo: la macchina o il container
//                     erano sospesi. Si dice una volta, si azzerano i tempi di fermo e si indicano i worker rimasti con
//                     una richiesta all'API senza risposta (dopo una sospensione non ripartono: vanno rilanciati dal
//                     loro file di avanzamento)
//   stato             ogni 10 minuti: risorse, posti, worker ancora al lavoro e da quanto
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {cartellaRegistro, occupazione} from './lib/registro.mjs';
import {limiti} from './lib/posti.mjs';
import {postiChrome, schedeAperte} from './lib/schede.mjs';
import {idsChrome} from './lib/ambiente.mjs';
import {cartelle as cartelleChrome} from './chrome.mjs';

const args = process.argv.slice(2);
const valore = (k, d) => Number(args.find(a => a.startsWith(`--${k}=`))?.split('=')[1] ?? d);
const ogni = valore('ogni', 20) * 1000, fermoMs = valore('fermo', 10) * 60000, pausaMinima = valore('pausa', 120) * 1000, unaVolta = args.includes('--una-volta');
const giroMs = valore('giro', 150) * 60000, schedaFermaMs = valore('scheda-ferma', 15) * 60000, progressi = args.filter(a => a.startsWith('--progresso=')).map(a => a.slice(12));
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
// L'inizio del lavoro di un worker: il primo istante scritto nel suo transcript (Claude Code e Codex lo scrivono)
export function inizioDa(righe) {
  for (const riga of righe) {
    if (!riga.startsWith('{')) continue;
    let x; try { x = JSON.parse(riga); } catch { continue; }
    const t = Date.parse(x.timestamp || x.payload?.timestamp || '');
    if (Number.isFinite(t)) return t;
  }
  return null;
}
function testa(f) {
  try { const fd = fs.openSync(f, 'r'), b = Buffer.alloc(65536), n = fs.readSync(fd, b, 0, b.length, 0); fs.closeSync(fd); return b.subarray(0, n).toString('utf8').split('\n'); }
  catch { return []; }
}
export const durata = ms => { const m = Math.round(ms / 60000); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`; };
// Va detto adesso: oltre un giro, e non detto negli ultimi 30 minuti
export const lungo = (inizio, ora, giro, detto) => inizio !== null && ora - inizio >= giro && (detto === undefined || ora - detto >= 1800000);
function coda(f) {
  try { const fd = fs.openSync(f, 'r'), n = fs.fstatSync(fd).size, b = Buffer.alloc(Math.min(n, 262144)); fs.readSync(fd, b, 0, b.length, n - b.length); fs.closeSync(fd); return b.toString('utf8').split('\n'); }
  catch { return []; }
}
const PERCHE = {api: 'l\'ultima voce è una richiesta all\'API senza risposta: se non riparte, fermalo e rilancialo dal suo file di avanzamento',
  comando: 'l\'ultima voce è un comando ancora senza risultato: forse aspetta una richiesta di permesso che vede solo l\'utente, o un comando che non finisce'};
const nome = f => { try { const m = JSON.parse(fs.readFileSync(f.replace(/\.jsonl$/, '.meta.json'), 'utf8')); if (m.description) return `«${m.description}»`; } catch {} return path.basename(f); };
const abbandonati = () => { try { return execFileSync(process.execPath, [PASSO, 'stato'], {encoding: 'utf8', timeout: 20000}).split('\n').filter(r => r.includes('ABBANDONATO')); } catch { return []; } };
const risorse = l => `processi ${l.processi ? `${l.processi.attuali}/${l.processi.max}` : 'senza limite noto'}, memoria libera ${l.liberaMB} MB, carico ${l.carico.toFixed(1)} su ${l.cpu} CPU`;

// Le righe di un file di avanzamento che non c'erano al giro prima (una riga cambiata conta come nuova)
export function righeNuove(prima, ora) {
  const vecchie = new Set(prima.split('\n'));
  return ora.split('\n').filter(r => r.trim() && !vecchie.has(r));
}
// Le schede da segnalare: non vuote, non di un posto Chrome attivo, senza uso da almeno «ferma» millisecondi
export function schedeFerme(schede, attivi, ora, ferma) {
  return schede.filter(p => p.url !== 'about:blank' && !(p.contesto && attivi.has(p.contesto)) && ora - p.ultimo >= ferma);
}

let dove = [];
const letti = new Map(), schedeDette = new Map();
let ultimoAllarme = 0, ultimoStato = 0, ultimoGiro = Date.now(), ripresa = 0; const avvisati = new Map(), visti = new Set(), lunghi = new Map(), inizi = new Map();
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
    if (!inizi.has(f)) inizi.set(f, inizioDa(testa(f)));
    const inizio = inizi.get(f);
    alLavoro.push(inizio === null ? nome(f) : `${nome(f)} (da ${durata(ora - inizio)})`);
    if (lungo(inizio, ora, giroMs, lunghi.get(f))) {
      console.log(`INCARICO LUNGO: ${nome(f)} lavora da ${durata(ora - inizio)} e non ha consegnato (un giro: ${durata(giroMs)}). Scrivigli di consegnare adesso con ciò che ha fatto e ciò che resta non verificato; ciò che manca, o un difetto nuovo, diventa un incarico a parte (esecuzione.md, «Un incarico ha il tempo di un giro»). Non aggiungere lavoro a questo incarico.`);
      lunghi.set(f, ora);
    }
    const voce = ultimaVoce(coda(f));
    if (sospesa && voce === 'api' && scritto < ora - sospesa + 60000) console.log(`DA RILANCIARE: ${nome(f)} aveva una richiesta all'API aperta quando il sistema si è sospeso; di solito non riparte. Fermalo e rilancialo dal suo file di avanzamento.`);
    if (fermo >= fermoMs && (!avvisati.has(f) || ora - avvisati.get(f) >= 900000)) {
      console.log(`FERMO: ${nome(f)} non scrive da ${Math.round((ora - scritto) / 60000)} minuti e non ha finito: ${PERCHE[voce] || 'forse aspetta una richiesta di permesso che vede solo l\'utente, o un evento che non arriva'}. Chiedi all'utente di guardare il terminale, o scrivi al worker.`);
      avvisati.set(f, ora);
    }
  }
  for (const f of progressi) {
    let testo; try { testo = fs.readFileSync(f, 'utf8'); } catch { continue; }
    if (letti.has(f)) for (const r of righeNuove(letti.get(f), testo).slice(0, 8)) console.log(`AVANZAMENTO ${path.basename(f)}: ${r.trim().slice(0, 300)}`);
    letti.set(f, testo);
  }
  let schede = [], attivi = new Set();
  try { schede = schedeAperte(cartelleChrome().schede); attivi = postiChrome(cartellaRegistro(), idsChrome()); } catch {}
  for (const p of schedeFerme(schede, attivi, ora, schedaFermaMs)) {
    const chiave = `${p.pid}:${p.id}`;
    if (schedeDette.has(chiave) && ora - schedeDette.get(chiave) < 1800000) continue;
    console.log(`SCHEDA FERMA: pagina ${p.id} (${p.url}, Chrome ${(p.chrome || 0) + 1}, contesto ${p.contesto || 'comune'}) senza uso da ${Math.round((ora - p.ultimo) / 60000)} minuti e senza un posto attivo. Se il worker che l'ha aperta ha finito, chiudila con close_page: continua a disegnare e consuma CPU.`);
    schedeDette.set(chiave, ora);
  }
  if (unaVolta || ora - ultimoStato >= 600000) {
    const condivisi = occupazione();
    console.log(`posti della macchina: ${condivisi.length ? condivisi.map(p => p.tipo + ' «' + p.chi + '» (' + p.progetto + ')').join(', ') : 'nessuno'}; PSI CPU ${l.pressione.cpu ?? '?'}% (minuto ${l.pressione.cpu60 ?? '?'}%), memoria ${l.pressione.memoria ?? '?'}% (minuto ${l.pressione.memoria60 ?? '?'}%), swap ${l.pressione.swapMB ?? '?'} MB`);
    const posti = abbandonati();
    for (const r of posti) if (!visti.has(r) || unaVolta) { console.log(`POSTO ABBANDONATO: ${r.trim()} (node passo.mjs pulisci)`); visti.add(r); }
    console.log(`stato: ${risorse(l)}; schede aperte nel Chrome della skill: ${schede.length}; worker al lavoro: ${alLavoro.length ? alLavoro.join(', ') : 'nessuno'}`);
    ultimoStato = ora;
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  dove = cartelle();
  if (!dove.length) console.log('(nessuna cartella di transcript: sorveglio solo risorse e posti; usa --claude, --codex o --cartella=…)');
  if (unaVolta) for (const f of progressi) { try { letti.set(f, ''); } catch {} }
  giro();
  if (!unaVolta) setInterval(giro, ogni);
}
