#!/usr/bin/env node
// Il controllo del metodo sulla direzione (references/direzione.md): non soltanto il formato, ma le regole che una
// direzione corretta e ambiziosa deve rispettare. Non giudica la qualità visiva e non sceglie al posto del progetto.
//
//   node controlla-direzione.mjs direzione.json [--confronto confronto.json] [--json]
//
// Errori (uscita 2): manca un criterio di ambizione positivo o non ha destinazioni; una decisione esclude per un
// requisito funzionale (movimento ridotto, senza JavaScript, tastiera, testo grande…) invece di dargli un ripiego, o per
// frequenza/rarità; un requisito funzionale senza ripiego; una decisione presa solo da concorrenti diretti senza dire
// come resta riconoscibile; una regola citata che non esiste; un insieme di candidati che non lascia un solo valore;
// con --confronto, una caratteristica comune, una variante o una peculiarità senza destinazione né esclusione.
// Da rivedere (uscita 1): motivi che sembrano giustificare con la frequenza, valori d'identità senza candidati, regole
// proposte non ancora accolte, il riferimento più usato per l'identità è un concorrente diretto.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

export const ESITI = ['trasferita', 'adattata', 'esclusa', 'progettuale'];
export const MOTIVI_ESCLUSIONE = ['compito', 'vincolo', 'conflitto'];
export const REQUISITI_FUNZIONALI = ['movimento_ridotto', 'senza_js', 'tastiera', 'testo_grande', 'zoom', 'contrasto',
  'lettore_schermo', 'colori_forzati', 'prestazioni', 'rete_lenta', 'tocco', 'lingue'];
// Parole che di solito giustificano con la frequenza (italiano e inglese). «media» da sola no: vuol dire anche i media.
export const FREQUENZA = /\bmedian[ae]?\b|\bin media\b|\bla media\b|\bvalore medio\b|\bpiù (?:comune|frequente|diffus[oa]|usat[oa])\b|\bmaggioranza\b|\bla maggior parte\b|\bquasi tutti\b|\bricorren(?:te|za|ze|ti)\b|\bfrequen(?:te|za|ze|ti)\b|\b\d+\s*(?:siti|riferimenti|vincitori)?\s*su\s*\d+\b|\bmost (?:common|frequent|sites|references)\b|\bmajority\b|\baverage\b|\bmean\b|\b\d+\s*(?:of|out of)\s*\d+\b/i;

const testo = x => typeof x === 'string' && x.trim().length > 0;
const lista = x => Array.isArray(x) ? x : [];

export function controllaDirezione(d, {confronto = null} = {}) {
  const errori = [], rivedere = [];
  const err = (dove, msg) => errori.push(`${dove}: ${msg}`);
  const riv = (dove, msg) => rivedere.push(`${dove}: ${msg}`);
  if (!d || typeof d !== 'object' || Array.isArray(d)) return {errori: ['direzione: serve un oggetto JSON'], rivedere, riepilogo: null};
  if (d.versione !== 1) err('direzione', 'versione: 1 obbligatoria');

  const concorrenti = new Set(lista(d.concorrenti));
  const regole = new Set(lista(d.regole).map(r => r?.id).filter(testo));
  const proposte = new Set(lista(d.regole_proposte).map(r => r?.id).filter(testo));
  const decisioni = lista(d.decisioni);
  if (!Array.isArray(d.decisioni)) err('direzione', 'decisioni: elenco obbligatorio');

  // 1. Il criterio di ambizione: positivo, con un posto nello schermo e almeno una destinazione
  const ambizioni = lista(d.ambizione);
  if (!ambizioni.length) err('ambizione', 'manca un criterio di ambizione positivo (che cosa fa o mostra questo prodotto che nessun riferimento o concorrente mostra, per chi e dove compare); la sola distanza dai concorrenti non basta');
  const idAmbizione = new Set();
  for (const [i, a] of ambizioni.entries()) {
    const dove = `ambizione ${a?.id ?? `#${i + 1}`}`;
    if (!testo(a?.id) || idAmbizione.has(a.id)) { err(dove, 'id mancante o duplicato'); continue; }
    idAmbizione.add(a.id);
    if (!testo(a.cosa)) err(dove, '«cosa» obbligatorio: che cosa fa o mostra il prodotto, in positivo');
    if (!testo(a.dove)) err(dove, '«dove» obbligatorio: superficie, schermata e momento del percorso in cui compare');
    if (!lista(a.persone).some(testo)) err(dove, '«persone» obbligatorio: per chi conta');
    if (testo(a.cosa) && /^\s*(?:diverso|distinto|lontano|different|distinct)\b/i.test(a.cosa)) err(dove, 'il criterio è scritto come distanza dai concorrenti: scrivi che cosa fa o mostra, non da chi si distingue');
  }

  // 2. Le decisioni
  const ids = new Set(), servite = new Map([...idAmbizione].map(k => [k, 0]));
  const conteggio = Object.fromEntries(ESITI.map(e => [e, 0])), esclusePerMotivo = {};
  const soloDa = new Map(), soloDaIdentita = new Map();
  for (const [i, x] of decisioni.entries()) {
    const dove = `decisione ${x?.id ?? `#${i + 1}`}`;
    if (!x || typeof x !== 'object') { err(dove, 'serve un oggetto'); continue; }
    if (!testo(x.id) || ids.has(x.id)) err(dove, 'id mancante o duplicato'); else ids.add(x.id);
    if (!ESITI.includes(x.esito)) { err(dove, `esito non valido: uno fra ${ESITI.join(', ')}`); continue; }
    conteggio[x.esito]++;
    const fonti = lista(x.fonti);
    const motivi = [x.motivo, x.adattamento].filter(testo).join(' · ');
    if (x.esito !== 'esclusa') {
      if (!testo(x.destinazione)) err(dove, 'destinazione obbligatoria (token, componente, composizione, effetto, variante o superficie)');
      if (!testo(x.persona) || !testo(x.compito)) err(dove, 'persona e compito obbligatori: per chi vale e a che cosa serve');
    }
    if (x.esito === 'trasferita' || x.esito === 'adattata') {
      if (!fonti.length || !fonti.every(f => testo(f?.riferimento))) err(dove, 'fonti obbligatorie, ciascuna con il riferimento; una scelta senza fonte è «progettuale»');
    }
    if (x.esito === 'adattata' && !testo(x.adattamento)) err(dove, 'adattamento obbligatorio: che cosa cambia rispetto al riferimento e perché');
    if (x.esito === 'progettuale' && !testo(x.motivo)) err(dove, 'una scelta progettuale si motiva con persona, compito o ambizione');
    if (x.esito === 'esclusa') {
      if (!testo(x.motivo)) err(dove, 'un\'esclusione richiede il motivo');
      if (x.motivo_tipo === 'requisito_funzionale' || REQUISITI_FUNZIONALI.includes(x.motivo_tipo))
        err(dove, 'un requisito funzionale non è una ragione di esclusione: è un obbligo di ripiego. Trasferisci o adatta la peculiarità e descrivi il ripiego in «ripiego» (con «requisiti_funzionali»)');
      else if (/^(?:frequenza|rarit[aà]|ricorrenza|media|mediana)$/i.test(x.motivo_tipo || ''))
        err(dove, 'frequenza e rarità non sono ragioni di esclusione');
      else if (!MOTIVI_ESCLUSIONE.includes(x.motivo_tipo))
        err(dove, `motivo_tipo obbligatorio per un'esclusione: uno fra ${MOTIVI_ESCLUSIONE.join(', ')}`);
      esclusePerMotivo[x.motivo_tipo ?? 'senza tipo'] = (esclusePerMotivo[x.motivo_tipo ?? 'senza tipo'] || 0) + 1;
    }
    const requisiti = lista(x.requisiti_funzionali);
    for (const r of requisiti) if (!REQUISITI_FUNZIONALI.includes(r)) err(dove, `requisito funzionale sconosciuto «${r}»: uno fra ${REQUISITI_FUNZIONALI.join(', ')}`);
    if (requisiti.length && x.esito !== 'esclusa' && !testo(x.ripiego)) err(dove, `«ripiego» obbligatorio per ${requisiti.join(', ')}: l'equivalente che conserva informazione e controllo`);
    if (testo(motivi) && FREQUENZA.test(motivi)) riv(dove, `il motivo sembra appoggiarsi alla frequenza («${motivi.match(FREQUENZA)[0]}»): la frequenza descrive il campione, non giustifica una scelta. Motiva con persona, compito, vincolo o ambizione`);
    // Concorrenti diretti: una decisione presa solo da loro deve dire come il prodotto resta riconoscibile
    const rif = [...new Set(fonti.map(f => f?.riferimento).filter(testo))];
    if (x.esito !== 'esclusa' && rif.length && concorrenti.size && rif.every(r => concorrenti.has(r)) && !testo(x.distinzione))
      err(dove, `fonti solo da concorrenti diretti (${rif.join(', ')}): «distinzione» obbligatoria, cioè come il prodotto resta riconoscibile`);
    if (x.esito !== 'esclusa' && rif.length === 1) {
      soloDa.set(rif[0], (soloDa.get(rif[0]) || 0) + 1);
      if (x.identita) soloDaIdentita.set(rif[0], (soloDaIdentita.get(rif[0]) || 0) + 1);
    }
    for (const r of lista(x.regole)) {
      if (regole.has(r)) continue;
      if (proposte.has(r)) riv(dove, `cita la regola proposta ${r}, non ancora accolta fra le regole`);
      else err(dove, `cita la regola ${r}, che non esiste fra le regole né fra le proposte`);
    }
    for (const a of lista(x.ambizione)) { if (servite.has(a)) servite.set(a, servite.get(a) + 1); else err(dove, `serve l'ambizione ${a}, che non esiste`); }
    // L'insieme dei candidati, quando c'è: le eliminazioni devono lasciare un solo valore, quello scelto
    if (Array.isArray(x.candidati)) {
      const restano = x.candidati.filter(c => !testo(c?.eliminato_da));
      if (restano.length !== 1) err(dove, `i candidati lasciano ${restano.length} valori invece di uno: completa il criterio o dichiara la scelta progettuale`);
      else if (Object.hasOwn(x, 'valore') && JSON.stringify(restano[0].valore) !== JSON.stringify(x.valore)) err(dove, 'il candidato rimasto non è il valore scelto');
      for (const c of x.candidati) if (testo(c?.eliminato_da) && !regole.has(c.eliminato_da) && !idAmbizione.has(c.eliminato_da) && !proposte.has(c.eliminato_da) && !lista(d.criteri).some(k => k?.id === c.eliminato_da))
        err(dove, `candidato eliminato da «${c.eliminato_da}», che non è una regola, un criterio o un'ambizione`);
    } else if (x.identita && x.esito !== 'esclusa' && x.esito !== 'progettuale') riv(dove, 'valore d\'identità senza l\'insieme dei candidati e delle eliminazioni');
  }
  for (const [a, n] of servite) if (!n && !lista(ambizioni.find(x => x.id === a)?.destinazioni).some(testo)) err(`ambizione ${a}`, 'nessuna decisione la serve e non ha destinazioni: dove si vede nel sistema?');

  // 3. Concentrazione: quale riferimento è l'unica fonte di più decisioni (soprattutto d'identità)
  const ordina = m => [...m].sort((a, b) => b[1] - a[1]);
  const [primoIdentita, secondoIdentita] = ordina(soloDaIdentita);
  if (primoIdentita && primoIdentita[1] >= 2 && primoIdentita[1] > (secondoIdentita?.[1] ?? 0) && concorrenti.has(primoIdentita[0])) riv('concentrazione', `il riferimento più usato come unica fonte dei valori d'identità è il concorrente diretto ${primoIdentita[0]} (${primoIdentita[1]} decisioni): controlla che il risultato non ne riproduca l'identità`);

  // 4. Copertura del confronto: ogni comune, variante e peculiarità ha una destinazione o un'esclusione
  const copertura = {righe: 0, scoperte: 0};
  if (confronto) {
    const coperte = new Set();
    for (const x of decisioni) for (const f of lista(x?.fonti)) coperte.add(JSON.stringify([f?.caratteristica, f?.ambito, f?.riferimento]));
    const coperta = (c, a, siti) => siti.some(s => coperte.has(JSON.stringify([c, a, s])));
    for (const r of lista(confronto.confronti)) for (const v of lista(r.varianti)) {
      copertura.righe++;
      if (coperta(r.caratteristica, r.ambito, lista(v.siti))) continue;
      copertura.scoperte++;
      const tipo = r.comune_identica ? 'caratteristica comune' : v.singolare ? 'peculiarità' : 'variante';
      err(`confronto «${r.caratteristica}» (${r.ambito})`, `${tipo} di ${lista(v.siti).join(', ')} senza destinazione né esclusione`);
    }
  }
  const riepilogo = {decisioni: decisioni.length, esiti: conteggio, esclusioni_per_motivo: esclusePerMotivo,
    ambizione: [...servite].map(([id, n]) => ({id, decisioni: n})),
    unica_fonte: ordina(soloDa).slice(0, 5).map(([id, n]) => ({riferimento: id, decisioni: n, concorrente: concorrenti.has(id)})),
    unica_fonte_identita: ordina(soloDaIdentita).slice(0, 5).map(([id, n]) => ({riferimento: id, decisioni: n, concorrente: concorrenti.has(id)})),
    ...(confronto ? {copertura_confronto: copertura} : {})};
  return {errori, rivedere, riepilogo};
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const args = process.argv.slice(2), json = args.includes('--json');
  const i = args.indexOf('--confronto'), fileConfronto = i >= 0 ? args[i + 1] : null;
  const file = args.filter((a, k) => !a.startsWith('--') && (i < 0 || k !== i + 1))[0];
  if (!file || (i >= 0 && !fileConfronto)) { console.error('Uso: node controlla-direzione.mjs direzione.json [--confronto confronto.json] [--json]'); process.exit(2); }
  let r;
  try { r = controllaDirezione(JSON.parse(readFileSync(file, 'utf8')), {confronto: fileConfronto ? JSON.parse(readFileSync(fileConfronto, 'utf8')) : null}); }
  catch (e) { console.error(`Non leggibile: ${e.message}`); process.exit(2); }
  if (json) console.log(JSON.stringify(r, null, 1));
  else {
    for (const e of r.errori) console.log(`ERRORE ${e}`);
    for (const e of r.rivedere) console.log(`DA RIVEDERE ${e}`);
    if (r.riepilogo) {
      const s = r.riepilogo;
      console.log(`\n${s.decisioni} decisioni: ${Object.entries(s.esiti).map(([k, v]) => `${k} ${v}`).join(', ')}`);
      if (Object.keys(s.esclusioni_per_motivo).length) console.log(`esclusioni per motivo: ${Object.entries(s.esclusioni_per_motivo).map(([k, v]) => `${k} ${v}`).join(', ')}`);
      console.log(`ambizione: ${s.ambizione.map(a => `${a.id} servita da ${a.decisioni}`).join(', ') || 'nessuna'}`);
      if (s.unica_fonte_identita.length) console.log(`unica fonte dei valori d'identità: ${s.unica_fonte_identita.map(x => `${x.riferimento}${x.concorrente ? ' (concorrente)' : ''} ${x.decisioni}`).join(', ')}`);
      if (s.copertura_confronto) console.log(`copertura del confronto: ${s.copertura_confronto.righe - s.copertura_confronto.scoperte}/${s.copertura_confronto.righe} varianti con destinazione o esclusione`);
    }
    console.log(r.errori.length ? `\n${r.errori.length} errori del metodo` : r.rivedere.length ? `\nNessun errore; ${r.rivedere.length} punti da rivedere` : '\nNessun errore del metodo (la qualità visiva resta alla revisione)');
  }
  process.exitCode = r.errori.length ? 2 : r.rivedere.length ? 1 : 0;
}
