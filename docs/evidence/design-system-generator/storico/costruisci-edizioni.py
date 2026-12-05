"""Costruisce le edizioni 2024, 2025 e 2026 dello storico dai materiali raccolti il 25/10/2026.
- categorie: dai cataloghi (gruppi di mestiere dei siti e delle app), con nomi dei gruppi normalizzati e `era` per le rinominate;
- tendenze misurate e misure: dalla misura dall'archivio alla data del premio, sui siti del gruppo «sito» con copie non rotte;
- tendenze dalle foto: i meccanismi affidabili di calibrazione.json (5 dal 25/10/2026), sugli stessi siti;
- 2026: anche le tendenze dalle visite con i gesti (progetto-a), e per i meccanismi delle foto il conteggio della visita accanto.
Uso: python3 costruisci-edizioni.py   (scrive nella cartella storico/edizioni della skill)"""
import json, os, subprocess
QUI = os.path.dirname(os.path.abspath(__file__))
SKILL = '/workspace/RSNNC/swissknife/plugin/skills/design-system-generator'
ED = os.path.join(SKILL, 'storico', 'edizioni')
leggi = lambda p: json.load(open(p, encoding='utf-8'))

def norm_cat(nome):
    return nome.replace(' (Mobile Features)', '').replace('Best Visual Design – Function', 'Best Visual Design - Function')

GRUPPI = {'Features & Design': 'Features & Design', 'Mobile Features & Design': 'Mobile Features & Design',
          'Apps & Software › App Features': 'App', 'App Excellence': 'App'}

def categorie_da_cataloghi(anno, app_extra=()):
    cat = []
    for nome in ('catalogo-siti.json', 'catalogo-app.json'):
        p = os.path.join(QUI, str(anno), nome)
        if not os.path.exists(p): continue
        for v in leggi(p)['vincitori']:
            g = GRUPPI.get(v['gruppo'])
            if not g: continue
            c = {'gruppo': g, 'gruppo_ufficiale': v['gruppo'], 'nome': norm_cat(v['categoria'])}
            if not any(x['gruppo'] == c['gruppo'] and x['nome'] == c['nome'] for x in cat): cat.append(c)
    for g, nome in app_extra:
        if not any(x['gruppo'] == 'App' and x['nome'] == nome for x in cat): cat.append({'gruppo': 'App', 'gruppo_ufficiale': g, 'nome': nome, 'senza_vincitori_visti': True})
    return cat

def node(*args):
    return json.loads(subprocess.run(['node', os.path.join(SKILL, 'scripts', 'storico.mjs'), *args], capture_output=True, text=True, check=True).stdout)

def tendenze_misurate(anno, cartella):
    return node('aggrega', os.path.join(QUI, str(anno), cartella), str(anno), os.path.join(QUI, str(anno), 'siti.json'), 'sito')

def tendenze_foto(anno):
    # le schede del confronto sono la seconda lettura: criteri scritti, agenti con gli anni mescolati. La prima lettura
    # (schede, schede-archivio) e le schede dal vivo del 2026 restano come taratura (calibrazione/accordo-letture.json)
    # I due meccanismi con i criteri riscritti la sera del 25/10 (parola gigante, due voci) vengono da schede-due: per ogni
    # sito si uniscono alle schede-ricontrollo in una cartella temporanea, e si conta da lì
    import tempfile, shutil
    misure = os.path.join(QUI, str(anno), 'misure-archivio' if anno == 2026 else 'misure')
    unite = tempfile.mkdtemp(prefix=f'schede-unite-{anno}-')
    try:
        for f in os.listdir(os.path.join(QUI, str(anno), 'schede-ricontrollo')):
            if not f.endswith('.json'): continue
            s = leggi(os.path.join(QUI, str(anno), 'schede-ricontrollo', f))
            due = os.path.join(QUI, str(anno), 'schede-due', f)
            if os.path.exists(due): s['meccanismi'].update(leggi(due)['meccanismi'])
            else: [s['meccanismi'].pop(m, None) for m in RICRITERIATI]  # senza la lettura nuova, quei due non si contano
            json.dump(s, open(os.path.join(unite, f), 'w', encoding='utf-8'), ensure_ascii=False)
        return node('conta-schede', unite, str(anno), os.path.join(QUI, str(anno), 'siti.json'), 'sito', misure)
    finally:
        shutil.rmtree(unite)

RICRITERIATI = ('parola-gigante-come-cartello', 'due-voci-di-scrittura')

def campione(anno):
    s = [x for x in leggi(os.path.join(QUI, str(anno), 'siti.json')) if x.get('gruppo') == 'sito']
    return len(s), sum(1 for x in s if x.get('qualita') != 'rotta')

APP24_SENZA = [('Apps & Software › App Features', n) for n in ('Best dApp', 'Best Use of Voice Technology', 'Integrated Mobile Experience', 'Technical Achievement')]
# 2025: nella galleria 10 categorie con vincitori; Best Browser Extension aggiunta nel 2025 (nota del catalogo 2024). Le altre
# categorie senza vincitori visibili non sono note: non si aggiungono a memoria
APP25_SENZA = [('Apps & Software › App Features', 'Best Browser Extension')]

def progetti_unici(anno):
    nomi = set()
    for nome in ('catalogo-siti.json', 'catalogo-app.json'):
        p = os.path.join(QUI, str(anno), nome)
        if os.path.exists(p): nomi |= {v['progetto'].strip().lower() for v in leggi(p)['vincitori']}
    return len(nomi)

# data a cui si cerca la copia d'archivio, e da dove viene
# (comunicati letti il 25/10/2026 su webbyawards.com/press/press-releases/)
DATE = {2024: ('2024-04-23', 'giorno del comunicato ufficiale dei vincitori della 28ª edizione («28th Annual Webby Award Winners Announced», New York, 23 aprile 2024)'),
        2025: ('2025-04-22', 'giorno del comunicato ufficiale dei vincitori della 29ª edizione («29th Annual Webby Awards Announce 2025 Winners», New York, 22 aprile 2025)'),
        2026: ('2026-04-21', 'giorno del comunicato ufficiale dei vincitori della 30ª edizione («30th Annual Webby Awards Announce 2026 Winners», New York, 21 aprile 2026)')}

# le misure che la taratura (archivio contro vivo, 2026) dice poco affidabili dall'archivio portano un'avvertenza:
# sugli stessi siti, archivio e vivo coincidono entro il 15% in meno del 70% dei casi
TARATURA = leggi(os.path.join(QUI, 'calibrazione', 'archivio-contro-vivo-2026.json'))
def avvertenza(id):
    m = next((x for x in TARATURA['misure'] if x['id'] == id), None)
    if not m or m['uguali_entro_15'] / m['siti'] >= 0.7: return None
    return (f"dall'archivio è poco affidabile: sugli stessi {m['siti']} siti del 2026 archivio e vivo coincidono entro il 15% "
            f"solo in {m['uguali_entro_15']} (mediana {m['mediana_archivio']} contro {m['mediana_vivo']} dal vivo). Il cambiamento fra le edizioni non si legge come tendenza")

def costruisci(anno, cartella_misure, app_extra, base=None):
    mis = tendenze_misurate(anno, cartella_misure); foto = tendenze_foto(anno)
    for m in mis['misure']:
        if avvertenza(m['id']): m['avvertenza'] = avvertenza(m['id'])
    tot, _ = campione(anno)
    buoni = max(t['campione'] for t in mis['tendenze'])  # copie non rotte e nella finestra della data del premio
    ed = base or {}
    ed.update({
        'edizione': anno,
        'campione': {**ed.get('campione', {}), 'misura': f'{buoni} siti dei gruppi di mestiere dei siti (Features & Design, Mobile Features & Design) su {tot}: quelli con una copia d\'archivio non rotta e presa fra un anno prima e 90 giorni dopo l\'annuncio dei vincitori (storico/LEGGIMI.md)'},
        'tendenze': [t for t in ed.get('tendenze', []) if t['rilevato'] == 'schede'] + foto['tendenze'] + mis['tendenze'],
        'misure': mis['misure'],
    })
    metodi = list(dict.fromkeys([t['rilevato'] for t in ed['tendenze']]))
    ed['metodi'] = metodi
    return ed, foto

SCHEDE_DESCRITTE = ('scheda compilata dalle foto della copia d\'archivio più vicina al {data}, solo per i meccanismi affidabili di '
                    'calibrazione.json, con i criteri scritti di storico/scheda-da-foto.md; letta da agenti (Haiku) che hanno ricevuto '
                    'siti di tutte e tre le edizioni mescolati, così il modo di giudicare di ognuno pesa uguale su ogni anno. Accordo con '
                    'una prima lettura indipendente: calibrazione/accordo-letture.json nelle prove')

# ---------- 2026: si parte dall'edizione della ricerca per progetto-a, salvata prima della ricostruzione ----------
# (così lo script si può rilanciare: legge sempre la stessa partenza)
e26 = leggi(os.path.join(QUI, '2026', 'edizione-2026-prima-della-ricostruzione.json'))
foto26 = None
visita = {t['id']: t for t in e26['tendenze'] if t['rilevato'] == 'schede'}  # le schede della visita con i gesti
cal = set(leggi(os.path.join(SKILL, 'storico', 'calibrazione.json'))['affidabili'])
e26['tendenze'] = [t for t in e26['tendenze'] if t['rilevato'] == 'schede' and t['id'] not in cal]
for c in e26['categorie']:
    c['gruppo_ufficiale'] = c['gruppo'] if c['gruppo'] != 'App Excellence' else 'Apps, Software & Immersive › App Excellence'
    c['gruppo'] = GRUPPI.get(c['gruppo'], c['gruppo'])
    if c['nome'] == 'Connected Products, Wearables, and IoT': c['era'] = 'Connected Products & Wearables'
    if c['nome'] == 'Best Streaming or Media Service': c['era'] = 'Best Streaming Service'
SENZA_2026 = not os.path.isdir(os.path.join(QUI, '2026', 'schede-ricontrollo'))
if SENZA_2026: print('2026: manca la seconda lettura delle schede, l\'edizione 2026 non si riscrive')
if not SENZA_2026:
    e26, foto26 = costruisci(2026, 'misure-archivio', (), e26)
    # per i meccanismi delle foto, accanto il conteggio delle visite con i gesti dello stesso anno
    for t in e26['tendenze']:
        if t['rilevato'] == 'schede-da-foto' and t['id'] in visita:
            p = visita[t['id']]; t['visita'] = {'siti': p['siti'], 'campione': p['campione'], 'fonte': p['fonte']}
    e26['metodi_descritti'] = {
        'schede': 'visita con i gesti e scheda degli elementi (ricerca per progetto-a, 30 vincitori di 17 categorie): qui solo i meccanismi che non si vedono dalle foto',
        'schede-da-foto': SCHEDE_DESCRITTE.format(data=DATE[2026][0]),
        'misura-vincitori-archivio': f'misura uniforme (misura-vincitori.mjs 3; il testo breve più grande con la versione 4, sulla stessa copia) dalla copia d\'archivio più vicina al {DATE[2026][0]}, {DATE[2026][1]}; siti del gruppo «sito» con copie non rotte'}
    e26['fonte'] = e26['fonte'].split(' | misure:')[0] + f' | misure e foto: misura-vincitori.mjs 3 (il testo breve più grande con la 4) dalla copia della Wayback Machine più vicina al {DATE[2026][0]}; misure e schede dal vivo del 25/10/2026 come taratura (calibrazione/archivio-contro-vivo-2026.json nelle prove)'
    e26['lacune'] = [
        'I 29 meccanismi che dalle foto non si contano si vedono solo con le visite con i gesti: ci sono solo nel 2026 (ricerca per progetto-a) e diventano confrontabili dal 2027.',
        'Misure e foto vengono dalla copia d\'archivio: su 36 siti, 15 copie sono rotte e 2 si aprivano solo dal vivo, fuori dalla finestra delle date; restano 19. Sulle copie sane archivio e vivo concordano sull\'84–100% dei siti per ogni tendenza; la scelta delle copie sane sposta alcune quote fino a 12 punti (taratura in calibrazione/archivio-contro-vivo-2026.json nelle prove, regola del margine in LEGGIMI.md).',
        'Le app restano fuori dal confronto: i loro link portano quasi sempre a pagine di marketing, di agenzie, a video o allo store.',
        'I Webby non pubblicano la motivazione dei singoli premi.']
    # il file di partenza dice «visitati da persona»: si dice «con i gesti», perché «persona» si confondeva con le personas
    e26 = json.loads(json.dumps(e26, ensure_ascii=False).replace('visitati da persona', 'visitati con i gesti'))
    json.dump(e26, open(os.path.join(ED, '2026.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

# ---------- 2025 e 2024 ----------
for anno, consultato, extra in ((2025, '2026-10-25', APP25_SENZA), (2024, '2026-10-25', APP24_SENZA)):
    data, perche = DATE[anno]
    assert 'VERIFICARE' not in perche, f'data del {anno} da verificare'
    base = {'consultato': consultato, 'fonte': f'winners.webbyawards.com (galleria con ?years={2026 - anno}) e le schede dei vincitori; siti misurati dalla copia della Wayback Machine più vicina al {data}, {perche}',
            'campione': {'progetti_unici': progetti_unici(anno), 'descrizione': 'Gruppi di mestiere dei siti (Features & Design, Mobile Features & Design) e delle app (App Features), Webby Winner e People\'s Voice. Il confronto fra le edizioni si fa sui siti; le app solo nelle categorie.',
                         'chi_ha_raccolto': 'ricercatori swissknife:research (Haiku) per i cataloghi; misure, foto e schede il 25/10/2026'},
            'categorie': categorie_da_cataloghi(anno, extra), 'tendenze': []}
    ed, foto = costruisci(anno, 'misure', extra, base)
    ed['metodi_descritti'] = {'schede-da-foto': SCHEDE_DESCRITTE.format(data=data),
                              'misura-vincitori-archivio': f'misura uniforme (misura-vincitori.mjs 3; il testo breve più grande con la versione 4, sulla stessa copia) dalla copia d\'archivio più vicina al {data}'}
    ed['lacune'] = [
        f'Copie d\'archivio guardate una per una: le rotte restano fuori ({os.path.join(str(anno), "siti.json")} nelle prove, campo qualita). La scelta delle copie sane può spostare alcune quote fino a 12 punti (taratura sul 2026).',
        'Solo i 5 meccanismi che si contano dalle foto (calibrazione.json): gli altri 29 non si ricostruiscono dall\'archivio, dove le interazioni si rompono.',
        'Le app: catalogo raccolto, ma escluse dal confronto (link a pagine di marketing, agenzie, video o store).']
    for k in ('consultato', 'fonte'): ed[k] = base[k]
    ordine = ['edizione', 'consultato', 'fonte', 'campione', 'metodi', 'metodi_descritti', 'categorie', 'tendenze', 'misure', 'lacune']
    json.dump({k: ed[k] for k in ordine if k in ed}, open(os.path.join(ED, f'{anno}.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(anno, len(ed['categorie']), 'categorie', len(ed['tendenze']), 'tendenze', len(ed['misure']), 'misure')
if not SENZA_2026: print(2026, len(e26['categorie']), 'categorie', len(e26['tendenze']), 'tendenze', len(e26['misure']), 'misure')

# ---------- che cosa cambia: dalle stesse regole della mappa (storico.mjs), così resta giusto a ogni ricostruzione ----------
RIASSUNTO = r"""
// il percorso arriva da una variabile: con argv[1] il modulo crederebbe di essere lanciato da riga di comando
import(process.env.STORICO_MJS).then(({carica, statoTendenza, statoMisura}) => {
  const s = carica(); const fuori = {};
  s.edizioni.forEach((e, k) => {
    const p = s.edizioni[k - 1]; if (!p) { fuori[e.edizione] = []; return; }
    const pct = t => `${Math.round(100 * t.siti / t.campione)}%`;
    const righe = [];
    for (const t of e.tendenze) {
      const prima = p.tendenze.find(x => x.id === t.id) ?? null; if (!prima) continue;
      const st = statoTendenza(prima, t, p);
      if (st.startsWith('in crescita') || st.startsWith('in calo')) righe.push(`${st.split(' (')[0]}: ${(n => n[0].toLowerCase() + n.slice(1))(t.nome.split(':')[0].split(' (')[0])}, da ${pct(prima)} a ${pct(t)}`);
    }
    for (const m of e.misure || []) { const st = statoMisura((p.misure || []).find(x => x.id === m.id), m); if (st.startsWith('aggiornata')) righe.push(`${m.nome[0].toLowerCase() + m.nome.slice(1)}: ${st}`); }
    fuori[e.edizione] = righe;
  });
  console.log(JSON.stringify(fuori));
});
"""
cambi = json.loads(subprocess.run(['node', '-e', RIASSUNTO], capture_output=True, text=True, check=True, env={**os.environ, 'STORICO_MJS': os.path.join(SKILL, 'scripts', 'storico.mjs')}).stdout)
NOTE = {
    2024: 'Prima edizione dello storico: nessun confronto.',
    2025: ('Rispetto al 2024 crescono le scelte di struttura (azione ferma, tondo per ciò che si tocca, due voci, regole per «riduci il movimento»), '
           'calano quelle di materia e di scena (3D, ombre, fondo caldo, Lottie). Il campione è di 20 siti: si legge come direzione, non come prova.'),
    2026: ('Rispetto al 2025 torna la materia: gradienti, 3D, ombre, animazioni che non finiscono, fondo caldo e segno a mano. Le scelte di struttura cresciute nel 2025 restano. '
           'Il 2025 sembra l\'anno sobrio fra due più ricchi; con 19–28 siti per anno non si può dire se è un caso del campione.'),
}
for anno in (2024, 2025, 2026):
    if anno == 2026 and SENZA_2026: continue
    p = os.path.join(ED, f'{anno}.json'); e = leggi(p)
    e['cosa_cambia'] = [NOTE[anno]] + cambi.get(str(anno), [])
    json.dump(e, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(anno, 'cosa cambia:', len(e['cosa_cambia']) - 1, 'cambiamenti')
