// Lo storico delle tendenze dei vincitori Webby (storico/LEGGIMI.md): controlla le edizioni, le confronta anno su anno e
// scrive storico/MAPPA.md, la mappa di ciò che è evergreen, stabile, dell'anno o in uscita.
// Uso: node scripts/storico.mjs controlla | mappa | aggrega <cartella dei risultati di misura-vincitori> <anno>
//      STORICO=<cartella> per lavorare su un'altra cartella (le prove usano questo).
import {readFileSync, writeFileSync, readdirSync, existsSync} from 'node:fs';
import {join, resolve, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

const CARTELLA = resolve(process.env.STORICO || join(dirname(fileURLToPath(import.meta.url)), '..', 'storico'));
// Le regole, uguali per ogni anno (storico/LEGGIMI.md, «Le regole del confronto»)
export const REGOLE = {
  presenza: {quota: 0.1, siti: 3},      // sotto questa soglia una tendenza non conta come presente
  evergreen: {edizioni: 3, quota: 0.2},  // presente in almeno 3 edizioni di fila fino all'ultima, e nell'ultima almeno al 20%
  variazione: 1 / 3,                     // la quota che cresce o cala di più di un terzo
  tolleranzaMisure: 0.15,                // una misura che si sposta di più del 15% è aggiornata
};

const leggi = f => JSON.parse(readFileSync(f, 'utf8'));
export function carica(cartella = CARTELLA) {
  const dimensioni = Object.keys(leggi(join(cartella, 'dimensioni.json'))).filter(k => !k.startsWith('_'));
  const dir = join(cartella, 'edizioni');
  const edizioni = (existsSync(dir) ? readdirSync(dir) : []).filter(f => /^\d{4}\.json$/.test(f)).sort().map(f => leggi(join(dir, f)));
  return {dimensioni, edizioni};
}

// ---------- controlla ----------
export function controlla({dimensioni, edizioni}) {
  const no = [];
  const anni = edizioni.map(e => e.edizione);
  edizioni.forEach((e, k) => {
    const dove = `edizione ${e.edizione ?? '?'}`;
    if (!Number.isInteger(e.edizione)) no.push(`${dove}: manca l'anno`);
    for (const campo of ['consultato', 'fonte', 'campione', 'categorie', 'tendenze']) if (e[campo] == null) no.push(`${dove}: manca «${campo}»`);
    if (!e.metodi?.length) no.push(`${dove}: manca «metodi» (come sono state rilevate le tendenze)`);
    const visti = new Set();
    for (const t of e.tendenze || []) {
      const d = `${dove}, tendenza «${t.id}»`;
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(t.id || '')) no.push(`${d}: id non valido (minuscole e trattini)`);
      if (visti.has(t.id)) no.push(`${d}: id ripetuto`); visti.add(t.id);
      if (!t.nome) no.push(`${d}: manca il nome`);
      if (!t.dimensioni?.length) no.push(`${d}: nessuna dimensione`);
      for (const x of t.dimensioni || []) if (!dimensioni.includes(x)) no.push(`${d}: dimensione sconosciuta «${x}» (vedi dimensioni.json)`);
      if (!Number.isInteger(t.siti) || !Number.isInteger(t.campione) || t.siti < 0 || t.siti > t.campione) no.push(`${d}: siti e campione devono essere interi, con siti ≤ campione`);
      if (!e.metodi?.includes(t.rilevato)) no.push(`${d}: «rilevato» deve essere uno dei metodi dell'edizione (${(e.metodi || []).join(', ')})`);
      if (!t.fonte) no.push(`${d}: manca la fonte`);
      const prima = edizioni[k - 1];
      for (const s of [].concat(t.sostituisce || [])) if (!prima?.tendenze?.some(p => p.id === s)) no.push(`${d}: sostituisce «${s}», che non c'è nell'edizione prima`);
    }
    for (const m of e.misure || []) {
      const d = `${dove}, misura «${m.id}»`;
      if (!dimensioni.includes(m.dimensione)) no.push(`${d}: dimensione sconosciuta «${m.dimensione}»`);
      if (typeof m.valore !== 'number' || !m.unita || !Number.isInteger(m.campione) || !m.metodo) no.push(`${d}: servono valore numerico, unità, campione e metodo`);
    }
    for (const c of e.categorie || []) if (!c.gruppo || !c.nome) no.push(`${dove}: una categoria senza gruppo o nome`);
  });
  if (new Set(anni).size !== anni.length) no.push('due edizioni con lo stesso anno');
  return no;
}

// ---------- confronta ----------
const quota = t => t.siti / t.campione;
const presente = t => !!t && quota(t) >= REGOLE.presenza.quota && t.siti >= REGOLE.presenza.siti;
export function statoTendenza(prima, ora, edPrima, idOra) {
  if (!edPrima) return 'prima edizione';
  const sostituita = edPrima && ora === null && idOra;
  if (sostituita) return `cambiata in «${idOra}»`;
  if (ora && !prima) {
    if (ora.sostituisce) return `cambiata: prende il posto di «${[].concat(ora.sostituisce).join('», «')}»`;
    return edPrima.metodi?.includes(ora.rilevato) ? 'aggiunta' : 'prima misura';
  }
  if (prima && !ora) return 'scomparsa';
  if (!prima && !ora) return '';
  const metodo = prima.rilevato !== ora.rilevato ? ' (metodo cambiato)' : '';
  if (ora.aggiornata) return `aggiornata: ${ora.aggiornata}${metodo}`;
  const r = quota(ora) / quota(prima);
  if (r >= 1 + REGOLE.variazione) return `in crescita${metodo}`;
  if (r <= 1 - REGOLE.variazione) return `in calo${metodo}`;
  return `confermata${metodo}`;
}
export function classe(id, edizioni) {
  const ultima = edizioni.at(-1);
  let fila = 0;
  for (let k = edizioni.length - 1; k >= 0; k--) { const t = edizioni[k].tendenze.find(x => x.id === id); if (presente(t)) fila++; else break; }
  const tUltima = ultima.tendenze.find(x => x.id === id);
  if (fila >= REGOLE.evergreen.edizioni && quota(tUltima) >= REGOLE.evergreen.quota) return 'evergreen';
  if (fila >= 2) return 'stabile';
  if (fila === 1) return 'dell\'anno';
  // non presente nell'ultima: in uscita se lo era nelle due prima
  const prima = edizioni.slice(0, -1);
  let filaPrima = 0;
  for (let k = prima.length - 1; k >= 0; k--) { if (presente(prima[k].tendenze.find(x => x.id === id))) filaPrima++; else break; }
  return filaPrima >= 2 ? 'in uscita' : 'sotto soglia';
}
export function statoMisura(prima, ora) {
  if (!ora) return prima ? 'non misurata' : '';
  if (!prima) return 'prima misura';
  const d = (ora.valore - prima.valore) / Math.abs(prima.valore || 1);
  return Math.abs(d) <= REGOLE.tolleranzaMisure ? 'confermata' : `aggiornata (${d > 0 ? '+' : ''}${Math.round(d * 100)}%)`;
}
export function statoCategoria(c, edPrima) {
  if (!edPrima) return 'prima edizione';
  if (c.era && edPrima.categorie.some(p => p.gruppo === c.gruppo && p.nome === c.era)) return `rinominata (era «${c.era}»)`;
  return edPrima.categorie.some(p => p.gruppo === c.gruppo && p.nome === c.nome) ? 'confermata' : 'nuova';
}

// ---------- mappa ----------
const pct = t => `${t.siti}/${t.campione} (${Math.round(quota(t) * 100)}%)`;
export function mappa({dimensioni, edizioni}) {
  const anni = edizioni.map(e => e.edizione); const ultima = edizioni.at(-1);
  const r = [];
  r.push('# Mappa delle tendenze dei vincitori Webby', '', `Generata da \`scripts/storico.mjs mappa\` il ${new Date().toISOString().slice(0, 10)}: non si modifica a mano. Le regole sono in \`LEGGIMI.md\`.`, '');
  r.push(`Edizioni: ${edizioni.map(e => `**${e.edizione}** (${e.campione?.progetti_unici ?? '?'} progetti, ${e.categorie.length} categorie)`).join(', ')}.`, '');
  const ids = [...new Set(edizioni.flatMap(e => e.tendenze.map(t => t.id)))];
  // le tendenze sostituite stanno con quella che le ha sostituite
  const classi = Object.fromEntries(ids.map(id => [id, classe(id, edizioni)]));
  const conta = c => ids.filter(id => classi[id] === c).length;
  r.push('## In breve', '');
  if (edizioni.length < REGOLE.evergreen.edizioni) r.push(`Le edizioni sono ${edizioni.length}: per dire «evergreen» ne servono ${REGOLE.evergreen.edizioni} di fila. Finché mancano, la mappa dice solo ciò che c'è e quanto è diffuso.`, '');
  r.push(`- evergreen: ${conta('evergreen')}`, `- stabili (due edizioni di fila): ${conta('stabile')}`, `- dell'anno (solo nell'ultima): ${conta('dell\'anno')}`, `- in uscita: ${conta('in uscita')}`, `- sotto soglia: ${conta('sotto soglia')}`, '');
  const ordine = ['evergreen', 'stabile', 'dell\'anno', 'in uscita', 'sotto soglia'];
  r.push('## Per dimensione', '');
  for (const dim of dimensioni) {
    const qui = ids.filter(id => edizioni.some(e => e.tendenze.find(t => t.id === id)?.dimensioni.includes(dim)));
    if (!qui.length) { r.push(`### ${dim}`, '', `Nessuna tendenza registrata${ultima.lacune?.length ? ' (vedi le lacune)' : ''}.`, ''); continue; }
    qui.sort((a, b) => ordine.indexOf(classi[a]) - ordine.indexOf(classi[b]) || (ultima.tendenze.find(t => t.id === b)?.siti ?? 0) / (ultima.tendenze.find(t => t.id === b)?.campione ?? 1) - (ultima.tendenze.find(t => t.id === a)?.siti ?? 0) / (ultima.tendenze.find(t => t.id === a)?.campione ?? 1));
    r.push(`### ${dim}`, '', `| Tendenza | ${anni.join(' | ')} | Rispetto all'anno prima | Classe |`, `|---|${anni.map(() => '---').join('|')}|---|---|`);
    for (const id of qui) {
      const nome = [...edizioni].reverse().map(e => e.tendenze.find(t => t.id === id)).find(Boolean).nome;
      const celle = edizioni.map(e => { const t = e.tendenze.find(x => x.id === id); return t ? pct(t) : '—'; });
      const k = edizioni.length - 1;
      const sostituta = ultima.tendenze.find(t => [].concat(t.sostituisce || []).includes(id));
      const stato = statoTendenza(edizioni[k - 1]?.tendenze.find(t => t.id === id), sostituta ? null : ultima.tendenze.find(t => t.id === id) ?? null, edizioni[k - 1], sostituta?.id);
      r.push(`| ${nome} | ${celle.join(' | ')} | ${stato} | ${classi[id]} |`);
    }
    r.push('');
  }
  const mids = [...new Set(edizioni.flatMap(e => (e.misure || []).map(m => m.id)))];
  if (mids.length) {
    r.push('## Le misure', '', `| Misura | ${anni.join(' | ')} | Rispetto all'anno prima |`, `|---|${anni.map(() => '---').join('|')}|---|`);
    for (const id of mids) {
      const m = [...edizioni].reverse().map(e => (e.misure || []).find(x => x.id === id)).find(Boolean);
      const celle = edizioni.map(e => { const x = (e.misure || []).find(y => y.id === id); return x ? `${x.valore} ${x.unita}${x.q1 != null ? ` (${x.q1}–${x.q3})` : ''}, n=${x.campione}` : '—'; });
      const k = edizioni.length - 1;
      r.push(`| ${m.nome} | ${celle.join(' | ')} | ${k ? statoMisura((edizioni[k - 1].misure || []).find(x => x.id === id), (ultima.misure || []).find(x => x.id === id)) : 'prima edizione'} |`);
    }
    r.push('');
  }
  r.push('## Le categorie', '', `| Gruppo | Categoria | ${anni.join(' | ')} |`, `|---|---|${anni.map(() => '---').join('|')}|`);
  const chiavi = [...new Map(edizioni.flatMap(e => e.categorie.map(c => [`${c.gruppo}|${c.nome}`, c]))).values()];
  for (const c of chiavi) r.push(`| ${c.gruppo} | ${c.nome} | ${edizioni.map((e, k) => { const q = e.categorie.find(x => x.gruppo === c.gruppo && x.nome === c.nome); return q ? statoCategoria(q, edizioni[k - 1]) : (edizioni[k + 1]?.categorie.some(x => x.era === c.nome) ? 'rinominata dopo' : '—'); }).join(' | ')} |`);
  r.push('');
  const errori = ultima.errori_ricorrenti || [];
  if (errori.length) r.push('## Errori che ricorrono fra i vincitori (da non prendere)', '', ...errori.map(x => `- ${x.nome} (${x.dimensioni.join(', ')})`), '');
  r.push(`## Lacune dell'edizione ${ultima.edizione}`, '', ...(ultima.lacune || []).map(x => `- ${x}`), '');
  r.push('## Che cosa cambia, edizione per edizione', '', ...[...edizioni].reverse().map(e => `- **${e.edizione}**: ${e.cosa_cambia || '—'}`), '');
  return r.join('\n');
}

// ---------- aggrega i risultati di misura-vincitori.mjs in tendenze e misure per un'edizione ----------
export function aggrega(cartella, anno) {
  const siti = readdirSync(cartella).filter(f => f.endsWith('.json')).map(f => leggi(join(cartella, f))).filter(s => s.computer && !s.errore);
  const n = siti.length; const fonte = `misura-vincitori.mjs, ${n} siti, ${cartella}`;
  const tendenze = []; const misure = [];
  const presenza = (id, nome, dimensioni, f) => tendenze.push({id, nome, dimensioni, siti: siti.filter(s => { try { return f(s); } catch { return false; } }).length, campione: n, rilevato: 'misura-vincitori', fonte});
  presenza('scena-3d-webgl', 'Una scena 3D in WebGL nella pagina', ['tecnologie', 'immagini'], s => s.computer.tecnologie.webgl);
  presenza('video-nella-pagina', 'Video nella pagina', ['immagini'], s => s.computer.tecnologie.video > 0);
  presenza('sfocatura-dietro', 'Sfocatura di ciò che sta dietro (backdrop-filter)', ['materiali'], s => s.computer.materiali.sfocature > 0);
  presenza('fusione-dei-livelli', 'Livelli fusi (mix-blend-mode)', ['materiali'], s => s.computer.materiali.fusioni > 0);
  presenza('gradienti', 'Sfumature e gradienti sulle superfici', ['materiali', 'colore'], s => s.computer.materiali.gradienti > 0);
  presenza('ombre-morbide', 'Ombre morbide', ['materiali'], s => s.computer.materiali.ombreMorbide > 0);
  presenza('pezzi-fermi-mentre-scorri', 'Pezzi fermi mentre la pagina scorre (sticky)', ['impaginazione', 'navigazione'], s => s.computer.impaginazione.sticky > 0);
  presenza('azione-ferma-in-basso-al-telefono', 'Un\'azione ferma in basso al telefono', ['navigazione', 'impaginazione'], s => s.telefono?.impaginazione.azioneFermaInBasso);
  presenza('animazioni-legate-allo-scorrimento', 'Animazioni legate allo scorrimento in CSS (scroll e view timeline)', ['movimento', 'tecnologie'], s => s.computer.tecnologie.scrollTimeline);
  presenza('view-transitions', 'Passaggi fra viste con le View Transitions', ['movimento', 'tecnologie'], s => s.computer.tecnologie.viewTransitions);
  presenza('animazioni-lottie', 'Animazioni Lottie', ['movimento', 'tecnologie'], s => s.computer.tecnologie.librerie.lottie);
  presenza('scorrimento-morbido-con-libreria', 'Scorrimento morbido con una libreria', ['movimento', 'tecnologie'], s => s.computer.tecnologie.librerie.lenis || s.computer.tecnologie.librerie.locomotive);
  presenza('gsap', 'Animazioni con GSAP', ['movimento', 'tecnologie'], s => s.computer.tecnologie.librerie.gsap);
  presenza('animazioni-continue', 'Almeno un\'animazione che non finisce', ['movimento'], s => s.computer.movimento.continue > 0);
  presenza('regole-movimento-ridotto', 'Regole per «riduci il movimento» nei fogli di stile', ['accessibilita', 'movimento'], s => s.computer.movimento.regoleRidotto > 0);
  presenza('pulsanti-a-pillola', 'Pulsanti a pillola (angoli tondi quanto metà dell\'altezza)', ['forme'], s => s.computer.forme.quotaPillole >= 0.5);
  presenza('tema-scuro', 'Pagina scura (fondo con luminanza sotto 0,2)', ['colore'], s => s.computer.colore.fondoLuminanza < 0.2);
  presenza('fondo-caldo-color-carta', 'Fondo caldo color carta o crema', ['colore'], s => s.computer.colore.fondoCaldo);
  presenza('icone-piene', 'Icone piccole piene più che a linea', ['forme', 'immagini'], s => s.computer.icone.piene > s.computer.icone.aLinea);
  presenza('icone-a-linea', 'Icone piccole a linea più che piene', ['forme', 'immagini'], s => s.computer.icone.aLinea > s.computer.icone.piene);
  const distr = (id, nome, dimensione, unita, f) => {
    const v = siti.map(s => { try { return f(s); } catch { return null; } }).filter(x => typeof x === 'number' && Number.isFinite(x)).sort((a, b) => a - b);
    if (!v.length) return;
    const q = p => { const i = (v.length - 1) * p, a = Math.floor(i); return +(v[a] + (v[Math.min(a + 1, v.length - 1)] - v[a]) * (i - a)).toFixed(1); };
    misure.push({id, nome, dimensione, valore: q(.5), unita, q1: q(.25), q3: q(.75), campione: v.length, metodo: 'misura-vincitori.mjs: mediana per sito, poi mediana e quartili fra i siti (interpolazione lineare)', fonte});
  };
  distr('durata-transizioni', 'Durata delle transizioni dichiarate (mediana delle mediane per sito)', 'movimento', 'ms', s => s.computer.movimento.durataMediana);
  distr('titolo-h1-computer', 'Corpo del titolo h1 al computer (1440 px)', 'tipografia', 'px', s => s.computer.tipografia.h1);
  distr('titolo-h1-telefono', 'Corpo del titolo h1 al telefono (390 px)', 'tipografia', 'px', s => s.telefono.tipografia.h1);
  distr('corpo-del-testo', 'Corpo del testo corrente al computer', 'tipografia', 'px', s => s.computer.tipografia.testo);
  distr('famiglie-di-caratteri', 'Famiglie di caratteri caricate per pagina', 'tipografia', 'famiglie', s => s.computer.tipografia.famiglieCaricate);
  distr('raggio-dei-pulsanti', 'Raggio degli angoli dei pulsanti (non a pillola)', 'forme', 'px', s => s.computer.forme.raggioPulsanti);
  distr('raggio-delle-schede', 'Raggio degli angoli delle schede e dei riquadri', 'forme', 'px', s => s.computer.forme.raggioSchede);
  distr('altezza-dei-tasti-telefono', 'Altezza dei tasti al telefono', 'dimensioni', 'px', s => s.telefono.dimensioni.altezzaTasti);
  distr('larghezza-del-testo', 'Larghezza dei paragrafi al computer', 'impaginazione', 'px', s => s.computer.impaginazione.larghezzaTesto);
  distr('colori-di-fondo', 'Colori di fondo distinti e non grigi per pagina', 'colore', 'colori', s => s.computer.colore.coloriDiFondo);
  return {edizione: anno, metodi: ['misura-vincitori'], tendenze, misure};
}

// ---------- da riga di comando ----------
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [comando, a, b] = process.argv.slice(2);
  if (comando === 'aggrega') { console.log(JSON.stringify(aggrega(resolve(a), +b), null, 1)); process.exit(0); }
  const dati = carica();
  const no = controlla(dati);
  if (no.length) { console.log(no.join('\n') + `\n${no.length} cose da sistemare nello storico`); process.exit(1); }
  if (comando === 'mappa') { writeFileSync(join(CARTELLA, 'MAPPA.md'), mappa(dati)); console.log(`Scritta ${join(CARTELLA, 'MAPPA.md')}: ${dati.edizioni.length} edizioni`); }
  else console.log(`Storico in ordine: ${dati.edizioni.length} edizioni, ${dati.edizioni.reduce((s, e) => s + e.tendenze.length, 0)} tendenze`);
}
