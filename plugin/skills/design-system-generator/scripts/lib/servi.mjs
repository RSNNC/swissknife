// Servire una cartella su una porta di questa macchina, per gli strumenti che guardano un sito ancora in lavorazione
// (sequenza.mjs, soglie.mjs, confronta-scelta.mjs) e per la pagina mostrata al proprietario (cancello.mjs).
// Risponde solo a 127.0.0.1, non esce dalla cartella, e dà le risposte parziali che audio e video chiedono.
import http from 'node:http';
import {createReadStream, existsSync, statSync} from 'node:fs';
import {extname, join, resolve, sep} from 'node:path';

export const TIPI = {'.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.gif': 'image/gif',
  '.mp3': 'audio/mpeg', '.opus': 'audio/ogg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.mp4': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf', '.riv': 'application/octet-stream', '.wasm': 'application/wasm',
  '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8'};

// porta 0: una porta libera scelta dal sistema. fresco: il browser non tiene copie (per una pagina che cambia mentre la si guarda).
export function servi(radice, {porta = 0, fresco = false} = {}) {
  radice = resolve(radice);
  const extra = fresco ? {'cache-control': 'no-store'} : {};
  const s = http.createServer((req, res) => {
    let f;
    try { f = resolve(join(radice, decodeURIComponent(new URL(req.url, 'http://x').pathname))); } catch { res.writeHead(400).end(); return; }
    if (f !== radice && !f.startsWith(radice + sep)) { res.writeHead(403).end(); return; }
    if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
    if (!existsSync(f)) { res.writeHead(404).end(); return; }
    const dim = statSync(f).size, tipo = TIPI[extname(f).toLowerCase()] || 'application/octet-stream';
    // audio e video chiedono pezzi del file: senza le risposte parziali non si possono riprendere né far scorrere
    const r = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
    if (r) {
      const da = r[1] ? +r[1] : 0, a = r[2] ? Math.min(+r[2], dim - 1) : dim - 1;
      res.writeHead(206, {'content-type': tipo, 'content-range': `bytes ${da}-${a}/${dim}`, 'accept-ranges': 'bytes', 'content-length': a - da + 1, ...extra});
      createReadStream(f, {start: da, end: a}).pipe(res);
    } else { res.writeHead(200, {'content-type': tipo, 'accept-ranges': 'bytes', 'content-length': dim, ...extra}); createReadStream(f).pipe(res); }
  });
  return new Promise((ok, no) => { s.once('error', no); s.listen(porta, '127.0.0.1', () => ok(s)); });
}

// Un indirizzo resta com'è; una cartella si serve da sé. Dà l'indirizzo da aprire e il server da chiudere (o null).
// La pagina vale solo per una cartella: con un indirizzo si passa l'indirizzo della pagina. Scartarla in silenzio
// faceva leggere la radice del sito al posto della pagina chiesta (20/11/2026, soglie di un'altra pagina).
export async function origine(arg, pagina) {
  if (/^[a-z]+:\/\//i.test(arg)) {
    if (pagina !== undefined) throw new Error(`--pagina vale solo con una cartella: con un indirizzo passa l'indirizzo della pagina (${new URL(pagina, arg.endsWith('/') ? arg : arg + '/').href})`);
    return {indirizzo: arg, server: null};
  }
  const radice = resolve(arg);
  if (!existsSync(radice) || !statSync(radice).isDirectory()) throw new Error(`Non è un indirizzo né una cartella: ${arg}`);
  const server = await servi(radice);
  return {indirizzo: `http://127.0.0.1:${server.address().port}/${pagina ?? 'index.html'}`, server};
}
