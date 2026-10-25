#!/usr/bin/env python3
# Segue le dipendenze dei pacchetti Debian chiesti e stampa i file da scaricare, saltando quelli già presenti nel
# sistema (dpkg-query, se c'è) e quelli che non servono a far partire un browser. Uso:
#   python3 -I risolvi-deb.py <indice Packages> <pacchetto> [<pacchetto> …]
import shutil, subprocess, sys
idx = sys.argv[1]
pk, cur = {}, {}
for line in open(idx, encoding='utf-8', errors='replace'):
    line = line.rstrip('\n')
    if not line:
        if 'Package' in cur: pk.setdefault(cur['Package'], cur)
        cur = {}; continue
    if line[0] in ' \t': continue
    k, _, v = line.partition(': ')
    cur[k] = v
dpkg = shutil.which('dpkg-query')
def installato(p):
    if not dpkg: return False
    r = subprocess.run([dpkg, '-W', '-f=${Status}', p], capture_output=True, text=True)
    return 'install ok installed' in r.stdout
prov = {}
for n, c in pk.items():
    for x in c.get('Provides', '').split(','):
        x = x.strip().split(' ')[0]
        if x: prov.setdefault(x, n)
salta = {'adwaita-icon-theme', 'hicolor-icon-theme', 'dconf-gsettings-backend', 'gsettings-backend', 'libgtk-3-bin',
         'librsvg2-common', 'shared-mime-info', 'libc6', 'tzdata', 'libgcc-s1', 'libstdc++6', 'debconf', 'dpkg'}
serve, visti = [], set()
def segui(n):
    if n in visti: return
    visti.add(n)
    nome = n if n in pk else prov.get(n)
    if not nome or nome in salta or installato(nome) or installato(n): return
    serve.append(nome)
    for gruppo in pk[nome].get('Depends', '').split(','):
        alt = [a.strip().split(' ')[0].split(':')[0] for a in gruppo.split('|') if a.strip()]
        if not alt or any(installato(a) for a in alt): continue
        segui(alt[0])
for s in sys.argv[2:]: segui(s)
for n in serve: print(pk[n]['Filename'])
