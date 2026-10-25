// Controprove dello storico: edizioni inventate in una cartella temporanea, con i casi che il confronto deve
// riconoscere. Uso: node scripts/storico-test.mjs
import {mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {carica, controlla, mappa, classe, statoTendenza, statoMisura, statoCategoria, contaSchede, latoNellaFinestra, aggrega} from './storico.mjs';
const qui = dirname(fileURLToPath(import.meta.url));
const root = mkdtempSync(join(tmpdir(), 'storico-prova-')); let n = 0;
const prova = (nome, fatto) => { fatto(); n++; console.log(`ok  ${nome}`); };
const t = (id, siti, extra = {}) => ({id, nome: id, dimensioni: ['colore'], siti, campione: 20, rilevato: 'schede', fonte: 'prova', ...extra});
const ed = (anno, tendenze, extra = {}) => ({edizione: anno, consultato: `${anno}-10-01`, fonte: 'prova', campione: {progetti_unici: 20}, metodi: ['schede'], categorie: [{gruppo: 'G', nome: 'Visual Design'}, {gruppo: 'G', nome: 'Navigation'}], tendenze, ...extra});
const scrivi = edizioni => {
  rmSync(join(root, 'edizioni'), {recursive: true, force: true}); mkdirSync(join(root, 'edizioni'), {recursive: true});
  writeFileSync(join(root, 'dimensioni.json'), JSON.stringify({_nota: 'prova', colore: 'colori', movimento: 'movimento'}));
  for (const e of edizioni) writeFileSync(join(root, 'edizioni', `${e.edizione}.json`), JSON.stringify(e));
  return carica(root);
};
try {
  const storia = scrivi([
    ed(2024, [t('sempre', 10), t('cala', 10), t('sparisce', 8), t('vecchia', 6)]),
    ed(2025, [t('sempre', 11), t('cala', 9), t('sparisce', 7), t('vecchia', 6), t('due-anni', 5)]),
    ed(2026, [t('sempre', 10), t('cala', 3), t('nuova', 6), t('erede', 7, {sostituisce: 'vecchia'}), t('due-anni', 9), t('misurata', 5, {rilevato: 'misura'})],
      {metodi: ['schede', 'misura'], categorie: [{gruppo: 'G', nome: 'Visual Design'}, {gruppo: 'G', nome: 'Navigation & Structure', era: 'Navigation'}, {gruppo: 'G', nome: 'Best Use of AI'}],
       misure: [{id: 'durata', nome: 'durata', dimensione: 'movimento', valore: 300, unita: 'ms', campione: 20, metodo: 'prova'}]}),
  ]);
  const [e24, e25, e26] = storia.edizioni; const trova = (e, id) => e.tendenze.find(x => x.id === id) ?? null;
  prova('una storia ben fatta passa il controllo', () => assert.deepEqual(controlla(storia), []));
  prova('evergreen solo dopo tre edizioni di fila, e sopra il 20% nell\'ultima', () => { assert.equal(classe('sempre', storia.edizioni), 'evergreen'); assert.equal(classe('cala', storia.edizioni), 'stabile'); });
  prova('due edizioni di fila: stabile; una sola: dell\'anno', () => { assert.equal(classe('due-anni', storia.edizioni), 'stabile'); assert.equal(classe('nuova', storia.edizioni), 'dell\'anno'); });
  prova('presente nelle due edizioni prima e non nell\'ultima: in uscita', () => assert.equal(classe('sparisce', storia.edizioni), 'in uscita'));
  prova('confermata, in crescita, in calo, scomparsa, aggiunta', () => {
    assert.equal(statoTendenza(trova(e25, 'sempre'), trova(e26, 'sempre'), e25), 'confermata');
    assert.equal(statoTendenza(trova(e25, 'due-anni'), trova(e26, 'due-anni'), e25), 'in crescita');
    assert.equal(statoTendenza(trova(e25, 'cala'), trova(e26, 'cala'), e25), 'in calo');
    assert.equal(statoTendenza(trova(e25, 'sparisce'), null, e25), 'scomparsa');
    assert.equal(statoTendenza(null, trova(e26, 'nuova'), e25), 'aggiunta');
  });
  prova('una copia d\'archivio vale se è fino a un anno prima o 90 giorni dopo la data chiesta; il vivo di oggi no', () => {
    const m = (lato, misurato = '2026-10-25T10:00:00Z') => ({archivio: {chiesta: '20250422'}, misurato, computer: lato});
    assert.equal(latoNellaFinestra(m({copia: '20250422225322'}), 'computer'), true);
    assert.equal(latoNellaFinestra(m({copia: '20241220000000'}), 'computer'), true);
    assert.equal(latoNellaFinestra(m({copia: '20260712211434'}), 'computer'), false);
    assert.equal(latoNellaFinestra(m({copia: null, pagina: 'archivio'}), 'computer'), false);
    assert.equal(latoNellaFinestra(m({pagina: 'vivo: la copia d\'archivio non si apre'}), 'computer'), false);
    assert.equal(latoNellaFinestra({misurato: '2026-10-25', computer: {pagina: 'vivo'}}, 'computer'), true);
  });
  prova('il testo gigante conta solo i siti misurati con il dato: quelli senza restano fuori dal campione', () => {
    const d = mkdtempSync(join(tmpdir(), 'grande-'));
    writeFileSync(join(d, 'a.json'), JSON.stringify({nome: 'a', computer: {tipografia: {grande: {px: 200}}}}));
    writeFileSync(join(d, 'b.json'), JSON.stringify({nome: 'b', computer: {tipografia: {grande: {px: 60}}}}));
    writeFileSync(join(d, 'c.json'), JSON.stringify({nome: 'c', computer: {tipografia: {}}}));
    const g = aggrega(d, 2027).tendenze.find(x => x.id === 'testo-gigante');
    assert.equal(g.siti, 1); assert.equal(g.campione, 2);
    writeFileSync(join(d, 'a.json'), JSON.stringify({nome: 'a', computer: {tipografia: {}}})); rmSync(join(d, 'b.json'));
    assert.equal(aggrega(d, 2027).tendenze.find(x => x.id === 'testo-gigante'), undefined);
    rmSync(d, {recursive: true});
  });
  prova('una quota che cambia di più di un terzo ma entro 12 punti resta confermata, e lo dice', () => {
    const a = {id: 'x', siti: 3, campione: 30, rilevato: 'schede'}, b = {id: 'x', siti: 5, campione: 30, rilevato: 'schede'};
    assert.equal(statoTendenza(a, b, e25), 'confermata, differenza entro il margine');
  });
  prova('cambiata: la nuova prende il posto della vecchia, e la vecchia lo dice', () => {
    assert.match(statoTendenza(null, trova(e26, 'erede'), e25), /prende il posto di «vecchia»/);
    assert.match(statoTendenza(trova(e25, 'vecchia'), null, e25, 'erede'), /cambiata in «erede»/);
  });
  prova('un metodo nuovo dà «prima misura», non «aggiunta»', () => assert.equal(statoTendenza(null, trova(e26, 'misurata'), e25), 'prima misura'));
  prova('aggiornata quando lo stesso meccanismo cambia forma', () => assert.match(statoTendenza(trova(e25, 'sempre'), {...trova(e26, 'sempre'), aggiornata: 'raggi più piccoli'}, e25), /aggiornata: raggi più piccoli/));
  prova('le misure: entro il 15% confermate, oltre aggiornate con la differenza', () => {
    assert.equal(statoMisura({valore: 300}, {valore: 320}), 'confermata');
    assert.equal(statoMisura({valore: 300}, {valore: 450}), 'aggiornata (+50%)');
    assert.equal(statoMisura(null, {valore: 1}), 'prima misura');
    // un valore piccolo che cambia di poco in assoluto resta confermato anche se in proporzione cambia molto
    assert.equal(statoMisura({valore: 2, unita: 'px'}, {valore: 0, unita: 'px'}), 'confermata');
    assert.equal(statoMisura({valore: 40, unita: 'px'}, {valore: 60, unita: 'px'}), 'aggiornata (+50%)');
    assert.equal(statoMisura({valore: 57.5, q1: 32, q3: 70.5, unita: 'px'}, {valore: 41, unita: 'px'}), 'confermata, dentro la metà centrale dell\'anno prima');
    assert.equal(statoMisura({valore: 300, q1: 250, q3: 400, unita: 'ms'}, {valore: 600, unita: 'ms'}), 'aggiornata (+100%)');
  });
  prova('le categorie: confermata, rinominata, nuova', () => {
    const [vd, nav, ai] = e26.categorie;
    assert.equal(statoCategoria(vd, e25), 'confermata'); assert.match(statoCategoria(nav, e25), /rinominata/); assert.equal(statoCategoria(ai, e25), 'nuova');
  });
  prova('la mappa mette le classi e gli stati al loro posto', () => {
    const m = mappa(storia);
    assert.match(m, /evergreen: 1/); assert.match(m, /\| sparisce \| 8\/20 \(40%\) \| 7\/20 \(35%\) \| — \| scomparsa \| in uscita \|/);
    assert.match(m, /rinominata \(era «Navigation»\)/); assert.match(m, /cambiata in «erede»/);
  });
  prova('il controllo trova dimensione sconosciuta, siti oltre il campione, sostituzione inesistente, metodo non dichiarato', () => {
    const rotta = scrivi([ed(2025, [t('a', 5)]), ed(2026, [t('b', 25), t('c', 5, {dimensioni: ['radius']}), t('d', 5, {sostituisce: 'fantasma'}), t('e', 5, {rilevato: 'occhio'})])]);
    const no = controlla(rotta).join('\n');
    assert.match(no, /siti ≤ campione/); assert.match(no, /dimensione sconosciuta «radius»/); assert.match(no, /fantasma/); assert.match(no, /«rilevato»/);
  });
  prova('conta-schede: conta i «si», tiene i «non si vede» nel campione, segnala gli esiti mancanti', () => {
    const dir = join(root, 'schede'); mkdirSync(dir, {recursive: true});
    writeFileSync(join(dir, 'a.json'), JSON.stringify({sito: 'a', meccanismi: {sempre: {esito: 'si', foto: 'c-01'}, cala: {esito: 'non si vede'}}, nuovi: [{famiglia: 'movimento', elemento: 'x', foto: 'c-02'}]}));
    writeFileSync(join(dir, 'b.json'), JSON.stringify({sito: 'b', meccanismi: {sempre: {esito: 'si'}, cala: {esito: 'no'}}}));
    const r = contaSchede(dir, 2027, [{id: 'sempre', nome: 'sempre'}, {id: 'cala', nome: 'cala'}, {id: 'nuova', nome: 'nuova'}], null);
    writeFileSync(join(dir, 'c.json'), JSON.stringify({sito: 'c', meccanismi: {sempre: {esito: 'non si vede'}, cala: {esito: 'non si vede'}}}));
    const conVuota = contaSchede(dir, 2027, [{id: 'sempre', nome: 'sempre'}, {id: 'cala', nome: 'cala'}], null);
    assert.equal(conVuota.tendenze[0].campione, 2); assert.deepEqual(conVuota.senza_niente_da_giudicare, ['c']);
    const solo = contaSchede(dir, 2027, [{id: 'sempre', nome: 'sempre'}, {id: 'cala', nome: 'cala'}], new Set(['sempre']));
    assert.deepEqual(solo.tendenze.map(x => x.id), ['sempre']); assert.deepEqual(solo.non_contati_dalle_foto, ['cala']);
    const s = id => r.tendenze.find(x => x.id === id);
    assert.deepEqual([s('sempre').siti, s('sempre').campione, s('cala').siti, s('cala').non_si_vede], [2, 2, 0, 1]);
    assert.equal(r.senza_esito.length, 2); assert.equal(r.nuovi[0].sito, 'a');
  });
  prova('da riga di comando: lo storico rotto esce con 1, quello vero della skill con 0', () => {
    const r1 = spawnSync(process.execPath, [resolve(qui, 'storico.mjs'), 'controlla'], {encoding: 'utf8', env: {...process.env, STORICO: root}});
    assert.equal(r1.status, 1);
    const r0 = spawnSync(process.execPath, [resolve(qui, 'storico.mjs'), 'controlla'], {encoding: 'utf8'});
    assert.equal(r0.status, 0, r0.stdout);
  });
  console.log(`${n} controprove dello storico passate.`);
} finally { rmSync(root, {recursive: true, force: true}); }
