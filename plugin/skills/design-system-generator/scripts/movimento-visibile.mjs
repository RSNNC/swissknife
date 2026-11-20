// Che cosa si vede di un movimento: dal video di un gesto (lo screencast di Chrome MCP, o il video di sequenza.mjs)
// quando lo schermo cambia davvero, per quanto tempo, quanta parte cambia e come: se ciò che c'era sfuma, salta di
// colpo o viene coperto e spostato da altro. Un modello legge fotogrammi fermi, e un foglio di sei fotogrammi rende
// «morbido» ciò che a velocità vera è un lampo (20/11/2026: un'uscita di 380 ms nel CSS, visibile per 240 ms e tagliata
// senza dissolversi, promossa dai fogli e non vista dal proprietario). Lo strumento non giudica e non ha soglie
// estetiche: dà le misure da mettere accanto a quelle dei riferimenti, misurati allo stesso modo, e alla scelta del
// proprietario (references/movimento.md, «Che cosa si vede»). Per ogni tratto fa anche una striscia sola con i
// fotogrammi in cui qualcosa cambia, al posto di una cartella di fotogrammi da leggere uno per uno.
// Uso: node scripts/movimento-visibile.mjs <video> [opzioni]
//   --uscita <cartella>      dove scrivere misure.json e la striscia di ogni tratto (senza: solo le misure a schermo)
//   --zona x,y,l,a           solo questo rettangolo, in pixel del video: il pannello, non un punto che pulsa altrove
//   --da 0 --a 5000          i millisecondi del video da guardare
//   --pausa 250              quanti millisecondi di schermo fermo separano due tratti
//   --soglia 12              di quanto (0-255) deve cambiare la luminosità di un punto perché si veda
//   --minimo 400             quanti pixel del video devono cambiare perché un fotogramma sia diverso (400: un quadrato
//                            di 20×20); è un'area dello schermo, così la misura non cambia con la zona
//   --accanto <misure.json>  ogni tratto accanto a quelli di un'altra misura (un riferimento, la scelta del proprietario)
//   --json                   le misure in JSON
// Le durate sono quelle del video: lo screencast di Chrome registra un fotogramma quando lo schermo cambia, con il suo
// istante, fino a uno ogni 33 ms circa; la precisione è di un fotogramma. Su una macchina carica o con la grafica in
// software i tempi sono anche della macchina: si dice. Serve ffmpeg (node chrome.mjs prepara).
import {spawn, spawnSync} from 'node:child_process';
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {basename, join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

// La misura si fa su fotogrammi ridotti, sempre alla stessa scala del video intero: la zona si ritaglia dopo, così
// toglie soltanto ciò che sta fuori e non cambia la misura di ciò che sta dentro (la compressione, ridotta di meno,
// faceva sembrare più lunga la coda di una dissolvenza).
const LARGHEZZA = 480;
const MASSIMO = 1500;           // oltre, si chiede di restringere con --da e --a (circa 200 MB di fotogrammi ridotti)

// ---------- dal video ai fotogrammi ----------

function comando(nome, args) {
  const r = spawnSync(nome, args, {encoding: 'utf8', maxBuffer: 64 << 20});
  if (r.error?.code === 'ENOENT') throw new Error(`manca ${nome}: node <skill>/scripts/chrome.mjs prepara lo installa`);
  if (r.status !== 0) throw new Error(`${nome}: ${(r.stderr || '').trim().split('\n').slice(-3).join(' ')}`);
  return r.stdout;
}

// Dimensioni e istante di ogni fotogramma, nell'ordine in cui ffmpeg li decodifica.
export function leggiVideo(file) {
  const [w, h] = comando('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', file]).trim().split(',').map(Number);
  const quadri = JSON.parse(comando('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'frame=pts_time,best_effort_timestamp_time', '-of', 'json', file])).frames || [];
  const tempi = quadri.map(f => Math.round(1000 * Number(f.pts_time ?? f.best_effort_timestamp_time)));
  if (tempi.some(t => !Number.isFinite(t))) throw new Error(`il video non dice l'istante di ogni fotogramma: ${file}`);
  if (!(w > 0 && h > 0) || !tempi.length) throw new Error(`non è un video leggibile: ${file}`);
  return {larghezza: w, altezza: h, tempi};
}

// I fotogrammi in grigio: il video ridotto a `larghezza`, poi la zona (`ritaglio`, in punti ridotti), uno per istante.
export function fotogrammi(file, {ritaglio, larghezza = LARGHEZZA} = {}) {
  const filtri = [`scale=${larghezza}:-2:flags=area`, ...(ritaglio ? [`crop=${ritaglio.l}:${ritaglio.a}:${ritaglio.x}:${ritaglio.y}`] : []), 'format=gray'];
  return new Promise((ok, no) => {
    const p = spawn('ffmpeg', ['-v', 'error', '-i', file, '-map', '0:v:0', '-fps_mode', 'passthrough', '-vf', filtri.join(','), '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], {stdio: ['ignore', 'pipe', 'pipe']});
    const pezzi = [], errori = [];
    p.stdout.on('data', d => pezzi.push(d));
    p.stderr.on('data', d => errori.push(d));
    p.on('error', e => no(e.code === 'ENOENT' ? new Error('manca ffmpeg: node <skill>/scripts/chrome.mjs prepara lo installa') : e));
    p.on('close', c => {
      // due fotogrammi con lo stesso istante fanno protestare il muxer: non è un errore della lettura
      const err = Buffer.concat(errori).toString().split('\n').filter(r => r.trim() && !/non monotonically increasing dts/.test(r));
      if (c !== 0) return no(new Error(`ffmpeg: ${err.slice(-3).join(' ')}`));
      ok(Buffer.concat(pezzi));
    });
  });
}

// ---------- la misura ----------

// Quanti punti differiscono di più di `soglia` (su `n` punti).
function diversi(a, b, soglia) { let c = 0; for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > soglia) c++; return c; }
function scarto(a, b) { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length; }

// Divide i fotogrammi in stati fermi e tratti in movimento. Uno stato è fermo se resta (entro la soglia, a meno della
// quota minima) per almeno `pausa` ms: lo dice il tempo fino al fotogramma diverso successivo, perché lo screencast di
// Chrome registra solo quando lo schermo cambia. `fine` è l'istante in cui finisce il video.
// `punti`: quanti punti dei fotogrammi ridotti devono cambiare perché due fotogrammi siano diversi.
export function misura({quadri, tempi, w, h, fine, soglia = 12, punti = 1, pausa = 250}) {
  const uguali = (i, j) => diversi(quadri[i], quadri[j], soglia) < punti;
  const tempo = i => (i < tempi.length ? tempi[i] : fine);
  // gli stati fermi, come intervalli di indici [da, a]
  const fermi = [];
  for (let s = 0; s < quadri.length;) {
    let k = s; while (k + 1 < quadri.length && uguali(k + 1, s)) k++;
    if (tempo(k + 1) - tempo(s) >= pausa) fermi.push([s, k]);
    s = k + 1;
  }
  const tratti = [];
  const confini = [[null, null], ...fermi, [null, null]];
  for (let f = 0; f + 1 < confini.length; f++) {
    const prima = confini[f][1], dopo = confini[f + 1][0];
    const da = prima === null ? 0 : prima + 1, a = dopo === null ? quadri.length - 1 : dopo;   // a: il fotogramma in cui si posa
    if (da > a || (prima === null && dopo === 0) || quadri.length < 2) continue;   // il video comincia o finisce fermo
    tratti.push(analizza({quadri, tempi, w, h, soglia, prima, da, a, dopo}));
  }
  return tratti.filter(Boolean);
}

function analizza({quadri, tempi, w, h, soglia, prima, da, a, dopo}) {
  const n = w * h, A = prima === null ? quadri[da] : quadri[prima], B = dopo === null ? quadri[a] : quadri[dopo];
  const mezzo = [];   // i fotogrammi del movimento, compreso quello in cui si posa
  for (let i = da; i <= a; i++) mezzo.push(i);
  // per ogni punto che alla fine è diverso: è passato per valori di mezzo (sfuma), ha preso altri valori (coperto o
  // spostato da altro) o è passato da prima a dopo senza stare in mezzo (salta)
  let salta = 0, sfuma = 0, altro = 0, cambiati = 0, toccati = 0, transitori = 0, massimo = 0;
  const passaggi = [];   // per ogni punto cambiato: dal primo fotogramma in cui non è più com'era a quello da cui resta com'è dopo
  const tempiMezzo = mezzo.map(i => tempi[i]);
  const passo = (() => { const d = tempiMezzo.slice(1).map((t, k) => t - tempiMezzo[k]).filter(x => x > 0).sort((x, y) => x - y); return d.length ? d[(d.length / 2) | 0] : 33; })();
  const xs = [], ys = [], forti = [[], []];
  const toccato = new Uint8Array(n);   // lo scarto più grande da com'era, per i punti che cambiano
  for (const i of mezzo) {
    const Q = quadri[i]; let c = 0;
    for (let p = 0; p < n; p++) { const d = Math.abs(Q[p] - A[p]); if (d > soglia) { c++; if (d > toccato[p]) toccato[p] = d; } }
    massimo = Math.max(massimo, c / n);
  }
  for (let p = 0; p < n; p++) {
    if (!toccato[p]) continue;
    toccati++;
    // per il rettangolo contano i punti con almeno tre vicini cambiati: i punti sparsi sono compressione sui bordi
    const x = p % w, y = (p / w) | 0; let vicini = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const q = p + dy * w + dx; if ((dx || dy) && x + dx >= 0 && x + dx < w && q >= 0 && q < n && toccato[q]) vicini++; }
    if (vicini >= 3) { xs.push(x); ys.push(y); if (toccato[p] > 2 * soglia) { forti[0].push(x); forti[1].push(y); } }
    const va = A[p], vb = B[p];
    if (Math.abs(vb - va) <= soglia) { transitori++; continue; }
    cambiati++;
    const lo = Math.min(va, vb), hi = Math.max(va, vb);
    let fuori = false, parte = -1, arriva = 0;
    for (let k = 0; k < mezzo.length; k++) {
      const v = quadri[mezzo[k]][p];
      if (v < lo - soglia || v > hi + soglia) fuori = true;
      if (parte < 0 && Math.abs(v - va) > soglia) parte = k;
      if (Math.abs(v - vb) > soglia) arriva = k + 1;
    }
    if (parte < 0) parte = 0;
    const durata = Math.max(0, tempiMezzo[Math.min(arriva, mezzo.length - 1)] - tempiMezzo[parte]);
    passaggi.push(durata);
    // salta: arriva com'è dopo entro un fotogramma da quando lascia com'era (un taglio, una tendina, un cambio secco);
    // sfuma: ci mette di più passando per valori di mezzo; altro: prende valori che non stanno fra prima e dopo
    if (fuori) altro++; else if (durata <= passo * 1.5) salta++; else sfuma++;
  }
  // il ritmo: quanta parte del cambiamento (scarto medio fra un fotogramma e il precedente) è avvenuta a ogni istante
  const passi = mezzo.map(i => ({t: tempi[i], s: scarto(quadri[i], i === da ? A : quadri[i - 1])}));
  const totale = passi.reduce((x, p) => x + p.s, 0);
  const t0 = tempi[da], quando = q => { let c = 0; for (const p of passi) { c += p.s; if (c >= q * totale - 1e-9) return p.t - t0; } return passi.at(-1).t - t0; };
  const intervalli = mezzo.slice(1).map(i => tempi[i] - tempi[i - 1]).filter(x => x > 0).sort((x, y) => x - y);
  return {
    inizio: t0, fine: tempi[a], durata: tempi[a] - t0,
    fotogrammi: mezzo.length, intervallo: intervalli.length ? intervalli[(intervalli.length / 2) | 0] : null,
    iniziato_prima: prima === null, non_finito: dopo === null,
    quota_massima: +massimo.toFixed(4), quota_finale: +(cambiati / n).toFixed(4), transitorio: +(transitori / n).toFixed(4),
    come: cambiati ? {salta: +(salta / cambiati).toFixed(3), sfuma: +(sfuma / cambiati).toFixed(3), altro: +(altro / cambiati).toFixed(3)} : null,
    meta: totale ? quando(0.5) : 0, novanta: totale ? quando(0.9) : 0,
    passaggio: passaggi.length ? (() => { const o = passaggi.sort((x, y) => x - y); return {mediana: o[(o.length / 2) | 0], novanta: o[Math.min(o.length - 1, Math.floor(o.length * 0.9))]}; })() : null,
    // il rettangolo dai punti che cambiano molto, se ce ne sono: quelli appena sopra la soglia sono spesso compressione
    rettangolo: xs.length ? (forti[0].length >= 4 ? rettangolo(forti[0], forti[1], w, h) : rettangolo(xs, ys, w, h)) : null,
    indici: {prima: prima ?? da, mezzo, dopo: dopo ?? a},
  };
}

// Il rettangolo di ciò che cambia, senza i punti isolati della compressione: dal primo al novantanovesimo percentile.
function rettangolo(xs, ys, w, h) {
  const taglia = v => { const o = Int32Array.from(v).sort(), k = o.length < 50 ? 0 : Math.floor(o.length / 100); return [o[k], o[o.length - 1 - k]]; };
  const [x0, x1] = taglia(xs), [y0, y1] = taglia(ys);
  return {x: x0 / w, y: y0 / h, l: (x1 - x0 + 1) / w, a: (y1 - y0 + 1) / h};
}

// ---------- la striscia ----------

// Al massimo 8 caselle: lo stato di prima, fino a sei fotogrammi del movimento scelti a intervalli, lo stato di dopo.
export function caselle(t) {
  const m = t.indici.mezzo, scelti = m.length <= 6 ? m : Array.from({length: 6}, (_, k) => m[Math.round(k * (m.length - 1) / 5)]);
  return [...new Set([t.indici.prima, ...scelti, t.indici.dopo])];
}

function striscia(file, indici, uscita, zona) {
  const colonne = Math.min(4, indici.length), righe = Math.ceil(indici.length / colonne);
  const scegli = `select='${indici.map(i => `eq(n\\,${i})`).join('+')}'`;
  const filtri = [scegli, ...(zona ? [`crop=${zona.l}:${zona.a}:${zona.x}:${zona.y}`] : []), 'scale=480:-2', `tile=${colonne}x${righe}:padding=6:margin=6:color=white`];
  comando('ffmpeg', ['-v', 'error', '-y', '-i', file, '-map', '0:v:0', '-fps_mode', 'passthrough', '-vf', filtri.join(','), '-frames:v', '1', uscita]);
}

// ---------- il testo ----------

const s = ms => (ms / 1000).toFixed(2).replace('.', ',') + ' s';
const pc = x => `${Math.round(x * 100)}%`;
export function descrivi(t, k, {zona, w, h} = {}) {
  const righe = [];
  const quanto = t.fotogrammi <= 1 ? 'un fotogramma solo: un cambio istantaneo' : `${t.durata} ms visibili (${t.fotogrammi} fotogrammi${t.intervallo ? `, uno ogni ${t.intervallo} ms` : ''})`;
  righe.push(`Tratto ${k}: da ${s(t.inizio)} a ${s(t.fine)}, ${quanto}${t.iniziato_prima ? '; era già in corso all\'inizio del video' : ''}${t.non_finito ? '; non è finito alla fine del video' : ''}`);
  const r = t.rettangolo, X = zona ? zona.x : 0, Y = zona ? zona.y : 0, L = zona ? zona.l : w, A = zona ? zona.a : h;
  if (r) righe.push(`  quanto cambia: fino al ${pc(t.quota_massima)} ${zona ? 'della zona' : 'dello schermo'}, alla fine il ${pc(t.quota_finale)}; nel rettangolo ${Math.round(X + r.x * L)},${Math.round(Y + r.y * A)} ${Math.round(r.l * L)}×${Math.round(r.a * A)}`);
  if (t.come) righe.push(`  come cambia ciò che c'era: salta di colpo ${pc(t.come.salta)}, sfuma ${pc(t.come.sfuma)}, coperto o spostato da altro ${pc(t.come.altro)}; ogni punto passa da prima a dopo in ${t.passaggio.mediana} ms (mediana; nove decimi entro ${t.passaggio.novanta} ms)`);
  if (t.transitorio >= 0.001) righe.push(`  cambia e torna com'era: il ${pc(t.transitorio)}`);
  if (t.fotogrammi > 1) righe.push(`  ritmo: metà del cambiamento entro ${t.meta} ms, nove decimi entro ${t.novanta} ms`);
  if (t.striscia) righe.push(`  striscia: ${t.striscia} (${t.celle.map(c => c.ruolo === 'movimento' ? s(c.ms) : c.ruolo).join(', ')})`);
  return righe.join('\n');
}

function breve(t) {
  return `${t.fotogrammi <= 1 ? 'istantaneo' : `${t.durata} ms`}, ${t.come ? `salta ${pc(t.come.salta)}, sfuma ${pc(t.come.sfuma)}, altro ${pc(t.come.altro)}, ogni punto in ${t.passaggio.mediana} ms` : 'niente resta cambiato'}, metà entro ${t.meta} ms, fino al ${pc(t.quota_massima)}`;
}

// ---------- da riga di comando ----------

const principale = process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (principale) {
  const BANDIERE = ['json'], opz = {}, pos = [];
  for (let i = 2; i < process.argv.length; i++) { const x = process.argv[i]; if (!x.startsWith('--')) { pos.push(x); continue; } const k = x.slice(2); opz[k] = BANDIERE.includes(k) ? true : process.argv[++i]; }
  const uso = 'Uso: node scripts/movimento-visibile.mjs <video> [--uscita cartella] [--zona x,y,l,a] [--da ms] [--a ms] [--pausa 250] [--soglia 12] [--minimo 400] [--accanto misure.json] [--json]';
  const soglia = +(opz.soglia ?? 12), minimo = +(opz.minimo ?? 400), pausa = +(opz.pausa ?? 250), da = +(opz.da ?? 0), a = opz.a === undefined ? Infinity : +opz.a;
  let zona = null;
  if (opz.zona) { const [x, y, l, al] = opz.zona.split(',').map(Number); zona = {x, y, l, a: al}; }
  if (!pos[0] || !(soglia > 0 && soglia < 255 && minimo >= 1 && pausa > 0 && da >= 0 && a > da) || (zona && ![zona.x, zona.y, zona.l, zona.a].every(v => Number.isInteger(v) && v >= 0) )) { console.error(uso); process.exit(2); }
  const file = resolve(pos[0]);
  if (!existsSync(file)) { console.error(`Non trovo il video: ${pos[0]}`); process.exit(2); }
  let accanto = null;
  if (opz.accanto) { try { accanto = JSON.parse(readFileSync(opz.accanto, 'utf8')); } catch (e) { console.error(`--accanto: ${e.message}`); process.exit(2); } }
  try {
    const v = leggiVideo(file);
    if (zona && (zona.l < 8 || zona.a < 8 || zona.x + zona.l > v.larghezza || zona.y + zona.a > v.altezza)) throw new Error(`la zona esce dal video (${v.larghezza}×${v.altezza})`);
    const scala = v.larghezza / LARGHEZZA, altezzaRidotta = 2 * Math.round(v.altezza / scala / 2);
    const ritaglio = zona && (() => { const x = Math.floor(zona.x / scala), y = Math.floor(zona.y / scala);
      return {x, y, l: Math.min(LARGHEZZA - x, Math.ceil((zona.x + zona.l) / scala) - x), a: Math.min(altezzaRidotta - y, Math.ceil((zona.y + zona.a) / scala) - y)}; })();
    const dati = await fotogrammi(file, {ritaglio});
    const w = ritaglio ? ritaglio.l : LARGHEZZA, n = Math.round(dati.length / v.tempi.length), h = n / w;
    if (!Number.isInteger(h) || n * v.tempi.length !== dati.length) throw new Error(`ffmpeg ha dato ${dati.length} byte per ${v.tempi.length} fotogrammi: i conti non tornano`);
    // la finestra di tempo chiesta, più l'ultimo fotogramma prima (lo stato di partenza)
    let i0 = v.tempi.findIndex(t => t >= da); if (i0 < 0) throw new Error(`il video finisce prima di ${da} ms`); if (i0 > 0) i0--;
    let i1 = v.tempi.findLastIndex(t => t <= a);
    const scelti = Array.from({length: i1 - i0 + 1}, (_, k) => i0 + k);
    if (scelti.length > MASSIMO) throw new Error(`${scelti.length} fotogrammi: restringi con --da e --a (al massimo ${MASSIMO})`);
    const quadri = scelti.map(i => dati.subarray(i * n, (i + 1) * n)), tempi = scelti.map(i => v.tempi[i]);
    const durataVideo = Math.min(a, v.tempi.at(-1) + (v.tempi.length > 1 ? v.tempi.at(-1) - v.tempi.at(-2) : 33));
    // l'area minima, dai pixel del video ai punti dei fotogrammi ridotti
    const punti = Math.max(1, Math.round(minimo / (scala * scala)));
    const tratti = misura({quadri, tempi, w, h, fine: durataVideo, soglia, punti, pausa});
    const salti = v.tempi.slice(1).map((t, k) => t - v.tempi[k]).filter(x => x > 0);
    const variabile = salti.length > 2 && Math.max(...salti) > 4 * Math.min(...salti);
    if (opz.uscita) mkdirSync(resolve(opz.uscita), {recursive: true});
    tratti.forEach((t, k) => {
      const idx = caselle(t);
      t.celle = idx.map(i => ({ms: tempi[i], ruolo: i === t.indici.prima && !t.iniziato_prima ? 'prima' : i === t.indici.dopo && !t.non_finito ? 'posato' : 'movimento'}));
      if (opz.uscita) {
        const nome = `tratto-${k + 1}.jpg`;
        striscia(file, idx.map(i => scelti[i]), join(resolve(opz.uscita), nome), zona);
        t.striscia = join(opz.uscita, nome);
      }
      delete t.indici;
    });
    const risultato = {video: basename(file), larghezza: v.larghezza, altezza: v.altezza, fotogrammi: v.tempi.length,
      durata: v.tempi.at(-1), frequenza: variabile ? 'variabile' : 'fissa', zona, da, a: Number.isFinite(a) ? a : null, soglia, minimo, pausa, tratti};
    if (opz.uscita) writeFileSync(join(resolve(opz.uscita), 'misure.json'), JSON.stringify(risultato, null, 1));
    if (opz.json) { console.log(JSON.stringify(risultato, null, 1)); process.exit(0); }
    console.log(`${basename(file)}: ${v.larghezza}×${v.altezza}, ${v.tempi.length} fotogrammi in ${s(v.tempi.at(-1))}${variabile ? ' (un fotogramma quando lo schermo cambia)' : ''}${zona ? `; zona ${zona.x},${zona.y} ${zona.l}×${zona.a}` : ''}`);
    if (!tratti.length) console.log('Niente cambia in modo visibile in questo video (con questa soglia e questa zona).');
    tratti.forEach((t, k) => {
      console.log(descrivi(t, k + 1, {zona, w: v.larghezza, h: v.altezza}));
      if (accanto?.tratti?.length) for (const [j, r] of accanto.tratti.entries()) console.log(`  accanto, ${accanto.video} tratto ${j + 1}: ${breve(r)}`);
    });
    if (tratti.some(t => t.iniziato_prima && t.non_finito)) console.log('Lo schermo non sta mai fermo: un movimento continuo nel rettangolo guardato. Restringi con --zona al pezzo che ti interessa.');
    if (opz.uscita) console.log(`Misure: ${join(opz.uscita, 'misure.json')}`);
  } catch (e) { console.error(e.message); process.exit(2); }
}
