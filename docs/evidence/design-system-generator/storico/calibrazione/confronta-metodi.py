"""Confronta le schede da foto del 2026 con le schede fatte da persona per progetto-a (stessi siti, stessi meccanismi).
Per ogni meccanismo: quante volte la foto dice «si» dove la persona l'ha visto (ritrovati), quante volte dice «si» dove
la persona non l'ha visto (in più), quante «non si vede». Uso: python3 confronta-metodi.py"""
import json, glob, os, collections
QUI = os.path.dirname(os.path.abspath(__file__))
ED = os.path.join(QUI, '..', '2026')
edizione = json.load(open('/workspace/vibe-next/plugin/skills/design-system-generator/storico/edizioni/2026.json'))
# i nomi dei siti nelle schede di progetto-a → i nomi delle cartelle delle misure
ALIAS = {'affinity': 'affinity-studio', 'followart': 'follow-art', 'oura': 'oura-case', 'lisa': 'locomotive-lisa',
         'lady-gaga': 'ladygaga', 'thespark': 'the-spark', 'beats': 'beats-mobile', 'spotify-wrapped': 'spotify-wrapped-case',
         'the-wildlife-society': 'wildlife-society', 'igloo-inc': 'igloo'}
persona = {t['id']: {ALIAS.get(x, x) for x in t.get('chi', [])} for t in edizione['tendenze'] if t['rilevato'] == 'schede'}
siti_persona = set().union(*persona.values())
schede = {os.path.basename(f)[:-5]: json.load(open(f)) for f in glob.glob(os.path.join(ED, 'schede', '*.json'))}
comuni = sorted(siti_persona & set(schede))
righe = []; tot = collections.Counter()
for mid, visti in persona.items():
    c = collections.Counter()
    for s in comuni:
        e = schede[s]['meccanismi'].get(mid, {}).get('esito', 'mancante')
        p = s in visti
        c[('persona si' if p else 'persona no', e)] += 1
    rit = c[('persona si', 'si')]; pers = sum(v for (a, _), v in c.items() if a == 'persona si')
    inpiu = c[('persona no', 'si')]; nonvisto = sum(v for (_, e), v in c.items() if e == 'non si vede')
    righe.append((mid, pers, rit, inpiu, nonvisto, len(comuni)))
    tot['pers'] += pers; tot['rit'] += rit; tot['inpiu'] += inpiu; tot['nonvisto'] += nonvisto; tot['celle'] += len(comuni)
righe.sort(key=lambda r: -r[1])
out = {'siti_confrontati': comuni, 'senza_scheda_da_foto': sorted(siti_persona - set(schede)),
       'meccanismi': [dict(zip(['id', 'visti_da_persona', 'ritrovati_dalle_foto', 'in_piu_dalle_foto', 'non_si_vede', 'siti'], r)) for r in righe],
       'totale': {'visti_da_persona': tot['pers'], 'ritrovati': tot['rit'], 'in_piu': tot['inpiu'], 'non_si_vede': tot['nonvisto'], 'celle': tot['celle']}}
json.dump(out, open(os.path.join(QUI, 'confronto-2026.json'), 'w'), ensure_ascii=False, indent=1)
print(f"siti confrontati: {len(comuni)}; senza scheda da foto: {out['senza_scheda_da_foto']}")
print(f"{'meccanismo':45} persona  ritrovati  in più  non si vede")
for r in righe: print(f"{r[0]:45} {r[1]:>7}  {r[2]:>9}  {r[3]:>6}  {r[4]:>11}")
t = out['totale']; print(f"\nritrovati {t['ritrovati']}/{t['visti_da_persona']} ({100*t['ritrovati']/max(1,t['visti_da_persona']):.0f}%), in più {t['in_piu']}, non si vede {t['non_si_vede']}/{t['celle']}")
