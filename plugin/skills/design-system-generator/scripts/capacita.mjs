#!/usr/bin/env node
// Quanto regge la macchina (references/esecuzione.md, prove.md): processori, memoria, limite dei processi e, con
// --misura, il costo reale di un browser per motore su una pagina vera. Il numero di browser in parallelo viene da qui,
// non da una stima: uno solo lascia ferma la macchina, troppi la fanno cadere.
//
//   node capacita.mjs                          la macchina adesso e l'ultima misura salvata
//   node capacita.mjs prendi chrome|build <incarico>  → segno oppure codice 3 (attesa)
//   node capacita.mjs libera <segno>
//   node capacita.mjs --misura [url] [--pagine=3] [--motori=chromium,firefox,webkit] [--file=metodo-capacita.json]
//
// La misura apre un browser alla volta, carica la pagina --pagine volte in contesti nuovi (con una foto ciascuna) e
// conta i thread, la memoria (PSS) e il tempo di processore dei processi nuovi. I processori misurati qui sono quelli
// di un caricamento: un lavoro di prova che lavora senza pause ne usa di più, e coda.mjs lo impara dai lavori veri. Senza url usa una pagina locale con
// testo, immagini e un'animazione. Il risultato si scrive nel progetto (metodo-capacita.json) e lo legge coda.mjs.
import {spawn, spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {BATTITO_MS, SOGLIE_PSI, cartellaRegistro, occupazione, prenota, rilascia, rinnova} from './lib/registro.mjs';
import {idsChrome} from './lib/ambiente.mjs';
import {postiChrome, schedeAperte} from './lib/schede.mjs';
import {accesoChrome, cartelle} from './chrome.mjs';
import {proprietario, vivo, limiti, consumo, elencoPid, statoProcesso, QUOTA_CPU, QUOTA_PROCESSI, MEMORIA_MINIMA_MB, COSTO, COSTO_SCHEDA} from './lib/posti.mjs';

const leggi = f => { try { return fs.readFileSync(f, 'utf8'); } catch { return null; } };
export const FILE = 'metodo-capacita.json';
export {QUOTA_CPU};

// I processori utilizzabili: il minore fra quelli visibili, quelli del cgroup (cpu.max = quota periodo) e l'affinità
export function processori({radice = '/sys/fs/cgroup', proc = '/proc'} = {}) {
  let n = os.availableParallelism?.() || os.cpus().length || 1;
  const v2 = (leggi(`${proc}/self/cgroup`) || '').split('\n').find(r => r.startsWith('0::'))?.slice(3);
  if (v2 !== undefined) for (let p = v2 || '/'; ; p = path.posix.dirname(p)) {
    const m = (leggi(path.posix.join(radice, p, 'cpu.max')) || '').trim().split(/\s+/);
    if (m[0] && m[0] !== 'max' && Number(m[1]) > 0) n = Math.min(n, Number(m[0]) / Number(m[1]));
    if (p === '/' || p === '.' || p === '') break;
  }
  return Math.round(n * 100) / 100;
}

// Il tempo di processore usato finora (secondi): quello del cgroup se c'è, altrimenti quello di tutta la macchina
export function tempoProcessore({radice = '/sys/fs/cgroup', proc = '/proc'} = {}) {
  const v2 = (leggi(`${proc}/self/cgroup`) || '').split('\n').find(r => r.startsWith('0::'))?.slice(3);
  if (v2 !== undefined) { const u = (leggi(path.posix.join(radice, v2 || '/', 'cpu.stat')) || '').match(/^usage_usec (\d+)/m); if (u) return Number(u[1]) / 1e6; }
  const c = (leggi(`${proc}/stat`) || '').match(/^cpu\s+(.+)$/m);
  if (!c) return null;
  const v = c[1].trim().split(/\s+/).map(Number); // user nice system idle iowait irq softirq steal
  return (v[0] + v[1] + v[2] + v[5] + v[6] + (v[7] || 0)) / 100; // in centesimi di secondo (USER_HZ = 100)
}

// Quanti browser di un motore stanno insieme, con il costo misurato: il limite più stretto fra processi, memoria e processori
export function consigliati({costo, l, cpu}) {
  const perProcessi = l.processi ? Math.floor((Math.floor(l.processi.max * QUOTA_PROCESSI) - l.processi.attuali) / costo.thread) : Infinity;
  const perMemoria = Math.floor((l.liberaMB - MEMORIA_MINIMA_MB) / costo.memoriaMB);
  const perProcessori = costo.processori > 0 ? Math.floor(cpu * QUOTA_CPU / costo.processori) : Infinity;
  const n = Math.max(1, Math.min(perProcessi, perMemoria, perProcessori, 64));
  const vincolo = n === perProcessori ? 'processori' : n === perMemoria ? 'memoria' : n === perProcessi ? 'processi' : 'minimo';
  return {n, vincolo, perProcessi: Number.isFinite(perProcessi) ? perProcessi : null, perMemoria, perProcessori: Number.isFinite(perProcessori) ? perProcessori : null};
}

const PAGINA = `<!doctype html><html lang="it"><meta charset="utf-8"><title>misura</title><style>body{font:16px sans-serif;margin:0}
section{padding:24px;columns:3 18em}img{width:100%;height:auto;display:block}.g{animation:g 1.2s linear infinite;width:80px;height:80px;background:linear-gradient(90deg,#246,#6a4)}
@keyframes g{to{transform:rotate(1turn)}}</style><body><div class="g"></div><section>${Array.from({length: 40}, (_, i) =>
  `<p>Paragrafo ${i} con abbastanza testo da andare a capo più volte e riempire la colonna, come una pagina vera.</p><img alt="" width="400" height="240" src="data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='400' height='240'><rect width='400' height='240' fill='hsl(${i * 9},40%,60%)'/><circle cx='200' cy='120' r='${40 + i}' fill='white' opacity='.5'/></svg>`)}">`).join('')}</section></body></html>`;

async function misuraMotore(motore, url, pagine) {
  const {avvia} = await import('./lib/comune.mjs');
  const prima = new Set(elencoPid()), cpu0 = tempoProcessore(), t0 = Date.now();
  let browser;
  try { browser = await avvia(motore); } catch (e) { return {motore, errore: String(e.message || e).split('\n')[0]}; }
  let picco = {thread: 0, rssMB: 0, processi: 0}, tempoPagine = 0;
  const nuovi = () => [...new Set(elencoPid().filter(p => !prima.has(p)).map(p => statoProcesso(p)?.pgid).filter(Boolean))].filter(g => g !== statoProcesso(process.pid)?.pgid);
  try {
    for (let i = 0; i < pagine; i++) {
      const ctx = await browser.newContext({viewport: {width: 1440, height: 900}}), p = await ctx.newPage(), inizio = Date.now();
      await p.goto(url, {waitUntil: 'load', timeout: 60000}).catch(() => {});
      await p.waitForTimeout(1500); await p.screenshot({fullPage: false}).catch(() => {});
      tempoPagine += (Date.now() - inizio) / 1000;
      const c = consumo(nuovi()); if (c.thread > picco.thread) picco = c;
      await ctx.close();
    }
  } finally { await browser.close().catch(() => {}); }
  const durata = (Date.now() - t0) / 1000, cpu = cpu0 === null ? null : tempoProcessore() - cpu0;
  // Il tempo di processore del cgroup comprende anche il resto della macchina: è un tetto prudente del costo del browser
  return {motore, thread: picco.thread, memoriaMB: picco.rssMB, processi: picco.processi, secondiPerPagina: Math.round(tempoPagine / pagine * 10) / 10,
    processori: cpu === null ? null : Math.round(cpu / durata * 100) / 100, durata_s: Math.round(durata)};
}

// Chi sta usando la macchina, per chi aspetta un posto: i processi che consumano più processore e memoria, e le schede
// aperte nel Chrome della skill (una scheda dimenticata continua a disegnare: 19/11/2026, diciotto schede al 270% di CPU).
export function chiConsuma({ps = () => spawnSync('ps', ['-eo', 'pcpu,rss,etime,comm', '--sort=-pcpu', '--no-headers'], {encoding: 'utf8', timeout: 5000}).stdout || ''} = {}) {
  const righe = [];
  // ps dà la media dall'avvio di ogni processo; per nome si sommano (le schede di Chrome sono tutte «chrome»)
  const gruppi = new Map();
  for (const [cpu, rss, , ...nome] of ps().split('\n').map(r => r.trim().split(/\s+/)).filter(x => x.length >= 4 && x.slice(3).join(' ') !== 'ps')) {
    const g = gruppi.get(nome.join(' ')) || {cpu: 0, mb: 0, n: 0};
    g.cpu += Number(cpu) || 0; g.mb += (Number(rss) || 0) / 1024; g.n++; gruppi.set(nome.join(' '), g);
  }
  const primi = [...gruppi].filter(([, g]) => g.cpu >= 20).sort((a, b) => b[1].cpu - a[1].cpu).slice(0, 5);
  if (primi.length) righe.push('i processi di questo container che usano più CPU (media dall\'avvio): ' + primi.map(([nome, g]) => `${nome} ${Math.round(g.cpu)}%${g.n > 1 ? ` in ${g.n} processi` : ''} (${Math.round(g.mb)} MB)`).join(', '));
  const schede = schedeAperte(cartelle().schede), attivi = postiChrome(cartellaRegistro(), idsChrome()), ora = Date.now();
  const ferme = schede.filter(x => x.url !== 'about:blank' && !(x.contesto && attivi.has(x.contesto)) && ora - x.ultimo > 10 * 60000);
  if (schede.length) righe.push(`schede aperte nel Chrome della skill: ${schede.length}, di cui ${ferme.length} senza un posto attivo e ferme da più di 10 minuti (node chrome.mjs schede; chiudile con close_page se il loro worker ha finito)`);
  return righe;
}

export function leggiMisura(file = FILE) { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } }

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const args = process.argv.slice(2), opz = k => args.find(a => a.startsWith(`--${k}=`))?.split('=').slice(1).join('=');
  if (args[0] === '--custodisci') {
    const [id, padrone] = [args[1], JSON.parse(args[2])];
    while (vivo(padrone) && rinnova(id)) await new Promise(r => setTimeout(r, BATTITO_MS));
    rilascia(id);
    process.exit(0);
  }
  if (args[0] === 'libera' || args[0] === 'rinnova') {
    if (args[0] === 'libera') rilascia(args[1]);
    else if (!rinnova(args[1])) { console.error('Posto scaduto o liberato'); process.exit(3); }
    process.exit(0);
  }
  if (args[0] === 'prendi') {
    const [, tipo, chi] = args;
    if (!['chrome', 'build'].includes(tipo) || !chi) { console.error('Uso: capacita.mjs prendi chrome|build <incarico>'); process.exit(2); }
    // un posto Chrome sceglie fra i Chrome del container (lib/registro.mjs, ammissioneChrome): accesi e liberi, poi uno da accendere
    const candidati = idsChrome().map((id, k) => ({id, acceso: accesoChrome(k)}));
    const r = prenota({tipo, chi, solo: tipo === 'chrome' && args.includes('--solo'), chrome: tipo === 'chrome' ? candidati : undefined,
      costo: tipo === 'chrome' ? COSTO_SCHEDA : COSTO});
    if (!r.id) {
      console.error('ATTESA: ' + r.motivi.join('; '));
      if (r.motivi.some(m => /pressione|processi|memoria|swap/.test(m))) for (const riga of chiConsuma()) console.error('  ' + riga);
      process.exit(3);
    }
    const padrone = proprietario();
    if (padrone) {
      const figlio = spawn(process.execPath, [fileURLToPath(import.meta.url), '--custodisci', r.id, JSON.stringify(padrone)],
        {detached: true, stdio: 'ignore'});
      figlio.unref();
    } else console.error('Sessione proprietaria non identificata: rinnova il posto almeno ogni 30 s con «capacita.mjs rinnova <segno>».');
    console.log(r.id);
    if (tipo === 'chrome') {
      const k = candidati.findIndex(c => c.id === r.chrome);
      console.error(`Chrome ${k + 1}${k && !candidati[k].acceso ? ', che Chrome MCP accende alla prima pagina del posto' : ''}. Nell'incarico: il worker apre le sue schede con new_page e isolatedContext "${chi}" (così arrivano a quel Chrome) e registra il suono con chrome.mjs suono --posto=${chi}. Quando liberi il posto, Chrome MCP chiude le sue schede da solo.`);
    }
    process.exit(0);
  }
  const file = opz('file') || FILE, cpu = processori(), l = limiti();
  console.log(`macchina: ${cpu} processori utilizzabili, carico ${l.carico.toFixed(1)}, memoria libera ${l.liberaMB} MB, processi ${l.processi ? `${l.processi.attuali}/${l.processi.max}` : 'senza limite noto'}`);
  const p = l.pressione;
  console.log(`PSI (10 s / 60 s): CPU ${p.cpu ?? '?'}% / ${p.cpu60 ?? '?'}%, memoria ${p.memoria ?? '?'}% / ${p.memoria60 ?? '?'}% (soglie ${SOGLIE_PSI.cpu}% e ${SOGLIE_PSI.memoria}% su entrambe); swap occupato ${p.swapMB ?? '?'} MB`);
  const ids = idsChrome();
  for (const posto of occupazione()) console.log(`  ${posto.tipo}: ${posto.chi} (${posto.progetto})${posto.tipo === 'chrome' && ids.includes(posto.chrome) ? `, Chrome ${ids.indexOf(posto.chrome) + 1}` : ''}`);
  if (!args.includes('--misura')) {
    const m = leggiMisura(file);
    if (!m) { console.log(`nessuna misura in ${file}: node capacita.mjs --misura (dalla cartella del progetto, con Playwright)`); process.exit(0); }
    console.log(`misura del ${m.data} (${file}):`);
    for (const [motore, c] of Object.entries(m.motori || {})) {
      if (c.errore) { console.log(`  ${motore}: non avviato (${c.errore})`); continue; }
      const k = consigliati({costo: c, l, cpu});
      console.log(`  ${motore}: ${c.thread} thread, ${c.memoriaMB} MB, ${c.processori ?? '?'} processori nel caricamento, ${c.secondiPerPagina} s per pagina → adesso fino a ${k.n} insieme (vincolo: ${k.vincolo})`);
    }
    process.exit(0);
  }
  const url = args.find(a => !a.startsWith('--') && a !== '--misura') || null, pagine = Number(opz('pagine') || 3);
  const motori = (opz('motori') || 'chromium,firefox,webkit').split(',');
  let indirizzo = url, tmp = null;
  if (!indirizzo) { tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'metodo-capacita-')); fs.writeFileSync(path.join(tmp, 'pagina.html'), PAGINA); indirizzo = pathToFileURL(path.join(tmp, 'pagina.html')).href; }
  const risultato = {versione: 1, data: new Date().toISOString(), pagina: url || 'pagina locale di prova', macchina: {processori: cpu, memoriaLiberaMB: l.liberaMB, processi: l.processi}, motori: {}};
  for (const m of motori) {
    process.stdout.write(`misuro ${m}… `);
    const r = await misuraMotore(m, indirizzo, pagine);
    risultato.motori[m] = r;
    if (r.errore) { console.log(`non avviato: ${r.errore}`); continue; }
    const k = consigliati({costo: r, l: limiti(), cpu});
    risultato.motori[m].consigliati = k.n;
    console.log(`${r.thread} thread, ${r.memoriaMB} MB, ${r.processori ?? '?'} processori nel caricamento, ${r.secondiPerPagina} s per pagina → fino a ${k.n} insieme (vincolo: ${k.vincolo})`);
  }
  fs.writeFileSync(file, JSON.stringify(risultato, null, 1) + '\n');
  console.log(`scritto ${file}. Il costo cambia con le pagine: misura su una pagina del progetto quando c'è (node capacita.mjs --misura <url>).`);
  if (tmp) fs.rmSync(tmp, {recursive: true, force: true});
  if (!Object.values(risultato.motori).some(r => !r.errore)) process.exitCode = 1;
}
export {COSTO};
