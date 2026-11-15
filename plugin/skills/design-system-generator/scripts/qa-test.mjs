// Controprove dei controlli visivi nel browser: STRETTO, COMPOSIZIONE e COPERTO (esame-impaginazione.mjs) e il contrasto reso
// (contrasto-qa.mjs),
// nei tre motori che si avviano. Ogni controllo deve trovare il difetto messo apposta e tacere sulla pagina pulita.
// Uso: PLAYWRIGHT=/percorso/node_modules/playwright/index.mjs node scripts/qa-test.mjs [chromium,firefox,webkit]
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

if (!process.env.PLAYWRIGHT) { console.log('PLAYWRIGHT non indicato: prove nel browser saltate'); process.exit(0); }
const qui = dirname(fileURLToPath(import.meta.url)), root = mkdtempSync(join(tmpdir(), 'metodo-qa-'));
const motori = (process.argv[2] || 'chromium,firefox,webkit').split(',');
let n = 0;
const prova = (nome, fatto) => { fatto(); n++; console.log(`ok  ${nome}`); };
const pagina = (nome, testa, corpo) => writeFileSync(join(root, nome), `<!doctype html><html lang="it"><meta charset="utf-8">${testa}<body style="font:16px/1.5 sans-serif;margin:24px">${corpo}</body></html>`);
const lancia = (strumento, pagine, args, extra = {}) => {
  writeFileSync(join(root, 'config.mjs'), `export default ${JSON.stringify({base: pathToFileURL(root + '/').href, pagine, attesa: 50, cartella: join(root, 'qa'), ...extra})}`);
  return spawnSync(process.execPath, [resolve(qui, strumento), ...args], {encoding: 'utf8', cwd: root, timeout: 240000, env: {...process.env, METODO_CONFIG: join(root, 'config.mjs')}});
};
try {
  // ---------- STRETTO ----------
  const menu = w => `<main><p>Un paragrafo di larghezza normale che va a capo come deve, senza problemi di nessun genere.</p><div role="menu" style="width:${w}px;border:1px solid #333;padding:4px;overflow-wrap:anywhere"><a href="#">Elimina conversazione</a><br><a href="#">Rinomina</a></div></main>`;
  pagina('stretto-si.html', '', menu(60)); pagina('stretto-no.html', '', menu(240));
  pagina('stretto-parola.html', '', '<main><ul style="width:60px;padding:0;list-style:none"><li>Lun</li><li>Mar</li><li>Mer</li></ul></main>');
  // ---------- contrasto ----------
  const css = `body{background:#fff;color:#000}.medio{color:#767676}.grande{color:#767676;font-size:26px;margin:0}
.inserto{background:#f4f4f4;padding:8px}.ritorno{color:#0a5c2a}.foto{background:linear-gradient(90deg,#123 0px,#ddd 120px);padding:16px}.sopra-foto{color:#fff;margin:0}
.segnaposto::placeholder{color:#bbb}.spento{color:#ccc;background:#eee;border:0}.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
.riempito{background:linear-gradient(90deg,#eee,#ddd);-webkit-background-clip:text;background-clip:text;color:transparent;font-size:20px}
.velo{position:fixed;inset:0;background:#000;display:flex;align-items:center;justify-content:center}.velo p{color:#fff}
@media (prefers-color-scheme: dark){body{background:#111;color:#eee}.inserto{background:#13261a}.ritorno{color:#1a3322}.medio,.grande{color:#9a9a9a}}`;
  writeFileSync(join(root, 'stile.css'), css);
  const testa = `<meta http-equiv="Content-Security-Policy" content="style-src 'self'"><link rel="stylesheet" href="stile.css">`;
  pagina('contrasto.html', testa, `<main><h1>Titolo leggibile</h1><p>Un paragrafo nero su bianco.</p><p class="medio">Testo grigio a quattro e mezzo a uno.</p>
<p class="grande">Testo grande a quattro e mezzo</p><div class="inserto"><p class="ritorno">Ritorno riuscito</p></div>
<div class="foto"><p class="sopra-foto">Bianco sopra un gradiente che diventa chiaro subito</p></div>
<label>Nome <input placeholder="Scrivi il tuo nome qui" class="segnaposto"></label><button disabled class="spento">Non disponibile</button>
<span class="sr-only">Testo solo per i lettori</span><p class="riempito">Riempito con un gradiente chiaro</p></main>`);
  pagina('coperto.html', testa, '<main><p class="medio">Testo grigio coperto dal velo</p></main><div class="velo"><p>Finestra aperta</p></div>');
  pagina('soglia.html', '', '<main style="background:#fff"><p style="color:rgb(158,12,158)">Quasi sette a uno ma non abbastanza</p></main>'); // 6,9997:1
  pagina('pulito.html', testa, '<main><h1>Titolo</h1><p>Testo nero su bianco.</p><p class="grande">Grande grigio a quattro e mezzo</p></main>');

  for (const m of motori) {
    const avvio = spawnSync(process.execPath, ['--input-type=module', '-e', `import {avvia} from '${pathToFileURL(resolve(qui, 'lib/comune.mjs')).href}'; const b = await avvia('${m}'); await b.close();`], {encoding: 'utf8', timeout: 60000, env: process.env});
    if (avvio.status !== 0) { console.log(`${m}: non si avvia, saltato (${(avvio.stderr || '').split('\n')[0]})`); continue; }
    const e = lancia('esame-impaginazione.mjs', [{nome: 'si', url: 'stretto-si.html'}, {nome: 'no', url: 'stretto-no.html'}, {nome: 'parola', url: 'stretto-parola.html'}], [m, 'normale', '', '1440x900']);
    prova(`${m}: STRETTO trova il menu da 60 px e tace sul menu largo e sulle parole singole`, () => {
      assert.match(e.stdout, /si · 1440×900 · testo 100%:[\s\S]*STRETTO div «Elimina conversazioneRinomina» largo 60px/);
      assert.match(e.stdout, /no · 1440×900 · testo 100%: pulito/); assert.match(e.stdout, /parola · 1440×900 · testo 100%: pulito/);
    });
    const k = lancia('esame-impaginazione.mjs', [{nome: 'si', url: 'stretto-si.html'}], [m, 'normale', '', '1440x900'], {strettoCaratteri: 5});
    prova(`${m}: STRETTO segue la soglia del progetto`, () => assert.doesNotMatch(k.stdout, /STRETTO/));
    pagina('colonna.html', '', '<main style="max-width:450px;margin:0 auto"><h1>Titolo</h1><p>Testo</p><div style="height:900px"></div><a class="azione" href="#">Comincia</a></main>');
    const comp = [{daLarghezza: 1024, contenuto: 'main', larghezzaMinima: 900, primaAzione: 'main .azione', entro: 700}];
    const k1 = lancia('esame-impaginazione.mjs', [{nome: 'colonna', url: 'colonna.html'}], [m, 'normale', '', '1440x900,390x844'], {composizione: comp});
    const k0 = lancia('esame-impaginazione.mjs', [{nome: 'colonna', url: 'colonna.html'}], [m, 'normale', '', '1440x900']);
    prova(`${m}: COMPOSIZIONE solo con le decisioni del progetto e solo dalla larghezza dichiarata`, () => {
      assert.match(k1.stdout, /colonna · 1440×900[^\n]*\n(?:  .*\n)*?  COMPOSIZIONE main largo 450px su 1440/); assert.match(k1.stdout, /COMPOSIZIONE main \.azione comincia a \d+px/);
      assert.match(k1.stdout, /colonna · 390×844 · testo 100%: pulito/); assert.doesNotMatch(k0.stdout, /COMPOSIZIONE/);
    });
    // ---------- COPERTO ----------
    const nota = extra => `<main style="position:relative"><p style="width:300px;margin:0">Le frasi che dici restano qui, per ripeterle quando serve di nuovo in riunione.</p>${extra}<div style="height:1400px"></div></main>`;
    pagina('coperto-si.html', '', nota('<div class="finestra" style="position:relative;width:260px;height:120px;background:#333;margin:-30px 0 0 120px"></div>'));
    pagina('coperto-no.html', '', nota('<div class="finestra" style="position:relative;width:260px;height:120px;background:#333;margin:8px 0 0 120px"></div>' +
      '<div class="velo-vuoto" style="position:absolute;inset:0"></div><div class="velo-leggero" style="position:absolute;inset:0;background:rgba(0,0,0,.3)"></div>' +
      '<div class="barra-fissa" style="position:fixed;left:0;right:0;top:300px;height:300px;background:#222"></div>'));
    const cp = lancia('esame-impaginazione.mjs', [{nome: 'si', url: 'coperto-si.html'}, {nome: 'no', url: 'coperto-no.html'}], [m, 'normale', '', '1440x900']);
    prova(`${m}: COPERTO trova la nota sotto la finestra tirata su e tace su veli trasparenti, veli leggeri e barre fisse`, () => {
      assert.match(cp.stdout, /si · 1440×900 · testo 100%:[\s\S]*COPERTO p «Le frasi che dici restano qui, p» sotto div\.finestra/, cp.stdout + cp.stderr);
      assert.match(cp.stdout, /no · 1440×900 · testo 100%: pulito/, cp.stdout);
    });
    // ---------- ESCE: la scheda dipinta con una sfumatura ----------
    const riquadri = largo => `<main><div class="chiamata" style="display:flex;gap:8px;width:330px;padding:6px;background:#210510"><div class="riquadro" style="position:relative;width:152px;height:90px;background-image:linear-gradient(160deg,#3a0816,#5a1028)"><span class="nome" style="position:absolute;left:6px;top:6px;width:${largo}px;white-space:nowrap;background:rgba(20,2,8,.52);color:#fff;font-size:12px">Tu · microfono</span></div><div class="riquadro" style="position:relative;width:152px;height:90px;background-image:linear-gradient(160deg,#5a1028,#7a1838)"><span class="nome" style="position:absolute;left:6px;top:6px;background:rgba(20,2,8,.52);color:#fff;font-size:12px">Paola</span></div></div></main>`;
    pagina('esce-si.html', '', riquadri(153)); pagina('esce-no.html', '', riquadri(120));
    const es = lancia('esame-impaginazione.mjs', [{nome: 'si', url: 'esce-si.html'}, {nome: 'no', url: 'esce-no.html'}], [m, 'normale', '', '1440x900']);
    prova(`${m}: ESCE vede l'etichetta che esce da un riquadro dipinto con una sfumatura (senza colore di fondo) e tace se ci sta`, () => {
      assert.match(es.stdout, /si · 1440×900 · testo 100%: \n  ESCE span\.nome «Tu · microfono» da div\.riquadro/, es.stdout + es.stderr);
      assert.match(es.stdout, /no · 1440×900 · testo 100%: pulito/, es.stdout);
    });
    // ---------- IN VISTA: ciò che un gesto apre ----------
    const scheda = (stile, extra = '') => `<main><h1>Ascolta</h1><button id="apri" onclick="document.getElementById('scheda').hidden = false">Ascolta Giulia</button><div style="height:${'ALTO'}px"></div>` +
      `<div id="scheda" hidden style="${stile}"><p style="margin:0">Giulia · Marco · Chiudi</p></div>${extra}<div style="height:900px"></div></main>`;
    pagina('vista-sotto.html', '', scheda('width:300px;height:120px;background:#ddd').replace('ALTO', '400'));
    pagina('vista-dentro.html', '', scheda('width:300px;height:120px;background:#ddd').replace('ALTO', '40'));
    pagina('vista-barra.html', '', scheda('width:300px;height:120px;background:#ddd', '<div class="barra" style="position:fixed;left:0;right:0;top:0;height:200px;background:#222"></div>').replace('ALTO', '40'));
    pagina('vista-lato.html', '', scheda('width:1300px;height:120px;background:#ddd;position:absolute;left:0').replace('ALTO', '40'));
    const apri = `async p => { await p.click('#apri', {force: true}); await p.waitForTimeout(100); }`;
    const stati = [['sotto', apri], ['dentro', apri], ['barra', `async p => { await p.evaluate(() => { document.getElementById('scheda').hidden = false; }); }`], ['lato', apri], ['chiusa', `async p => {}`], ['assente', `async p => false`]]
      .map(([nome, dopo]) => `{nome: '${nome}', url: 'vista-${nome === 'chiusa' || nome === 'assente' ? 'dentro' : nome}.html', dopo: ${dopo}, inVista: '#scheda'}`).join(', ');
    const conStati = (strumento, args) => { writeFileSync(join(root, 'config.mjs'), `export default {base: ${JSON.stringify(pathToFileURL(root + '/').href)}, pagine: [${stati}, {nome: 'riposo', url: 'vista-sotto.html'}], attesa: 50, cartella: ${JSON.stringify(join(root, 'qa'))}}`);
      return spawnSync(process.execPath, [resolve(qui, strumento), ...args], {encoding: 'utf8', cwd: root, timeout: 240000, env: {...process.env, METODO_CONFIG: join(root, 'config.mjs')}}); };
    const vs = conStati('esame-impaginazione.mjs', [m, 'normale', '', '1024x600']);
    prova(`${m}: ciò che un gesto apre sotto il bordo, fuori di lato o sotto una barra è trovato; nello schermo passa; a riposo non si guarda`, () => {
      assert.match(vs.stdout, /sotto · 1024×600 · testo 100%: \n  FUORI VISTA div#scheda: \d+ px sotto \(schermo 1024×600\)/, vs.stdout + vs.stderr);
      assert.match(vs.stdout, /dentro · 1024×600 · testo 100%: pulito/, vs.stdout);
      assert.match(vs.stdout, /barra · 1024×600 · testo 100%: \n  COPERTO DOPO IL GESTO div#scheda: sopra c'è div\.barra/, vs.stdout);
      assert.match(vs.stdout, /lato · 1024×600 · testo 100%: \n(?:  .*\n)*?  FUORI VISTA div#scheda: \d+ px a destra/, vs.stdout);
      assert.match(vs.stdout, /chiusa · 1024×600 · testo 100%: \n  NON APERTO #scheda/, vs.stdout);
      assert.match(vs.stdout, /assente · 1024×600 · testo 100%: lo stato non c'è a questa misura/, vs.stdout);
      assert.match(vs.stdout, /riposo · 1024×600 · testo 100%: pulito/, vs.stdout);
      assert.match(vs.stdout, /FUORI VISTA: 2/); assert.equal(vs.status, 1);
    });
    const vd = conStati('dispositivi-qa.mjs', [m, 'sotto', 'girato']);
    prova(`${m}: anche sui dispositivi lo stato aperto è guardato dove il gesto lo lascia`, () => assert.match(vd.stdout, /NO  sotto · [^\n]*\n  FUORI VISTA div#scheda/, vd.stdout + vd.stderr));
    const leggi = () => JSON.parse(readFileSync(join(root, 'qa', 'contrasto', m, 'risultati.json'), 'utf8'));
    const c0 = lancia('contrasto-qa.mjs', [{nome: 'contrasto', url: 'contrasto.html'}], [m, '', '1024x768']);
    const r0 = leggi();
    prova(`${m}: senza un minimo dichiarato lo strumento misura e non giudica: nessun testo «sotto», i più bassi riportati`, () => {
      assert.equal(c0.status, 0, c0.stdout + c0.stderr); assert.equal(r0.minimi, null);
      assert.match(c0.stdout, /non dichiara un minimo di contrasto/); assert.match(c0.stdout, /PIÙ BASSO/); assert.doesNotMatch(c0.stdout, /CONTRASTO BASSO/);
      for (const x of r0.casi) assert.equal(x.sotto.length, 0, JSON.stringify(x.sotto));
      const scuro = r0.casi.find(x => x.tema === 'dark').piuBassi;
      assert.ok(scuro.some(x => x.nome.includes('ritorno') && Math.abs(x.rapporto - 1.17) < 0.05), JSON.stringify(scuro.map(x => [x.nome, x.rapporto])));
    });
    const c1 = lancia('contrasto-qa.mjs', [{nome: 'soglia', url: 'soglia.html'}], [m, '', '1024x768'], {contrasto: {normale: 6.5}});
    const r1 = leggi();
    const c2 = lancia('contrasto-qa.mjs', [{nome: 'soglia', url: 'soglia.html'}], [m, '', '1024x768'], {contrasto: {grande: 3}});
    prova(`${m}: «grande» senza valore usa il minimo di «normale»; un minimo senza «normale» è rifiutato`, () => {
      assert.equal(c1.status, 0, c1.stdout + c1.stderr); assert.deepEqual(r1.minimi, {normale: 6.5, grande: 6.5});
      assert.equal(c2.status, 2, c2.stdout + c2.stderr); assert.match(c2.stdout, /dichiara almeno «normale»/);
    });
    // da qui il progetto dichiara i suoi minimi: 7:1 il testo normale, 4,5:1 il testo grande
    const c = lancia('contrasto-qa.mjs', [{nome: 'contrasto', url: 'contrasto.html'}, {nome: 'coperto', url: 'coperto.html'}, {nome: 'pulito', url: 'pulito.html'}, {nome: 'soglia', url: 'soglia.html'}], [m, '', '1024x768'], {contrasto: {normale: 7, grande: 4.5}});
    const r = leggi();
    const caso = (pg, tema) => r.casi.find(x => x.pagina === pg && x.tema === tema);
    const valore = (pg, tema, cls) => caso(pg, tema).sotto.find(x => x.nome.includes(cls))?.rapporto;
    prova(`${m}: contrasto reso uguale al calcolo (4,54 chiaro, 6,71 scuro, 1,17 inserto scuro, 1,92 testo d'esempio)`, () => {
      assert.equal(c.status, 1, c.stdout + c.stderr);
      assert.ok(Math.abs(valore('contrasto', 'light', 'medio') - 4.54) < 0.05); assert.ok(Math.abs(valore('contrasto', 'dark', 'medio') - 6.71) < 0.05);
      assert.ok(Math.abs(valore('contrasto', 'dark', 'ritorno') - 1.17) < 0.05); assert.equal(valore('contrasto', 'light', 'ritorno'), undefined);
      assert.ok(Math.abs(valore('contrasto', 'light', 'segnaposto') - 1.92) < 0.05);
    });
    prova(`${m}: il testo grande usa il suo minimo; comandi disattivati e testo per i lettori non contano`, () => {
      for (const t of ['light', 'dark']) { const nomi = caso('contrasto', t).sotto.map(x => x.nome).join(' '); assert.doesNotMatch(nomi, /grande|spento|sr-only/); }
    });
    prova(`${m}: sopra un gradiente conta la parte peggiore, con il fondo vario dichiarato`, () => {
      const x = caso('contrasto', 'light').sotto.find(v => v.nome.includes('sopra-foto')); assert.ok(x, JSON.stringify(caso('contrasto', 'light').sotto.map(v => v.nome)));
      assert.ok(x.rapporto < 2 && x.fondoVario && x.mediano >= x.rapporto, JSON.stringify(x));
    });
    prova(`${m}: un riempimento a gradiente si stima dai pixel`, () => {
      const x = caso('contrasto', 'light').sotto.find(v => v.nome.includes('riempito')); assert.ok(x && x.stima && x.rapporto < 1.5, JSON.stringify(x));
    });
    prova(`${m}: un minimo dichiarato non si arrotonda: 6,9997:1 non raggiunge 7:1`, () => {
      const x = caso('soglia', 'light').sotto[0]; assert.ok(x && x.rapporto === 6.99 && x.esatto > 6.99 && x.esatto < 7, JSON.stringify(x));
    });
    prova(`${m}: il testo coperto da un altro strato non conta; la pagina pulita passa`, () => {
      assert.equal(caso('coperto', 'light').sotto.length, 0, JSON.stringify(caso('coperto', 'light')));
      assert.ok(caso('coperto', 'light').testi >= 1);
      for (const t of ['light', 'dark']) assert.equal(caso('pulito', t).sotto.length, 0, JSON.stringify(caso('pulito', t).sotto));
    });
  }
  console.log(`${n} controprove dei controlli visivi passate`);
} finally { rmSync(root, {recursive: true, force: true}); }
