// Controprove del confine fra metodo e scelte del progetto: pagine e fogli di stile temporanei, nessun progetto toccato.
// Gli strumenti devono trovare il difetto messo apposta, e nessun vincolo estetico deve attivarsi senza una dichiarazione del progetto.
// Uso: PLAYWRIGHT=/percorso/node_modules/playwright/index.mjs node scripts/profili-test.mjs
// (senza PLAYWRIGHT si fanno solo le prove dei sorgenti, che non aprono un browser)
import {mkdtempSync, writeFileSync, rmSync, readFileSync, readdirSync, existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve, dirname} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
const qui = dirname(fileURLToPath(import.meta.url));
const root = mkdtempSync(join(tmpdir(), 'metodo-profili-')); let n = 0;
const lancia = (strumento, config, args = []) => {
  writeFileSync(join(root, 'config.mjs'), `export default ${JSON.stringify(config)}`);
  return spawnSync(process.execPath, [resolve(qui, strumento), ...args], {encoding: 'utf8', cwd: root, env: {...process.env, METODO_CONFIG: join(root, 'config.mjs')}});
};
const prova = (nome, fatto) => { fatto(); n++; console.log(`ok  ${nome}`); };
try {
  // ---------- controlla-sorgenti: la fonte unica sempre, i vincoli estetici solo se dichiarati ----------
  writeFileSync(join(root, 'tokens.css'), ':root{--font:serif;--font-titoli:sans-serif;--sfoca:8px;--ink:#123456}');
  writeFileSync(join(root, 'index.html'), '<meta name="text-scale" content="scale"><main>Catalogo</main>');
  const buono = '.a{font-family:var(--font-titoli);backdrop-filter:blur(var(--sfoca));color:var(--ink)}.b{font-family:var(--font)}';
  const sorgenti = (_scenario, css, vincoli) => { writeFileSync(join(root, 'stile.css'), css); return lancia('controlla-sorgenti.mjs', {sorgenti: {token: join(root, 'tokens.css'), css: [join(root, 'stile.css')], html: [join(root, 'index.html')], pagine: [], script: [], ...(vincoli ? {vincoli} : {})}}); };
  prova('configurazione: i profili obsoleti richiedono migrazione esplicita', () => { const r = lancia('controlla-sorgenti.mjs', {profilo: 'obsoleto'}); assert.notEqual(r.status, 0); assert.match(r.stderr, /non è più supportata/); });
  prova('sorgenti: due caratteri e una sfocatura dai token passano in un progetto qualsiasi', () => { const r = sorgenti('progetto', buono); assert.equal(r.status, 0, r.stdout); });
  prova('sorgenti: i vincoli espliciti vengono controllati', () => { const r = sorgenti('progetto', buono, {effettiVietati: ['backdrop-filter'], fontUnico: true}); assert.equal(r.status, 1); assert.match(r.stdout, /backdrop-filter/); assert.match(r.stdout, /un carattere solo/); });
  prova('sorgenti: un colore scritto a mano è un difetto ovunque', () => { const r = sorgenti('progetto', buono + '.c{color:#abcdef}'); assert.equal(r.status, 1); assert.match(r.stdout, /colore scritto a mano/); });
  prova('sorgenti: un carattere scritto a mano è un difetto ovunque', () => { const r = sorgenti('progetto', buono + '.c{font-family:Georgia,serif}'); assert.equal(r.status, 1); assert.match(r.stdout, /carattere scritto a mano/); });
  prova('sorgenti: un vincolo dichiarato dal progetto scatta da solo, senza attivare altri vincoli', () => { const r = sorgenti('progetto', buono, {effettiVietati: ['backdrop-filter']}); assert.equal(r.status, 1); assert.match(r.stdout, /backdrop-filter/); assert.doesNotMatch(r.stdout, /un carattere/); });
  prova('sorgenti: una misura negativa scritta a mano è vista come le altre; il meno dentro un nome non è una misura', () => {
    const r = sorgenti('progetto', buono + '.c{margin:-14px}'); assert.equal(r.status, 1, r.stdout); assert.match(r.stdout, /misura o un tempo scritto a mano \(«14px»/);
    const t = sorgenti('progetto', buono + '.c{transform:translate(-2rem)}'); assert.equal(t.status, 1, t.stdout);
    const n = sorgenti('progetto', buono + '.col-12px{filter:blur(var(--sfoca))}.d{margin:calc(-1 * var(--sfoca))}'); assert.equal(n.status, 0, n.stdout);
  });
  prova('sorgenti: il nome dichiarato in @font-face non è un carattere scritto a mano; usato su un elemento sì', () => {
    const r = sorgenti('progetto', '@font-face{font-family:"Esempio";src:url(esempio.woff2) format("woff2");font-display:swap}' + buono); assert.equal(r.status, 0, r.stdout);
    const u = sorgenti('progetto', '@font-face{font-family:"Esempio";src:url(esempio.woff2)}' + buono + '.c{font-family:"Esempio"}'); assert.equal(u.status, 1); assert.match(u.stdout, /carattere scritto a mano/);
  });
  prova('sorgenti: una variabile che non esiste nei token è un difetto ovunque', () => { const r = sorgenti('progetto', buono + '.c{color:var(--inesistente)}'); assert.equal(r.status, 1); assert.match(r.stdout, /non definita/); });

  // ---------- controlla-lingue: forma, chiavi, link ed e-mail uguali alla lingua di partenza ----------
  const diz = (cartella, it, en) => { const d = join(root, cartella); spawnSync('mkdir', ['-p', d]); writeFileSync(join(d, 'it.mjs'), `export default ${it}`); writeFileSync(join(d, 'en.mjs'), `export default ${en}`); return spawnSync(process.execPath, [resolve(qui, 'controlla-lingue.mjs'), d], {encoding: 'utf8'}); };
  const itDiz = `{id: 'stato', testo: 'Leggi [la guida](/guida) o scrivi a aiuto@esempio.it', conta: n => n + ' giorni'}`;
  prova('lingue: una traduzione fedele passa', () => { const r = diz('l1', itDiz, `{id: 'stato', testo: 'Read [the guide](/guida) or write to aiuto@esempio.it', conta: n => n + ' days'}`); assert.equal(r.status, 0, r.stdout); });
  prova('lingue: chiave tradotta, link cambiato, e-mail persa e numero ignorato sono errori', () => { const r = diz('l2', itDiz, `{id: 'status', testo: 'Read [the guide](/guide)', conta: n => 'days'}`); assert.equal(r.status, 1); assert.match(r.stdout, /non si traduce/); assert.match(r.stdout, /i link/); assert.match(r.stdout, /e-mail/); assert.match(r.stdout, /non usa n/); });

  if (!process.env.PLAYWRIGHT) { console.log('PLAYWRIGHT non indicato: saltate le prove nel browser'); }
  else {
    const base = pathToFileURL(root + '/').href;
    const pagina = (nome, html) => writeFileSync(join(root, nome), `<!doctype html><html lang="it"><meta charset="utf-8"><body>${html}</body></html>`);
    // ---------- pulsanti-finti: l'aspetto si impara dai pulsanti veri ----------
    const pieno = 'background:#224466;color:#fff;border:0;border-radius:4px;padding:8px 16px;font:16px sans-serif';
    const capsula = 'border:1px solid #333;border-radius:999px;padding:6px 14px;font:16px sans-serif';
    pagina('finti-si.html', `<button style="${pieno}">Salva</button><p><span style="${pieno};display:inline-block">Continua</span></p>`);
    pagina('finti-no.html', `<button style="${pieno}">Salva</button><p><span style="display:inline-block;padding:8px">Continua</span></p>`);
    pagina('finti-capsula.html', `<button style="${pieno}">Salva</button><p><span style="${capsula};display:inline-block">Stato</span></p>`);
    const finti = (file, _scenario) => lancia('pulsanti-finti-qa.mjs', {base, pagine: [{nome: file, url: file}], attesa: 50});
    prova('pulsanti finti: trova la scritta con l\'aspetto dei pulsanti veri del progetto (pieni, senza bordo)', () => { const r = finti('finti-si.html', 'progetto'); assert.equal(r.status, 1, r.stdout + r.stderr); assert.match(r.stdout, /Continua/); });
    prova('pulsanti finti: niente da dire se la scritta non ha quell\'aspetto', () => { const r = finti('finti-no.html', 'progetto'); assert.equal(r.status, 0, r.stdout + r.stderr); });
    prova('pulsanti finti: la capsula con il bordo non è un pulsante in un progetto che fa i pulsanti pieni', () => { const r = finti('finti-capsula.html', 'progetto'); assert.equal(r.status, 0, r.stdout + r.stderr); });
    pagina('finti-ritratto.html', `<button style="${pieno}">Salva</button><figure class="ritratto"><span style="${pieno};display:inline-block">Microfono del computer</span><figcaption>Ricostruzione di un'altra app</figcaption></figure><p><span style="${pieno};display:inline-block">Continua</span></p>`);
    prova('pulsanti finti: dentro una ricostruzione dichiarata la scritta è elencata a parte e non conta; fuori conta ancora; senza dichiarazione contano tutte e due', () => {
      const r = lancia('pulsanti-finti-qa.mjs', {base, pagine: [{nome: 'ritratto', url: 'finti-ritratto.html'}], attesa: 50, ricostruzioni: '.ritratto'});
      assert.equal(r.status, 1, r.stdout + r.stderr); assert.match(r.stdout, /Dentro una ricostruzione dichiarata \(\.ritratto\)[^\n]*\n  ritratto 1440: span\. «Microfono del computer»/); assert.match(r.stdout, /\n2 scritte sembrano pulsanti/); assert.doesNotMatch(r.stdout.split('ritratto:')[0].split('\n').filter(x => !x.startsWith('  ')).join('\n'), /Microfono/);
      const s = finti('finti-ritratto.html'); assert.match(s.stdout, /\n4 scritte sembrano pulsanti/, s.stdout);
    });
    pagina('senza-pulsanti.html', `<span style="${capsula}">Stato</span>`);
    prova('pulsanti finti: senza esempi dichiara la lacuna e non inventa uno stile', () => { const r = finti('senza-pulsanti.html'); assert.equal(r.status, 0, r.stdout + r.stderr); assert.match(r.stdout, /copertura incompleta/); assert.doesNotMatch(r.stdout, /1 scritte/); });
    // ---------- sopra-qa: il generale sempre, lo spegnersi solo se dichiarato ----------
    const corpo = '<main><section><h1>Pagina</h1><p>Testo</p></section><nav style="position:fixed;bottom:0;left:0;right:0;background:#eee">Barra</nav></main>';
    pagina('sopra-semplice.html', corpo);
    pagina('sopra-spegne.html', `<style>:root:has(dialog:modal) body > :not(dialog) > :not(dialog){filter:grayscale(1)}</style>${corpo}`);
    pagina('sopra-resta.html', `${corpo}<script>new MutationObserver(m=>{if(document.querySelector('dialog'))document.querySelector('section').style.opacity='.5'}).observe(document.body,{childList:true})</script>`);
    const sopra = (file, extra) => lancia('sopra-qa.mjs', {base, pagine: [{nome: file, url: file}], attesa: 50, ...extra}, ['chromium']);
    prova('sopra: una pagina senza spegnersi passa in un progetto che non l\'ha scelto', () => { const r = sopra('sopra-semplice.html', {}); assert.equal(r.status, 0, r.stdout + r.stderr); });
    prova('sopra: la stessa pagina non passa se il progetto ha scelto di spegnere il resto', () => { const r = sopra('sopra-semplice.html', {dietro: 'filtro'}); assert.equal(r.status, 1, r.stdout); assert.match(r.stdout, /pezzi spenti 0/); });
    prova('sopra: il filtro scelto esplicitamente passa quando è implementato', () => { const r = sopra('sopra-spegne.html', {dietro: 'filtro', pezzi: 'body > main > *'}); assert.equal(r.status, 0, r.stdout + r.stderr); });
    prova('sopra: una pagina che non torna com\'era dopo la chiusura è un difetto ovunque', () => { const r = sopra('sopra-resta.html', {}); assert.equal(r.status, 1, r.stdout); assert.match(r.stdout, /torna com'era/); });
    // ---------- misura-vincitori e aggrega: valori noti su una pagina di prova ----------
    pagina('vincitore.html', `<style>body{margin:0;background:#f5efe3;font:18px/1.5 sans-serif}header{position:sticky;top:0;height:60px;background:#fff}h1{font-size:48px}p{width:600px}
      .pill{background:#3355ee;color:#fff;border:0;border-radius:999px;height:48px;padding:0 24px;transition:background .2s,transform .4s}.sq{background:#3355ee;color:#fff;border:0;border-radius:6px;height:48px;padding:0 24px}
      .prima{position:relative;display:inline-block;height:40px;padding:0 20px;line-height:40px;color:#fff}.prima::before{content:"";position:absolute;inset:0;z-index:-1;background:#072929;border-radius:100000px}
      .scheda{width:300px;height:200px;background:#fff;border-radius:12px;box-shadow:0 4px 16px rgba(0,0,0,.15)}.vetro{backdrop-filter:blur(10px);background-image:linear-gradient(#fff8,#fff2);width:300px;height:100px}
      .barra{position:fixed;bottom:0;left:0;right:0;height:64px;background:#fff}</style>
      <header>Testata</header><main><h1>Titolo</h1><p>Un paragrafo abbastanza lungo da contare come testo corrente, con più di ottanta lettere dentro, per la misura.</p>
      <button class="pill">Avanti</button><button class="pill">Ancora</button><button class="sq">Quadrato</button><a class="prima" href="#">Prenota</a>
      <div class="scheda"></div><div class="vetro"></div></main><div class="barra"><a href="#">Vai</a></div>`);
    writeFileSync(join(root, 'vincitori.json'), JSON.stringify([{nome: 'prova', url: base + 'vincitore.html', attesa: 200}]));
    const mv = spawnSync(process.execPath, [resolve(qui, 'misura-vincitori.mjs'), join(root, 'vincitori.json'), join(root, 'misure'), '--rifai'], {encoding: 'utf8', cwd: root});
    const m = JSON.parse(readFileSync(join(root, 'misure', 'prova.json'), 'utf8'));
    prova('misura-vincitori: pillole (anche disegnate con ::before), raggi di pulsanti e schede', () => { assert.equal(mv.status, 0, mv.stderr); assert.equal(m.computer.forme.pulsanti, 4); assert.equal(m.computer.forme.quotaPillole, 0.75); assert.equal(m.computer.forme.raggioPulsanti, 6); assert.equal(m.computer.forme.raggioSchede, 12); });
    prova('misura-vincitori: materiali, colore, tipografia, impaginazione, movimento', () => { const c = m.computer;
      assert.deepEqual([c.materiali.sfocature, c.materiali.gradienti, c.materiali.ombreMorbide], [1, 1, 1]); assert.equal(c.colore.fondo, '#f5efe3'); assert.equal(c.colore.fondoCaldo, true); assert.equal(c.colore.accento, '#3355ee');
      assert.equal(c.tipografia.h1, 48); assert.equal(c.tipografia.testo, 18); assert.equal(c.impaginazione.sticky, 1); assert.equal(c.impaginazione.larghezzaTesto, 600); assert.equal(c.movimento.durataMediana, 300); assert.equal(m.telefono.impaginazione.azioneFermaInBasso, true); });
    prova('aggrega: dalle misure dei siti alle tendenze e alle misure dell\'edizione', () => { const r = spawnSync(process.execPath, [resolve(qui, 'storico.mjs'), 'aggrega', join(root, 'misure'), '2027'], {encoding: 'utf8'}); assert.equal(r.status, 0, r.stderr);
      const a = JSON.parse(r.stdout); assert.equal(a.tendenze.find(x => x.id === 'pulsanti-a-pillola').siti, 1); assert.equal(a.tendenze.find(x => x.id === 'fondo-pagina-caldo').siti, 1); assert.equal(a.misure.find(x => x.id === 'raggio-delle-schede').valore, 12); });
    // ---------- misura-vincitori: la finestra dei cookie si accetta, la pagina di blocco resta fuori dai conteggi ----------
    pagina('cookie.html', `<main><h1>Titolo</h1><p>Un paragrafo abbastanza lungo da contare come testo corrente della pagina di prova.</p></main>
      <div id="banner" style="position:fixed;inset:auto 0 0 0;height:120px;background:#fff"><p>We use cookies.</p><button onclick="this.parentElement.remove()">Accept all</button></div>`);
    pagina('blocco.html', `<main><h1>example.com</h1><p>Performing security verification. This website uses a security service to protect against malicious bots.</p></main>`);
    writeFileSync(join(root, 'vincitori2.json'), JSON.stringify([{nome: 'cookie', url: base + 'cookie.html', attesa: 200}, {nome: 'blocco', url: base + 'blocco.html', attesa: 200}]));
    spawnSync(process.execPath, [resolve(qui, 'misura-vincitori.mjs'), join(root, 'vincitori2.json'), join(root, 'misure2'), '--rifai'], {encoding: 'utf8', cwd: root});
    prova('misura-vincitori: accetta la finestra dei cookie prima di misurare', () => { const m = JSON.parse(readFileSync(join(root, 'misure2', 'cookie.json'), 'utf8')); assert.equal(m.computer.consenso, 'Accept all'); assert.equal(m.computer.bloccato, null); });
    prova('misura-vincitori e aggrega: la pagina di blocco è segnata e non entra nel campione', () => { const m = JSON.parse(readFileSync(join(root, 'misure2', 'blocco.json'), 'utf8')); assert.match(m.computer.bloccato, /security verification/i);
      const r = spawnSync(process.execPath, [resolve(qui, 'storico.mjs'), 'aggrega', join(root, 'misure2'), '2027'], {encoding: 'utf8'}); assert.equal(JSON.parse(r.stdout).tendenze[0].campione, 1); });
    // ---------- misura-vincitori: una verifica anti-bot che ferma solo il browser senza finestra si supera con la finestra ----------
    if (process.env.WAYLAND_DISPLAY || process.env.DISPLAY) {
      pagina('antibot.html', `<main id="m"></main><script>document.getElementById('m').innerHTML = /HeadlessChrome/.test(navigator.userAgent)
        ? '<h1>example.com</h1><p>Performing security verification. This website uses a security service to protect against malicious bots.</p>'
        : '<h1>Il sito vero</h1><p>Un paragrafo abbastanza lungo da contare come testo corrente della pagina, con più di ottanta lettere.</p>';</script>`);
      writeFileSync(join(root, 'vincitori3.json'), JSON.stringify([{nome: 'antibot', url: base + 'antibot.html', attesa: 200}]));
      spawnSync(process.execPath, [resolve(qui, 'misura-vincitori.mjs'), join(root, 'vincitori3.json'), join(root, 'misure3'), '--rifai'], {encoding: 'utf8', cwd: root, env: process.env});
      prova('misura-vincitori: bloccato senza finestra, si riprova con la finestra e lo dice', () => { const m = JSON.parse(readFileSync(join(root, 'misure3', 'antibot.json'), 'utf8')); assert.equal(m.computer.bloccato, null); assert.match(m.computer.riprova, /con la finestra/); assert.equal(m.computer.tipografia.h1 > 0, true); });
    } else console.log('nessuno schermo: saltata la prova del browser con la finestra');
    // ---------- misura-movimento: valori noti, dagli eventi (anche i 90 ms), GSAP, a fotogrammi, «riduci il movimento» ----------
    // Controprova: la pagina ferma non ha niente da misurare, e le stesse risposte guardate a intervalli (come la misura
    // di prima) si perdono: la risposta da 90 ms finisce prima che la si guardi.
    const lunga = '<section style="height:2400px"></section>';
    pagina('mosso.html', `<style>a{display:inline-block;padding:10px;transition:color 90ms cubic-bezier(.4,0,.2,1)}a:hover{color:red}
      .entra{animation:entra 400ms cubic-bezier(0,0,.2,1) both}@keyframes entra{from{opacity:0;transform:translateY(10px)}}.gira{animation:gira 2s linear infinite}@keyframes gira{to{transform:rotate(1turn)}}
      @media (prefers-reduced-motion: reduce){.entra,.gira{animation:none}}</style><h1 class="entra">Titolo</h1><div class="gira">*</div><a href="#a">Uno</a> <a href="#b">Due</a><div id="s"></div>${lunga}
      <script>window.gsap={version:'3.prova',to(t,v){return v},timeline(){return{to(){return this}}}};
      addEventListener('scroll',()=>{if(!window.f){window.f=1;gsap.to('.x',{duration:.8,ease:'expo.out',y:40,stagger:.08});}});
      addEventListener('scroll',()=>{let k=0;const el=document.getElementById('s');const g=()=>{el.style.transform='translateY('+(k%7)+'px)';if(++k<12)requestAnimationFrame(g);};g();},{once:true});</script>`);
    pagina('fermo.html', `<h1>Ferma</h1><p>Niente si muove.</p>${lunga}`);
    writeFileSync(join(root, 'mossi.json'), JSON.stringify([{nome: 'mosso', url: base + 'mosso.html', attesa: 300}, {nome: 'fermo', url: base + 'fermo.html', attesa: 300}]));
    const mm = spawnSync(process.execPath, [resolve(qui, 'misura-movimento.mjs'), join(root, 'mossi.json'), join(root, 'movimento'), '--rifai'], {encoding: 'utf8', cwd: root});
    const mo = JSON.parse(readFileSync(join(root, 'movimento', 'mosso.json'), 'utf8')).computer, fe = JSON.parse(readFileSync(join(root, 'movimento', 'fermo.json'), 'utf8')).computer;
    prova('misura-movimento: l\'arrivo con durata e curva, il passaggio da 90 ms, GSAP, ciò che cambia a ogni fotogramma', () => { assert.equal(mm.status, 0, mm.stderr);
      const e = mo.arrivo.voci.find(v => v.prop === 'entra'); assert.equal(e?.durata, 400); assert.equal(e?.curva, 'cubic-bezier(0, 0, 0.2, 1)'); assert.ok(mo.arrivo.voci.some(v => v.ripetizioni === 'infinite'));
      assert.ok(mo.passaggio.voci.some(v => v.prop === 'color' && v.durata === 90), JSON.stringify(mo.passaggio.voci));
      assert.ok(mo.scorrimento.gsap.some(g => g.durata === 0.8 && g.curva === 'expo.out' && g.sfalsa === 0.08)); assert.ok(mo.scorrimento.fotogrammi.some(f => f.bersaglio === 'div#s'));
      assert.equal(mo.ridotto.conPreferenza < mo.ridotto.senza, true); });
    prova('misura-movimento: la pagina ferma non ha niente da misurare (controprova)', () => { for (const g of ['arrivo', 'scorrimento', 'passaggio']) assert.equal(fe[g].voci.length + fe[g].gsap.length + fe[g].fotogrammi.length, 0, g); });
    prova('misura-movimento: guardando a intervalli, come prima, la risposta da 90 ms si perde (controprova)', () => {
      const r = spawnSync(process.execPath, ['--input-type=module', '-e', `const pw = await import(${JSON.stringify(pathToFileURL(resolve(process.env.PLAYWRIGHT)).href)}); const m = pw.chromium ? pw : pw.default; const b = await m.chromium.launch(); const p = await b.newPage({viewport: {width: 1440, height: 900}}); await p.goto(${JSON.stringify(base + 'mosso.html')}); await p.waitForTimeout(500); let visti = 0; for (const s of await p.$$('a')) { await s.hover(); await p.waitForTimeout(120); visti += await p.evaluate(() => document.getAnimations().filter(a => a.transitionProperty === 'color').length); } console.log(visti); await b.close();`], {encoding: 'utf8'});
      assert.equal(r.stdout.trim(), '0', r.stderr); });
    prova('misura-movimento --riepilogo: mediane per gesto, curve, GSAP, «riduci il movimento»', () => { const r = spawnSync(process.execPath, [resolve(qui, 'misura-movimento.mjs'), '--riepilogo', join(root, 'movimento')], {encoding: 'utf8'}); assert.equal(r.status, 0, r.stderr);
      const s = JSON.parse(readFileSync(join(root, 'movimento', 'riepilogo.json'), 'utf8')); assert.equal(s.gesti.arrivo.perSito.mosso, 400); assert.equal(s.gesti.passaggio.perSito.mosso, 90); assert.equal(s.curve['cubic-bezier(0, 0, 0.2, 1)'], 1);
      assert.equal(s.gsap.siti, 1); assert.deepEqual(s.ridotto.conteggio_minore, ['mosso']); assert.equal(s.continue, 1); });
    // ---------- passo: un gesto alla volta, con che cosa si è mosso; il posto si libera ----------
    pagina('passo.html', `<style>button{padding:12px 20px;font:16px sans-serif;transition:transform 90ms cubic-bezier(.34,1.56,.64,1)}button:hover{transform:scale(1.04)}
      .scheda[data-apre]{animation:apre 420ms cubic-bezier(0,0,.2,1) both}@keyframes apre{from{opacity:0}}</style><h1>Prova</h1><button id="b">Apri la scheda</button><div class="scheda" hidden>Contenuto</div>
      <script>b.onclick=()=>{const s=document.querySelector('.scheda');s.hidden=false;s.setAttribute('data-apre','')};</script>`);
    const posti = join(root, 'posti'), foto = join(root, 'foto-passo');
    const passo = (...a) => spawnSync(process.execPath, [resolve(qui, 'passo.mjs'), ...a], {encoding: 'utf8', cwd: root, env: {...process.env, METODO_POSTI: posti}, timeout: 120000});
    const json = r => JSON.parse(r.stdout.slice(r.stdout.indexOf('{')));
    const posto = passo('prendi', 'leggero', 'prova').stdout.trim();
    try {
      passo(posto, 'avvia', 'desktop', foto);
      const vai = json(passo(posto, 'vai', base + 'passo.html', '600')), muovi = json(passo(posto, 'muovi', '80', '108', '500')), clic = passo(posto, 'clic-testo', 'Apri la scheda', '600', '--fotogrammi=3,80');
      prova('passo: la foto e i comandi in vista con le coordinate', () => { assert.ok(readdirSync(foto).some(f => /^001-vai\.jpg$/.test(f))); assert.ok(vai.comandi.some(c => /«Apri la scheda» @\d+,\d+/.test(c)), vai.comandi.join('|')); });
      prova('passo: dopo il gesto dice che cosa si è mosso (il passaggio da 90 ms, l\'apertura da 420 ms) e fotografa la coreografia', () => {
        assert.ok(muovi.movimento?.gruppi.some(g => g.prop === 'transform' && g.durata === 90), JSON.stringify(muovi.movimento));
        assert.ok(json(clic).movimento?.gruppi.some(g => g.prop === 'apre' && g.durata === 420 && g.curva === 'cubic-bezier(0, 0, 0.2, 1)'));
        assert.match(clic.stdout, /SEQUENZA 3 foto/); assert.ok(readdirSync(foto).some(f => /-seq-03\.jpg$/.test(f))); assert.ok(readdirSync(foto).some(f => /\.movimento\.json$/.test(f))); });
    } finally { passo(posto, 'libera'); }
    prova('passo: liberato il posto, il browser è chiuso e la cartella non c\'è più', () => { assert.equal(existsSync(join(posti, posto)), false); const ps = spawnSync('ps', ['-eo', 'args='], {encoding: 'utf8'}).stdout; assert.equal(ps.includes('--remote-debugging-port=9311') && ps.includes(posti), false); });
    pagina('finti-prima.html', `<style>.p{position:relative;display:inline-block;height:40px;padding:0 20px;line-height:40px}.p::before{content:"";position:absolute;inset:0;z-index:-1;background:#072929;border-radius:999px}</style><a class="p" href="#">Vero</a><p><span class="p">Finto</span></p>`);
    prova('pulsanti finti: riconosce l\'aspetto anche quando il fondo lo disegna ::before', () => { const r = finti('finti-prima.html', 'progetto'); assert.equal(r.status, 1, r.stdout + r.stderr); assert.match(r.stdout, /Finto/); assert.doesNotMatch(r.stdout, /Vero/); });
  }
  console.log(`${n} controprove passate: i vincoli del progetto valgono solo dove sono dichiarati, la fonte unica e il ritorno com'era sempre.`);
} finally { rmSync(root, {recursive: true, force: true}); }
