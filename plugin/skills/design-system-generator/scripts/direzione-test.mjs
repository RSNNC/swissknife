// Regressioni e controprove di controlla-direzione.mjs: ogni controllo deve dire NO sul difetto iniettato e ok senza.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {controllaDirezione} from './controlla-direzione.mjs';
import {confronta} from './confronta-riferimenti.mjs';

let n = 0;
const prova = (nome, fn) => { fn(); console.log(`ok ${++n} ${nome}`); };
const base = () => ({
  versione: 1,
  concorrenti: ['C1'],
  criteri: [{id: 'K1', testo: 'leggibile alla distanza del compito'}],
  regole: [{id: 'RG1', testo: 'il colore d\'azione compare solo su ciò che si tocca'}],
  ambizione: [{id: 'A1', cosa: 'mostra mentre succede il lavoro che il servizio fa per la persona', persone: ['chi usa il prodotto ogni giorno'], dove: 'schermata principale, dopo il primo invio'}],
  decisioni: [
    {id: 'D1', esito: 'trasferita', fonti: [{riferimento: 'R1', caratteristica: 'scena legata allo scorrimento', ambito: 'home desktop'}], destinazione: 'composizione della home', persona: 'chi scopre', compito: 'capire che cosa fa il servizio', motivo: 'mostra il lavoro in corso', ambizione: ['A1'], requisiti_funzionali: ['movimento_ridotto', 'senza_js'], ripiego: 'sequenza di immagini ferme con didascalie, stessa informazione'},
    {id: 'D2', esito: 'adattata', fonti: [{riferimento: 'R2', caratteristica: 'titolo che si scrive', ambito: 'home telefono'}], destinazione: 'titolo della home', persona: 'chi scopre', compito: 'leggere la promessa', adattamento: 'scrive una sola volta, poi resta fermo', regole: ['RG1']},
    {id: 'D3', esito: 'esclusa', fonti: [{riferimento: 'R3', caratteristica: 'suono all\'arrivo', ambito: 'home desktop'}], motivo: 'il compito si svolge in ufficio condiviso', motivo_tipo: 'compito'},
    {id: 'D4', esito: 'progettuale', destinazione: 'token colore azione', persona: 'chi usa il prodotto ogni giorno', compito: 'trovare l\'azione', motivo: 'nessun riferimento dà un valore che serve A1', identita: true},
    {id: 'D5', esito: 'trasferita', fonti: [{riferimento: 'C1', caratteristica: 'griglia densa', ambito: 'pannello desktop'}], destinazione: 'griglia del pannello', persona: 'chi amministra', compito: 'confrontare righe', distinzione: 'ritmo verticale e carattere diversi dal concorrente', identita: true,
      candidati: [{valore: 8, fonte: 'C1'}, {valore: 4, fonte: 'R2', eliminato_da: 'K1'}], valore: 8},
  ],
});
const errori = (d, opz) => controllaDirezione(d, opz).errori.join('\n');

prova('una direzione corretta passa senza errori', () => assert.equal(errori(base()), ''));
prova('manca il criterio di ambizione', () => { const d = base(); d.ambizione = []; d.decisioni.forEach(x => delete x.ambizione); assert.match(errori(d), /criterio di ambizione positivo/); });
prova('ambizione scritta come distanza dai concorrenti', () => { const d = base(); d.ambizione[0].cosa = 'diverso dai concorrenti per colore'; assert.match(errori(d), /distanza dai concorrenti/); });
prova('ambizione senza «dove» o senza persone', () => { const d = base(); delete d.ambizione[0].dove; d.ambizione[0].persone = []; const e = errori(d); assert.match(e, /«dove» obbligatorio/); assert.match(e, /«persone» obbligatorio/); });
prova('ambizione che nessuna decisione serve', () => { const d = base(); d.decisioni[0].ambizione = []; assert.match(errori(d), /nessuna decisione la serve/); d.ambizione[0].destinazioni = ['scena della home']; assert.equal(errori(d), ''); });
prova('escludere per un requisito funzionale è un errore', () => { const d = base(); Object.assign(d.decisioni[2], {motivo_tipo: 'requisito_funzionale', motivo: 'il sito senza JavaScript non può avere un canvas'}); assert.match(errori(d), /obbligo di ripiego/); d.decisioni[2].motivo_tipo = 'senza_js'; assert.match(errori(d), /obbligo di ripiego/); });
prova('escludere per frequenza o rarità è un errore', () => { const d = base(); d.decisioni[2].motivo_tipo = 'rarità'; assert.match(errori(d), /frequenza e rarità/); });
prova('esclusione senza tipo di motivo', () => { const d = base(); delete d.decisioni[2].motivo_tipo; assert.match(errori(d), /motivo_tipo obbligatorio/); });
prova('requisito funzionale senza ripiego', () => { const d = base(); delete d.decisioni[0].ripiego; assert.match(errori(d), /«ripiego» obbligatorio/); });
prova('requisito funzionale sconosciuto', () => { const d = base(); d.decisioni[0].requisiti_funzionali = ['magia']; assert.match(errori(d), /sconosciuto/); });
prova('motivo appoggiato alla frequenza: da rivedere, non accettato in silenzio', () => {
  for (const m of ['scelto perché è la mediana', 'il più comune nel campione', '17 siti su 29 lo fanno', 'most common choice', 'la maggior parte dei riferimenti']) {
    const d = base(); d.decisioni[1].adattamento = m; const r = controllaDirezione(d);
    assert.equal(r.errori.length, 0, m); assert.match(r.rivedere.join('\n'), /frequenza/, m);
  }
  const d = base(); d.decisioni[1].adattamento = 'i media restano fermi finché la persona non li apre'; assert.equal(controllaDirezione(d).rivedere.filter(x => /frequenza/.test(x)).length, 0);
});
prova('decisione solo da un concorrente diretto senza distinzione', () => { const d = base(); delete d.decisioni[4].distinzione; assert.match(errori(d), /concorrenti diretti/); });
prova('il concorrente come fonte principale dell\'identità va rivisto', () => { const d = base(); d.decisioni[3] = {...d.decisioni[4], id: 'D6'}; assert.match(controllaDirezione(d).rivedere.join('\n'), /concorrente diretto C1/); });
prova('regola citata inesistente; regola proposta da accogliere', () => { const d = base(); d.decisioni[1].regole = ['RG9']; assert.match(errori(d), /RG9, che non esiste/); d.regole_proposte = [{id: 'RG9', testo: 'x', fonte: 'worker token'}]; const r = controllaDirezione(d); assert.equal(r.errori.length, 0); assert.match(r.rivedere.join('\n'), /proposta RG9/); });
prova('i candidati devono lasciare un solo valore, quello scelto', () => {
  const d = base(); delete d.decisioni[4].candidati[1].eliminato_da; assert.match(errori(d), /lasciano 2 valori/);
  const e = base(); e.decisioni[4].valore = 4; assert.match(errori(e), /non è il valore scelto/);
  const f = base(); f.decisioni[4].candidati[1].eliminato_da = 'K9'; assert.match(errori(f), /non è una regola, un criterio/);
});
prova('valore d\'identità senza candidati: da rivedere', () => { const d = base(); delete d.decisioni[4].candidati; delete d.decisioni[4].valore; assert.match(controllaDirezione(d).rivedere.join('\n'), /senza l'insieme dei candidati/); });
prova('scelte senza destinazione, persona o fonti', () => {
  const d = base(); delete d.decisioni[0].destinazione; delete d.decisioni[1].persona; d.decisioni[0].fonti = []; delete d.decisioni[3].motivo; delete d.decisioni[1].adattamento;
  const e = errori(d); for (const re of [/destinazione obbligatoria/, /persona e compito/, /fonti obbligatorie/, /scelta progettuale si motiva/, /adattamento obbligatorio/]) assert.match(e, re);
});
prova('id duplicati ed esiti non validi', () => { const d = base(); d.decisioni[1].id = 'D1'; d.decisioni[2].esito = 'attenuata'; const e = errori(d); assert.match(e, /duplicato/); assert.match(e, /esito non valido/); });
prova('copertura del confronto: ogni comune, variante e peculiarità ha una decisione', () => {
  const obs = (caratteristica, ambito, valore) => ({caratteristica, ambito, stato: 'presente', valore, evidenze: ['f.jpg']});
  const c = confronta({riferimenti: [
    {id: 'R1', osservazioni: [obs('scena legata allo scorrimento', 'home desktop', 'scena'), obs('menu', 'home desktop', 'a tendina')]},
    {id: 'R2', osservazioni: [obs('titolo che si scrive', 'home telefono', 'scrive'), obs('menu', 'home desktop', 'laterale')]},
  ]});
  const e = errori(base(), {confronto: c});
  assert.match(e, /«menu» \(home desktop\)/); assert.match(e, /peculiarità di R1|variante di R1/); assert.doesNotMatch(e, /scena legata/);
  const d = base(); d.decisioni.push({id: 'D7', esito: 'esclusa', fonti: [{riferimento: 'R1', caratteristica: 'menu', ambito: 'home desktop'}, {riferimento: 'R2', caratteristica: 'menu', ambito: 'home desktop'}], motivo: 'il prodotto ha una sola sezione', motivo_tipo: 'compito'});
  assert.equal(errori(d, {confronto: c}), '');
});
prova('file non valido e uso della riga di comando', () => {
  const dir = mkdtempSync(join(tmpdir(), 'swissknife-direzione-')), script = join(dirname(fileURLToPath(import.meta.url)), 'controlla-direzione.mjs');
  const corri = (...a) => spawnSync(process.execPath, [script, ...a], {encoding: 'utf8'});
  writeFileSync(join(dir, 'ok.json'), JSON.stringify(base())); assert.equal(corri(join(dir, 'ok.json')).status, 0);
  const r = base(); r.decisioni[1].adattamento = 'la mediana del campione'; writeFileSync(join(dir, 'riv.json'), JSON.stringify(r)); assert.equal(corri(join(dir, 'riv.json')).status, 1);
  const x = base(); x.ambizione = []; writeFileSync(join(dir, 'ko.json'), JSON.stringify(x)); const k = corri(join(dir, 'ko.json')); assert.equal(k.status, 2); assert.match(k.stdout, /ERRORE ambizione/);
  writeFileSync(join(dir, 'rotto.json'), '{'); assert.equal(corri(join(dir, 'rotto.json')).status, 2);
  assert.equal(corri().status, 2); assert.equal(corri(join(dir, 'ok.json'), '--confronto').status, 2);
  assert.match(errori([]), /oggetto JSON/); assert.match(errori({versione: 2, decisioni: []}), /versione: 1/);
});
console.log(`${n} prove della direzione passate`);
