// Controprove dei controlli visivi nel browser: STRETTO, COMPOSIZIONE, SPAZIO, COPERTO, ESCE, gli stati in vista e i limiti dichiarati
// (esame-impaginazione.mjs, dispositivi-qa.mjs, anche ripreso a metà) e il contrasto reso, anche su una pagina che cambia mentre si
// misura (contrasto-qa.mjs),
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
    // ---------- SPAZIO ----------
    // tre copie dello stesso elenco con il menu laterale: bloccata a metà schermo, stirata, e ben disposta su due colonne
    const righe = Array.from({length: 6}, (_, i) => `<tr><td>Cliente ${i}</td><td style="text-align:right">${i}00 €</td></tr>`).join('');
    const tabella = `<table style="width:100%;border-collapse:collapse">${righe}</table>`;
    const lato = '<style>.lato{width:240px;flex:none;height:100vh}@media (max-width:700px){.lato{display:none}}</style>';
    const guscio = (stile, corpo) => `<div style="display:flex;margin:-24px"><nav class="lato">Menu</nav><main style="flex:1;min-width:0"><div style="${stile}">${corpo}</div></main></div>`;
    const elenchi = Array.from({length: 4}, () => `<section>${tabella}</section>`).join('');
    pagina('spazio-bloccata.html', lato, guscio('max-width:900px;margin:0 auto', tabella)); pagina('spazio-stirata.html', lato, guscio('', tabella));
    pagina('spazio-buona.html', lato, guscio('display:grid;grid-template-columns:repeat(auto-fit,minmax(min(360px,100%),1fr));gap:24px', elenchi));
    // come un elenco vero: il menu laterale sta dentro main, con la barra larga in cima e un titolo per i lettori di schermo
    pagina('spazio-dentro.html', `${lato}<style>.vis{position:absolute;width:1px;height:1px;overflow:hidden;white-space:nowrap}@media (max-width:700px){.barra{display:none!important}}</style>`, `<main style="margin:-24px"><h2 class="vis">Navigazione del progetto</h2><div class="barra" style="display:flex;justify-content:space-between"><b>Progetto</b><b>Esci</b></div><div style="display:flex"><div class="lato"><nav>Menu</nav></div><div style="flex:1;min-width:0"><div style="max-width:900px;margin:0 auto">${tabella.repeat(4)}</div></div></div></main>`);
    const sz = lancia('esame-impaginazione.mjs', ['bloccata', 'stirata', 'buona'].map(x => ({nome: x, url: `spazio-${x}.html`})), [m, 'normale']);
    const dati = (nome, misura) => { const x = new RegExp(`${nome} · ${misura} · testo 100%: pulito\\n  SPAZIO contenuto \\d+px su (\\d+) \\((\\d+)%\\).*?(?:riga (\\d+)px|\\n)`).exec(sz.stdout); assert.ok(x, `${nome} ${misura}\n${sz.stdout}${sz.stderr}`); return {disponibile: +x[1], percento: +x[2], vuoto: +(x[3] || 0)}; };
    prova(`${m}: SPAZIO distingue la pagina bloccata, quella stirata e quella ben disposta a 2560 px, senza contarle come difetti`, () => {
      const [b, s, g] = ['bloccata', 'stirata', 'buona'].map(x => dati(x, '2560×1440'));
      for (const x of [b, s, g]) assert.equal(x.disponibile, 2320, 'il menu laterale non è spazio disponibile');
      assert.ok(b.percento < 45, JSON.stringify(b)); assert.ok(s.percento > 95 && s.vuoto > 1900, JSON.stringify(s));
      assert.ok(g.percento > 95 && g.vuoto < 700, JSON.stringify(g)); assert.equal(sz.status, 0, sz.stdout);
      assert.match(sz.stdout, /2560×1440: la pagina più stretta è bloccata \(\d+%\); la riga più vuota è in stirata/);
    });
    prova(`${m}: SPAZIO non conta il menu laterale dentro main, la barra in cima e i testi nascosti`, () => {
      const r = lancia('esame-impaginazione.mjs', [{nome: 'dentro', url: 'spazio-dentro.html'}], [m, 'normale', '', '2560x1440']);
      const x = /SPAZIO contenuto \d+px su (\d+) \((\d+)%\)/.exec(r.stdout); assert.ok(x, r.stdout + r.stderr); assert.equal(+x[1], 2320, x[0]); assert.ok(+x[2] < 45, x[0]);
    });
    prova(`${m}: SPAZIO c'è dai 1024 px in su; le misure larghe sono di serie solo al 100%`, () => {
      dati('buona', '1440×900'); dati('buona', '1920×1080'); assert.doesNotMatch(sz.stdout, /(360×760|820×1180) · testo 100%: pulito\n  SPAZIO/);
      const z = lancia('esame-impaginazione.mjs', [{nome: 'buona', url: 'spazio-buona.html'}], [m, 'zoom']); assert.match(z.stdout, /1440×900 · zoom 200%/); assert.doesNotMatch(z.stdout, /1920|2560|SPAZIO/);
    });
    // ---------- COPERTO ----------
    const nota = extra => `<main style="position:relative"><p style="width:300px;margin:0">Le frasi che dici restano qui, per ripeterle quando serve di nuovo in riunione.</p>${extra}<div style="height:1400px"></div></main>`;
    // la finestra parte dal bordo sinistro del testo: così copre l'ultima riga in ogni motore, qualunque carattere scelga (con il margine
    // a 120 px in Firefox e WebKit il testo andava su tre righe e l'ultima, corta, restava accanto alla finestra: niente era coperto)
    pagina('coperto-si.html', '', nota('<div class="finestra" style="position:relative;width:260px;height:120px;background:#333;margin:-30px 0 0 0"></div>'));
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
    const conStati = (strumento, args, extra = '') => { writeFileSync(join(root, 'config.mjs'), `export default {base: ${JSON.stringify(pathToFileURL(root + '/').href)}, pagine: [${stati}, {nome: 'riposo', url: 'vista-sotto.html'}], attesa: 50, cartella: ${JSON.stringify(join(root, 'qa'))}${extra}}`);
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
    // ---------- I limiti dichiarati ----------
    const limite = (pagina, misure, altro = `perche: 'deciso: a questa misura vince il comando'`) => `{pagina: '${pagina}', misure: '${misure}', che: 'FUORI VISTA', cosa: 'div#scheda', ${altro}}`;
    const vl = conStati('esame-impaginazione.mjs', [m, 'normale', '', '1024x600'], `, limiti: [${limite('sotto', '1024x600')}, ${limite('dentro', '*x600')}]`);
    prova(`${m}: un limite dichiarato sta a parte e non conta; quello non dichiarato resta un difetto; un limite che non serve è segnalato`, () => {
      assert.match(vl.stdout, /sotto · 1024×600 · testo 100%: pulito, con un limite dichiarato\n  LIMITE DICHIARATO FUORI VISTA div#scheda: \d+ px sotto \(schermo 1024×600\) · deciso: a questa misura vince il comando/, vl.stdout + vl.stderr);
      assert.match(vl.stdout, /lato · 1024×600 · testo 100%: \n(?:  .*\n)*?  FUORI VISTA div#scheda: \d+ px a destra/, vl.stdout);
      assert.match(vl.stdout, /FUORI VISTA: 1(?!\d)/, vl.stdout); assert.doesNotMatch(vl.stdout, /LIMITE DICHIARATO: /);
      assert.match(vl.stdout, /LIMITE NON USATO FUORI VISTA «div#scheda» \(dentro a \*x600\)/, vl.stdout);
      assert.match(vl.stdout, /cose da guardare; un limite dichiarato, elencato a parte e non contato/, vl.stdout); assert.equal(vl.status, 1);
    });
    const vl2 = conStati('esame-impaginazione.mjs', [m, 'normale', 'sotto', '1024x600'], `, limiti: [${limite('sotto', '1024x600')}]`);
    const vl3 = conStati('esame-impaginazione.mjs', [m, 'normale', 'sotto', '1024x600'], `, limiti: [${limite('sotto', '1024x600', `perche: ''`)}, {pagina: 'altrove', misure: '1024', che: 'ERRORE', cosa: 'x', perche: 'y'}]`);
    prova(`${m}: con il solo limite dichiarato l'esame finisce pulito; un limite senza motivo, con una pagina o un'etichetta che non esistono è rifiutato`, () => {
      assert.equal(vl2.status, 0, vl2.stdout + vl2.stderr); assert.match(vl2.stdout, /Tutto pulito; un limite dichiarato, elencato a parte e non contato/, vl2.stdout);
      assert.equal(vl3.status, 2, vl3.stdout + vl3.stderr); assert.match(vl3.stdout, /manca «perche»/); assert.match(vl3.stdout, /la pagina «altrove» non è fra le pagine/);
      assert.match(vl3.stdout, /«misure» si scrive/); assert.match(vl3.stdout, /«che» dev'essere una di: FUORI, /);
    });
    // ---------- I dispositivi: limiti dichiarati, giro ripreso ----------
    const giro = () => JSON.parse(readFileSync(join(root, 'qa', 'dispositivi', m, 'risultati.json'), 'utf8'));
    const fatti = g => g.risultati.filter(r => r.stato !== 'non_eseguito').map(r => `${r.dispositivo.nome}: ${r.stato}`).sort().join('; ');
    const conLimite = `, limiti: [${limite('sotto', '844x390')}]`;
    const d1 = conStati('dispositivi-qa.mjs', [m, 'sotto', 'Telefono girato'], conLimite), g1 = giro();
    prova(`${m}: sui dispositivi il limite dichiarato sta a parte e il caso passa, con il limite scritto nel risultato`, () => {
      assert.match(d1.stdout, /ok  sotto · Telefono girato 844×390\n  LIMITE DICHIARATO FUORI VISTA div#scheda/, d1.stdout + d1.stderr); assert.equal(d1.status, 0);
      const r = g1.risultati.find(r => r.stato !== 'non_eseguito'); assert.equal(fatti(g1), 'Telefono girato: passato');
      assert.equal(r.problemi.length, 0); assert.equal(r.limiti.length, 1); assert.ok(r.eseguito); assert.equal(g1.completo, false);
    });
    const d2 = conStati('dispositivi-qa.mjs', [m, 'sotto', 'Tablet girato', '--continua'], conLimite), g2 = giro();
    const d3 = conStati('dispositivi-qa.mjs', [m, 'sotto', 'girato', '--continua'], conLimite), g3 = giro();
    const d4 = conStati('dispositivi-qa.mjs', [m, 'sotto', 'Tablet girato'], conLimite), g4 = giro();
    prova(`${m}: --continua tiene i casi già scritti con la loro ora e lancia solo quelli mancanti; senza, il giro riparte da capo`, () => {
      assert.equal(fatti(g2), 'Tablet girato: passato; Telefono girato: passato', d2.stdout + d2.stderr);
      const ora = g => g.risultati.find(r => r.dispositivo.nome === 'Telefono girato' && r.pagina === 'sotto').eseguito;
      assert.equal(ora(g2), ora(g1)); assert.match(d2.stdout, /2 casi puliti \(1 in questo giro;/, d2.stdout); assert.match(d2.stdout, /1 casi ripresi dal giro di prima/);
      assert.match(d2.stdout, /un limite dichiarato, elencato a parte e non contato/); assert.match(d2.stdout, /casi della matrice non eseguiti/);
      assert.equal(fatti(g3), fatti(g2)); assert.equal(ora(g3), ora(g1)); assert.match(d3.stdout, /2 casi puliti \(0 in questo giro;/, d3.stdout);
      assert.equal(fatti(g4), 'Tablet girato: passato', d4.stdout + d4.stderr); assert.doesNotMatch(d4.stdout, /ripresi/);
    });
    const leggi = () => JSON.parse(readFileSync(join(root, 'qa', 'contrasto', m, 'risultati.json'), 'utf8'));
    // ---------- contrasto: la pagina che cambia mentre si misura ----------
    const osserva = fai => `<script>new MutationObserver(ms => { for (const x of ms) for (const n of x.addedNodes) if (n.nodeName === 'STYLE' && /color: transparent/.test(n.textContent)) { ${fai} } }).observe(document.documentElement, {childList: true, subtree: true});</script>`;
    pagina('transizione.html', '<style>body{background:#fff;color:#000}a,.lento{transition:all 1.2s}a{color:#1a4fd8}</style>', '<main><p>Testo nero fermo su bianco.</p><p class="lento">Testo nero con una transizione lenta.</p><p><a href="#">Un collegamento blu con transizione</a></p></main>');
    pagina('scena.html', '<style>body{background:#fff;color:#000}</style>', `<main><p>Una nota ferma.</p><div class="finestra" style="background:#f5f5f5;padding:16px;width:400px"><div id="riga"><span class="pulsante" style="display:inline-block;background:#005fb8;color:#fff;padding:6px 12px">Scarica la voce</span></div><p class="pronta">Voce pronta.</p></div></main>${osserva(`document.getElementById('riga')?.remove();`)}`);
    pagina('inquieta.html', '<style>body{background:#fff;color:#000}</style>', `<main><p>Fermo.</p><p id="mai" style="color:#333">Un testo che non sta mai fermo</p></main>${osserva(`const e = document.getElementById('mai'); e.style.color = e.style.color === 'rgb(51, 51, 51)' ? '#555' : '#333';`)}`);
    const cm = lancia('contrasto-qa.mjs', [{nome: 'transizione', url: 'transizione.html'}, {nome: 'scena', url: 'scena.html'}, {nome: 'inquieta', url: 'inquieta.html'}], [m, '', '1024x768'], {temi: ['light']});
    const rm = leggi(), casoM = pg => rm.casi.find(x => x.pagina === pg), basso = (pg, parte) => casoM(pg).piuBassi.find(x => x.nome.includes(parte));
    prova(`${m}: il testo con «transition: all» è misurato giusto (21:1 e 6,65:1), non mentre sfuma`, () => {
      assert.equal(cm.status, 0, cm.stdout + cm.stderr);
      assert.ok(basso('transizione', 'lento').rapporto > 20, JSON.stringify(casoM('transizione').piuBassi.map(x => [x.nome, x.rapporto])));
      assert.ok(Math.abs(casoM('transizione').piuBassi.find(x => x.nome === 'a').rapporto - 6.65) < 0.15); assert.equal(casoM('transizione').daGuardare.length, 0); assert.equal(casoM('transizione').cambiati.length, 0);
    });
    prova(`${m}: una riga che la scena toglie fra la raccolta e le foto non dà un valore falso; ciò che si è spostato è rimisurato; resta scritto`, () => {
      assert.equal(basso('scena', 'pulsante'), undefined, JSON.stringify(casoM('scena').piuBassi.map(x => [x.nome, x.rapporto])));
      assert.ok(casoM('scena').cambiati.some(x => x.testo === 'Scarica la voce'), JSON.stringify(casoM('scena').cambiati));
      assert.ok(basso('scena', 'pronta').rapporto > 15, JSON.stringify(basso('scena', 'pronta'))); assert.equal(casoM('scena').daGuardare.length, 0);
      assert.match(cm.stdout, /scena · 1024×768 · chiaro: \d+ testi \(\d cambiat/, cm.stdout);
    });
    prova(`${m}: un testo che non sta mai fermo non riceve un valore: è da guardare a vista`, () => {
      assert.ok(casoM('inquieta').daGuardare.some(x => x.nome === 'p#mai' && /cambia mentre si misura/.test(x.nota)), JSON.stringify(casoM('inquieta').daGuardare));
      assert.match(cm.stdout, /DA GUARDARE p#mai «Un testo che non sta mai fermo»: cambia mentre si misura/, cm.stdout);
      assert.equal(basso('inquieta', 'mai'), undefined);
    });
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
