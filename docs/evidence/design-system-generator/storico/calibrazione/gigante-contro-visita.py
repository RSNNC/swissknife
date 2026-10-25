"""Il testo gigante misurato (almeno 144 px a 1440 px, soglia fissata prima di guardare) contro la parola gigante vista
nella visita con i gesti, sui 23 siti web del 2026 visitati per progetto-a, dal vivo. Stessa regola delle schede dalle foto:
si conta se la visita l'ha visto in almeno 5 siti e la misura ne ritrova almeno il 60%; si guarda anche quanti «si» in
più dà la misura, perché una soglia troppo bassa direbbe «si» quasi ovunque.
Uso: python3 gigante-contro-visita.py  →  gigante-contro-visita-2026.json"""
import json, os
QUI = os.path.dirname(os.path.abspath(__file__))
ED = os.path.join(QUI, '..', '2026')
SOGLIA = 144
leggi = lambda p: json.load(open(p, encoding='utf-8'))
siti = leggi(os.path.join(QUI, 'siti-web-visitati.json'))
ALIAS = {'followart': 'follow-art', 'the-wildlife-society': 'wildlife-society', 'lisa': 'locomotive-lisa', 'lady-gaga': 'ladygaga'}
base = leggi(os.path.join(ED, 'edizione-2026-prima-della-ricostruzione.json'))
visti = {ALIAS.get(x, x) for t in base['tendenze'] if t['id'] == 'parola-gigante-come-cartello' for x in t['chi']}
righe = []
for s in siti:
    m = leggi(os.path.join(ED, 'misure', s + '.json'))
    g = (m.get('computer') or {}).get('tipografia', {}).get('grande')
    righe.append({'sito': s, 'visita': s in visti, 'px': g and g['px'], 'testo': g and g['testo'], 'misura': bool(g and g['px'] >= SOGLIA) if g else None})
nella = [r for r in righe if r['visita']]
out = {'creato': 'storico/calibrazione/gigante-contro-visita.py', 'soglia_px': SOGLIA,
       'visti_nella_visita': len(nella), 'ritrovati': sum(1 for r in nella if r['misura']),
       'in_piu': sum(1 for r in righe if r['misura'] and not r['visita']), 'senza_dato': [r['sito'] for r in righe if r['misura'] is None],
       'si_misurati': sum(1 for r in righe if r['misura']), 'siti': len(righe), 'righe': righe}
json.dump(out, open(os.path.join(QUI, 'gigante-contro-visita-2026.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(f"soglia {SOGLIA} px: ritrovati {out['ritrovati']} su {out['visti_nella_visita']}, «si» in più {out['in_piu']}, «si» in tutto {out['si_misurati']} su {out['siti']}, senza dato {out['senza_dato']}")
for r in sorted(righe, key=lambda r: -(r['px'] or 0)): print(f"  {'V' if r['visita'] else ' '} {r['sito'][:24]:24} {r['px']}  {r['testo']!r}")
