#!/usr/bin/env node
// Una coda sola per le matrici di prove e le misure lunghe (references/prove.md): ammette un lavoro alla volta secondo
// le risorse della macchina adesso (processi, memoria, processori), nell'ordine di priorità dichiarato, e scrive tutto
// in una cartella nuova per corsa. Niente da cancellare prima di rifare, niente pgrep per sapere se ha finito.
//
//   node coda.mjs lavori.json [--corsa=<nome>] [--uscita=metodo-corse] [--riprendi] [--entro=<minuti>]
//                             [--massimo=<n>] [--capacita=metodo-capacita.json] [--piano]
//
// lavori.json: {"versione": 1, "lavori": [{"id": "sito-firefox-testo200", "comando": ["node", "…", "firefox"],
//               "motore": "firefox", "priorita": 1, "cwd": ".", "env": {}}]}   (oppure direttamente l'elenco)
//   priorita: i numeri più bassi partono prima (i motori su cui il prodotto gira davvero); a pari priorità, l'ordine del file.
//   motore: chromium, firefox, webkit o assente; serve a prenotare il costo del suo browser e a contare i lavori per motore.
//
// Nella cartella della corsa (<uscita>/<corsa>/): <id>.log (uscita del comando), <id>.esito.json (codice, durata, tempo
// di processore), riepilogo.json e, a corsa completa, il file FATTO. --riprendi con la stessa --corsa salta i lavori che
// hanno già un esito e rifà quelli interrotti. --entro smette di ammettere lavori dopo N minuti, aspetta quelli in corso
// ed esce con 3: così un worker la porta avanti a pezzi brevi. --piano stampa il piano con la stima e non esegue niente.
// Uscita: 0 tutti i lavori con codice 0; 1 qualche lavoro con un altro codice (difetti trovati o errori: vedi i log);
// 3 corsa incompleta; 2 uso sbagliato.
//
// Se la sessione dell'host che l'ha lanciata (Claude Code o Codex) finisce, la coda non ammette altro, ferma i lavori in
// corso e li lascia da riprendere: niente processi orfani che continuano a lanciare browser.
import {spawn} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {BATTITO_MS, prenota, rilascia, rinnova} from './lib/registro.mjs';
import {consumo, proprietario, vivo, elencoPid, COSTO} from './lib/posti.mjs';
import {processori, tempoProcessore, leggiMisura, QUOTA_CPU, FILE as FILE_CAPACITA} from './capacita.mjs';

const leggi = f => { try { return fs.readFileSync(f, 'utf8'); } catch { return null; } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const durata = s => s >= 3600 ? `${Math.floor(s / 3600)} h ${Math.round(s % 3600 / 60)} min` : s >= 60 ? `${Math.round(s / 60)} min` : `${Math.round(s)} s`;

export function lavoriDa(input) {
  const elenco = Array.isArray(input) ? input : input?.lavori;
  if (!Array.isArray(elenco) || !elenco.length) throw new Error('Servono lavori: {"versione": 1, "lavori": [...]}');
  const ids = new Set();
  return elenco.map((x, i) => {
    if (!x || typeof x.id !== 'string' || !/^[\w.-]+$/.test(x.id)) throw new Error(`lavoro #${i + 1}: id obbligatorio, solo lettere, cifre, punto, trattino e trattino basso`);
    if (ids.has(x.id)) throw new Error(`lavoro ${x.id}: id duplicato`); ids.add(x.id);
    if (!Array.isArray(x.comando) || !x.comando.length || !x.comando.every(a => typeof a === 'string')) throw new Error(`lavoro ${x.id}: comando è un elenco di stringhe (programma e argomenti, senza shell)`);
    return {priorita: 0, ...x, ordine: i};
  }).sort((a, b) => a.priorita - b.priorita || a.ordine - b.ordine);
}

// La stima, dai tempi delle corse precedenti degli stessi lavori (mediana per id), simulando la coda con il parallelo atteso
export function stima(lavori, storico, parallelo) {
  const noti = lavori.map(l => storico[l.id]).filter(Number.isFinite);
  if (!noti.length) return null;
  const media = noti.reduce((a, b) => a + b, 0) / noti.length;
  const corsie = Array(Math.max(1, parallelo)).fill(0);
  for (const l of lavori) { corsie.sort((a, b) => a - b); corsie[0] += storico[l.id] ?? media; }
  return {secondi: Math.max(...corsie), noti: noti.length, totale: lavori.length};
}
export function storicoDa(uscita, esclusa) {
  const tempi = {};
  let corse = []; try { corse = fs.readdirSync(uscita).filter(d => d !== esclusa); } catch {}
  for (const c of corse) for (const f of (() => { try { return fs.readdirSync(path.join(uscita, c)); } catch { return []; } })()) {
    if (!f.endsWith('.esito.json')) continue;
    try { const e = JSON.parse(fs.readFileSync(path.join(uscita, c, f), 'utf8')); if (Number.isFinite(e.durata_s) && !e.interrotto) (tempi[e.id] ??= []).push(e.durata_s); } catch {}
  }
  const mediana = v => { const s = [...v].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
  return Object.fromEntries(Object.entries(tempi).map(([k, v]) => [k, mediana(v)]));
}

// I processi discendenti di un lavoro (il comando, il suo node e i browser che lancia: Playwright mette il browser in un
// gruppo di processi suo, quindi si segue la parentela, non il gruppo). Per ognuno: thread, gruppo e tempo di processore.
export function discendenti(radici, proc = '/proc') {
  const info = new Map();
  for (const p of elencoPid(proc)) {
    const s = leggi(`${proc}/${p}/stat`); if (!s) continue;
    const x = s.slice(s.lastIndexOf(')') + 2).split(' ');
    if (x[0] === 'Z') continue;
    info.set(p, {ppid: +x[1], pgid: +x[2], cpu: (+x[11] + +x[12]) / 100});
  }
  const figli = new Map(); for (const [p, i] of info) (figli.get(i.ppid) ?? figli.set(i.ppid, []).get(i.ppid)).push(p);
  const fuori = new Map();
  for (const r of radici) { const pila = [r]; while (pila.length) { const p = pila.pop(); if (!info.has(p) || fuori.has(p)) continue; fuori.set(p, info.get(p)); pila.push(...(figli.get(p) || [])); } }
  return fuori;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const args = process.argv.slice(2), opz = k => args.find(a => a.startsWith(`--${k}=`))?.split('=').slice(1).join('=');
  const file = args.find(a => !a.startsWith('--'));
  let lavori;
  try { if (!file) throw new Error('Uso: node coda.mjs lavori.json [--corsa=<nome>] [--uscita=metodo-corse] [--riprendi] [--entro=<minuti>] [--massimo=<n>] [--piano]'); lavori = lavoriDa(JSON.parse(fs.readFileSync(file, 'utf8'))); }
  catch (e) { console.error(e.message); process.exit(2); }
  const uscita = path.resolve(opz('uscita') || 'metodo-corse');
  const riprendi = args.includes('--riprendi');
  if (riprendi && !opz('corsa')) { console.error('--riprendi vuole --corsa=<nome> della corsa da completare'); process.exit(2); }
  const corsa = opz('corsa') || new Date().toISOString().slice(0, 16).replace(/:/g, '-');
  const dir = path.join(uscita, corsa);
  if (!riprendi && fs.existsSync(dir) && fs.readdirSync(dir).length) { console.error(`La corsa ${corsa} esiste già: scegli un altro nome, oppure --riprendi per completarla`); process.exit(2); }
  const cpu = processori(), misura = leggiMisura(opz('capacita') || FILE_CAPACITA), costoMotore = m => {
    const c = misura?.motori?.[m]; return c && !c.errore ? {thread: c.thread, memoriaMB: c.memoriaMB} : m ? COSTO : {thread: 20, memoriaMB: 150};
  };
  const perMotore = m => misura?.motori?.[m]?.consigliati ?? Infinity;
  // il tetto di serie è quello di Playwright Test (metà dei processori logici); sotto, decide la misura del momento
  const massimo = Number(opz('massimo') || Math.max(1, Math.floor(cpu / 2)));
  const entroMs = opz('entro') ? Number(opz('entro')) * 60000 : Infinity;
  const fatti = new Set(riprendi ? lavori.filter(l => fs.existsSync(path.join(dir, `${l.id}.esito.json`)) && !JSON.parse(leggi(path.join(dir, `${l.id}.esito.json`)) || '{}').interrotto).map(l => l.id) : []);
  const daFare = lavori.filter(l => !fatti.has(l.id));
  const storico = storicoDa(uscita, corsa);
  const parallelo = Math.min(massimo, daFare.length || 1);
  const st = stima(daFare, storico, parallelo);
  console.log(`PIANO ${corsa}: ${daFare.length} lavori${fatti.size ? ` (${fatti.size} già fatti)` : ''}, fino a ${massimo} insieme${opz('massimo') ? '' : ` (metà dei ${cpu} processori)`}, ammessi uno alla volta secondo processori, processi e memoria misurati adesso` +
    `${misura ? '' : ' (nessuna misura dei browser: node capacita.mjs --misura)'}; ${st ? `stima ${durata(st.secondi)} dai tempi di ${st.noti}/${st.totale} lavori in corse precedenti` : 'stima non disponibile: prima corsa di questi lavori'}. Cartella: ${dir}`);
  const ordine = [...new Set(daFare.map(l => l.priorita))].map(p => `${p}: ${[...new Set(daFare.filter(l => l.priorita === p).map(l => l.motore || 'senza motore'))].join(', ')}`).join(' · ');
  console.log(`ordine per priorità: ${ordine}`);
  if (args.includes('--piano')) process.exit(0);
  fs.mkdirSync(dir, {recursive: true});

  const padrone = proprietario(), inizio = Date.now(), inCorso = new Map(), esiti = [];
  let cpuPrima = tempoProcessore(), quando = Date.now(), usati = 0, ultimoAvvio = 0, fermata = null;
  const imparato = {}; // processori usati in media da un lavoro di quel motore in questa corsa
  const ferma = (motivo, segnale = 'SIGTERM') => {
    if (fermata) return; fermata = motivo; console.log(`STOP: ${motivo}. I lavori in corso vengono fermati e restano da riprendere (--riprendi --corsa=${corsa}).`);
    for (const j of inCorso.values()) for (const g of new Set([j.figlio.pid, ...(j.gruppi || [])])) try { process.kill(-g, segnale); } catch {}
  };
  for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => ferma(`ricevuto ${s}`));
  const avvia = (l, posto) => {
    const log = fs.openSync(path.join(dir, `${l.id}.log`), 'w');
    const figlio = spawn(l.comando[0], l.comando.slice(1), {cwd: path.resolve(path.dirname(path.resolve(file)), l.cwd || '.'), env: {...process.env, ...(l.env || {})}, stdio: ['ignore', log, log], detached: true});
    const j = {l, figlio, posto, battito: Date.now(), avvio: Date.now(), visti: new Map(), cpu: 0, gruppi: []};
    inCorso.set(l.id, j); ultimoAvvio = Date.now();
    figlio.on('error', e => fs.writeSync(log, `\nnon avviato: ${e.message}\n`));
    figlio.on('close', (codice, segnale) => {
      fs.closeSync(log); inCorso.delete(l.id); rilascia(posto);
      const durata_s = Math.round((Date.now() - j.avvio) / 100) / 10, interrotto = Boolean(fermata && segnale);
      const e = {id: l.id, motore: l.motore ?? null, codice, segnale, durata_s, processori: durata_s ? Math.round(j.cpu / durata_s * 100) / 100 : null, inizio: new Date(j.avvio).toISOString(), fine: new Date().toISOString(), ...(interrotto ? {interrotto: true} : {})};
      fs.writeFileSync(path.join(dir, `${l.id}.esito.json`), JSON.stringify(e) + '\n');
      if (!interrotto) { esiti.push(e); if (e.processori !== null) (imparato[l.motore || '-'] ??= []).push(e.processori); }
      const contati = esiti.length, totale = daFare.length, trascorso = (Date.now() - inizio) / 1000;
      const resto = contati ? trascorso / contati * (totale - contati) : null;
      console.log(`${interrotto ? 'interrotto' : 'fatto'} ${l.id}: codice ${codice ?? segnale}, ${durata(durata_s)}, ${e.processori ?? '?'} processori · ${contati}/${totale} · trascorso ${durata(trascorso)}${resto !== null && contati < totale ? ` · restano circa ${durata(resto)}` : ''}`);
    });
  };
  const coda = [...daFare];
  let inAttesa = false;
  while (coda.length || inCorso.size) {
    await sleep(1000);
    const ora = Date.now(), t = tempoProcessore();
    if (t !== null && cpuPrima !== null && ora > quando) usati = 0.6 * usati + 0.4 * ((t - cpuPrima) / ((ora - quando) / 1000));
    cpuPrima = t; quando = ora;
    for (const j of inCorso.values()) {
      const d = discendenti([j.figlio.pid]);
      for (const [p, i] of d) j.visti.set(p, i.cpu); // un processo finito conserva l'ultimo tempo visto
      j.cpu = [...j.visti.values()].reduce((a, b) => a + b, 0);
      j.gruppi = [...new Set([...d.values()].map(i => i.pgid))];
      if (ora - j.battito >= BATTITO_MS) {
        if (!rinnova(j.posto, consumo(j.gruppi))) ferma('prenotazione scaduta');
        j.battito = ora;
      }
    }
    if (padrone && !vivo(padrone)) ferma(`la sessione che ha lanciato la coda (${padrone.nome}, pid ${padrone.pid}) è finita`);
    if (!fermata && ora - inizio > entroMs && coda.length) { console.log(`ENTRO: passati ${Math.round(entroMs / 60000)} minuti, non ammetto altri lavori; aspetto i ${inCorso.size} in corso.`); coda.length = 0; }
    if (fermata) { coda.length = 0; continue; }
    if (!coda.length || inCorso.size >= massimo || ora - ultimoAvvio < 3000) continue;
    // il primo lavoro ammissibile nell'ordine: rispetta il numero per motore e le risorse adesso
    const l = coda.find(x => [...inCorso.values()].filter(j => j.l.motore === x.motore).length < perMotore(x.motore));
    if (!l) continue;
    // quanti processori userà: la media dei lavori finiti di quel motore, altrimenti di quelli in corso da almeno 5 s,
    // altrimenti uno (un lavoro di prova arriva anche a tre o quattro: la misura del momento corregge)
    const media = v => v.reduce((a, b) => a + b, 0) / v.length;
    const inCorsoStesso = [...inCorso.values()].filter(j => (j.l.motore || '-') === (l.motore || '-') && ora - j.avvio >= 5000).map(j => j.cpu / ((ora - j.avvio) / 1000));
    const previsto = imparato[l.motore || '-']?.length ? media(imparato[l.motore || '-']) : inCorsoStesso.length ? media(inCorsoStesso) : 1;
    // i lavori appena partiti non hanno ancora il loro browser: decidi prenota per ciascuno ciò che gli manca al costo pieno
    if (inCorso.size && usati + previsto > cpu * QUOTA_CPU) continue;
    const richiesta = {tipo: 'coda', chi: l.id, costo: {...costoMotore(l.motore), processori: previsto}};
    let posto = prenota(richiesta);
    // Senza lavori in corso la coda non resta ferma per la pressione o le prenotazioni degli altri: parte un lavoro
    // solo, se processi e memoria veri lo reggono (così era prima della 0.48.0, che l'aveva tolto).
    if (!posto.id && !inCorso.size) {
      const forzato = prenota({...richiesta, forza: true});
      if (forzato.id) { console.log(`ATTENZIONE: ${posto.motivi.join('; ')}. Avvio comunque un lavoro solo per non restare fermi.`); posto = forzato; }
    }
    if (!posto.id) {
      const motivo = posto.motivi.join('; ');
      if (!inAttesa) console.log(`ATTESA ${l.id}: ${motivo}`);
      inAttesa = true; continue;
    }
    inAttesa = false;
    coda.splice(coda.indexOf(l), 1);
    try { avvia(l, posto.id); } catch (e) { rilascia(posto.id); throw e; }
  }
  const falliti = esiti.filter(e => e.codice !== 0), completa = !fermata && esiti.length + fatti.size === lavori.length;
  const trascorso = (Date.now() - inizio) / 1000;
  const riepilogo = {corsa, completa, lavori: lavori.length, fatti: esiti.length + fatti.size, codici_diversi_da_zero: falliti.map(e => ({id: e.id, codice: e.codice ?? e.segnale})),
    trascorso_s: Math.round(trascorso), stima_s: st ? Math.round(st.secondi) : null, massimo, processori: cpu, fermata};
  fs.writeFileSync(path.join(dir, 'riepilogo.json'), JSON.stringify(riepilogo, null, 1) + '\n');
  if (completa) fs.writeFileSync(path.join(dir, 'FATTO'), new Date().toISOString() + '\n');
  console.log(`\n${completa ? 'COMPLETA' : 'INCOMPLETA'} ${corsa}: ${riepilogo.fatti}/${lavori.length} lavori in ${durata(trascorso)}${st ? ` (stima ${durata(st.secondi)})` : ''}; ` +
    `${falliti.length ? `${falliti.length} con codice diverso da 0: ${falliti.map(e => e.id).join(', ')} (vedi i .log)` : 'tutti con codice 0'}.${completa ? '' : ` Riprendi con --riprendi --corsa=${corsa}.`}`);
  process.exitCode = !completa ? 3 : falliti.length ? 1 : 0;
}
