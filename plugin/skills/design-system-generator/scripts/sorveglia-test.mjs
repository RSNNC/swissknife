// Prove della sorveglianza: l'ultima voce dei transcript, la pausa del sistema riconosciuta dal proprio orologio e,
// dal vivo, una sospensione simulata (SIGSTOP/SIGCONT) con un worker rimasto su una richiesta all'API.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {appendFileSync, mkdtempSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {durata, inizioDa, lungo, pausa, righeNuove, schedeFerme, ultimaVoce} from './sorveglia.mjs';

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
  const dir = mkdtempSync(join(tmpdir(), 'swissknife-sorveglia-'));
  writeFileSync(join(dir, 'agent-a1.jsonl'), [j({type: 'user'}), j({type: 'api-request'})].join('\n') + '\n');
  writeFileSync(join(dir, 'agent-a1.meta.json'), j({description: 'visita R1'}));
  writeFileSync(join(dir, 'agent-a2.jsonl'), [j({type: 'api-request'}), j({type: 'assistant', message: {stop_reason: 'end_turn', content: [{type: 'text'}]}})].join('\n') + '\n');
  const script = join(dirname(fileURLToPath(import.meta.url)), 'sorveglia.mjs');
  // registro dei posti e cartella di Chrome finti: quelli veri della macchina possono avere qualunque nome
  const p = spawn(process.execPath, [script, `--cartella=${dir}`, '--ogni=1', '--pausa=3', '--fermo=0.05'], {stdio: ['ignore', 'pipe', 'inherit'],
    env: {...process.env, SWISSKNIFE_REGISTRO_POSTI: join(dir, 'posti'), SWISSKNIFE_CHROME_DIR: join(dir, 'chrome')}});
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
await prova('avanzamento: solo le righe nuove o cambiate del file del worker', () => {
  const prima = '| S01 | **finito** |\n| S02 | da fare |\n';
  assert.deepEqual(righeNuove(prima, '| S01 | **finito** |\n| S02 | **finito** |\n| S03 | in corso |\n'), ['| S02 | **finito** |', '| S03 | in corso |']);
  assert.deepEqual(righeNuove(prima, prima), []);
});
await prova('schede ferme: né vuote, né di un posto attivo, né usate di recente', () => {
  const ora = 100 * 60000, s = [
    {id: 1, url: 'about:blank', ultimo: 0}, {id: 2, url: 'https://a/', contesto: 'visite', ultimo: 0},
    {id: 3, url: 'https://b/', contesto: 'ricerca', ultimo: 0}, {id: 4, url: 'https://c/', ultimo: ora - 60000}, {id: 5, url: 'https://d/', ultimo: 0}];
  assert.deepEqual(schedeFerme(s, new Set(['visite']), ora, 15 * 60000).map(p => p.id), [3, 5]);
});
await prova('dal vivo: una riga aggiunta al file di avanzamento arriva come AVANZAMENTO', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'swissknife-progresso-')), f = join(dir, 'progresso.md');
  writeFileSync(f, '| S01 | **finito** |\n');
  const script = join(dirname(fileURLToPath(import.meta.url)), 'sorveglia.mjs');
  const p = spawn(process.execPath, [script, `--progresso=${f}`, '--ogni=1'], {stdio: ['ignore', 'pipe', 'inherit'], env: {...process.env, SWISSKNIFE_REGISTRO_POSTI: dir, SWISSKNIFE_CHROME_DIR: dir}});
  let uscita = ''; p.stdout.on('data', d => { uscita += d; });
  const attendi = ms => new Promise(r => setTimeout(r, ms));
  await attendi(1500); appendFileSync(f, '| S02 | **finito** 12:12 |\n'); await attendi(2000); p.kill('SIGTERM');
  assert.match(uscita, /AVANZAMENTO progresso\.md: \| S02 \| \*\*finito\*\* 12:12 \|/);
  assert.doesNotMatch(uscita, /AVANZAMENTO progresso\.md: \| S01/, 'ciò che c\'era all\'avvio non si ripete');
});
await prova('incarico lungo: l\'inizio dal transcript, oltre un giro, ripetuto ogni 30 minuti', () => {
  assert.equal(inizioDa(['non json', j({type: 'mode'}), j({type: 'user', timestamp: '2026-11-20T10:18:23.030Z'}), j({timestamp: '2026-11-20T11:00:00Z'})]), Date.parse('2026-11-20T10:18:23.030Z'));
  assert.equal(inizioDa([j({type: 'session_meta', payload: {timestamp: '2026-11-20T09:00:00Z'}})]), Date.parse('2026-11-20T09:00:00Z'));
  assert.equal(inizioDa([j({type: 'mode'})]), null);
  const giro = 150 * 60000, t0 = 0;
  assert.equal(lungo(t0, t0 + giro - 1, giro), false); assert.equal(lungo(t0, t0 + giro, giro), true);
  assert.equal(lungo(t0, t0 + giro + 60000, giro, t0 + giro), false); assert.equal(lungo(t0, t0 + giro + 1800000, giro, t0 + giro), true);
  assert.equal(lungo(null, 1e12, giro), false);
  assert.equal(durata(45 * 60000), '45 min'); assert.equal(durata(363 * 60000), '6 h 03 min');
});
await prova('dal vivo: un worker al lavoro da più di un giro è un INCARICO LUNGO, e lo stato dice da quanto', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'swissknife-lungo-')), tre = new Date(Date.now() - 3 * 3600000).toISOString(), ora = new Date().toISOString();
  writeFileSync(join(dir, 'agent-b1.jsonl'), [j({type: 'user', timestamp: tre}), j({type: 'assistant', timestamp: ora, message: {content: [{type: 'tool_use'}]}}), j({type: 'user', timestamp: ora})].join('\n') + '\n');
  writeFileSync(join(dir, 'agent-b1.meta.json'), j({description: 'ripresa della costruzione'}));
  writeFileSync(join(dir, 'agent-b2.jsonl'), [j({type: 'user', timestamp: ora})].join('\n') + '\n');
  writeFileSync(join(dir, 'agent-b2.meta.json'), j({description: 'visita breve'}));
  const script = join(dirname(fileURLToPath(import.meta.url)), 'sorveglia.mjs');
  const p = spawn(process.execPath, [script, `--cartella=${dir}`, '--una-volta', '--giro=120'], {stdio: ['ignore', 'pipe', 'inherit'], env: {...process.env, SWISSKNIFE_REGISTRO_POSTI: join(dir, 'posti'), SWISSKNIFE_CHROME_DIR: join(dir, 'chrome')}});
  let uscita = ''; p.stdout.on('data', d => { uscita += d; });
  await new Promise(r => p.on('close', r));
  assert.match(uscita, /INCARICO LUNGO: «ripresa della costruzione» lavora da 3 h 00 min e non ha consegnato \(un giro: 2 h 00 min\)/);
  assert.doesNotMatch(uscita, /INCARICO LUNGO: «visita breve»/);
  assert.match(uscita, /worker al lavoro: .*«ripresa della costruzione» \(da 3 h 00 min\)/);
});
console.log(`${n} prove della sorveglianza passate`);
