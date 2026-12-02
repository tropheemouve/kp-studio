#!/usr/bin/env bash
# kp-studio · создать новое КП или портфолио из шаблона · by Mindhalla
# Использование: bash new-kp.sh <папка-КП> [шаблон] [стиль] [--style <стиль>] [--force]
#   шаблон: marketing, development (пресеты из templates/presets), proposal (простое КП, по умолчанию), portfolio
#   стиль: studio (по умолчанию), blueprint, editorial, poster — третьим словом или ключом --style;
#          сменить стиль готового КП: python3 style.py <папка-КП> <стиль>
#   --force — перезаписать страницу, если она уже есть
# Результат: <папка-КП>/public/{index.html, assets/, img/} — готовая статическая страница.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
TPL="$HERE/../templates"
DEST=""; KIND=""; STYLE=""; FORCE=""; NEXT=""
for a in "$@"; do
  if [[ "$NEXT" == style ]]; then STYLE="$a"; NEXT=""; continue; fi
  case "$a" in
    --force) FORCE=1 ;;
    --style) NEXT=style ;;
    --style=*) STYLE="${a#--style=}" ;;
    --*) echo "Неизвестный параметр: $a" >&2; exit 2 ;;
    *) if [[ -z "$DEST" ]]; then DEST="$a"; elif [[ -z "$KIND" ]]; then KIND="$a"; elif [[ -z "$STYLE" ]]; then STYLE="$a"; else echo "Лишний параметр: $a" >&2; exit 2; fi ;;
  esac
done
KIND="${KIND:-proposal}"
STYLE="${STYLE:-studio}"
[[ -z "$NEXT" ]] || { echo "После --style укажите стиль: studio, blueprint, editorial, poster." >&2; exit 2; }
[[ "$STYLE" =~ ^[a-z]+$ ]] && [[ -f "$TPL/assets/styles/$STYLE.css" || "$STYLE" == studio ]] || { echo "Нет стиля «$STYLE». Есть: studio, blueprint, editorial, poster." >&2; exit 2; }
LIST="proposal, portfolio$(ls "$TPL/presets" 2>/dev/null | sed 's/^/, /' | tr -d '\n')"
if [[ -z "$DEST" ]]; then echo "Использование: new-kp.sh <папка-КП> [шаблон] [стиль] [--force]. Шаблоны: $LIST. Стили: studio, blueprint, editorial, poster" >&2; exit 2; fi
[[ "$KIND" =~ ^[a-z0-9-]+$ ]] || { echo "Нет шаблона «$KIND». Есть: $LIST" >&2; exit 2; }
if [[ -f "$TPL/presets/$KIND/index.html" ]]; then SRC="$TPL/presets/$KIND/index.html"
elif [[ -f "$TPL/$KIND/index.html" ]]; then SRC="$TPL/$KIND/index.html"
else echo "Нет шаблона «$KIND». Есть: $LIST" >&2; exit 2; fi
if [[ -e "$DEST/public/index.html" && -z "$FORCE" ]]; then
  echo "В $DEST/public уже есть index.html. Чтобы перезаписать, добавьте --force." >&2; exit 1
fi
mkdir -p "$DEST/public/assets" "$DEST/public/img"
cp "$SRC" "$DEST/public/index.html"
cp "$TPL/assets/kp.css" "$TPL/assets/kp.js" "$TPL/assets/kp-charts.js" "$TPL/assets/kp-blocks.js" "$DEST/public/assets/"
python3 -B "$HERE/style.py" "$DEST" "$STYLE" >/dev/null
echo "kp_dir=$(cd "$DEST" && pwd)"
echo "page=$(cd "$DEST" && pwd)/public/index.html"
echo "template=$KIND"
echo "style=$STYLE"
echo "next=Замените демо-текст и данные (references/presets.md или structure.md), придумайте первый экран (references/hero.md), затем запустите qa.py"
