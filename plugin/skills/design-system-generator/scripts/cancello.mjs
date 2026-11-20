// La pagina con cui il proprietario guarda e decide (references/direzione.md §5 e §6): per ogni cosa da guardare (la
// direzione, le direzioni se ne ha chieste più d'una, o il percorso nella direzione scelta) l'idea in una frase, il
// collegamento alla pagina viva, i video con un fotogramma fermo, **il suo design system** (il catalogo vivo da aprire,
// i colori, i caratteri e i tempi del file dei token e da dove vengono), e in fondo il riassunto del giudice.
// Il sistema è obbligatorio (decisione del proprietario del 20/11/2026: vedere, oltre al mockup, il design system in
// HTML con tutti gli elementi, cliccabili e animati): una voce senza «sistema» ferma la pagina, salvo
// «senza_sistema»: "<motivo>" per ciò che un sistema non ha (per esempio le varianti di un logo). Composta a mano ogni volta, questa pagina aveva i
// suoi difetti (video bianchi prima di «play», righe del riassunto spezzate): per questo c'è uno strumento.
// Uso: node scripts/cancello.mjs <cancello.json> [--servi [porta]] [--su <indirizzo>] [--apri] [--ore 12]
//   senza opzioni scrive la pagina e finisce. I percorsi nel file sono relativi alla sua cartella, che è anche la
//   cartella servita:
//   {"titolo": "…", "premessa": "che cosa si guarda e che cosa si decide", "uscita": "cancello/index.html",
//    "voci": [{"nome": "Direzione 1 · …", "idea": "l'idea in una frase", "viva": "direzione-1/sito/index.html",
//              "video": [{"file": "direzione-1/sequenze/arrivo-1440x900.webm", "didascalia": "Arrivo al computer",
//                         "fermo": 18}],                            // fermo: numero del fotogramma, un file, o niente
//              "sistema": {"catalogo": "direzione-1/catalogo/index.html", "token": "direzione-1/sito/token.css"}}],
//    "base": "base.json",   // facoltativo: la base estetica, per dire da dove vengono i valori (controlla-valori.mjs)
//              // oppure, per una pagina intera: "gruppi": [{"titolo": "Scorrendo", "nota": "…", "video": [...]}]
//    "giudizio": "giudizio/riassunto.md", "altre": [{"nome": "Le tre direzioni di prima", "pagina": "cancello/index.html"}]}
//   Il fotogramma fermo viene dalla stessa registrazione di sequenza.mjs (fotogrammi/<video>-fNN.jpg): senza
//   indicazione l'ultimo, cioè la scena composta. Il riassunto è Markdown semplice: titoli, elenchi, grassetto, codice.
//   --servi [porta]   serve la cartella su 127.0.0.1 (porta libera se non indicata) finché non viene fermato o passano
//                     le ore di --ore; stampa l'indirizzo della pagina. Da lanciare in background da chi coordina.
//   --su <indirizzo>  la cartella è già servita a quell'indirizzo (un server acceso prima): non ne avvia un altro
//   --apri            apre anche una finestra di Chromium sullo schermo di chi decide; il suono parte solo a un suo gesto.
//                     Dove non c'è un'uscita audio (un container) la finestra è muta: lo strumento lo dice prima di aprirla.
//                     Si chiude con la finestra o dopo tre ore. Solo chi coordina mostra: un worker non apre finestre.
import {existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {basename, dirname, join, relative, resolve, sep} from 'node:path';
import {pathToFileURL} from 'node:url';
import {controlla, leggiToken} from './controlla-valori.mjs';
import {coloriNelTesto, leggi} from './lib/colore.mjs';

const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Markdown essenziale in HTML: titoli, paragrafi, elenchi, grassetto, codice. Le righe mandate a capo nel file restano
// nello stesso paragrafo o nella stessa voce d'elenco. Una tabella non è prevista: resta testo, e lo si dice.
export function testo(md) {
  const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/`(.+?)`/g, '<code>$1</code>');
  const blocchi = []; let aperto = null;
  for (const r of String(md).split(/\r?\n/)) {
    const voce = /^\s*[-*] (.*)$/.exec(r), titolo = /^#{1,4} (.*)$/.exec(r);
    if (!r.trim()) aperto = null;
    else if (voce) { aperto = ['li', [voce[1]]]; blocchi.push(aperto); }
    else if (titolo) { blocchi.push(['h4', [titolo[1]]]); aperto = null; }
    else if (aperto) aperto[1].push(r.trim());
    else { aperto = ['p', [r.trim()]]; blocchi.push(aperto); }
  }
  const fuori = []; let elenco = false;
  for (const [marca, righe] of blocchi) {
    if ((marca === 'li') !== elenco) { fuori.push(elenco ? '</ul>' : '<ul>'); elenco = !elenco; }
    fuori.push(`<${marca}>${inline(righe.join(' '))}</${marca}>`);
  }
  if (elenco) fuori.push('</ul>');
  return fuori.join('\n');
}

// Dalla descrizione alla pagina. Dà {html, avvisi}; lancia un errore con il percorso se un file dichiarato manca.
export function componi(c, radice) {
  const avvisi = [], uscita = resolve(radice, c.uscita || 'cancello/index.html');
  const qui = f => { const p = resolve(radice, f); if (p !== radice && !p.startsWith(radice + sep)) throw new Error(`fuori dalla cartella servita: ${f}`); if (!existsSync(p)) throw new Error(`manca il file ${f}`); return p; };
  const verso = f => relative(dirname(uscita), qui(f)).split(sep).map(encodeURIComponent).join('/');
  if (!c.titolo || !Array.isArray(c.voci) || !c.voci.length) throw new Error('servono «titolo» e almeno una voce in «voci»');
  const fermo = v => {
    if (typeof v.fermo === 'string') return verso(v.fermo);
    const base = basename(v.file).replace(/\.[^.]+$/, ''), cartella = join(dirname(resolve(radice, v.file)), 'fotogrammi');
    const tutti = existsSync(cartella) ? readdirSync(cartella).filter(f => f.startsWith(`${base}-f`) && /\.(jpe?g|png)$/.test(f)).sort() : [];
    const scelto = typeof v.fermo === 'number' ? tutti.find(f => f.includes(`-f${String(v.fermo).padStart(2, '0')}.`)) : tutti.at(-1);
    if (!scelto) { avvisi.push(`${v.file}: nessun fotogramma fermo${typeof v.fermo === 'number' ? ` numero ${v.fermo}` : ''} in fotogrammi/: prima di «play» il riquadro resta vuoto`); return null; }
    return verso(relative(radice, join(cartella, scelto)));
  };
  const base = c.base ? JSON.parse(readFileSync(qui(c.base), 'utf8')) : null;
  // Il design system della voce: il catalogo da aprire, poi i valori del file dei token e da dove vengono
  const sistema = v => {
    if (!v.sistema) {
      if (v.senza_sistema) return `<h3>Il design system</h3>\n<p class="nota">Senza design system: ${esc(v.senza_sistema)}</p>`;
      throw new Error(`${v.nome}: manca «sistema» (catalogo e file dei token). Il proprietario guarda la proposta insieme al suo design system; se questa voce non ne ha uno, scrivi «senza_sistema» con il motivo`);
    }
    if (!v.sistema.catalogo || !v.sistema.token) throw new Error(`${v.nome}: «sistema» vuole «catalogo» (la pagina HTML del catalogo vivo) e «token» (il file dei token)`);
    const voci = leggiToken(readFileSync(qui(v.sistema.token), 'utf8'));
    const colori = voci.flatMap(t => coloriNelTesto(t.valore).filter(x => leggi(x)).map(x => [t.nome, x])).filter(([nome], k, a) => a.findIndex(y => y[0] === nome) === k);
    const famiglie = [...new Set(voci.filter(t => /font|famiglia|carattere/i.test(t.nome) && /["',]|serif|sans|mono/.test(t.valore) && !/size|weight|grandezz|peso/i.test(t.nome)).map(t => t.valore.split(',')[0].trim().replace(/^["']|["']$/g, '')))];
    const tempi = [...new Set(voci.flatMap(t => [...t.valore.matchAll(/(?<![\w.-])\d*\.?\d+m?s\b/g)].map(m => m[0])))];
    let provenienza = '';
    if (base) {
      const e = controlla(voci, base).filter(x => !x.informativo);
      const dalla = e.filter(x => x.fonte && !/visione/.test(x.fonte)).length, visione = e.filter(x => x.fonte && /visione/.test(x.fonte)).length;
      const scelte = e.filter(x => !x.fonte && x.nota), senza = e.filter(x => !x.fonte && !x.nota), stile = e.filter(x => x.stile);
      const scelteN = scelte.length === 1 ? '1 scelta dichiarata' : `${scelte.length} scelte dichiarate`;
      provenienza = `\n<p class="nota">Da dove vengono colori e caratteri: ${dalla} dai siti studiati, ${visione} dalla tua visione, ${scelteN}, ${senza.length} senza fonte.</p>`
        + (scelte.length ? `\n<ul class="nota">${scelte.map(x => `<li>Scelta: ${esc(x.nome)} ${esc(x.valore)}: ${esc(x.nota.testo)}</li>`).join('')}</ul>` : '')
        + (senza.length ? `\n<ul class="nota">${senza.map(x => `<li>Senza fonte: ${esc(x.nome)} ${esc(x.valore)}</li>`).join('')}</ul>` : '')
        + (stile.length ? `\n<p class="nota">Tratti dello stile di default dei modelli: ${stile.map(x => `${esc(x.nome)} (${esc(x.stile)})`).join('; ')}.</p>` : '');
      if (senza.length) avvisi.push(`${v.nome}: ${senza.length} valori del sistema senza fonte né dichiarazione (controlla-valori.mjs)`);
    }
    if (!colori.length) avvisi.push(`${v.nome}: il file dei token non ha colori: è davvero quello del sistema?`);
    return `<h3>Il design system</h3>
<p><a class="viva" href="${verso(v.sistema.catalogo)}">Apri il catalogo</a> <span class="nota">Ogni elemento del sistema, vivo: stati, varianti, movimento, da toccare.</span></p>
<div class="campioni">${colori.slice(0, 48).map(([nome, x]) => `<span class="campione"><i style="background:${esc(x)}"></i>${esc(nome)}<small>${esc(x)}</small></span>`).join('')}</div>
${famiglie.length ? `<p class="nota">Caratteri: ${famiglie.map(esc).join(', ')}</p>` : ''}${tempi.length ? `\n<p class="nota">Tempi del movimento: ${tempi.slice(0, 16).map(esc).join(', ')}</p>` : ''}${provenienza}`;
  };
  const sezioni = c.voci.map((v, i) => {
    if (!v.nome) throw new Error(`voce ${i + 1}: manca «nome»`);
    if (!v.idea) avvisi.push(`${v.nome}: manca l'idea in una frase`);
    if (!v.viva) avvisi.push(`${v.nome}: manca la pagina viva: i video non bastano per decidere`);
    const figura = x => {
      const stretto = +(/(\d+)x\d+/.exec(basename(x.file))?.[1] || 1440) < 700, f = fermo(x);
      return `<figure class="${stretto ? 'tel' : 'pc'}"><figcaption>${esc(x.didascalia || basename(x.file))}</figcaption><video src="${verso(x.file)}"${f ? ` poster="${f}"` : ''} controls loop muted playsinline preload="${f ? 'none' : 'metadata'}"></video></figure>`;
    };
    // i video stanno in fila sotto la voce; con «gruppi» ogni gruppo ha il suo titolo (lo scorrimento, l'arrivo, un gesto)
    const gruppi = [...(v.video?.length ? [{video: v.video}] : []), ...(v.gruppi || [])];
    if (!gruppi.some(g => g.video?.length)) avvisi.push(`${v.nome}: nessun video`);
    const righe = gruppi.map(g => `${g.titolo ? `<h3>${esc(g.titolo)}</h3>` : ''}${g.nota ? `<p class="nota">${esc(g.nota)}</p>` : ''}\n<div class="video">${(g.video || []).map(figura).join('')}</div>`);
    return `<section id="v${i + 1}"><h2>${esc(v.nome)}</h2>${v.idea ? `\n<p class="idea">${esc(v.idea)}</p>` : ''}${v.viva ? `\n<p><a class="viva" href="${verso(v.viva)}">Apri la pagina viva</a> <span class="nota">${esc(v.nota_viva || 'Indietro per tornare qui')}</span></p>` : ''}
${righe.join('\n')}
${sistema(v)}</section>`;
  });
  let giudizio = '<p class="nota">Il giudizio non è ancora pronto.</p>';
  if (c.giudizio) { const md = readFileSync(qui(c.giudizio), 'utf8'); if (/^\s*\|.*\|\s*$/m.test(md)) avvisi.push(`${c.giudizio}: contiene una tabella, che qui resta testo: il riassunto per il proprietario usa titoli ed elenchi`); giudizio = `<div class="giudizio">${testo(md)}</div>`; }
  else avvisi.push('manca il riassunto del giudizio: il proprietario lo legge insieme a ciò che guarda');
  const altre = (c.altre || []).map(a => `<a href="${verso(a.pagina)}">${esc(a.nome)}</a>`);
  const html = `<!doctype html><html lang="it"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(c.titolo)}</title>
<style>
body{font:17px/1.5 system-ui,sans-serif;margin:0;background:#16171a;color:#eceef1}
main{max-width:1500px;margin:0 auto;padding:24px 28px 80px}
h1{font-size:26px;margin:0 0 6px} h2{font-size:22px;margin:0 0 6px} h3{font-size:18px;margin:26px 0 2px} h4{font-size:17px;margin:18px 0 4px}
section{border-top:1px solid #3a3d44;padding:28px 0 8px;margin-top:28px}
.idea{font-size:19px;max-width:70ch;margin:0 0 10px} .nota{color:#aeb3bd;font-size:15px;max-width:90ch}
a{color:#8fc7ff} a.viva{display:inline-block;background:#eceef1;color:#16171a;font-weight:600;text-decoration:none;padding:9px 16px;border-radius:6px;margin-right:12px}
.video{display:flex;gap:20px;align-items:flex-start;flex-wrap:wrap} figure{margin:12px 0} figcaption{color:#aeb3bd;font-size:15px;margin-bottom:6px}
video{display:block;max-width:100%;background:#000;border:1px solid #3a3d44} .pc video{width:1040px} .tel video{width:300px}
nav a{margin-right:18px} .giudizio{max-width:90ch} code{font-size:14px;color:#c9ced8}
.campioni{display:flex;flex-wrap:wrap;gap:10px 16px;margin:10px 0} .campione{display:flex;align-items:center;gap:8px;font-size:14px;color:#c9ced8}
.campione i{display:inline-block;width:28px;height:28px;border-radius:6px;border:1px solid #3a3d44} .campione small{color:#8d929c}
</style>
<main>
<h1>${esc(c.titolo)}</h1>${c.premessa ? `\n<p class="nota">${esc(c.premessa)}</p>` : ''}
<nav>${c.voci.map((v, i) => `<a href="#v${i + 1}">${esc(v.nome)}</a>`).join('')}<a href="#giudizio">Il giudizio</a>${altre.join('')}</nav>
${sezioni.join('\n')}
<section id="giudizio"><h2>Che cosa dice il giudice</h2>
<p class="nota">${esc(c.nota_giudizio || 'Chi giudica non ha costruito ciò che guarda e lo ha messo accanto ai riferimenti più forti. I problemi vengono per primi. È un aiuto, non la decisione: quella è tua.')}</p>
${giudizio}</section>
</main></html>
`;
  return {html, avvisi, uscita};
}

// ---------- lo strumento ----------
const principale = process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (principale) {
  const opz = {}, posizionali = [];
  for (let i = 2; i < process.argv.length; i++) { const x = process.argv[i]; if (!x.startsWith('--')) { posizionali.push(x); continue; } const k = x.slice(2);
    if (k === 'apri') opz.apri = true; else if (k === 'servi') opz.servi = /^\d+$/.test(process.argv[i + 1] || '') ? +process.argv[++i] : 0; else opz[k] = process.argv[++i]; }
  const file = posizionali[0], ore = +(opz.ore ?? 12);
  if (!file || !(ore > 0)) { console.error('Uso: node scripts/cancello.mjs <cancello.json> [--servi [porta]] [--apri] [--ore 12]'); process.exit(2); }
  let c, esito;
  const radice = dirname(resolve(file));
  try { c = JSON.parse(readFileSync(file, 'utf8')); esito = componi(c, radice); } catch (e) { console.error(`cancello: ${e.message}`); process.exit(2); }
  mkdirSync(dirname(esito.uscita), {recursive: true}); writeFileSync(esito.uscita, esito.html);
  console.log(`CANCELLO scritto: ${esito.uscita} · ${c.voci.length} ${c.voci.length === 1 ? 'voce' : 'voci'} · giudizio ${c.giudizio ? 'sì' : 'non ancora'}`);
  for (const a of esito.avvisi) console.log(`  DA GUARDARE ${a}`);
  if (opz.servi !== undefined || opz.apri || opz.su) {
    const pagina = relative(radice, esito.uscita).split(sep).map(encodeURIComponent).join('/');
    let server = null, indirizzo;
    if (opz.su) {
      if (!/^https?:\/\//.test(opz.su) || opz.servi !== undefined) { console.error('cancello: --su vuole un indirizzo http e non va insieme a --servi'); process.exit(2); }
      indirizzo = `${opz.su.replace(/\/+$/, '')}/${pagina}`;
      console.log(`CANCELLO già servito: ${indirizzo}`);
    } else {
      const {servi} = await import('./lib/servi.mjs');
      try { server = await servi(radice, {porta: opz.servi || 0, fresco: true}); } catch (e) { console.error(`cancello: la porta ${opz.servi} non è libera (${e.code || e.message})`); process.exit(2); }
      indirizzo = `http://127.0.0.1:${server.address().port}/${pagina}`;
      console.log(`CANCELLO servito: ${indirizzo} (solo da questa macchina, per ${ore} ore)`);
      setTimeout(() => { server.close(); process.exit(0); }, ore * 3600 * 1000);
    }
    if (opz.apri) {
      const {avvia, uscitaAudio} = await import('./lib/comune.mjs');
      if (!uscitaAudio()) console.log('  DA SAPERE qui non c\'è un\'uscita audio (né una scheda audio né un server PulseAudio o PipeWire): la finestra sarà muta. Se la pagina ha suono, chi decide non lo sentirà da questa finestra: va detto, e il suono va fatto ascoltare in un altro modo prima di chiedere una scelta');
      const b = await avvia('chromium', {finestra: true, args: ['--autoplay-policy=user-gesture-required']});
      const ctx = await b.newContext({viewport: null, locale: 'it-IT'}), p = await ctx.newPage();
      await p.goto(indirizzo); console.log(`CANCELLO aperto sullo schermo: si chiude con la finestra, al massimo fra tre ore${server ? '; il server resta acceso' : ''}`);
      await new Promise(r => { b.on('disconnected', r); ctx.on('close', r); p.on('close', () => { if (!ctx.pages().length) r(); }); setTimeout(r, 3 * 3600 * 1000); });
      await b.close().catch(() => {});
    }
  }
}
