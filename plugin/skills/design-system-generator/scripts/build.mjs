#!/usr/bin/env node
// Local, opt-in build receipt. No shell, remote cache or dependency inference.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const hash = value => crypto.createHash('sha256').update(value).digest('hex');
const inside = (p, base) => p === base || p.startsWith(base + path.sep);
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
function noPathAliases(p) {
  for (let at = p; ; at = path.dirname(at)) {
    if (fs.existsSync(at) && fs.lstatSync(at).isSymbolicLink()) throw Error(`alias di output/stato non ammesso: ${at}`);
    if (at === path.dirname(at)) return;
  }
}
function snapshot(paths, excluded = [], followLinks = false) {
  const entries = [];
  const buffer = Buffer.allocUnsafe(128 * 1024);
  function fileDigest(p) {
    const digest = crypto.createHash('sha256');
    const fd = fs.openSync(p, 'r');
    try {
      let length;
      while ((length = fs.readSync(fd, buffer, 0, buffer.length, null)) > 0)
        digest.update(buffer.subarray(0, length));
      return digest.digest('hex');
    } finally { fs.closeSync(fd); }
  }
  function visit(p, ancestors = new Set()) {
    if (excluded.some(e => inside(p, e))) return;
    const s = fs.lstatSync(p);
    if (ancestors.has(p)) throw Error(`ciclo di dipendenze: ${p}`);
    const branch = new Set(ancestors).add(p);
    if (s.isSymbolicLink() && followLinks) {
      const target = fs.realpathSync(p);
      if (excluded.some(e => inside(target, e))) throw Error('input collegato a output/stato');
      entries.push([p, 'link', fs.readlinkSync(p), target]);
      visit(target, branch);
      return;
    }
    if (s.isSymbolicLink() || (!s.isDirectory() && !s.isFile())) throw Error(`input/output non regolare: ${p}`);
    entries.push([p, s.mode, s.isDirectory() ? 'dir' : fileDigest(p)]);
    if (s.isDirectory()) for (const name of fs.readdirSync(p).sort()) visit(path.join(p, name), branch);
  }
  for (const p of paths) visit(p);
  return hash(JSON.stringify(entries));
}
// Watch every directory, including external dependencies. A rename, even restored,
// invalidates the run; unsupported watchers and errors disable reuse.
function observe(paths, excluded) {
  const watchers = [];
  const visited = new Set();
  let dirty = false, reliable = true;
  function visit(p) {
    if (excluded.some(e => inside(p, e))) return;
    if (visited.has(p)) return;
    visited.add(p);
    const s = fs.lstatSync(p);
    if (s.isSymbolicLink()) {
      const target = fs.realpathSync(p);
      if (excluded.some(e => inside(target, e))) throw Error('input collegato a output/stato');
      watchParent(target);
      visit(target);
      return;
    }
    if (!s.isDirectory()) {
      return;
    }
    const w = fs.watch(p, (event, name) => {
      if (!name || !excluded.some(e => inside(path.resolve(p, String(name)), e))) dirty = true;
    });
    w.on('error', () => { reliable = false; });
    watchers.push(w);
    for (const name of fs.readdirSync(p)) visit(path.join(p, name));
  }
  function watchParent(p) {
    const parent = path.dirname(p);
    const w = fs.watch(parent, (event, name) => {
      if (!name || path.resolve(parent, String(name)) === p) dirty = true;
    });
    w.on('error', () => { reliable = false; });
    watchers.push(w);
  }
  try {
    for (const p of paths) {
      // Watch the parent too: replacement of a dependency root/file matters.
      watchParent(p);
      visit(p);
    }
  } catch { reliable = false; }
  return {valid: () => reliable && !dirty, close: () => watchers.forEach(w => w.close())};
}
function executable(command, root) {
  const candidates = command.includes(path.sep) ? [path.resolve(root, command)] :
    (process.env.PATH || '').split(path.delimiter).map(p => path.resolve(root, p, command));
  for (const p of candidates) {
    try { fs.accessSync(p, fs.constants.X_OK); return {invoked: p, real: fs.realpathSync(p)}; } catch {}
  }
  throw Error(`eseguibile non trovato: ${command}`);
}

// The OS releases this lock after both the wrapper and its compiler close the descriptor.
async function lockBuild(state) {
  const fd = fs.openSync(path.join(state, 'build.lock'), 'a', 0o600);
  function acquire(command, args) {
    return new Promise((resolve, reject) => {
      const child = spawn(command, args, {stdio: ['ignore', 'ignore', 'inherit', fd]});
      child.on('error', reject);
      child.on('close', code => code === 0 ? resolve() : reject(Error(`lock build: ${command} (${code})`)));
    });
  }
  try {
    try { await acquire('flock', ['-x', '3']); }
    catch (error) {
      if (error.code !== 'ENOENT') throw error;
      await acquire('python3', ['-c', 'import fcntl; fcntl.flock(3, fcntl.LOCK_EX)']);
    }
    return fd;
  } catch (error) {
    fs.closeSync(fd);
    throw error;
  }
}

export async function build(configFile) {
  const configPath = path.resolve(configFile);
  const configSource = fs.readFileSync(configPath, 'utf8');
  const cfg = JSON.parse(configSource);
  if (cfg.versione !== 1 || !Array.isArray(cfg.comando) || !cfg.comando.length ||
      cfg.comando.some(v => typeof v !== 'string') || !Array.isArray(cfg.output) || !cfg.output.length)
    throw Error('contratto: versione 1, comando argv e output non vuoti richiesti');
  const root = fs.realpathSync(path.resolve(path.dirname(configPath), cfg.radice || '.'));
  const outputs = cfg.output.map(p => path.resolve(root, p));
  const state = path.resolve(root, cfg.stato || '.swissknife-build');
  if (outputs.some(p => p === root || !inside(p, root) || inside(state, p) || inside(p, state)) || state === root)
    throw Error('output dentro la radice, separati dallo stato e dalla radice stessa');
  if (outputs.some(p => inside(configPath, p)) || inside(configPath, state)) throw Error('contratto escluso dagli input');
  for (const p of [...outputs, state]) noPathAliases(p);
  const external = (cfg.dipendenzeEsterne || []).map(p => path.resolve(root, p));
  const binary = executable(cfg.comando[0], root);
  const inputs = [root, configPath, binary.invoked, binary.real, ...external];
  const excluded = [...outputs, state];
  const complete = cfg.inputCompleti === true && cfg.outputCompleti === true && cfg.ambienteCompleto === true;
  fs.mkdirSync(state, {recursive: true});
  const start = Date.now();
  const lock = await lockBuild(state);
  let observer;
  try {
    if (fs.readFileSync(configPath, 'utf8') !== configSource || executable(cfg.comando[0], root).real !== binary.real)
      throw Error('contratto o eseguibile cambiato durante l’attesa: ripetere la richiesta');
    if (complete) observer = observe(inputs, excluded);
    const identity = hash(JSON.stringify({versione: 1, root, comando: cfg.comando, binary,
      node: process.version, platform: process.platform, arch: process.arch,
      ambiente: Object.entries(process.env).sort(([a], [b]) => a.localeCompare(b)),
      strumento: hash(fs.readFileSync(fileURLToPath(import.meta.url)))}));
    let before, reusable = complete;
    if (reusable) try { before = snapshot(inputs, excluded, true); } catch { reusable = false; }
    let old;
    try { old = JSON.parse(fs.readFileSync(path.join(state, 'ricevuta.json'), 'utf8')); } catch {}
    if (reusable && old?.riutilizzabile && old.identita === identity && old.input === before) {
      try {
        const output = snapshot(outputs);
        await delay(20); // Drain queued watcher events before accepting the receipt.
        if (output === old.output && snapshot(inputs, excluded, true) === before && observer.valid()) {
          const result = {esito: 'riusata', durataMs: Date.now() - start};
          console.log(JSON.stringify(result));
          return result;
        }
      } catch {}
    }
    // Invalidate before execution: a failed/interrupted command cannot revive an old success.
    fs.writeFileSync(path.join(state, 'ricevuta.json'), JSON.stringify({riutilizzabile: false}));
    const executionStart = Date.now();
    const code = await new Promise((resolve, reject) => {
      const child = spawn(binary.invoked, cfg.comando.slice(1), {cwd: root, env: process.env, stdio: ['inherit', 'inherit', 'inherit', lock]});
      child.on('error', reject);
      child.on('exit', (code, signal) => resolve(signal ? 1 : code ?? 1));
    });
    if (reusable) await delay(20);
    let after, output;
    if (reusable) try { after = snapshot(inputs, excluded, true); output = snapshot(outputs); } catch { reusable = false; }
    reusable = reusable && code === 0 && before === after && observer.valid();
    const result = {esito: code === 0 ? 'eseguita' : 'fallita', codice: code,
      riutilizzabile: reusable, durataMs: Date.now() - start, comandoMs: Date.now() - executionStart};
    fs.writeFileSync(path.join(state, 'ricevuta.json'), JSON.stringify({
      riutilizzabile: reusable, identita: identity, input: before, output, ...result}, null, 2));
    console.log(JSON.stringify(result));
    return result;
  } finally {
    observer?.close();
    fs.closeSync(lock);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (process.argv.length !== 3) throw Error('uso: node build.mjs /percorso/build.config.json');
    const result = await build(process.argv[2]);
    process.exitCode = result.codice || 0;
  } catch (e) { console.error(e.message); process.exitCode = 1; }
}
