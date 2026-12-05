"""Quanto l'archivio sposta i numeri: gli stessi siti del 2026 misurati dal vivo (2026/misure) e dalla copia d'archivio
(2026/misure-archivio), e le schede dalle foto dal vivo (2026/schede) e dall'archivio (2026/schede-archivio).
Si confrontano solo i siti del gruppo «sito» con la copia d'archivio non rotta e misurati in tutti e due i modi.
Uso: python3 archivio-contro-vivo.py   →   archivio-contro-vivo-2026.json accanto a questo file"""
import json, os, subprocess, statistics, tempfile
QUI = os.path.dirname(os.path.abspath(__file__))
ANNO = os.path.join(QUI, '..', '2026')
STORICO = '/workspace/RSNNC/swissknife/plugin/skills/design-system-generator/scripts/storico.mjs'
leggi = lambda p: json.load(open(p, encoding='utf-8'))

siti = [s for s in leggi(os.path.join(ANNO, 'siti.json')) if s.get('gruppo') == 'sito' and s.get('qualita') != 'rotta']
misurati = lambda c: {f[:-5] for f in os.listdir(os.path.join(ANNO, c)) if f.endswith('.json')}
comuni = sorted({s['nome'] for s in siti} & misurati('misure') & misurati('misure-archivio'))
with tempfile.NamedTemporaryFile('w', suffix='.json', delete=False) as f:
    json.dump([{'nome': n, 'gruppo': 'sito'} for n in comuni], f); elenco = f.name

def aggrega(c):
    r = subprocess.run(['node', STORICO, 'aggrega', os.path.join(ANNO, c), '2026', elenco, 'sito', '--dettaglio'], capture_output=True, text=True, check=True)
    return json.loads(r.stdout)
vivo, arch = aggrega('misure'), aggrega('misure-archivio')

tendenze = []
for v in vivo['tendenze']:
    a = next(t for t in arch['tendenze'] if t['id'] == v['id'])
    base = sorted(set(v['base']) & set(a['base']))  # siti con quel lato misurato in tutti e due i modi
    cv, ca = set(v['con']) & set(base), set(a['con']) & set(base)
    tendenze.append({'id': v['id'], 'campione': len(base), 'vivo': len(cv), 'archivio': len(ca), 'tutti_e_due': len(cv & ca),
                     'solo_vivo': sorted(cv - ca), 'solo_archivio': sorted(ca - cv),
                     'accordo': round(sum((n in cv) == (n in ca) for n in base) / len(base), 2) if base else None})
misure = []
for v in vivo['misure']:
    a = next((m for m in arch['misure'] if m['id'] == v['id']), None)
    if not a: continue
    nomi = sorted(set(v['valori']) & set(a['valori']))
    if not nomi: continue
    rel = [(a['valori'][n] - v['valori'][n]) / v['valori'][n] for n in nomi if v['valori'][n]]
    misure.append({'id': v['id'], 'siti': len(nomi), 'mediana_vivo': statistics.median(v['valori'][n] for n in nomi),
                   'mediana_archivio': statistics.median(a['valori'][n] for n in nomi),
                   'uguali_entro_15': sum(abs(r) <= 0.15 for r in rel), 'scarto_relativo_mediano': round(statistics.median(rel), 3) if rel else None})

schede = []
dv, da = os.path.join(ANNO, 'schede'), os.path.join(ANNO, 'schede-archivio')
if os.path.isdir(da):
    affidabili = list(leggi('/workspace/RSNNC/swissknife/plugin/skills/design-system-generator/storico/calibrazione.json')['affidabili'])
    for id in affidabili:
        c = {'si_si': 0, 'no_no': 0, 'si_vivo_no_archivio': [], 'si_archivio_no_vivo': [], 'non_si_vede_in_uno': 0}
        for n in comuni:
            pv, pa = os.path.join(dv, n + '.json'), os.path.join(da, n + '.json')
            if not (os.path.exists(pv) and os.path.exists(pa)): continue
            ev = leggi(pv)['meccanismi'].get(id, {}).get('esito'); ea = leggi(pa)['meccanismi'].get(id, {}).get('esito')
            if 'non si vede' in (ev, ea) or None in (ev, ea): c['non_si_vede_in_uno'] += 1
            elif ev == ea: c['si_si' if ev == 'si' else 'no_no'] += 1
            elif ev == 'si': c['si_vivo_no_archivio'].append(n)
            else: c['si_archivio_no_vivo'].append(n)
        schede.append({'id': id, **c})

# la selezione: dal vivo, tutti i siti del gruppo contro i soli siti la cui copia d'archivio non è rotta. Dice quanto
# cambiano le quote perché l'archivio rompe di più certi siti (non perché misura male quelli che apre)
tutti = [s['nome'] for s in leggi(os.path.join(ANNO, 'siti.json')) if s.get('gruppo') == 'sito']
with tempfile.NamedTemporaryFile('w', suffix='.json', delete=False) as f:
    json.dump([{'nome': n, 'gruppo': 'sito'} for n in tutti], f); elenco_tutti = f.name
r = subprocess.run(['node', STORICO, 'aggrega', os.path.join(ANNO, 'misure'), '2026', elenco_tutti, 'sito'], capture_output=True, text=True, check=True)
vivo_tutti = json.loads(r.stdout); os.unlink(elenco_tutti)
selezione = []
for v in vivo_tutti['tendenze']:
    c = next(t for t in vivo['tendenze'] if t['id'] == v['id'])
    selezione.append({'id': v['id'], 'tutti': f"{v['siti']}/{v['campione']}", 'quota_tutti': round(v['siti'] / v['campione'], 2) if v['campione'] else None,
                      'senza_rotte': f"{c['siti']}/{c['campione']}", 'quota_senza_rotte': round(c['siti'] / c['campione'], 2) if c['campione'] else None})
selezione_misure = [{'id': v['id'], 'tutti': v['valore'], 'senza_rotte': next((m['valore'] for m in vivo['misure'] if m['id'] == v['id']), None)} for v in vivo_tutti['misure']]

out = {'creato': 'storico/calibrazione/archivio-contro-vivo.py', 'siti_confrontati': len(comuni), 'siti': comuni,
       'tendenze': tendenze, 'misure': misure, 'schede': schede, 'selezione': selezione, 'selezione_misure': selezione_misure}
json.dump(out, open(os.path.join(QUI, 'archivio-contro-vivo-2026.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
os.unlink(elenco)
print(len(comuni), 'siti')
for t in tendenze: print(f"{t['id'][:34]:34} vivo {t['vivo']:2} archivio {t['archivio']:2} su {t['campione']:2}  accordo {t['accordo']}")
for m in misure: print(f"{m['id'][:34]:34} vivo {m['mediana_vivo']} archivio {m['mediana_archivio']}  entro 15%: {m['uguali_entro_15']}/{m['siti']}")
print('selezione (dal vivo): tutti i siti contro i soli siti con la copia non rotta')
for s in selezione: print(f"  {s['id'][:34]:34} {s['tutti']:>6} ({s['quota_tutti']})  {s['senza_rotte']:>6} ({s['quota_senza_rotte']})")
for s in selezione_misure: print(f"  {s['id'][:34]:34} {s['tutti']}  {s['senza_rotte']}")
for s in schede: print(s['id'], {k: (len(v) if isinstance(v, list) else v) for k, v in s.items() if k != 'id'})
