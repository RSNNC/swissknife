#!/usr/bin/env node
// Il modello effettivo dei worker, letto dai metadati dell'host (references/esecuzione.md), non dall'autodichiarazione
// del modello. Per il registro delle attività del progetto: ruolo, modello chiesto, modelli che hanno risposto, sforzo.
//
//   node modello-effettivo.mjs <file o cartella>... [--json]
//
// Claude Code: i transcript dei subagenti, …/<sessione>/subagents/agent-<id>.jsonl, con agent-<id>.meta.json accanto
//   (ruolo = agentType, modello chiesto = model); i modelli che hanno risposto sono il campo model delle risposte
//   dell'API, lo sforzo quello registrato con le risposte. Una cartella di sessione si legge con la sua subagents/.
// Codex: i file rollout-*.jsonl; modello e sforzo di ogni turno (turn_context).
// Legge una riga alla volta e non stampa mai il contenuto dei messaggi (i transcript contengono foto in base64).
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';

const args = process.argv.slice(2), json = args.includes('--json');
const voci = args.filter(a => !a.startsWith('--'));
if (!voci.length) { console.error('Uso: node modello-effettivo.mjs <transcript o cartella>... [--json]'); process.exit(2); }

const file = [];
for (const v of voci) {
  if (!fs.existsSync(v)) { console.error(`non esiste: ${v}`); process.exit(2); }
  if (fs.statSync(v).isFile()) { file.push(v); continue; }
  const dentro = d => fs.readdirSync(d).filter(f => /^(agent-.+|rollout-.+)\.jsonl$/.test(f)).map(f => path.join(d, f));
  file.push(...dentro(v));
  if (fs.existsSync(path.join(v, 'subagents'))) file.push(...dentro(path.join(v, 'subagents')));
}
if (!file.length) { console.error('nessun transcript di worker (agent-*.jsonl o rollout-*.jsonl)'); process.exit(1); }

const conta = (m, k) => { if (k) m[k] = (m[k] || 0) + 1; };
async function leggi(f) {
  const r = {file: f, host: null, ruolo: null, descrizione: null, chiesto: null, modelli: {}, sforzo: {}, finito: null};
  const meta = f.replace(/\.jsonl$/, '.meta.json');
  if (fs.existsSync(meta)) {
    try { const m = JSON.parse(fs.readFileSync(meta, 'utf8')); Object.assign(r, {host: 'claude', ruolo: m.agentType ?? null, descrizione: m.description ?? null, chiesto: m.model ?? null, finito: m.finished ?? null}); } catch {}
  }
  const righe = readline.createInterface({input: fs.createReadStream(f, {encoding: 'utf8'}), crlfDelay: Infinity});
  for await (const riga of righe) {
    if (!riga.startsWith('{')) continue;
    let x; try { x = JSON.parse(riga); } catch { continue; }
    if (x.type === 'assistant') { r.host ??= 'claude'; conta(r.modelli, x.message?.model); conta(r.sforzo, x.effort); }
    else if (x.type === 'turn_context') { r.host ??= 'codex'; conta(r.modelli, x.payload?.model); conta(r.sforzo, x.payload?.effort); }
    else if (x.type === 'session_meta') { r.host ??= 'codex'; r.ruolo ??= x.payload?.agent_type ?? x.payload?.agent_role ?? x.payload?.source ?? null; }
  }
  return r;
}

const risultati = [];
for (const f of file) risultati.push(await leggi(f));
if (json) { console.log(JSON.stringify(risultati, null, 1)); process.exit(0); }
const elenco = m => Object.entries(m).map(([k, n]) => `${k} ×${n}`).join(', ') || 'non registrato';
for (const r of risultati) {
  console.log(`${path.basename(r.file)}  ${r.ruolo ?? 'ruolo non registrato'}${r.descrizione ? `  «${r.descrizione}»` : ''}`);
  console.log(`  chiesto: ${r.chiesto ?? 'non registrato'} · ha risposto: ${elenco(r.modelli)} · sforzo: ${elenco(r.sforzo)}${r.finito === null ? '' : ` · ${r.finito ? 'finito' : 'non finito'}`}`);
}
