// Controprove di movimento-visibile.mjs su video fatti con ffmpeg, di cui si sa che cosa accade e quando: una
// dissolvenza di 400 ms, un cambio istantaneo, una tendina di 240 ms (il taglio senza dissolvenza che i fogli di
// fotogrammi facevano sembrare morbido), lo stesso video a frequenza variabile come lo screencast di Chrome, due tratti
// separati, la zona, e la riga di comando. Senza ffmpeg la prova è saltata e lo dice.
// Uso: node scripts/movimento-visibile-test.mjs
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {existsSync, mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const qui = dirname(fileURLToPath(import.meta.url)), strumento = resolve(qui, 'movimento-visibile.mjs');
if (spawnSync('ffmpeg', ['-version']).error || spawnSync('ffprobe', ['-version']).error) {
  console.log('ffmpeg o ffprobe mancano: le controprove di movimento-visibile sono saltate'); process.exit(0);
}
let n = 0;
const prova = (nome, fatto) => { fatto(); n++; console.log(`ok  ${nome}`); };
const cartella = mkdtempSync(join(tmpdir(), 'metodo-movimento-visibile-'));

// Un fondo chiaro 640×360 a 30 fotogrammi al secondo con un riquadro scuro di 200×150 in 100,100, e ciò che gli accade.
function video(nome, sopra, {durata = 1.5, variabile = false} = {}) {
  const f = join(cartella, `${nome}.mkv`);
  const grafo = `color=c=0xf0f0f0:s=640x360:r=30:d=${durata}[fondo];color=c=0x203040:s=200x150:r=30:d=${durata}${sopra}`;
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-filter_complex', grafo + (variabile ? ',mpdecimate[v]' : '[v]'), '-map', '[v]', ...(variabile ? ['-fps_mode', 'vfr'] : []), '-c:v', 'ffv1', f], {encoding: 'utf8'});
  assert.equal(r.status, 0, r.stderr);
  return f;
}
const lancia = (...args) => spawnSync(process.execPath, [strumento, ...args], {encoding: 'utf8', timeout: 120000});
const misura = (f, ...args) => { const r = lancia(f, '--json', ...args); assert.equal(r.status, 0, r.stderr); return JSON.parse(r.stdout); };

try {
  const sfuma = video('sfuma', ',format=yuva420p,fade=t=out:st=0.5:d=0.4:alpha=1[r];[fondo][r]overlay=100:100,format=yuv420p');
  const subito = video('subito', `[r];[fondo][r]overlay=100:100:enable='lt(t,0.5)',format=yuv420p`);
  // la tendina: un velo del colore del fondo scende sul riquadro dall'alto in 240 ms
  const tendina = video('tendina', `[r];color=c=0xf0f0f0:s=200x150:r=30:d=1.5[velo];[fondo][r]overlay=100:100[a];[a][velo]overlay=x=100:y='100-150+150*min(1,max(0,(t-0.5)/0.24))':eval=frame,format=yuv420p`);
  const variabile = video('sfuma-variabile', ',format=yuva420p,fade=t=out:st=0.5:d=0.4:alpha=1[r];[fondo][r]overlay=100:100,format=yuv420p', {variabile: true});
  const due = video('due', `,format=yuva420p,fade=t=out:st=0.3:d=0.4:alpha=1[r];color=c=0x803020:s=80x60:r=30:d=2.5[s];[fondo][r]overlay=100:100[a];[a][s]overlay=450:200:enable='lt(t,1.6)',format=yuv420p`, {durata: 2.5});

  const a = misura(sfuma).tratti, b = misura(subito).tratti, c = misura(tendina).tratti, d = misura(variabile), e = misura(due).tratti;
  prova('una dissolvenza di 400 ms: un tratto solo, visibile per quasi tutta la durata, e ogni punto sfuma', () => {
    assert.equal(a.length, 1, JSON.stringify(a));
    assert.ok(a[0].durata >= 300 && a[0].durata <= 420, `durata ${a[0].durata}`);
    assert.ok(a[0].inizio >= 500 && a[0].inizio <= 540, `inizio ${a[0].inizio}`);
    assert.ok(a[0].come.sfuma >= 0.95, JSON.stringify(a[0].come));
    assert.ok(a[0].passaggio.mediana >= 250, JSON.stringify(a[0].passaggio));
    assert.ok(Math.abs(a[0].quota_finale - 200 * 150 / (640 * 360)) < 0.02, `quota ${a[0].quota_finale}`);
  });
  prova('dove: il rettangolo è quello del riquadro', () => {
    const r = a[0].rettangolo;
    assert.ok(Math.abs(r.x * 640 - 100) <= 4 && Math.abs(r.y * 360 - 100) <= 4 && Math.abs(r.l * 640 - 200) <= 6 && Math.abs(r.a * 360 - 150) <= 6, JSON.stringify(r));
  });
  prova('un cambio istantaneo: un fotogramma solo, durata zero, ogni punto salta', () => {
    assert.equal(b.length, 1); assert.equal(b[0].fotogrammi, 1); assert.equal(b[0].durata, 0);
    assert.equal(b[0].come.salta, 1); assert.equal(b[0].passaggio.mediana, 0);
  });
  prova('una tendina di 240 ms: dura quanto la tendina, ma ogni punto salta in un fotogramma (non è una dissolvenza)', () => {
    assert.equal(c.length, 1, JSON.stringify(c));
    assert.ok(c[0].durata >= 160 && c[0].durata <= 270, `durata ${c[0].durata}`);
    assert.ok(c[0].come.salta >= 0.9, JSON.stringify(c[0].come));
    assert.ok(c[0].passaggio.mediana <= 34, JSON.stringify(c[0].passaggio));
  });
  prova('a frequenza variabile (un fotogramma solo quando lo schermo cambia, come lo screencast di Chrome) le misure non cambiano', () => {
    assert.equal(d.frequenza, 'variabile'); assert.ok(d.fotogrammi < 30, `${d.fotogrammi} fotogrammi`);
    assert.equal(d.tratti.length, 1);
    assert.ok(Math.abs(d.tratti[0].durata - a[0].durata) <= 34 && d.tratti[0].come.sfuma >= 0.95, JSON.stringify(d.tratti[0]));
  });
  prova('due cambiamenti separati da più di una pausa sono due tratti, nell\'ordine', () => {
    assert.equal(e.length, 2, JSON.stringify(e.map(t => [t.inizio, t.durata])));
    assert.ok(e[0].inizio < 400 && e[0].come.sfuma >= 0.9 && e[1].inizio >= 1600 && e[1].fotogrammi === 1, JSON.stringify(e.map(t => [t.inizio, t.durata, t.come])));
  });
  prova('con la zona si guarda solo quel rettangolo: il secondo riquadro, e la stessa misura che a schermo intero', () => {
    const z = misura(due, '--zona', '440,190,100,80').tratti;
    assert.equal(z.length, 1); assert.equal(z[0].inizio, e[1].inizio); assert.equal(z[0].fotogrammi, 1);
    const zs = misura(sfuma, '--zona', '80,80,240,190').tratti;
    assert.equal(zs[0].durata, a[0].durata); assert.equal(zs[0].passaggio.mediana, a[0].passaggio.mediana);
  });
  prova('da riga di comando: il testo, la striscia per ogni tratto e misure.json; accanto a un\'altra misura', () => {
    const uscita = join(cartella, 'uscita');
    const r = lancia(tendina, '--uscita', uscita);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /Tratto 1: da 0,5\d s a 0,\d\d s, \d+ ms visibili/);
    assert.match(r.stdout, /salta di colpo (9\d|100)%/); assert.match(r.stdout, /ogni punto passa da prima a dopo in \d+ ms/);
    assert.ok(existsSync(join(uscita, 'tratto-1.jpg')) && existsSync(join(uscita, 'misure.json')));
    const j = JSON.parse(readFileSync(join(uscita, 'misure.json'), 'utf8'));
    assert.equal(j.tratti[0].celle[0].ruolo, 'prima'); assert.equal(j.tratti[0].celle.at(-1).ruolo, 'posato'); assert.ok(j.tratti[0].celle.length <= 8);
    const ac = lancia(sfuma, '--accanto', join(uscita, 'misure.json'));
    assert.equal(ac.status, 0, ac.stderr); assert.match(ac.stdout, /accanto, tendina\.mkv tratto 1: \d+ ms, salta/);
  });
  prova('un video che non c\'è, una zona fuori dal video e opzioni sbagliate sono rifiutati', () => {
    assert.equal(lancia(join(cartella, 'non-esiste.mp4')).status, 2);
    const z = lancia(sfuma, '--zona', '600,300,100,100'); assert.equal(z.status, 2); assert.match(z.stderr, /la zona esce dal video/);
    assert.equal(lancia(sfuma, '--soglia', '0').status, 2); assert.equal(lancia(sfuma, '--da', '900', '--a', '100').status, 2);
  });
  console.log(`${n} controprove di movimento-visibile passate`);
} finally { rmSync(cartella, {recursive: true, force: true}); }
