"""Porta il testo breve più grande (tipografia.grande, misura-vincitori.mjs 4) nelle misure di ogni edizione.
La misura nuova è stata fatta in una cartella a parte (misure-grande, misure-grande-vivo) per non toccare gli altri
numeri già pubblicati; si copia solo il dato nuovo, e solo se viene dalla stessa copia d'archivio della misura di prima
(o, per il vivo, se tutte e due sono dal vivo). Altrimenti il sito resta senza il dato e fuori dal campione.
Uso: python3 unisci-grande.py"""
import json, os
QUI = os.path.dirname(os.path.abspath(__file__))
COPPIE = [(2024, 'misure', 'misure-grande'), (2025, 'misure', 'misure-grande'), (2026, 'misure-archivio', 'misure-grande'),
          (2026, 'misure', 'misure-grande-vivo')]
leggi = lambda p: json.load(open(p, encoding='utf-8'))
for anno, principale, nuova in COPPIE:
    dp, dn = os.path.join(QUI, str(anno), principale), os.path.join(QUI, str(anno), nuova)
    if not os.path.isdir(dn): print(anno, principale, '— manca', nuova); continue
    copiati = saltati = 0; diverse = []
    for f in sorted(os.listdir(dp)):
        if not f.endswith('.json') or not os.path.exists(os.path.join(dn, f)): continue
        p, n = leggi(os.path.join(dp, f)), leggi(os.path.join(dn, f))
        cambiato = False
        for lato in ('computer', 'telefono'):
            a, b = p.get(lato), n.get(lato)
            if not a or not b or b.get('bloccato') or a.get('bloccato'): continue
            # stessa pagina: tutte e due dal vivo (misure senza archivio, anche quelle di prima che non dicevano «vivo»), o la
            # stessa copia d'archivio; una pagina passata al vivo in una misura con l'archivio non vale come la copia
            vivo = lambda m, l: not m.get('archivio') or str(l.get('pagina', '')).startswith('vivo')
            stessa = (vivo(p, a) and vivo(n, b)) if not p.get('archivio') else (a.get('copia') is not None and a.get('copia') == b.get('copia') and vivo(p, a) == vivo(n, b))
            a.setdefault('tipografia', {})
            if stessa:
                a['tipografia']['grande'] = b.get('tipografia', {}).get('grande'); cambiato = True; copiati += 1
            else:
                a['tipografia'].pop('grande', None); saltati += 1; diverse.append(f'{f[:-5]} {lato}: {a.get("copia")} / {b.get("copia")}')
        if cambiato:
            p['grande_da'] = {'cartella': nuova, 'strumento': n.get('strumento'), 'misurato': n.get('misurato')}
        json.dump(p, open(os.path.join(dp, f), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(anno, principale, f'copiati {copiati} lati, saltati {saltati} (copia diversa)', diverse[:6])
