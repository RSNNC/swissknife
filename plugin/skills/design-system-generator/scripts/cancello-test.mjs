// Controprove di cancello.mjs: la pagina mostrata al proprietario si compone da una descrizione, con il fotogramma
// fermo di ogni video e il riassunto del giudice leggibile; ciò che manca si dice; la cartella si serve con le
// risposte parziali che i video chiedono. Non serve un browser. Uso: node scripts/cancello-test.mjs
import assert from 'node:assert/strict';
import {spawn, spawnSync} from 'node:child_process';
import {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {componi, testo} from './cancello.mjs';
import {uscitaAudio} from './lib/comune.mjs';

let n = 0;
const prova = async (nome, fatto) => { await fatto(); n++; console.log(`ok  ${nome}`); };
const qui = dirname(fileURLToPath(import.meta.url)), root = mkdtempSync(join(tmpdir(), 'metodo-cancello-'));
const scrivi = (f, dati = 'x') => { mkdirSync(dirname(join(root, f)), {recursive: true}); writeFileSync(join(root, f), dati); };
try {
  await prova('riassunto: le righe mandate a capo restano nella stessa voce o nello stesso paragrafo', () => {
    const h = testo('# Titolo\n\n**In breve:** una frase lunga che nel file\nva a capo.\n\n**Problemi**\n- Su schermi larghi la barra mostra «Menu». Propongo le voci da dove stanno su\n  una riga, `Menu` sotto.\n- Secondo problema.\n\nFine.');
    assert.match(h, /<h4>Titolo<\/h4>/); assert.match(h, /<p><strong>In breve:<\/strong> una frase lunga che nel file va a capo\.<\/p>/);
    assert.match(h, /<ul>\n<li>Su schermi larghi la barra mostra «Menu»\. Propongo le voci da dove stanno su una riga, <code>Menu<\/code> sotto\.<\/li>\n<li>Secondo problema\.<\/li>\n<\/ul>\n<p>Fine\.<\/p>/);
    assert.equal((h.match(/<li>/g) || []).length, 2);
  });
  await prova('riassunto: il testo non diventa codice della pagina', () => assert.match(testo('Un <script>alert(1)</script> & altro'), /&lt;script&gt;alert\(1\)&lt;\/script&gt; &amp; altro/));

  for (const d of [1, 2]) {
    scrivi(`direzione-${d}/sito/index.html`, '<!doctype html><title>viva</title>');
    scrivi(`direzione-${d}/catalogo/index.html`, '<!doctype html><title>catalogo</title>');
    scrivi(`direzione-${d}/sito/token.css`, `:root {\n  --fondo: #0a2540;\n  --accento: oklch(0.62 0.2 285); /* scelta: il viola dell'icona del progetto */\n  --carta: #f4f1ea;\n  --font-testo: "Inter", sans-serif;\n  --durata: 320ms;\n}`);
    scrivi(`direzione-${d}/sequenze/arrivo-1440x900.webm`, 'v'.repeat(5000)); scrivi(`direzione-${d}/sequenze/arrivo-390x844.webm`, 'v'.repeat(3000));
    for (const f of ['01', '02', '03']) { scrivi(`direzione-${d}/sequenze/fotogrammi/arrivo-1440x900-f${f}.jpg`); scrivi(`direzione-${d}/sequenze/fotogrammi/arrivo-390x844-f${f}.jpg`); }
  }
  scrivi('direzione-2/sequenze/ascolto-1440x900.webm');   // registrato senza fotogrammi
  scrivi('giudizio/riassunto.md', '# Riassunto\n\n**Problemi**\n- La barra lascia un buco\n  di 235 px.\n\n**Punti forti**\n- Il prodotto si vede al lavoro.');
  const descrizione = {titolo: 'Prova: due direzioni', premessa: 'Sono direzioni, non pagine finite.', uscita: 'cancello/index.html', giudizio: 'giudizio/riassunto.md',
    voci: [
      {nome: 'Direzione 1 · La voce prende corpo', idea: 'Una frase scritta diventa voce.', viva: 'direzione-1/sito/index.html',
        video: [{file: 'direzione-1/sequenze/arrivo-1440x900.webm', didascalia: 'Arrivo al computer'}, {file: 'direzione-1/sequenze/arrivo-390x844.webm', didascalia: 'Arrivo al telefono', fermo: 1}],
        sistema: {catalogo: 'direzione-1/catalogo/index.html', token: 'direzione-1/sito/token.css'}},
      {nome: 'Direzione 2 · Alla pari', idea: 'La pagina è una riunione.', viva: 'direzione-2/sito/index.html',
        video: [{file: 'direzione-2/sequenze/arrivo-1440x900.webm', fermo: 'direzione-2/sequenze/fotogrammi/arrivo-1440x900-f02.jpg'}, {file: 'direzione-2/sequenze/ascolto-1440x900.webm'}],
        sistema: {catalogo: 'direzione-2/catalogo/index.html', token: 'direzione-2/sito/token.css'}},
    ]};
  const {html, avvisi} = componi(descrizione, root);
  await prova('pagina: per ogni voce l\'idea, la pagina viva e i video, con i percorsi relativi alla pagina scritta', () => {
    assert.match(html, /<h2>Direzione 1 · La voce prende corpo<\/h2>\n<p class="idea">Una frase scritta diventa voce\.<\/p>/);
    assert.match(html, /<a class="viva" href="\.\.\/direzione-2\/sito\/index\.html">Apri la pagina viva<\/a>/);
    assert.match(html, /<figcaption>Arrivo al computer<\/figcaption><video src="\.\.\/direzione-1\/sequenze\/arrivo-1440x900\.webm"/);
  });
  await prova('fotogramma fermo: senza indicazione l\'ultimo della registrazione; un numero o un file scelgono; il telefono sta nella colonna stretta', () => {
    assert.match(html, /arrivo-1440x900\.webm" poster="\.\.\/direzione-1\/sequenze\/fotogrammi\/arrivo-1440x900-f03\.jpg"/);
    assert.match(html, /<figure class="tel">[^\n]*arrivo-390x844\.webm" poster="\.\.\/direzione-1\/sequenze\/fotogrammi\/arrivo-390x844-f01\.jpg"/);
    assert.match(html, /direzione-2\/sequenze\/arrivo-1440x900\.webm" poster="\.\.\/direzione-2\/sequenze\/fotogrammi\/arrivo-1440x900-f02\.jpg"/);
  });
  await prova('ciò che manca si dice: un video senza fotogramma fermo è un avviso, il giudizio sta in fondo con i problemi per primi', () => {
    assert.equal(avvisi.length, 1); assert.match(avvisi[0], /ascolto-1440x900\.webm: nessun fotogramma fermo/);
    assert.match(html, /ascolto-1440x900\.webm" controls loop muted playsinline preload="metadata"/);
    assert.ok(html.indexOf('id="giudizio"') > html.indexOf('id="v2"')); assert.match(html, /<li>La barra lascia un buco di 235 px\.<\/li>/);
    assert.ok(html.indexOf('Problemi') < html.indexOf('Punti forti'));
  });
  await prova('senza giudizio, senza idea o con una tabella nel riassunto: avvisi, non silenzio', () => {
    scrivi('giudizio/tabella.md', '| a | b |\n|---|---|\n| 1 | 2 |');
    const a = componi({...descrizione, giudizio: undefined, voci: [{nome: 'Sola', viva: 'direzione-1/sito/index.html', video: [], senza_sistema: 'prova'}]}, root).avvisi.join('\n');
    assert.match(a, /manca il riassunto del giudizio/); assert.match(a, /Sola: manca l'idea/); assert.match(a, /Sola: nessun video/);
    assert.match(componi({...descrizione, giudizio: 'giudizio/tabella.md'}, root).avvisi.join('\n'), /contiene una tabella/);
  });
  await prova('una pagina intera: una voce sola con i video in gruppi, ognuno con il suo titolo', () => {
    const h = componi({...descrizione, voci: [{nome: 'La home intera', idea: 'i', viva: 'direzione-1/sito/index.html', gruppi: [
      {titolo: 'Scorrendo', video: [{file: 'direzione-1/sequenze/arrivo-1440x900.webm'}]}, {titolo: 'L\'arrivo', nota: 'Senza toccare nulla.', video: [{file: 'direzione-1/sequenze/arrivo-390x844.webm'}]}], sistema: descrizione.voci[0].sistema}]}, root);
    assert.equal(h.avvisi.length, 0, h.avvisi.join('\n'));
    assert.match(h.html, /<h3>Scorrendo<\/h3>\n<div class="video"><figure class="pc">/); assert.match(h.html, /<h3>L'arrivo<\/h3><p class="nota">Senza toccare nulla\.<\/p>\n<div class="video"><figure class="tel">/);
  });
  await prova('un file dichiarato che non c\'è, o fuori dalla cartella, ferma tutto con il suo percorso', () => {
    assert.throws(() => componi({...descrizione, voci: [{nome: 'X', idea: 'i', viva: 'non-esiste/index.html', video: [], senza_sistema: 'prova'}]}, root), /manca il file non-esiste\/index\.html/);
    assert.throws(() => componi({...descrizione, giudizio: '../fuori.md'}, root), /fuori dalla cartella servita/);
  });

  await prova('il design system sta con la proposta: catalogo da aprire, colori, caratteri e tempi dei token', () => {
    assert.match(html, /<h3>Il design system<\/h3>\n<p><a class="viva" href="\.\.\/direzione-1\/catalogo\/index\.html">Apri il catalogo<\/a>/);
    assert.match(html, /<span class="campione"><i style="background:#0a2540"><\/i>--fondo<small>#0a2540<\/small><\/span>/);
    assert.match(html, /Caratteri: Inter/); assert.match(html, /Tempi del movimento: 320ms/);
  });
  await prova('senza design system la pagina non si compone, salvo un motivo dichiarato', () => {
    const {sistema: _, ...senza} = descrizione.voci[0];
    assert.throws(() => componi({...descrizione, voci: [senza]}, root), /manca «sistema»/);
    assert.throws(() => componi({...descrizione, voci: [{...senza, sistema: {catalogo: 'direzione-1/catalogo/index.html'}}]}, root), /vuole «catalogo».*e «token»/);
    assert.match(componi({...descrizione, voci: [{...senza, senza_sistema: 'tre varianti del logo'}]}, root).html, /Senza design system: tre varianti del logo/);
  });
  await prova('con la base estetica la pagina dice da dove vengono i valori, le scelte e ciò che non ha fonte', () => {
    scrivi('base.json', JSON.stringify({colori: [{valore: '#0b2541', riferimenti: {R01: 0.7}}], caratteri: [{famiglia: 'Inter', generica: 'sans-serif', riferimenti: {R02: 1}}]}));
    const r = componi({...descrizione, base: 'base.json', voci: [descrizione.voci[0]]}, root);
    assert.match(r.html, /2 dai siti studiati, 0 dalla tua visione, 1 scelta dichiarata, 1 senza fonte/);
    assert.match(r.html, /Scelta: --accento oklch\(0\.62 0\.2 285\): il viola dell'icona del progetto/);
    assert.match(r.html, /Senza fonte: --carta #f4f1ea/); assert.match(r.html, /--carta \(fondo chiaro caldo, crema o carta\)/);
    assert.ok(r.avvisi.some(a => /1 valori del sistema senza fonte/.test(a)));
  });

  scrivi('cancello.json', JSON.stringify(descrizione));
  const s = spawnSync(process.execPath, [resolve(qui, 'cancello.mjs'), join(root, 'cancello.json')], {encoding: 'utf8', timeout: 60000});
  await prova('lo strumento scrive la pagina, dice quante voci e riporta gli avvisi', () => {
    assert.equal(s.status, 0, s.stdout + s.stderr); assert.match(s.stdout, /CANCELLO scritto: .*cancello\/index\.html · 2 voci · giudizio sì/); assert.match(s.stdout, /DA GUARDARE .*nessun fotogramma fermo/);
    assert.match(readFileSync(join(root, 'cancello/index.html'), 'utf8'), /<title>Prova: due direzioni<\/title>/);
  });
  const figlio = spawn(process.execPath, [resolve(qui, 'cancello.mjs'), join(root, 'cancello.json'), '--servi'], {stdio: ['ignore', 'pipe', 'pipe']});
  try {
    const indirizzo = await new Promise((ok, no) => { let t = ''; figlio.stdout.on('data', d => { t += d; const m = /CANCELLO servito: (\S+)/.exec(t); if (m) ok(m[1]); }); figlio.on('exit', () => no(new Error('finito senza servire: ' + t))); setTimeout(() => no(new Error('non parte: ' + t)), 20000); });
    await prova('servito: la pagina si apre, il video risponde a pezzi, niente esce dalla cartella, niente resta in copia nel browser', async () => {
      const pagina = await fetch(indirizzo); assert.equal(pagina.status, 200); assert.equal(pagina.headers.get('cache-control'), 'no-store'); assert.match(await pagina.text(), /Prova: due direzioni/);
      const base = new URL(indirizzo).origin, pezzo = await fetch(`${base}/direzione-1/sequenze/arrivo-1440x900.webm`, {headers: {range: 'bytes=100-199'}});
      assert.equal(pezzo.status, 206); assert.equal(pezzo.headers.get('content-range'), 'bytes 100-199/5000'); assert.equal((await pezzo.arrayBuffer()).byteLength, 100);
      // «..» scritti in chiaro li toglie già chi legge l'indirizzo; con le barre codificate arrivano fino al server, che li ferma
      assert.equal((await fetch(`${base}/..%2f..%2fetc%2fpasswd`)).status, 403); assert.equal((await fetch(`${base}/non-esiste`)).status, 404);
    });
  } finally { figlio.kill(); }
  const su = spawnSync(process.execPath, [resolve(qui, 'cancello.mjs'), join(root, 'cancello.json'), '--su', 'http://127.0.0.1:8781/'], {encoding: 'utf8', timeout: 60000});
  const su2 = spawnSync(process.execPath, [resolve(qui, 'cancello.mjs'), join(root, 'cancello.json'), '--su', 'http://127.0.0.1:8781', '--servi'], {encoding: 'utf8', timeout: 60000});
  await prova('cartella già servita: dà l\'indirizzo della pagina senza avviare un altro server, e non va insieme a --servi', () => {
    assert.equal(su.status, 0, su.stdout + su.stderr); assert.match(su.stdout, /CANCELLO già servito: http:\/\/127\.0\.0\.1:8781\/cancello\/index\.html\n/);
    assert.equal(su2.status, 2); assert.match(su2.stderr, /--su vuole un indirizzo http e non va insieme a --servi/);
  });
  const e = spawnSync(process.execPath, [resolve(qui, 'cancello.mjs'), join(root, 'non-esiste.json')], {encoding: 'utf8', timeout: 60000});
  await prova('una descrizione che non c\'è è rifiutata', () => { assert.equal(e.status, 2); assert.match(e.stderr, /cancello: /); });
  await prova('la finestra muta è detta prima: senza scheda audio né server audio non c\'è uscita; con uno dei due sì; fuori da Linux non si sa e non si avvisa', () => {
    const niente = () => false, solo = quale => f => f === quale;
    assert.equal(uscitaAudio({env: {}, esiste: niente, piattaforma: 'linux'}), false);
    assert.equal(uscitaAudio({env: {XDG_RUNTIME_DIR: '/tmp/xdg'}, esiste: niente, piattaforma: 'linux'}), false);
    assert.equal(uscitaAudio({env: {}, esiste: solo('/dev/snd'), piattaforma: 'linux'}), true);
    assert.equal(uscitaAudio({env: {XDG_RUNTIME_DIR: '/run/user/1000'}, esiste: solo('/run/user/1000/pulse/native'), piattaforma: 'linux'}), true);
    assert.equal(uscitaAudio({env: {XDG_RUNTIME_DIR: '/run/user/1000'}, esiste: solo('/run/user/1000/pipewire-0'), piattaforma: 'linux'}), true);
    assert.equal(uscitaAudio({env: {PULSE_SERVER: 'tcp:127.0.0.1:4713'}, esiste: niente, piattaforma: 'linux'}), true);
    assert.equal(uscitaAudio({env: {}, esiste: niente, piattaforma: 'darwin'}), true);
  });
  console.log(`${n} controprove del cancello passate`);
} finally { rmSync(root, {recursive: true, force: true}); }
