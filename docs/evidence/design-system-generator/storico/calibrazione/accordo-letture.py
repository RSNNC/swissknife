"""Quanto si accordano due letture indipendenti delle stesse foto (storico/scheda-da-foto.md).
Prima lettura: agenti diversi per anno, senza i criteri scritti (2024/schede, 2025/schede, 2026/schede-archivio).
Seconda lettura: agenti diversi con gli anni mescolati e i criteri scritti del 25/10/2026 (*/schede-ricontrollo).
Per ogni meccanismo: i siti con «si» o «no» in tutte e due, l'accordo e il kappa di Cohen su si/no; quanti «non si vede»
in una sola delle due. Uso: python3 accordo-letture.py  →  accordo-letture.json accanto a questo file"""
import json, os
QUI = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.join(QUI, '..')
PRIMA = {2024: 'schede', 2025: 'schede', 2026: 'schede-archivio'}
MECC = ['azione-principale-ferma', 'fondo-caldo-color-carta', 'segno-fatto-a-mano', 'tondo-si-tocca-rettangolo-contenuto',
        'parola-gigante-come-cartello', 'due-voci-di-scrittura']
leggi = lambda p: json.load(open(p, encoding='utf-8'))

coppie = []  # (anno, sito, meccanismo, esito prima, esito seconda)
for anno, cart in PRIMA.items():
    d2 = os.path.join(BASE, str(anno), 'schede-ricontrollo')
    if not os.path.isdir(d2): continue
    for f in sorted(os.listdir(d2)):
        p1 = os.path.join(BASE, str(anno), cart, f)
        if not f.endswith('.json') or not os.path.exists(p1): continue
        a, b = leggi(p1)['meccanismi'], leggi(os.path.join(d2, f))['meccanismi']
        for m in MECC: coppie.append((anno, f[:-5], m, a.get(m, {}).get('esito'), b.get(m, {}).get('esito')))

def kappa(xs):
    n = len(xs)
    if not n: return None
    po = sum(a == b for a, b in xs) / n
    pa = sum(a == 'si' for a, _ in xs) / n; pb = sum(b == 'si' for _, b in xs) / n
    pe = pa * pb + (1 - pa) * (1 - pb)
    return None if pe == 1 else round((po - pe) / (1 - pe), 2)

out = {'creato': 'storico/calibrazione/accordo-letture.py', 'siti': len({(a, s) for a, s, *_ in coppie}), 'meccanismi': {}}
for m in MECC:
    c = [(a, s, x, y) for a, s, mm, x, y in coppie if mm == m]
    entrambe = [(x, y) for _, _, x, y in c if x in ('si', 'no') and y in ('si', 'no')]
    diverse = [f'{a}/{s}: {x} → {y}' for a, s, x, y in c if x in ('si', 'no') and y in ('si', 'no') and x != y]
    out['meccanismi'][m] = {'giudicati_da_tutte_e_due': len(entrambe),
                            'accordo': round(sum(x == y for x, y in entrambe) / len(entrambe), 2) if entrambe else None,
                            'kappa': kappa(entrambe),
                            'si_prima': sum(x == 'si' for x, _ in entrambe), 'si_seconda': sum(y == 'si' for _, y in entrambe),
                            'non_si_vede_in_una_sola': sum((x == 'non si vede') != (y == 'non si vede') for _, _, x, y in c),
                            'diverse': diverse}
# terza lettura, con gli stessi criteri scritti della seconda, su un campione di 30 siti (10 per anno) e solo per i tre
# meccanismi dove prima e seconda lettura si accordavano meno: dice se i criteri scritti si applicano in modo costante
TRE = ['tondo-si-tocca-rettangolo-contenuto', 'parola-gigante-come-cartello', 'due-voci-di-scrittura']
terza = []
for anno in PRIMA:
    d3 = os.path.join(BASE, str(anno), 'schede-terza')
    if not os.path.isdir(d3): continue
    for f in sorted(os.listdir(d3)):
        if not f.endswith('.json'): continue
        b2, b3 = leggi(os.path.join(BASE, str(anno), 'schede-ricontrollo', f))['meccanismi'], leggi(os.path.join(d3, f))['meccanismi']
        for m in TRE: terza.append((anno, f[:-5], m, b2.get(m, {}).get('esito'), b3.get(m, {}).get('esito')))
if terza:
    out['seconda_contro_terza'] = {'siti': len({(a, s) for a, s, *_ in terza}), 'meccanismi': {}}
    for m in TRE:
        c = [(a, s, x, y) for a, s, mm, x, y in terza if mm == m]
        entrambe = [(x, y) for _, _, x, y in c if x in ('si', 'no') and y in ('si', 'no')]
        out['seconda_contro_terza']['meccanismi'][m] = {
            'giudicati_da_tutte_e_due': len(entrambe), 'accordo': round(sum(x == y for x, y in entrambe) / len(entrambe), 2) if entrambe else None,
            'kappa': kappa(entrambe), 'si_seconda': sum(x == 'si' for x, _ in entrambe), 'si_terza': sum(y == 'si' for _, y in entrambe),
            'non_si_vede_in_una_sola': sum((x == 'non si vede') != (y == 'non si vede') for _, _, x, y in c),
            'diverse': [f'{a}/{s}: {x} → {y}' for a, s, x, y in c if x in ('si', 'no') and y in ('si', 'no') and x != y]}
# i due meccanismi con i criteri riscritti la sera del 25/10 (parola gigante, due voci): schede-due contro schede-due-bis,
# due letture indipendenti con gli stessi criteri nuovi, sugli stessi 30 siti del campione della terza lettura
DUE = ['parola-gigante-come-cartello', 'due-voci-di-scrittura']
nuove = []
for anno in PRIMA:
    d1, d2 = os.path.join(BASE, str(anno), 'schede-due'), os.path.join(BASE, str(anno), 'schede-due-bis')
    if not (os.path.isdir(d1) and os.path.isdir(d2)): continue
    for f in sorted(os.listdir(d2)):
        if not f.endswith('.json') or not os.path.exists(os.path.join(d1, f)): continue
        b1, b2 = leggi(os.path.join(d1, f))['meccanismi'], leggi(os.path.join(d2, f))['meccanismi']
        for m in DUE: nuove.append((anno, f[:-5], m, b1.get(m, {}).get('esito'), b2.get(m, {}).get('esito')))
if nuove:
    out['criteri_riscritti'] = {'siti': len({(a, s) for a, s, *_ in nuove}), 'meccanismi': {}}
    for m in DUE:
        c = [(a, s, x, y) for a, s, mm, x, y in nuove if mm == m]
        entrambe = [(x, y) for _, _, x, y in c if x in ('si', 'no') and y in ('si', 'no')]
        out['criteri_riscritti']['meccanismi'][m] = {
            'giudicati_da_tutte_e_due': len(entrambe), 'accordo': round(sum(x == y for x, y in entrambe) / len(entrambe), 2) if entrambe else None,
            'kappa': kappa(entrambe), 'si_prima': sum(x == 'si' for x, _ in entrambe), 'si_seconda': sum(y == 'si' for _, y in entrambe),
            'non_si_vede_in_una_sola': sum((x == 'non si vede') != (y == 'non si vede') for _, _, x, y in c),
            'diverse': [f'{a}/{s}: {x} → {y}' for a, s, x, y in c if x in ('si', 'no') and y in ('si', 'no') and x != y]}
json.dump(out, open(os.path.join(QUI, 'accordo-letture.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(out['siti'], 'siti letti due volte')
for m, r in out['meccanismi'].items():
    print(f"{m[:36]:36} n={r['giudicati_da_tutte_e_due']:2} accordo {r['accordo']} kappa {r['kappa']}  si {r['si_prima']}→{r['si_seconda']}  nsv in una sola {r['non_si_vede_in_una_sola']}")
if 'seconda_contro_terza' in out:
    print('seconda contro terza (stessi criteri):', out['seconda_contro_terza']['siti'], 'siti')
    for m, r in out['seconda_contro_terza']['meccanismi'].items():
        print(f"{m[:36]:36} n={r['giudicati_da_tutte_e_due']:2} accordo {r['accordo']} kappa {r['kappa']}  si {r['si_seconda']}→{r['si_terza']}  nsv in una sola {r['non_si_vede_in_una_sola']}")
if 'criteri_riscritti' in out:
    print('criteri riscritti, due letture:', out['criteri_riscritti']['siti'], 'siti')
    for m, r in out['criteri_riscritti']['meccanismi'].items():
        print(f"{m[:36]:36} n={r['giudicati_da_tutte_e_due']:2} accordo {r['accordo']} kappa {r['kappa']}  si {r['si_prima']}→{r['si_seconda']}")
