#!/usr/bin/env bash
# Prepara Firefox o WebKit di Playwright quando mancano librerie di sistema e non si ha sudo: prende i pacchetti
# Debian (trixie) che servono, li scompatta in una cartella senza installarli, e per WebKit fa una copia del browser
# che le trova. Poi lib/comune.mjs li avvia con le variabili giuste. /tmp si svuota al riavvio: in quel caso si rifà.
# Con le librerie vengono anche i decodificatori di suono e video: i plugin di GStreamer per WebKit (senza, WebKit
# moriva al primo elemento audio di una pagina e un mp4 non partiva: 15/11/2026) e libavcodec per Firefox (senza, un
# mp4 dava «NS_ERROR_DOM_MEDIA_METADATA_ERR»). La controprova è scripts/motori-test.mjs.
# Uso: bash prepara-motori.sh firefox|webkit      (cartella: METODO_MOTORI, di solito /tmp/metodo-motori)
set -euo pipefail
QUI="$(cd "$(dirname "$0")" && pwd)"
MOTORI="${METODO_MOTORI:-/tmp/metodo-motori}"
COSA="${1:?firefox o webkit}"
MIRROR="${DEBIAN_MIRROR:-http://deb.debian.org/debian}"
mkdir -p "$MOTORI/indice"
if [ ! -s "$MOTORI/indice/Packages" ]; then
  curl -fsSL "$MIRROR/dists/trixie/main/binary-amd64/Packages.xz" -o "$MOTORI/indice/Packages.xz"
  xz -d -f "$MOTORI/indice/Packages.xz"
fi
case "$COSA" in
  firefox) DOVE="$MOTORI/ff"; PACCHETTI="libgtk-3-0t64 libdbus-glib-1-2 libxcursor1 libxinerama1 libwayland-cursor0 libwayland-egl1 libepoxy0 libcolord2 libcloudproviders0 libavcodec61" ;;
  webkit)  DOVE="$MOTORI/wk"; PACCHETTI="libgtk-4-1 libgstreamer1.0-0 libgstreamer-plugins-base1.0-0 libgstreamer-plugins-bad1.0-0 libgstreamer-gl1.0-0 gstreamer1.0-plugins-base gstreamer1.0-plugins-good gstreamer1.0-libav libvulkan1 libgraphene-1.0-0 libopus0 libavif16 libenchant-2-2 libepoxy0 libflite1 libhyphen0 libjxl0.11 libmanette-0.2-0 libsecret-1-0 libwayland-egl1 libwoff1 libx264-164 libgles2 libegl1 libegl-mesa0 libgl1-mesa-dri libglvnd0" ;;
  *) echo "firefox o webkit"; exit 2 ;;
esac
mkdir -p "$DOVE/deb" "$DOVE/radice"
python3 -I "$QUI/risolvi-deb.py" "$MOTORI/indice/Packages" $PACCHETTI > "$DOVE/file.txt"
echo "$(wc -l < "$DOVE/file.txt") pacchetti da scaricare"
while read -r f; do
  d="$DOVE/deb/$(basename "$f")"
  [ -s "$d" ] || curl -fsSL "$MIRROR/$f" -o "$d"
  if command -v dpkg-deb >/dev/null; then dpkg-deb -x "$d" "$DOVE/radice"
  else (cd "$DOVE/deb" && rm -rf x && mkdir x && cd x && ar x "$d" && tar -xf data.tar.* -C "$DOVE/radice"); fi
done < "$DOVE/file.txt"
L="$DOVE/radice/usr/lib/x86_64-linux-gnu"
[ -e "$L/libx264.so.164" ] && ln -sf libx264.so.164 "$L/libx264.so" || true
# Debian mette libblas e liblapack in una sottocartella e crea il collegamento all'installazione (update-alternatives):
# scompattando non c'è, e senza di lui il plugin libav di GStreamer non si carica (niente H.264 né AAC in WebKit).
[ -e "$L/blas/libblas.so.3" ] && ln -sf blas/libblas.so.3 "$L/libblas.so.3" || true
[ -e "$L/lapack/liblapack.so.3" ] && ln -sf lapack/liblapack.so.3 "$L/liblapack.so.3" || true
if [ "$COSA" = webkit ]; then
  # Il lanciatore MiniBrowser di Playwright riscrive LD_LIBRARY_PATH: si copia il browser e si aggiunge la cartella.
  # Si copia la versione di WebKit che vuole il Playwright del progetto, non la più nuova che c'è sul computer: con
  # una versione diversa il browser parte ma le pagine non si caricano mai, senza errore (24/10, un'ora e mezza persa).
  # Si lancia dalla cartella del progetto, come gli strumenti (o con PLAYWRIGHT=...).
  ESEGUIBILE="$(node --input-type=module -e "const {playwright} = await import('$QUI/lib/comune.mjs'); console.log((await playwright()).webkit.executablePath())")"
  ORIG="$(dirname "$ESEGUIBILE")"
  if [ ! -x "$ESEGUIBILE" ]; then
    echo "Manca il WebKit di questo Playwright ($ORIG): lancia prima npx playwright install webkit dalla cartella del progetto"
    exit 1
  fi
  rm -rf "$DOVE/browser" && cp -r "$ORIG" "$DOVE/browser"
  echo "$ORIG" > "$DOVE/browser/COPIATO-DA"
  for m in "$DOVE"/browser/minibrowser-*/MiniBrowser; do
    sed -i "s|^export LD_LIBRARY_PATH=\"\(.*\)\"|export LD_LIBRARY_PATH=\"\1:$L\"|" "$m"
  done
  # L'elenco dei plugin di GStreamer (lo scrive lib/comune.mjs qui, non nella cache di chi lavora) ricorda anche i
  # plugin che non si sono caricati: dopo aver aggiunto librerie va rifatto, altrimenti restano scartati.
  rm -f "$DOVE/registro-gst.bin"
  echo "WebKit pronto: $DOVE/browser/pw_run.sh (Mesa in software: lib/comune.mjs mette le variabili)"
else
  echo "Firefox pronto: librerie in $L"
fi
