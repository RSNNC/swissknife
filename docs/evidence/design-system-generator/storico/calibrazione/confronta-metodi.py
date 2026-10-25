"""Confronta le schede da foto del 2026 con le schede della visita con i gesti fatta per progetto-a: stessi siti web, stessi
meccanismi. Per ogni meccanismo: quante volte la foto dice «si» dove la visita l'ha visto (ritrovati), quante volte dice
«si» dove la visita non l'ha visto (in più), quante «non si vede».

Uso: python3 confronta-metodi.py [cartella delle schede da foto, dentro 2026/] [file di uscita]
  schede               → primo giro, senza criteri scritti           → confronto-2026-solo-web.json
  schede-vivo-criteri  → criteri scritti, sulle stesse foto dal vivo → confronto-2026-schede-vivo-criteri.json
Si contano solo i siti web visitati per progetto-a (le app restano fuori: le loro pagine non sono l'app)."""
import json, glob, os, collections, sys
QUI = os.path.dirname(os.path.abspath(__file__))
ED = os.path.join(QUI, '..', '2026')
CARTELLA = sys.argv[1] if len(sys.argv) > 1 else 'schede'
USCITA = sys.argv[2] if len(sys.argv) > 2 else ('confronto-2026-solo-web.json' if CARTELLA == 'schede' else f'confronto-2026-{CARTELLA}.json')
# l'elenco dei siti di ogni meccanismo visto nella visita sta nell'edizione salvata prima della ricostruzione
edizione = json.load(open(os.path.join(ED, 'edizione-2026-prima-della-ricostruzione.json'), encoding='utf-8'))
# i siti web del confronto (gli stessi del primo confronto, 25/10/2026)
SITI_WEB = json.load(open(os.path.join(QUI, 'siti-web-visitati.json'), encoding='utf-8'))
# i nomi dei siti nelle schede di progetto-a → i nomi delle cartelle delle misure
ALIAS = {'affinity': 'affinity-studio', 'followart': 'follow-art', 'oura': 'oura-case', 'lisa': 'locomotive-lisa',
         'lady-gaga': 'ladygaga', 'thespark': 'the-spark', 'beats': 'beats-mobile', 'spotify-wrapped': 'spotify-wrapped-case',
         'the-wildlife-society': 'wildlife-society', 'igloo-inc': 'igloo'}
visita = {t['id']: {ALIAS.get(x, x) for x in t.get('chi', [])} for t in edizione['tendenze'] if t['rilevato'] == 'schede'}
schede = {os.path.basename(f)[:-5]: json.load(open(f, encoding='utf-8')) for f in glob.glob(os.path.join(ED, CARTELLA, '*.json'))}
comuni = [s for s in SITI_WEB if s in schede]
righe = []
for mid, visti in visita.items():
    esiti = {s: schede[s]['meccanismi'].get(mid, {}).get('esito') for s in comuni}
    if all(e is None for e in esiti.values()): continue  # meccanismo non giudicato in queste schede
    nella_visita = [s for s in comuni if s in visti]
    righe.append({'id': mid, 'visti_nella_visita': len(nella_visita),
                  'ritrovati': sum(esiti[s] == 'si' for s in nella_visita),
                  'in_piu': sum(esiti[s] == 'si' for s in comuni if s not in visti),
                  'non_si_vede': sum(esiti[s] == 'non si vede' for s in comuni),
                  'mancati': sorted(s for s in nella_visita if esiti[s] != 'si'),
                  'in_piu_dove': sorted(s for s in comuni if s not in visti and esiti[s] == 'si')})
righe.sort(key=lambda r: -r['visti_nella_visita'])
tot = {k: sum(r[k] for r in righe) for k in ('visti_nella_visita', 'ritrovati', 'in_piu', 'non_si_vede')}
out = {'creato': 'storico/calibrazione/confronta-metodi.py', 'schede_da_foto': f'2026/{CARTELLA}', 'siti_web': comuni,
       'senza_scheda_da_foto': [s for s in SITI_WEB if s not in schede], 'righe': righe, 'totale': tot}
json.dump(out, open(os.path.join(QUI, USCITA), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(f"{len(comuni)} siti web; schede da 2026/{CARTELLA}; senza scheda: {out['senza_scheda_da_foto']}")
print(f"{'meccanismo':40} visita  ritrovati  in più  non si vede")
for r in righe: print(f"{r['id'][:40]:40} {r['visti_nella_visita']:>6}  {r['ritrovati']:>9}  {r['in_piu']:>6}  {r['non_si_vede']:>11}")
print(f"totale: ritrovati {tot['ritrovati']}/{tot['visti_nella_visita']}, in più {tot['in_piu']}")
