#!/usr/bin/env bash
# kp-studio · снимки всей страницы с раскрытыми разделами · by Mindhalla
# Использование: bash shot-full.sh <папка-КП | страница.html> [ширина] [папка-для-снимков]
#   bash shot-full.sh kp/client          → kp/client/shots/full-1440-01.png, -02.png, … сверху вниз
#   bash shot-full.sh kp/client 390      → то же шириной телефона
# Страница открывается с ?open=all: все разделы раскрыты, анимации и переходы выключены. Фоновый Chrome не снимает
# ни очень высокую, ни прокрученную страницу, поэтому она сама сдвигается вверх (?y=…), а снимок
# собирается из кусков по высоте. Куски снимаются, пока очередной не окажется пустым, то есть за концом страницы:
# высота, которую сообщает страница, — только оценка. Снимки кладутся рядом с public/, в интернет они не попадают.
# Каждый кусок — столбик кадров размером с экран: 1440×900 у ноутбука, 390×844 у телефона. В одном высоком окне
# страница решила бы, что экран вертикальный: сработали бы правила @media (max-aspect-ratio:1/1) и 100vh стал бы 5000 px,
# и первый экран снялся бы не таким, каким его видит читатель.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
SRC="${1:-}"; W="${2:-1440}"; OUTDIR="${3:-}"
[[ -n "$SRC" ]] || { echo "Использование: bash shot-full.sh <папка-КП | страница.html> [ширина] [папка-для-снимков]" >&2; exit 2; }
[[ "$W" =~ ^[0-9]{3,4}$ ]] || { echo "Ширина — число в пикселях, например 1440 или 390." >&2; exit 2; }
if [[ -d "$SRC" ]]; then
  KP="$(cd "$SRC" && pwd)"; PAGE="$KP/public/index.html"; [[ -f "$PAGE" ]] || PAGE="$KP/index.html"
else
  [[ -f "$SRC" ]] || { echo "Не нашёл страницу: $SRC" >&2; exit 2; }
  PAGE="$(cd "$(dirname "$SRC")" && pwd)/$(basename "$SRC")"; KP="$(dirname "$PAGE")"
  [[ "$(basename "$KP")" == public ]] && KP="$(dirname "$KP")"
fi
[[ -f "$PAGE" ]] || { echo "Не нашёл страницу: $PAGE" >&2; exit 2; }
OUTDIR="${OUTDIR:-$KP/shots}"; mkdir -p "$OUTDIR"; OUTDIR="$(cd "$OUTDIR" && pwd)"
# VH — высота кадра (экран ноутбука или телефона), K кадров в куске, H — высота куска
if (( W < 500 )); then VH=844; K=4; else VH=900; K=5; fi
H=$(( VH * K ))
MAX=15   # не больше 15 кусков: 67 500 px на компьютере, 50 640 px на телефоне

# высоту сообщает сама страница: в режиме ?open=all kp.js пишет её в атрибут data-kp-h у <html>
# и обновляет, пока дорисовываются блоки. Замер — в рамке размером с кадр
TOTAL="$(KP_DUMP=1 bash "$HERE/shot.sh" "$PAGE?open=all" - "$W" "$VH" | grep -o 'data-kp-h="[0-9]*"' | head -1 | tr -dc '0-9' || true)"
if [[ -z "$TOTAL" ]]; then
  TOTAL="$H"; echo "note=высоту страницы узнать не удалось: снимаю куски, пока не дойду до пустого" >&2
fi
EST=$(( (TOTAL + H - 1) / H ))

# прежние снимки той же ширины заменяются
for old in "$OUTDIR/full-$W-"[0-9][0-9].png; do [[ -f "$old" ]] && rm -f "$old"; done
blank() { python3 -B "$HERE/png_blank.py" "$1" >/dev/null 2>&1; }
# страница кончилась внутри куска $1: его низ — сплошной цвет пустого куска $2
ends() { python3 -B "$HERE/png_blank.py" --tail "$1" "$2" >/dev/null 2>&1; }
name() { echo "$OUTDIR/full-$W-$(printf '%02d' "$1").png"; }
# кусок с высоты $1: страница-обёртка со столбиком из K кадров W×VH, кадр j показывает страницу с высоты $1 + j·VH
TMPD="$(mktemp -d)"; trap 'rm -rf "$TMPD"' EXIT
URL="file://$(python3 -c 'import sys, urllib.parse; print(urllib.parse.quote(sys.argv[1]))' "$PAGE")"
shoot() {
  { printf '<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:#fff}iframe{display:block;border:0;width:%spx;height:%spx}</style>' "$W" "$VH"
    for (( j = 0; j < K; j++ )); do printf '<iframe scrolling="no" src="%s?open=all&amp;y=%s"></iframe>' "$URL" $(( $1 + j * VH )); done
  } > "$TMPD/stack.html"
  bash "$HERE/shot.sh" "$TMPD/stack.html" "$2" "$W" "$H" >/dev/null
}

# снимаем сверху вниз, пока кусок не окажется пустым. Пустой кусок бывает и сбоем фонового Chrome:
# внутри страницы или сразу за куском, который не кончился, такой кусок переснимается (до трёх попыток)
N=0; DONE=0
for (( i = 0; i < MAX; i++ )); do
  y=$(( i * H )); out="$(name $(( i + 1 )))"; prev="$(name "$i")"
  shoot "$y" "$out"
  if blank "$out"; then
    past=0; (( y >= TOTAL )) && past=1
    edge=0; (( i > 0 )) && ends "$prev" "$out" && edge=1
    if (( ! past || ! edge )); then
      for try in 2 3; do shoot "$y" "$out"; blank "$out" || break; done
    fi
    if blank "$out" && (( past || edge || i == 0 )); then rm -f "$out"; DONE=1; break; fi
  fi
  N=$(( i + 1 ))
done
# страница сообщила высоту больше настоящей: пустые куски с хвоста убираем
while (( N > 0 )) && blank "$(name "$N")"; do rm -f "$(name "$N")"; N=$(( N - 1 )); done
(( N > 0 )) || { echo "Снимки не получились: фоновый Chrome вернул пустые кадры. Повторите команду." >&2; exit 1; }
for (( i = 1; i <= N; i++ )); do
  out="$(name "$i")"; echo "shot=$out"
  blank "$out" && echo "warn=кусок $i получился пустым: фоновый Chrome вернул пустой кадр, запустите shot-full.sh ещё раз" >&2
done
(( DONE )) || echo "warn=страница выше $(( MAX * H )) px: сняты первые $MAX кусков, конец страницы не попал в снимки" >&2
(( N > EST )) && echo "note=страница сообщила высоту $TOTAL px, а оказалась выше: снято кусков $N вместо $EST" >&2
echo "pages=$N"
