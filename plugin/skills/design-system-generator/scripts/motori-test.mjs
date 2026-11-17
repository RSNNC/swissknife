// Controprove dei motori preparati: ogni motore che si avvia deve saper far suonare un suono dall'inizio alla fine e far
// partire un video mp4 (H.264) e uno webm.
// Con le sole librerie di GStreamer e senza i suoi plugin (prepara-motori.sh di prima del 15/11/2026) WebKit moriva al
// primo elemento audio della pagina: una pagina con la voce non si poteva provare nel motore degli iPhone, e lo si è
// scoperto solo quando un progetto con l'audio ci è arrivato. Per la stessa mancanza un mp4, il video più comune, non
// partiva né in WebKit né in Firefox (a Firefox serve libavcodec del sistema), e la pagina sembrava rotta.
// Il suono è un wav di silenzio generato qui; i due video li registra Chromium da una tela colorata. Tutto è servito in
// locale: nessun file nel repository, nessuna rete, niente che esca dalle casse oltre al silenzio.
// Un motore senza uscita audio (Firefox senza finestra dove non c'è un server audio) non è un difetto della skill: è
// detto in chiaro con la sua causa e non conta fra le prove passate (references/prove.md, «Il suono e il video»).
// Uso: PLAYWRIGHT=/percorso/node_modules/playwright/index.mjs node scripts/motori-test.mjs [chromium,firefox,webkit]
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {audioDellaSkill, avvia, uscitaAudio} from './lib/comune.mjs';

if (!process.env.PLAYWRIGHT) { console.log('PLAYWRIGHT non indicato: prove nel browser saltate'); process.exit(0); }
const motori = (process.argv[2] || 'chromium,firefox,webkit').split(',');
const SECONDI = 0.4, CAMPIONI = 8000 * SECONDI;
const wav = Buffer.alloc(44 + CAMPIONI * 2);
wav.write('RIFF', 0); wav.writeUInt32LE(36 + CAMPIONI * 2, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16);
wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(8000, 24); wav.writeUInt32LE(16000, 28);
wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(CAMPIONI * 2, 40);
const video = {};   // '/video.mp4' e '/video.webm': {tipo, dati}, registrati da Chromium qui sotto
const server = createServer((req, res) => {
  if (req.url === '/suono.wav') { res.writeHead(200, {'content-type': 'audio/wav', 'content-length': wav.length}); res.end(wav); }
  else if (video[req.url]) { res.writeHead(200, {'content-type': video[req.url].tipo, 'content-length': video[req.url].dati.length}); res.end(video[req.url].dati); }
  else { res.writeHead(200, {'content-type': 'text/html; charset=utf-8'}); res.end('<!doctype html><html lang="it"><meta charset="utf-8"><title>suono</title><p>Suono</p>'); }
});
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${server.address().port}`;
let n = 0, detti = 0;
try {
  // I due video: una tela che cambia colore, registrata da Chromium per meno di un secondo (qualche kB ciascuno)
  try {
    const c = await avvia('chromium');
    try {
      const p = await (await c.newContext()).newPage();
      await p.goto(base + '/');
      const fatti = await p.evaluate(async () => {
        const tela = Object.assign(document.createElement('canvas'), {width: 64, height: 48}), g = tela.getContext('2d'), esiti = {};
        for (const [nome, tipo] of [['/video.mp4', 'video/mp4;codecs=avc1.42E01E'], ['/video.webm', 'video/webm;codecs=vp8']]) {
          if (!MediaRecorder.isTypeSupported(tipo)) continue;
          let i = 0; const t = setInterval(() => { g.fillStyle = `hsl(${i++ * 20} 80% 50%)`; g.fillRect(0, 0, 64, 48); }, 40);
          const rec = new MediaRecorder(tela.captureStream(25), {mimeType: tipo}), pezzi = [];
          rec.ondataavailable = e => pezzi.push(e.data);
          const fine = new Promise(ok => { rec.onstop = ok; });
          rec.start(); await new Promise(ok => setTimeout(ok, 800)); rec.stop(); await fine; clearInterval(t);
          esiti[nome] = {tipo: tipo.split(';')[0], dati: Array.from(new Uint8Array(await new Blob(pezzi).arrayBuffer()))};
        }
        return esiti;
      });
      for (const [nome, v] of Object.entries(fatti)) video[nome] = {tipo: v.tipo, dati: Buffer.from(v.dati)};
    } finally { await c.close().catch(() => {}); }
  } catch (e) { console.log(`i video di prova non si possono registrare (Chromium: ${String(e.message).split('\n')[0]}): prove dei video saltate`); }
  for (const nome of ['/video.mp4', '/video.webm']) if (!video[nome]) console.log(`--  ${nome}: questo Chromium non lo sa registrare, prova saltata`);
  for (const m of motori) {
    let b;
    try { b = await avvia(m); } catch (e) { console.log(`${m}: non si avvia, saltato (${String(e.message).split('\n')[0]})`); continue; }
    try {
      const ctx = await b.newContext(), p = await ctx.newPage();
      let morta = false; p.on('crash', () => { morta = true; });
      await p.goto(base + '/');
      let r;
      try {
        r = await p.evaluate(async () => {
          const a = new Audio('/suono.wav'), eventi = [];
          for (const k of ['playing', 'ended', 'error']) a.addEventListener(k, () => eventi.push(k));
          try { await a.play(); } catch (e) { return {rifiutato: e.name, eventi}; }
          await new Promise(ok => { a.addEventListener('ended', ok); a.addEventListener('error', ok); setTimeout(ok, 6000); });
          return {eventi, durata: a.duration, tempo: a.currentTime, errore: a.error ? {codice: a.error.code, testo: a.error.message} : null};
        });
      } catch (e) { r = {caduta: String(e.message).split('\n')[0]}; }
      const detto = JSON.stringify(r);
      assert.ok(!morta && !r.caduta, `${m}: il motore muore al primo elemento audio (${detto}). Per WebKit: rifai bash scripts/prepara-motori.sh webkit, che ora scarica anche i plugin di GStreamer`);
      if (r.errore && /MediaSink/i.test(r.errore.testo || '')) {
        detti++;
        console.log(`--  ${m}: qui non c'è un'uscita audio (${r.errore.testo}): l'audio di una pagina dà errore appena parte. Non è un difetto della pagina; references/prove.md, «Il suono e il video»`);
      } else {
        assert.ok(!r.rifiutato && !r.errore, `${m}: il suono non parte (${detto})`);
        assert.deepEqual(r.eventi, ['playing', 'ended'], `${m}: il suono deve partire e arrivare in fondo (${detto})`);
        assert.ok(Math.abs(r.durata - SECONDI) < 0.05 && Math.abs(r.tempo - SECONDI) < 0.1, `${m}: durata e tempo finale del suono (${detto})`);
        n++; console.log(`ok  ${m}: un suono parte, dura quanto deve (${SECONDI} s) e arriva in fondo`);
      }
    } finally { await b.close().catch(() => {}); }
    // I video, con un browser nuovo: se il suono ha fatto cadere il motore, il video si prova lo stesso
    if (!Object.keys(video).length) continue;
    const bv = await avvia(m);
    try {
      const p = await (await bv.newContext()).newPage();
      await p.goto(base + '/');
      for (const nome of Object.keys(video)) {
        let r;
        try {
          r = await p.evaluate(async nome => {
            const v = Object.assign(document.createElement('video'), {muted: true, src: nome}), eventi = [];
            document.body.append(v);
            for (const k of ['loadedmetadata', 'playing', 'error']) v.addEventListener(k, () => eventi.push(k));
            try { await v.play(); } catch (e) { return {rifiutato: e.name, eventi, errore: v.error ? {codice: v.error.code, testo: v.error.message} : null}; }
            await new Promise(ok => setTimeout(ok, 500));
            return {eventi, larghezza: v.videoWidth, altezza: v.videoHeight, tempo: v.currentTime, errore: v.error ? {codice: v.error.code, testo: v.error.message} : null};
          }, nome);
        } catch (e) { r = {caduta: String(e.message).split('\n')[0]}; }
        const detto = JSON.stringify(r);
        assert.ok(!r.caduta && !r.rifiutato && !r.errore, `${m}: il video ${nome} non parte (${detto}). Rifai bash scripts/prepara-motori.sh ${m}: ora scarica anche i decodificatori (libavcodec per Firefox, i plugin di GStreamer per WebKit)`);
        assert.ok(r.eventi.includes('playing') && r.larghezza === 64 && r.altezza === 48 && r.tempo > 0, `${m}: il video ${nome} deve partire, avere la sua misura e avanzare (${detto})`);
        n++; console.log(`ok  ${m}: il video ${nome.slice(7)} parte e avanza`);
      }
    } finally { await bv.close().catch(() => {}); }
  }
  console.log(`${n} controprove dei motori passate${detti ? `; ${detti} motore senza uscita audio, detto sopra` : ''}`);
  if (!uscitaAudio()) console.log(audioDellaSkill()
    ? 'DA SAPERE su questa macchina non c\'è un\'uscita audio che si senta: i browser suonano sull\'uscita virtuale del Chrome della skill (tempi veri, ma non esce niente), e una finestra aperta sullo schermo è muta'
    : 'DA SAPERE su questa macchina non c\'è un\'uscita audio: Chromium e WebKit suonano su un\'uscita finta che corre centinaia di volte più veloce (i tempi del suono sono falsi), Firefox dà errore, e una finestra aperta sullo schermo è muta. Accendi il Chrome della skill (node scripts/chrome.mjs avvia): i browser degli strumenti useranno la sua uscita virtuale');
} finally { server.close(); }
