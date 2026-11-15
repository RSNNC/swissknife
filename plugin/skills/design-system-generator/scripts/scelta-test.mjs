// Controprove di confronta-scelta.mjs: il confronto fra due raccolte (senza browser) e, con PLAYWRIGHT, due pagine vere:
// la barra spostata per far posto a un pulsante che non c'è dev'essere trovata, la pagina uguale deve passare.
// Uso: [PLAYWRIGHT=/percorso/node_modules/playwright/index.mjs] node scripts/scelta-test.mjs
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {confronta, leggiAmmesse} from './confronta-scelta.mjs';

let n = 0;
const prova = (nome, fatto) => { fatto(); n++; console.log(`ok  ${nome}`); };
const voce = (chi, x, y, extra = {}) => ({chi, tipo: 'testo', x, y, w: 80, h: 20, carattere: 'Lexend 500 16px', colore: 'rgb(255, 255, 255)', ...extra});
const righe = d => d.map(x => `${x.che} ${x.chi}${x.ammessa ? ' (ammessa)' : ''}`);
const scatola = (chi, x, y, w, h, extra = {}) => ({chi, tipo: 'scatola', x, y, w, h, fondo: 'rgb(255, 255, 255)', raggio: '8px', ...extra});
const testo = (chi, parole, x, y, w, extra = {}) => voce(chi, x, y, {testo: parole, w, ...extra});

prova('uguale entro la tolleranza: nessuna differenza', () => {
  assert.deepEqual(confronta([voce('a «Aiuto»', 1286, 24)], [voce('a «Aiuto»', 1286.5, 25)]), []);
});
prova('spostato, cambiato di misura, di carattere e di colore: una riga per ognuno, con i valori', () => {
  const d = confronta([voce('a «Aiuto»', 1286, 24)], [voce('a «Aiuto»', 1051, 24, {w: 90, carattere: 'Lexend 400 16px', colore: 'rgb(0, 0, 0)'})]);
  assert.deepEqual(righe(d), ['SPOSTATO a «Aiuto»', 'MISURA a «Aiuto»', 'CARATTERE a «Aiuto»', 'COLORE a «Aiuto»']);
  assert.equal(d[0].dettaglio, 'x 1286→1051 (-235)');
});
prova('ciò che manca e ciò che è in più', () => {
  assert.deepEqual(righe(confronta([voce('a «Aiuto»', 0, 0), voce('p «Nota»', 0, 40)], [voce('a «Aiuto»', 0, 0), voce('button «Nuovo»', 0, 80)])), ['MANCA p «Nota»', 'IN PIÙ button «Nuovo»']);
});
prova('ciò che si muove di continuo non si confronta; una differenza voluta resta scritta ma è ammessa', () => {
  assert.deepEqual(confronta([voce('div.onde', 0, 0)], [voce('div.onde', 30, 0)], {inMovimento: ['div.onde']}), []);
  const d = confronta([voce('p «Ricostruzione»', 700, 843)], [voce('p «Ricostruzione»', 80, 720)], {ammesse: leggiAmmesse([{chi: 'Ricostruzione', che: 'SPOSTATO', perche: 'didascalia sotto la colonna sinistra'}])});
  assert.equal(d.length, 1); assert.equal(d[0].ammessa, 'didascalia sotto la colonna sinistra');
});
prova('una dichiarazione copre solo la differenza che nomina: la posizione voluta non copre il colore cambiato per sbaglio', () => {
  const ammesse = leggiAmmesse([{chi: 'Ricostruzione', che: ['SPOSTATO', 'MISURA'], perche: 'sotto la colonna sinistra'}]);
  const d = confronta([voce('p «Ricostruzione»', 700, 843, {colore: 'rgba(255, 237, 239, 0.78)'})], [voce('p «Ricostruzione»', 80, 720, {colore: 'rgba(255, 237, 239, 0.7)'})], {ammesse});
  assert.deepEqual(righe(d), ['SPOSTATO p «Ricostruzione» (ammessa)', 'COLORE p «Ricostruzione»']);
  assert.deepEqual([...ammesse[0].usate], ['SPOSTATO'], 'resta scritto che la misura dichiarata non è servita');
});
prova('una dichiarazione senza «che», senza motivo o con una differenza che non esiste è rifiutata', () => {
  assert.throws(() => leggiAmmesse([{chi: 'Ricostruzione', perche: 'voluta'}]), /«che» dice quale differenza/);
  assert.throws(() => leggiAmmesse([{chi: 'Ricostruzione', che: 'TUTTO', perche: 'voluta'}]), /«che» dice quale differenza/);
  assert.throws(() => leggiAmmesse([{chi: 'Ricostruzione', che: 'COLORE'}]), /manca «perche»/);
  assert.throws(() => leggiAmmesse([{che: 'COLORE', perche: 'voluta'}]), /manca «chi»/);
  assert.throws(() => leggiAmmesse({chi: 'x'}), /serve un elenco/);
});
prova('ciò che sta dentro una cosa dichiarata la segue se si sposta quanto lei; spostato diversamente o cambiato di colore resta una differenza', () => {
  const prima = [scatola('div.finestra', 700, 588, 470, 120), voce('span «Parla»', 1020, 661), voce('button «Ferma»', 1090, 661), voce('p «Nota»', 720, 600), voce('button «Ascolta»', 700, 719)];
  const adesso = [scatola('div.finestra', 700, 600, 470, 120), voce('span «Parla»', 1020, 673), voce('button «Ferma»', 1060, 673, {colore: 'rgb(0, 0, 0)'}), voce('p «Nota»', 720, 612), voce('button «Ascolta»', 700, 731)];
  const d = confronta(prima, adesso, {ammesse: leggiAmmesse([{chi: 'div.finestra', che: 'SPOSTATO', perche: 'la finestra sta 12 px più in basso'}])});
  assert.deepEqual(righe(d), ['SPOSTATO div.finestra (ammessa)', 'SPOSTATO span «Parla» (ammessa)', 'SPOSTATO button «Ferma»', 'COLORE button «Ferma»', 'SPOSTATO p «Nota» (ammessa)', 'SPOSTATO button «Ascolta»']);
  assert.equal(d[1].dentro, 'div.finestra'); assert.equal(d[5].dentro, undefined, 'ciò che sta fuori dalla finestra si dichiara a parte');
});
prova('dentro una scatola che ha cambiato misura per scelta il testo va a capo altrove: posizione e misura di ciò che contiene seguono, il colore no', () => {
  const prima = [scatola('p.didascalia', 700, 843, 660, 36), voce('span «della finestra»', 786, 844), voce('span «· scrittura accelerata»', 700, 860, {w: 300})];
  const adesso = [scatola('p.didascalia', 80, 720, 480, 38), voce('span «della finestra»', 182, 721, {colore: 'rgb(9, 9, 9)'}), voce('span «· scrittura accelerata»', 124, 740, {w: 294})];
  const d = confronta(prima, adesso, {ammesse: leggiAmmesse([{chi: 'p.didascalia', che: ['SPOSTATO', 'MISURA'], perche: 'sotto la colonna sinistra'}])});
  assert.deepEqual(righe(d.filter(x => !x.ammessa)), ['COLORE span «della finestra»']);
  assert.equal(d.filter(x => x.dentro === 'p.didascalia').length, 3);
});
prova('un testo diviso in due elementi con le stesse parole, nello stesso posto, è la stessa cosa; riunito, anche', () => {
  const intero = [testo('span «Tu · microfono «Kalliope»»', 'Tu · microfono «Kalliope»', 719, 271, 184, {h: 26})];
  const diviso = [testo('span «Tu»', 'Tu', 719, 271, 184, {h: 26}), testo('span «· microfono «Kalliope»»', '· microfono «Kalliope»', 745, 276, 147, {h: 16})];
  const note = [];
  assert.deepEqual(confronta(intero, diviso, {note}), []);
  assert.match(note[0], /ora in 2 elementi con le stesse parole \(span «Tu» · span «· microfono «Kalliope»»\)/);
  assert.deepEqual(confronta(diviso, intero), []);
});
prova('diviso e spostato, o diviso con una parte di un altro colore: la differenza è trovata; parole diverse restano mancante e in più', () => {
  const intero = [testo('span «Tu · microfono»', 'Tu · microfono', 719, 271, 184)];
  const spostato = [testo('span «Tu»', 'Tu', 719, 291, 40), testo('span «· microfono»', '· microfono', 760, 291, 143, {colore: 'rgb(200, 0, 0)'})];
  assert.deepEqual(righe(confronta(intero, spostato)), ['SPOSTATO span «Tu · microfono»', 'COLORE span «· microfono»']);
  const altro = [testo('span «Tu»', 'Tu', 719, 271, 40), testo('span «· altoparlante»', '· altoparlante', 760, 271, 143)];
  assert.deepEqual(righe(confronta(intero, altro)), ['MANCA span «Tu · microfono»', 'IN PIÙ span «Tu»', 'IN PIÙ span «· altoparlante»']);
});

if (!process.env.PLAYWRIGHT) { console.log(`${n} controprove del confronto con la scelta passate (PLAYWRIGHT non indicato: la prova nel browser è saltata)`); process.exit(0); }
const qui = dirname(fileURLToPath(import.meta.url)), root = mkdtempSync(join(tmpdir(), 'metodo-scelta-'));
try {
  const pagina = (cartella, stileBarra, extra = '') => { mkdirSync(join(root, cartella), {recursive: true}); writeFileSync(join(root, cartella, 'index.html'), `<!doctype html><html lang="it"><meta charset="utf-8"><style>
body{margin:0;background:#3a0a1c;color:#fff;font:16px/1.4 sans-serif} header{display:flex;justify-content:flex-end;gap:32px;padding:24px 80px;${stileBarra}}
a{color:#fff} h1{margin:80px;font-size:56px} .onde{width:60px;height:60px;margin:0 80px;background:#f47;animation:va 1s linear infinite alternate} @keyframes va{to{transform:translateX(200px)}}
</style><body><header><a href="#">Ascolta</a><a href="#">Stato e limiti</a><a href="#">Installa</a><a href="#">In riunione</a><a href="#">Aiuto</a></header>
<h1>In riunione, alla pari.</h1><div class="onde"></div>${extra}</body></html>`); };
  pagina('scelta', ''); pagina('uguale', ''); pagina('buco', 'padding-right:315px'); pagina('nota', '', '<p style="margin:24px 80px">Una nota in più</p>');
  const etichetta = dentro => `<p style="margin:24px 80px"><span class="etichetta" style="display:inline-block;padding:4px 10px;border-radius:12px;background:#210510">${dentro}</span></p>`;
  pagina('intera', '', etichetta('Tu · microfono «Kalliope»')); pagina('divisa', '', etichetta('Tu<span> · microfono «Kalliope»</span>')); pagina('tinta', '', etichetta('Tu<span style="color:#f9a"> · microfono «Kalliope»</span>'));
  const lancia = (adesso, uscita, ...args) => spawnSync(process.execPath, [resolve(qui, 'confronta-scelta.mjs'), join(root, 'scelta'), join(root, adesso), join(root, uscita), '--misure', '1440x900', '--attesa', '300', ...args], {encoding: 'utf8', timeout: 240000, env: process.env});
  const u = lancia('uguale', 'u');
  prova('pagina uguale: passa, le foto ci sono, e ciò che si muove di continuo è elencato e non confrontato', () => {
    assert.equal(u.status, 0, u.stdout + u.stderr); assert.match(u.stdout, /CONFRONTO 1440×900: uguale su \d+ cose/); assert.match(u.stdout, /si muove, non confrontato: div\.onde/);
    for (const f of ['scelta-1440x900.png', 'adesso-1440x900.png', 'differenze-1440x900.png', 'confronto.json']) assert.ok(existsSync(join(root, 'u', f)), f);
  });
  const k = lancia('buco', 'k'), j = JSON.parse(readFileSync(join(root, 'k', 'confronto.json'), 'utf8'));
  prova('la barra spostata di 235 px per un pulsante che non c\'è: trovata, in una riga sola, e il confronto non regge', () => {
    assert.equal(k.status, 1, k.stdout + k.stderr); assert.match(k.stdout, /SPOSTATE 5 cose della stessa quantità, x -235 px: a «Ascolta»/);
    assert.equal(j.esiti[0].differenze.filter(x => x.che === 'SPOSTATO').length, 5); assert.ok(j.esiti[0].pixel_diversi_percento > 0);
  });
  const amm = join(root, 'ammesse.json'); writeFileSync(amm, JSON.stringify([{chi: 'Una nota in più', che: 'IN PIÙ', perche: 'nota aggiunta su richiesta'}]));
  const s = lancia('nota', 's'), a = lancia('nota', 'a', '--ammesse', amm);
  prova('una cosa in più è una differenza; dichiarata fra le ammesse resta scritta e il confronto passa', () => {
    assert.equal(s.status, 1, s.stdout); assert.match(s.stdout, /IN PIÙ p «Una nota in più»/);
    assert.equal(a.status, 0, a.stdout + a.stderr); assert.match(a.stdout, /solo differenze ammesse/); assert.match(a.stdout, /ammessa IN PIÙ p «Una nota in più»: .* · perché: nota aggiunta su richiesta/);
  });
  const lanciaDa = (scelta, adesso, uscita, ...args) => spawnSync(process.execPath, [resolve(qui, 'confronta-scelta.mjs'), join(root, scelta), join(root, adesso), join(root, uscita), '--misure', '1440x900', '--attesa', '300', ...args], {encoding: 'utf8', timeout: 240000, env: process.env});
  const dv = lanciaDa('intera', 'divisa', 'dv'), tn = lanciaDa('intera', 'tinta', 'tn');
  prova('un\'etichetta divisa in due elementi con lo stesso aspetto è uguale, e resta scritto che è stata confrontata intera; con una parte di un altro colore no', () => {
    assert.equal(dv.status, 0, dv.stdout + dv.stderr); assert.match(dv.stdout, /CONFRONTO 1440×900: uguale/); assert.match(dv.stdout, /stessa cosa: span «Tu · microfono «Kalliope»»: ora in 2 elementi/);
    assert.equal(tn.status, 1, tn.stdout + tn.stderr); assert.match(tn.stdout, /COLORE span «· microfono «Kalliope»»/);
  });
  const vecchia = join(root, 'vecchia.json'); writeFileSync(vecchia, JSON.stringify([{chi: 'Una nota in più', perche: 'senza dire quale differenza'}]));
  const inutile = join(root, 'inutile.json'); writeFileSync(inutile, JSON.stringify([{chi: 'Una nota in più', che: ['IN PIÙ', 'COLORE'], perche: 'nota aggiunta su richiesta'}, {chi: 'Aiuto', che: 'SPOSTATO', perche: 'non più vera'}]));
  const v = lancia('nota', 'v', '--ammesse', vecchia), nu = lancia('nota', 'nu', '--ammesse', inutile);
  prova('una dichiarazione senza «che» ferma lo strumento; una che non serve più è segnalata e scritta nel risultato', () => {
    assert.equal(v.status, 2, v.stdout); assert.match(v.stderr, /--ammesse: voce 1 \(«Una nota in più»\): «che» dice quale differenza/);
    assert.equal(nu.status, 0, nu.stdout + nu.stderr); assert.match(nu.stdout, /DICHIARAZIONE NON USATA «Una nota in più» \(COLORE\)/); assert.match(nu.stdout, /DICHIARAZIONE NON USATA «Aiuto» \(SPOSTATO\)/);
    assert.deepEqual(JSON.parse(readFileSync(join(root, 'nu', 'confronto.json'), 'utf8')).dichiarazioni_non_usate, [{chi: 'Una nota in più', che: ['COLORE']}, {chi: 'Aiuto', che: ['SPOSTATO']}]);
  });
  const e = spawnSync(process.execPath, [resolve(qui, 'confronta-scelta.mjs'), join(root, 'scelta'), join(root, 'non-esiste'), join(root, 'e')], {encoding: 'utf8', timeout: 60000, env: process.env});
  prova('una cartella che non esiste è rifiutata', () => { assert.equal(e.status, 2); assert.match(e.stderr, /Non è un indirizzo né una cartella/); });
  console.log(`${n} controprove del confronto con la scelta passate`);
} finally { rmSync(root, {recursive: true, force: true}); }
