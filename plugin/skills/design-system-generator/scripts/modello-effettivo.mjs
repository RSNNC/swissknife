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
// Per ogni worker anche i consumi, per lo stato del lavoro da riferire all'utente: durata dalla prima all'ultima voce,
// comandi (tool) chiamati e token (Claude: l'uso di ogni risposta dell'API contato una volta per messaggio; Codex:
// l'ultimo totale registrato). Sono diagnostica: non tetti né scadenze.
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
  const r = {file: f, host: null, ruolo: null, descrizione: null, chiesto: null, modelli: {}, sforzo: {}, finito: null,
    consumi: {durata_s: 0, comandi: 0, token: {input: 0, cache_lettura: 0, cache_scrittura: 0, output: 0}}};
  const messaggi = new Set(); let primo = null, ultimo = null, totaleCodex = null;
  const meta = f.replace(/\.jsonl$/, '.meta.json');
  if (fs.existsSync(meta)) {
    try { const m = JSON.parse(fs.readFileSync(meta, 'utf8')); Object.assign(r, {host: 'claude', ruolo: m.agentType ?? null, descrizione: m.description ?? null, chiesto: m.model ?? null, finito: m.finished ?? null}); } catch {}
  }
  const righe = readline.createInterface({input: fs.createReadStream(f, {encoding: 'utf8'}), crlfDelay: Infinity});
  for await (const riga of righe) {
    if (!riga.startsWith('{')) continue;
    let x; try { x = JSON.parse(riga); } catch { continue; }
    const t = Date.parse(x.timestamp); if (Number.isFinite(t)) { primo ??= t; ultimo = t; }
    if (x.type === 'assistant') {
      r.host ??= 'claude'; const id = x.message?.id ?? x.requestId;
      for (const c of Array.isArray(x.message?.content) ? x.message.content : []) if (c?.type === 'tool_use') r.consumi.comandi++;
      if (id && messaggi.has(id)) continue; // una risposta dell'API è scritta in più voci, una per blocco, con lo stesso uso
      if (id) messaggi.add(id);
      conta(r.modelli, x.message?.model); conta(r.sforzo, x.effort);
      const u = x.message?.usage || {}, k = r.consumi.token;
      k.input += u.input_tokens || 0; k.cache_lettura += u.cache_read_input_tokens || 0; k.cache_scrittura += u.cache_creation_input_tokens || 0; k.output += u.output_tokens || 0;
    }
    else if (x.type === 'turn_context') { r.host ??= 'codex'; conta(r.modelli, x.payload?.model); conta(r.sforzo, x.payload?.effort); }
    else if (x.type === 'session_meta') { r.host ??= 'codex'; r.ruolo ??= x.payload?.agent_type ?? x.payload?.agent_role ?? x.payload?.source ?? null; }
    else if (x.type === 'response_item' && /^(function_call|custom_tool_call|local_shell_call)$/.test(x.payload?.type || '')) r.consumi.comandi++;
    else if (x.type === 'event_msg' && x.payload?.type === 'token_count' && x.payload.info?.total_token_usage) totaleCodex = x.payload.info.total_token_usage;
  }
  if (totaleCodex) r.consumi.token = {input: Math.max(0, (totaleCodex.input_tokens || 0) - (totaleCodex.cached_input_tokens || 0)), cache_lettura: totaleCodex.cached_input_tokens || 0, cache_scrittura: totaleCodex.cache_write_input_tokens || 0, output: totaleCodex.output_tokens || 0};
  if (primo !== null) r.consumi.durata_s = Math.round((ultimo - primo) / 1000);
  return r;
}

const risultati = [];
for (const f of file) risultati.push(await leggi(f));
if (json) { console.log(JSON.stringify(risultati, null, 1)); process.exit(0); }
const elenco = m => Object.entries(m).map(([k, n]) => `${k} ×${n}`).join(', ') || 'non registrato';
const durata = s => s >= 3600 ? `${Math.floor(s / 3600)} h ${Math.round(s % 3600 / 60)} min` : `${Math.round(s / 60)} min`;
const milioni = n => n >= 1e6 ? `${(n / 1e6).toFixed(1)} M` : n >= 1e3 ? `${Math.round(n / 1e3)} k` : String(n);
const token = k => `token: input ${milioni(k.input)}, cache letta ${milioni(k.cache_lettura)}, cache scritta ${milioni(k.cache_scrittura)}, output ${milioni(k.output)}`;
const somma = {durata_s: 0, comandi: 0, token: {input: 0, cache_lettura: 0, cache_scrittura: 0, output: 0}};
for (const r of risultati) {
  console.log(`${path.basename(r.file)}  ${r.ruolo ?? 'ruolo non registrato'}${r.descrizione ? `  «${r.descrizione}»` : ''}`);
  console.log(`  chiesto: ${r.chiesto ?? 'non registrato'} · ha risposto: ${elenco(r.modelli)} · sforzo: ${elenco(r.sforzo)}${r.finito === null ? '' : ` · ${r.finito ? 'finito' : 'non finito'}`}`);
  console.log(`  consumi: ${durata(r.consumi.durata_s)} · ${r.consumi.comandi} comandi · ${token(r.consumi.token)}`);
  somma.durata_s += r.consumi.durata_s; somma.comandi += r.consumi.comandi; for (const k of Object.keys(somma.token)) somma.token[k] += r.consumi.token[k];
}
if (risultati.length > 1) console.log(`\nIn totale (${risultati.length} worker; durate sommate, non tempo trascorso): ${durata(somma.durata_s)} · ${somma.comandi} comandi · ${token(somma.token)}`);
