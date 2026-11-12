// Prove della sorveglianza: l'ultima voce dei transcript, la pausa del sistema riconosciuta dal proprio orologio e,
// dal vivo, una sospensione simulata (SIGSTOP/SIGCONT) con un worker rimasto su una richiesta all'API.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtempSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {pausa, ultimaVoce} from './sorveglia.mjs';

let n = 0;
const prova = async (nome, fn) => { await fn(); console.log(`ok ${++n} ${nome}`); };
const j = x => JSON.stringify(x);
await prova('ultima voce: richiesta all\'API, comando, risultato, risposta', () => {
  assert.equal(ultimaVoce([j({type: 'user'}), j({type: 'api-request'}), j({type: 'api-request-blob'})]), 'api');
  assert.equal(ultimaVoce([j({type: 'api-request'}), j({type: 'assistant', message: {content: [{type: 'tool_use'}]}})]), 'comando');
  assert.equal(ultimaVoce([j({type: 'assistant', message: {content: [{type: 'text'}]}})]), 'risposta');
  assert.equal(ultimaVoce([j({type: 'assistant', message: {content: [{type: 'tool_use'}]}}), j({type: 'user'})]), 'risultato');
  assert.equal(ultimaVoce(['non json', '{rotto', j({type: 'turn_context'})]), null);
});
await prova('pausa: solo un buco molto più lungo dell\'intervallo', () => {
  assert.equal(pausa(1000 + 20000, 1000, 20000), 0);
  assert.equal(pausa(1000 + 119000, 1000, 20000), 0);
  assert.equal(pausa(1000 + 300000, 1000, 20000), 300000);
  assert.equal(pausa(1000 + 4000, 1000, 1000, 3000), 4000);
});
await prova('dal vivo: sospensione simulata → una PAUSA DEL SISTEMA, un DA RILANCIARE, nessun FERMO a raffica', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'vibe-sorveglia-'));
  writeFileSync(join(dir, 'agent-a1.jsonl'), [j({type: 'user'}), j({type: 'api-request'})].join('\n') + '\n');
  writeFileSync(join(dir, 'agent-a1.meta.json'), j({description: 'visita R1'}));
  writeFileSync(join(dir, 'agent-a2.jsonl'), [j({type: 'api-request'}), j({type: 'assistant', message: {stop_reason: 'end_turn', content: [{type: 'text'}]}})].join('\n') + '\n');
  const script = join(dirname(fileURLToPath(import.meta.url)), 'sorveglia.mjs');
  const p = spawn(process.execPath, [script, `--cartella=${dir}`, '--ogni=1', '--pausa=3', '--fermo=0.05'], {stdio: ['ignore', 'pipe', 'inherit']});
  let uscita = ''; p.stdout.on('data', d => { uscita += d; });
  const attendi = ms => new Promise(r => setTimeout(r, ms));
  await attendi(4000);
  const primaDellaPausa = uscita;
  p.kill('SIGSTOP'); await attendi(5000); p.kill('SIGCONT'); await attendi(2500); p.kill('SIGTERM');
  const dopo = uscita.slice(primaDellaPausa.length);
  assert.match(primaDellaPausa, /FERMO: «visita R1».*richiesta all'API senza risposta/);
  assert.doesNotMatch(primaDellaPausa, /agent-a2|PAUSA/);
  assert.equal((dopo.match(/PAUSA DEL SISTEMA di \d+ minuti/g) || []).length, 1, dopo);
  assert.match(dopo, /DA RILANCIARE: «visita R1»/);
  assert.doesNotMatch(dopo.split('PAUSA DEL SISTEMA')[1].split('\n').slice(1, 3).join('\n'), /FERMO/, 'i tempi di fermo ripartono dalla ripresa');
});
console.log(`${n} prove della sorveglianza passate`);
