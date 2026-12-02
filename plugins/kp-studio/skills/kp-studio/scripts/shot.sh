#!/usr/bin/env bash
# kp-studio · скриншот страницы в фоновом Chrome · by Mindhalla
# Использование: bash shot.sh <url-или-файл> <out.png> [ширина] [высота]
#   bash shot.sh public/index.html desktop.png 1280 800
#   bash shot.sh public/index.html mobile.png 390 844
#   bash shot.sh https://client-site.ru client.png 1440 900     # скриншот сайта клиента для карточки проекта
#   bash shot.sh "public/index.html?open=all" open.png 1440 5000 # все разделы раскрыты; вся страница — shot-full.sh
# Высота одного снимка — до 6000 px: выше фоновый Chrome возвращает пустую картинку.
# Chrome запускается с отдельным временным профилем: без ваших входов, паролей и расширений.
# Профиль удаляется после снимка.
set -euo pipefail
SRC="${1:-}"; OUT="${2:-}"; W="${3:-1280}"; H="${4:-800}"
[[ -n "$SRC" && -n "$OUT" ]] || { echo "Использование: shot.sh <url-или-файл> <out.png> [ширина] [высота]" >&2; exit 2; }
[[ "$W" =~ ^[0-9]{2,5}$ && "$H" =~ ^[0-9]{2,5}$ ]] || { echo "Ширина и высота — целые числа в пикселях, например 1280 800." >&2; exit 2; }
(( H <= 6000 )) || { echo "Высота снимка — до 6000 px. Всю страницу снимает shot-full.sh: bash shot-full.sh <папка-КП> [ширина]." >&2; exit 2; }
case "$SRC" in
  http://*|https://*|file://*) ;;
  *) # локальный файл; после имени может стоять ?параметр
     f="${SRC%%\?*}"; q=""; [[ "$SRC" == *\?* ]] && q="?${SRC#*\?}"
     [[ -f "$f" ]] || { echo "Не нашёл файл: $f" >&2; exit 2; }
     SRC="file://$(cd "$(dirname "$f")" && pwd)/$(basename "$f")$q" ;;
esac
CH=""
for c in "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" "/Applications/Chromium.app/Contents/MacOS/Chromium" \
         "$(command -v google-chrome 2>/dev/null || true)" "$(command -v google-chrome-stable 2>/dev/null || true)" \
         "$(command -v chromium 2>/dev/null || true)" "$(command -v chromium-browser 2>/dev/null || true)" \
         "/c/Program Files/Google/Chrome/Application/chrome.exe"; do
  [[ -n "$c" && -x "$c" ]] && { CH="$c"; break; }
done
[[ -n "$CH" ]] || { echo "Chrome не найден. Установите Google Chrome или сделайте скриншот вручную." >&2; exit 127; }
# служебный режим для shot-full.sh: вместо снимка печатает код страницы после загрузки.
# Страница открывается в рамке ровно W×H, как кадр снимка: от размера экрана зависят первый экран и правила @media.
# Высоту kp.js передаёт из рамки сообщением, рамка пишет её в data-kp-h
if [[ "${KP_DUMP:-}" == 1 ]]; then
  TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
  ATTR="${SRC//&/&amp;}"; ATTR="${ATTR//\"/%22}"; ATTR="${ATTR//</%3C}"; ATTR="${ATTR//>/%3E}"
  printf '<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:#fff}iframe{display:block;border:0;width:%spx;height:%spx}</style><iframe scrolling="no" src="%s"></iframe><script>addEventListener("message",function(e){var m=/^kp-h:([0-9]+)$/.exec(String(e.data));if(m)document.documentElement.setAttribute("data-kp-h",m[1])})</script>' "$W" "$H" "$ATTR" > "$TMP/frame.html"
  "$CH" --headless=new --user-data-dir="$TMP/profile" --no-first-run --no-default-browser-check --disable-extensions --disable-sync \
        --hide-scrollbars --force-device-scale-factor=1 --virtual-time-budget=8000 \
        --window-size="$(( W < 500 ? 500 : W )),$H" --dump-dom "file://$TMP/frame.html" 2>/dev/null || true
  exit 0
fi
mkdir -p "$(dirname "$OUT")"
OUT="$(cd "$(dirname "$OUT")" && pwd)/$(basename "$OUT")"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
FLAGS=(--headless=new --user-data-dir="$TMP/profile" --no-first-run --no-default-browser-check --disable-extensions --disable-sync
       --hide-scrollbars --force-device-scale-factor=1 --use-angle=swiftshader --virtual-time-budget=8000)
if (( W < 500 )); then
  # фоновый Chrome не делает окно уже 500 px: верстаем страницу в рамке нужной ширины и обрезаем снимок
  ATTR="${SRC//&/&amp;}"; ATTR="${ATTR//\"/%22}"; ATTR="${ATTR//</%3C}"; ATTR="${ATTR//>/%3E}"
  printf '<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:#fff}iframe{display:block;border:0;width:%spx;height:%spx}</style><iframe src="%s"></iframe>' "$W" "$H" "$ATTR" > "$TMP/frame.html"
  "$CH" "${FLAGS[@]}" --window-size="500,$H" --screenshot="$TMP/wide.png" "file://$TMP/frame.html" >/dev/null 2>&1 || true
  [[ -s "$TMP/wide.png" ]] || { echo "Скриншот не получился: Chrome не вернул картинку." >&2; exit 1; }
  python3 -B "$(cd "$(dirname "$0")" && pwd)/png_crop.py" "$TMP/wide.png" "$OUT" "$W" 2>/dev/null || cp "$TMP/wide.png" "$OUT"
else
  "$CH" "${FLAGS[@]}" --window-size="$W,$H" --screenshot="$OUT" "$SRC" >/dev/null 2>&1 || true
fi
[[ -s "$OUT" ]] || { echo "Скриншот не получился: $OUT пустой" >&2; exit 1; }
echo "shot=$OUT"
