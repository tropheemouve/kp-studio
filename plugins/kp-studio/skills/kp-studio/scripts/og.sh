#!/usr/bin/env bash
# kp-studio · картинка-превью для мессенджеров (1200×630) · by Mindhalla
# Использование: bash og.sh <папка-КП>
# Снимает первый экран страницы в public/img/og.png и прописывает её в meta og:image.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
KP="${1:-}"
[[ -n "$KP" && -f "$KP/public/index.html" ]] || { echo "Использование: og.sh <папка-КП>" >&2; exit 2; }
mkdir -p "$KP/public/img"
bash "$HERE/shot.sh" "$KP/public/index.html?og=1" "$KP/public/img/og.png" 1200 630 >/dev/null
perl -pi -e 's#(property="og:image" content=")[^"]*"#${1}img/og.png"#' "$KP/public/index.html"
echo "og=$KP/public/img/og.png"
