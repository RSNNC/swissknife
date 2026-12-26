// T5: real Chromium screenshots. All artifacts stay in a distinct temporary directory.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {pianoFoto, linguaCompatibile} from './foto.mjs';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'swissknife-foto-t5-'));
const tool = fileURLToPath(new URL('./foto.mjs', import.meta.url));
const configFile = path.join(root, 'metodo.config.mjs');
const basic = {lingua: 'it-IT', pagine: [{nome: 'home', url: 'it.html'}],
  foto: {misure: ['326x326', '1000x700'], varianti: [{id: 'it', lingua: 'it-IT'}]}};
assert.equal(pianoFoto(basic, ['chromium', '', 'dispositivi']).misure.length, 17);
assert.equal(pianoFoto(basic, []).misure.length, 6);
for (const override of [
  {misure: ['0x700']}, {misure: ['326x326', '326x326']},
  {varianti: [{id: '../bad', lingua: 'it'}]},
  {varianti: [{id: 'it', lingua: 'it'}, {id: 'it', lingua: 'en'}]},
]) assert.throws(() => pianoFoto({...basic, foto: {...basic.foto, ...override}}, ['--matrice']));
assert.throws(() => pianoFoto({...basic, pagine: [{nome: 'a/b'}, {nome: 'a?b'}]}, []));
assert.throws(() => pianoFoto(basic, ['chromium', 'missing']));
assert.equal(linguaCompatibile('it-IT', 'it'), true);
assert.equal(linguaCompatibile('en-GB', 'en-US'), false);
assert.equal(linguaCompatibile('zh-Hant', 'zh-Hans'), false);
assert.equal(linguaCompatibile('zh-Hant', 'zh'), false);
console.log('PASS T5 validazione: misure, varianti, nomi, filtri e compatibilità dispositivi');
if (!process.env.PLAYWRIGHT) throw Error('T5 richiede PLAYWRIGHT: browser non eseguito');
const page = (lang, dir, title) => {
  const ar = dir === 'rtl';
  return `<!doctype html><html lang="${lang}" dir="${dir}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;background:#eaf0f8;color:#163050;font:20px/1.5 sans-serif}main{padding:24px;min-height:420px;border-inline-start:12px solid #2a657b}h1{font-size:32px}button{font:inherit;padding:8px}footer{margin-top:100px}</style><main><h1>${title}</h1><p id="body-text">${ar ? 'هذه صفحة عربية لاختبار اتجاه النص.' : 'Una pagina stretta con testo, pulsanti e contenuti.'}</p><button id="en" onclick="document.documentElement.lang='en';document.documentElement.dir='ltr';document.querySelector('h1').textContent='Hello';document.getElementById('body-text').textContent='A narrow page with text, buttons and content.';document.getElementById('state').textContent='Open state';document.getElementById('proof').textContent='English page';">English</button><section hidden id="state">${ar ? 'الحالة المفتوحة' : 'Stato aperto'}</section><footer id="proof">${ar ? 'الصفحة العربية' : 'Pagina italiana'}</footer></main></html>`;
};
fs.writeFileSync(path.join(root, 'it.html'), page('it', 'ltr', 'Ciao'));
fs.writeFileSync(path.join(root, 'ar.html'), page('ar', 'rtl', 'مرحبا'));
fs.writeFileSync(path.join(root, 'zh-hans.html'), page('zh-Hans', 'ltr', '简体中文'));
fs.writeFileSync(path.join(root, 'zh.html'), page('zh', 'ltr', '中文'));
fs.writeFileSync(path.join(root, 'en-us.html'), page('en-US', 'ltr', 'American English'));
fs.writeFileSync(path.join(root, 'long.html'), page('it', 'ltr', 'Pagina lunga').replace('min-height:420px', 'min-height:3100px'));
fs.writeFileSync(path.join(root, 'growing.html'), page('it', 'ltr', 'Pagina crescente') + `<script>addEventListener('scroll',()=>document.body.style.minHeight=(document.documentElement.scrollHeight+50)+'px')</script>`);
function writeConfig(extra = '') {
  fs.writeFileSync(configFile, `export default {base:${JSON.stringify(pathToFileURL(root + '/').href)},cartella:${JSON.stringify(path.join(root, 'prove'))},lingua:'it-IT',attesa:0,pagine:[{nome:'home',url:'it.html',dopo:async p=>{await p.locator('#state').evaluate(e=>e.hidden=false)}}],${extra}}`);
}
async function run(args) {
  return new Promise((resolve, reject) => {
    const p = spawn(process.execPath, [tool, ...args], {cwd: root, env: {...process.env, METODO_CONFIG: configFile}});
    let stdout = '', stderr = '';
    p.stdout.on('data', b => { stdout += b; }); p.stderr.on('data', b => { stderr += b; });
    p.on('error', reject); p.on('exit', code => {
      fs.writeFileSync(path.join(root, `log-${logs++}.json`), JSON.stringify({args, code, stdout, stderr}, null, 2));
      const manifest = /Risultati: (.+risultati.json)/.exec(stdout)?.[1];
      if (!manifest && /Foto in (.+)\. Guardale/.test(stdout)) resolve({code, stdout, out: /Foto in (.+)\. Guardale/.exec(stdout)[1]});
      else if (!manifest) reject(Error(`${code}: ${stderr}\n${stdout}`));
      else resolve({code, stdout, file: manifest, data: JSON.parse(fs.readFileSync(manifest))});
    });
  });
}
let logs = 0;
writeConfig(`foto:{misure:['326x326','1000x700'],varianti:[
 {id:'it-route',lingua:'it-IT',direzione:'ltr'},
 {id:'ar-route',lingua:'ar',direzione:'rtl',url:pg=>'ar.html'},
 {id:'en-gesto',lingua:'en-GB',direzione:'ltr',dopo:async p=>{await p.click('#en')},verifica:async p=>{
   await p.locator('#proof').scrollIntoViewIfNeeded();
   return await p.locator('html').getAttribute('lang')==='en' && await p.locator('#proof').textContent()==='English page' && await p.locator('#state').textContent()==='Open state';
 }}]}`);
const matrix = await run(['chromium', '', '--matrice']);
assert.equal(matrix.code, 0); assert.equal(matrix.data.risultati.length, 6);
for (const r of matrix.data.risultati) {
  assert.equal(r.esito, 'passato'); assert.ok(r.foto.length > 0);
  assert.equal(r.osservato.lingua, r.variante.startsWith('it') ? 'it' : r.variante.startsWith('ar') ? 'ar' : 'en');
  assert.equal(r.osservato.direzione, r.variante.startsWith('ar') ? 'rtl' : 'ltr');
  const png = fs.readFileSync(path.join(path.dirname(matrix.file), r.foto[0]));
  const scale = r.viewport.larghezza < 900 ? 2 : 1;
  assert.equal(png.readUInt32BE(16), r.viewport.larghezza * scale);
  assert.equal(png.readUInt32BE(20), r.viewport.altezza * scale);
}
const images = matrix.data.risultati.map(r => fs.readFileSync(path.join(path.dirname(matrix.file), r.foto[0])).toString('base64'));
assert.equal(new Set(images).size, 6);
const finalNarrow = matrix.data.risultati.filter(r => r.viewport.larghezza === 326)
  .map(r => fs.readFileSync(path.join(path.dirname(matrix.file), r.foto.at(-1))).toString('base64'));
assert.equal(new Set(finalNarrow).size, 3); // Locale remains observable after scrolling.
console.log('PASS T5 Chromium: route, gesto, stato pagina, RTL, narrow e foto distinte');
const again = await run(['chromium', '', '326x326', '--matrice']);
assert.equal(again.code, 0); assert.notEqual(again.file, matrix.file); assert.ok(fs.existsSync(matrix.file));
console.log('PASS T5 corse matrice isolate senza sovrascrivere le prove');
writeConfig();
const legacy = await run(['chromium', '', '326x326']);
const repeat = await run(['chromium', '', '326x326']);
assert.equal(legacy.code, 0); assert.equal(legacy.out, path.join(root, 'prove/foto/chromium'));
assert.equal(legacy.out, repeat.out);
assert.ok(fs.existsSync(path.join(legacy.out, 'home-326x326-01.png')));
const repeatMatrix = await run(['chromium', '', '326x326', '--matrice']).catch(() => null);
// The legacy config intentionally has no matrix: explicit mode must not invent variants.
assert.equal(repeatMatrix, null);
console.log('PASS T5 invocazione storica, percorso e nomi invariati');
fs.writeFileSync(configFile, `export default {base:${JSON.stringify(pathToFileURL(root + '/').href)},cartella:${JSON.stringify(path.join(root, 'prove'))},lingua:'it',attesa:0,pagine:[
{nome:'prepara',url:'it.html',dopo:async p=>{await p.evaluate(()=>localStorage.setItem('shared','yes'))}},
{nome:'leggi',url:'it.html',dopo:async p=>{if(await p.evaluate(()=>localStorage.getItem('shared'))!=='yes')throw Error('contesto perso')}}]}`);
const shared = await run(['chromium', '', '326x326']);
assert.equal(shared.code, 0); assert.doesNotMatch(shared.stdout, /ERRORI/);
assert.ok(fs.existsSync(path.join(shared.out, 'leggi-326x326-01.png')));
console.log('PASS T5 context legacy condiviso fra pagine');
writeConfig(`foto:{misure:['326x326'],varianti:[
 {id:'lingua-errata',lingua:'ar'},
 {id:'gesto-fallito',lingua:'it',dopo:async()=>{throw Error('gesto rotto')}},
 {id:'verifica-fallita',lingua:'it',verifica:async()=>false},
 {id:'rtl-errato',lingua:'it',direzione:'rtl'},
 {id:'script-diverso',lingua:'zh-Hant',url:()=> 'zh-hans.html'},
 {id:'script-assente',lingua:'zh-Hant',url:()=> 'zh.html'},
 {id:'regione-diversa',lingua:'en-GB',url:()=> 'en-us.html'},
 {id:'corretta',lingua:'it'}]}`);
const broken = await run(['chromium', '--matrice']);
assert.equal(broken.code, 1);
assert.deepEqual(broken.data.risultati.map(r => r.esito), [...Array(7).fill('fallito'), 'passato']);
assert.ok(broken.data.risultati.slice(0, 7).every(r => r.foto.length === 0));
console.log('PASS T5 errori espliciti, script/regione, varianti sbagliate senza foto e prosecuzione isolata');
writeConfig(`foto:{misure:['326x100'],varianti:[{id:'lunga',lingua:'it',url:()=> 'long.html'}]}`);
const long = await run(['chromium', '--matrice']);
assert.equal(long.code, 0); assert.ok(long.data.risultati[0].foto.length > 30);
writeConfig(`foto:{misure:['326x326'],varianti:[{id:'crescente',lingua:'it',url:()=> 'growing.html'}]}`);
const growing = await run(['chromium', '--matrice']);
assert.equal(growing.code, 1); assert.match(growing.data.risultati[0].errori.join(' '), /crescita|cambiata/);
console.log('PASS T5 pagina finita oltre 30 schermate e crescita persistente incompleta');
console.log(JSON.stringify({prove: root, matrice: matrix.file, casiBrowser: 23}));
