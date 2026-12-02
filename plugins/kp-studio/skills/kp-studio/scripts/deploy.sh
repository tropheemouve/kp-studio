#!/usr/bin/env bash
# kp-studio · публикация КП на Firebase Hosting · by Mindhalla
# Использование: bash deploy.sh <папка-КП> [--project <id-проекта>] [--site <id-сайта>] [--dry-run] [--skip-qa] [--force]
#   <папка-КП> — та, что создал new-kp.sh (внутри лежит public/index.html)
#   --project  — проект Firebase. Если не задан, берётся из <папка-КП>/publish.json (прошлая публикация)
#   --site     — отдельный адрес для этого КП: https://<site>.web.app. Если не задан — из publish.json, иначе совпадает с проектом.
#   --dry-run  — проверить всё без публикации и без изменения файлов
#   --skip-qa  — публиковать без проверки qa.py (ошибки проверки, нет Python) — только по прямой просьбе человека
#   --force    — публиковать папку, в которой лежит чужой firebase.json или не страница kp-studio
# Публикуется только содержимое public/. Страница будет открыта всем, у кого есть ссылка.
# Один проект Firebase может держать до 36 сайтов: удобно, когда у каждого КП свой адрес.
# Весь вывод Firebase пишется в <папка-КП>/publish.log, после успешной публикации — <папка-КП>/publish.json:
# проект, сайт, адрес, время и стиль страницы. Оба файла лежат рядом с public/ и не публикуются.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
fb() { bash "$HERE/fb.sh" "$@"; }
KP="${1:-}"; [[ $# -gt 0 ]] && shift
PROJECT=""; SITE=""; DRY=""; SKIPQA=""; FORCE=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --project) PROJECT="${2:-}"; shift 2 || { echo "После --project нужен id проекта." >&2; exit 2; };;
    --site) SITE="${2:-}"; shift 2 || { echo "После --site нужен адрес сайта." >&2; exit 2; };;
    --dry-run) DRY=1; shift;;
    --skip-qa) SKIPQA=1; shift;;
    --force) FORCE=1; shift;;
    *) echo "Неизвестный параметр: $1" >&2; exit 2;;
  esac
done
[[ -n "$KP" && -f "$KP/public/index.html" ]] || { echo "Не нашёл $KP/public/index.html. Сначала создайте КП: new-kp.sh" >&2; exit 2; }
KP="$(cd "$KP" && pwd)"

# куда публиковали в прошлый раз: publish.json пишет этот же скрипт после успешной публикации
PJ="$KP/publish.json"
pj() { [[ -f "$PJ" ]] && sed -n 's/^ *"'"$1"'": *"\([^"]*\)".*/\1/p' "$PJ" | head -1 || true; }
if [[ -f "$PJ" ]]; then
  P0="$(pj project)"; S0="$(pj site)"
  if [[ -z "$PROJECT" && -z "$SITE" ]]; then PROJECT="$P0"; SITE="$S0"
  elif [[ -z "$PROJECT" ]]; then PROJECT="$P0"
  elif [[ -z "$SITE" && "$PROJECT" == "$P0" ]]; then SITE="$S0"
  fi
  [[ "$PROJECT" == "$P0" && "${SITE:-$PROJECT}" == "$S0" ]] && echo "from=publish.json (прошлая публикация $(pj published_at))"
fi
if [[ -z "$PROJECT" ]]; then
  if [[ -f "$PJ" ]]; then echo "В $PJ нет проекта. Укажите --project <id>. Список проектов: bash fb.sh projects:list" >&2
  else echo "Укажите --project <id>: это КП ещё не публиковалось, publish.json рядом с public/ нет. Список проектов: bash fb.sh projects:list" >&2; fi
  exit 2
fi
ID_RX='^[a-z0-9][a-z0-9-]{4,28}[a-z0-9]$'
[[ "$PROJECT" =~ $ID_RX ]] || { echo "Id проекта «$PROJECT» не подходит: 6–30 символов, латиница в нижнем регистре, цифры и дефис." >&2; exit 2; }
SITE="${SITE:-$PROJECT}"
[[ "$SITE" =~ $ID_RX ]] || { echo "Адрес сайта «$SITE» не подходит: 6–30 символов, латиница в нижнем регистре, цифры и дефис." >&2; exit 2; }
URL="https://$SITE.web.app"

# 0. защита от публикации не того
if [[ -z "$FORCE" ]]; then
  grep -q 'assets/kp\.css' "$KP/public/index.html" || { echo "В $KP/public лежит не страница kp-studio. Проверьте папку; если всё верно, добавьте --force." >&2; exit 1; }
  if [[ -f "$KP/firebase.json" ]] && ! grep -q '"X-Robots-Tag"' "$KP/firebase.json"; then
    echo "В $KP уже есть свой firebase.json, не от kp-studio: перезаписывать не буду. Проверьте папку; если всё верно, добавьте --force." >&2; exit 1
  fi
  odd="$(find "$KP/public" -type f \( -name 'brief.md' -o -name 'research.md' -o -name '*.pem' -o -name '*.key' -o -name '*.env' -o -name 'id_rsa*' -o -name '*.sqlite' -o -name '*.sql' \) 2>/dev/null | head -5)"
  [[ -z "$odd" ]] || { echo "В public/ лежат файлы, которые не стоит публиковать:" >&2; echo "$odd" >&2; echo "Уберите их из public/ или добавьте --force." >&2; exit 1; }
fi
echo "files=$(find "$KP/public" -type f -not -name '.*' | wc -l | tr -d ' ') ($(du -sh "$KP/public" | cut -f1 | tr -d ' '))"

# 0б. страница должна пройти проверку: незаполненные места и демо-данные не публикуем.
# Без Python проверку не пропускаем молча: останавливаемся и говорим, как его поставить
if [[ -z "$SKIPQA" ]]; then
  if ! { command -v python3 >/dev/null 2>&1 && python3 -c 'import sys; sys.exit(0 if sys.version_info >= (3, 9) else 1)' >/dev/null 2>&1; }; then
    echo "Нет Python 3.9+: без него не запустится проверка страницы (qa.py), поэтому публикацию остановил." >&2
    echo "Как поставить: macOS — brew install python или https://www.python.org/downloads/ (или xcode-select --install);" >&2
    echo "Windows — winget install Python.Python.3.12 или https://www.python.org/downloads/; Linux — sudo apt install python3." >&2
    echo "Ключ --skip-qa публикует без проверки; используйте его только по прямой просьбе человека." >&2; exit 1
  fi
  if ! qa_out="$(python3 -B "$HERE/qa.py" "$KP" 2>&1)"; then
    echo "$qa_out" | grep -E '^(✗|Итог)' >&2 || echo "$qa_out" | tail -5 >&2
    echo "Публикация остановлена: исправьте строки с ✗ выше и проверьте снова: python3 \"$HERE/qa.py\" \"$KP\"" >&2
    echo "Ключ --skip-qa публикует страницу как есть; используйте его только по прямой просьбе человека." >&2; exit 1
  fi
  echo "qa=ok"
fi

# весь вывод Firebase — в лог; при ошибке показываем строки с ошибкой и конец лога.
# Пробный запуск файлы в папке КП не меняет: его лог временный и остаётся только при ошибке
if [[ -n "$DRY" ]]; then LOG="$(mktemp "${TMPDIR:-/tmp}/kp-publish.XXXXXX")"; else LOG="$KP/publish.log"; : > "$LOG"; fi
logrun() { echo "== $(date '+%Y-%m-%d %H:%M:%S') firebase $*" >> "$LOG"; fb "$@" >> "$LOG" 2>&1; }
fail() {
  echo "$1" >&2
  local errs; errs="$(grep -i -E 'error|ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ETIMEDOUT' "$LOG" | awk '!seen[$0]++' | head -8 || true)"
  [[ -n "$errs" ]] && { echo "--- строки с ошибкой:" >&2; echo "$errs" >&2; }
  echo "--- конец лога:" >&2; tail -15 "$LOG" >&2
  echo "log=$LOG" >&2
  if grep -q -E 'ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ETIMEDOUT|getaddrinfo|ECONNRESET|socket hang up' "$LOG"; then
    echo "hint=похоже, сеть для команд закрыта (песочница или прокси): см. «Неполадки» в publish-firebase.md" >&2
  elif grep -q -i -E 'Failed to authenticate|firebase login|not logged in' "$LOG"; then
    echo "hint=нет входа в Firebase: шаг 3 в publish-firebase.md" >&2
  fi
  exit 1
}

# 1. сайт: создаём, если его ещё нет в проекте
NEW_SITE=""
if logrun hosting:sites:get "$SITE" --project "$PROJECT"; then
  echo "site=exists $SITE"
elif ! tail -20 "$LOG" | grep -q -i -E 'could not find|not found|NOT_FOUND|HTTP Error: 404'; then
  fail "Не смог узнать, есть ли сайт $SITE в проекте $PROJECT."
elif ! { logrun projects:list --json && grep -q -E "\"projectId\": *\"$PROJECT\"" "$LOG"; }; then
  # о сайте в несуществующем проекте Firebase отвечает так же, как о новом сайте: сверяемся со списком проектов
  grep -q -E '"status": *"success"' "$LOG" || fail "Не смог получить список проектов Firebase."
  echo "Проекта «$PROJECT» нет среди проектов Firebase этого аккаунта. Проверьте id: bash \"$HERE/fb.sh\" projects:list" >&2
  echo "Если проект создан в Google Cloud, но Firebase к нему не добавлен: bash \"$HERE/fb.sh\" projects:addfirebase $PROJECT (после «да» человека)." >&2
  [[ -n "$DRY" ]] && rm -f "$LOG"
  exit 1
elif [[ -n "$DRY" ]]; then
  echo "site=would_create $SITE"; NEW_SITE=1
else
  logrun hosting:sites:create "$SITE" --project "$PROJECT" --non-interactive || fail "Не смог создать сайт $SITE в проекте $PROJECT."
  echo "site=created $SITE"
fi

# 2. firebase.json рядом с public/: свой сайт, запрет индексации, кэш для ресурсов
if [[ -n "$DRY" ]]; then
  echo "firebase_json=не меняю (пробный запуск)"
  echo "og_image=станет $URL/img/og.png"
  if [[ -n "$NEW_SITE" ]]; then
    echo "dry_run=ok (сайт $SITE создастся при публикации, проверка выкладки начнётся после этого)"
  else
    TMP="$(mktemp -d)"; cp -R "$KP/public" "$TMP/public"
    printf '{ "hosting": { "site": "%s", "public": "public", "ignore": ["firebase.json", "**/.*"] } }\n' "$SITE" > "$TMP/firebase.json"
    ok=1; (cd "$TMP" && logrun deploy --only hosting --project "$PROJECT" --non-interactive --dry-run) || ok=""
    rm -rf "$TMP"
    [[ -n "$ok" ]] || fail "Пробная выкладка не прошла."
    echo "dry_run=ok"
  fi
  rm -f "$LOG"
  echo "url=$URL (после настоящей публикации)"
  exit 0
fi
cat > "$KP/firebase.json" <<JSON
{
  "hosting": {
    "site": "$SITE",
    "public": "public",
    "ignore": ["firebase.json", "**/.*"],
    "cleanUrls": true,
    "headers": [
      { "source": "**", "headers": [
        { "key": "X-Robots-Tag", "value": "noindex, nofollow" },
        { "key": "X-Content-Type-Options", "value": "nosniff" },
        { "key": "Referrer-Policy", "value": "strict-origin-when-cross-origin" }
      ] },
      { "source": "assets/**", "headers": [{ "key": "Cache-Control", "value": "public, max-age=3600" }] },
      { "source": "img/**", "headers": [{ "key": "Cache-Control", "value": "public, max-age=86400" }] }
    ]
  }
}
JSON
echo "firebase_json=$KP/firebase.json"

# 3. превью в мессенджерах требует абсолютной ссылки на картинку; адрес прошлой публикации заменяется
perl -pi -e 's#(property="og:image" content=")(?:https://[a-z0-9-]+\.web\.app/|/)?(?!https?://)([^"]+)"#${1}'"$URL"'/${2}"#' "$KP/public/index.html"

# 4. публикация
(cd "$KP" && logrun deploy --only hosting --project "$PROJECT" --non-interactive -m "kp-studio $(date +%Y-%m-%d)") || fail "Публикация не прошла."
tail -3 "$LOG"

# 5. куда опубликовано: следующий deploy.sh без --project и --site возьмёт их отсюда
style="$(grep -o -m1 'data-kp-style="[a-z]*"' "$KP/public/index.html" | sed 's/.*="\(.*\)"/\1/' || true)"
cat > "$PJ" <<JSON
{
  "project": "$PROJECT",
  "site": "$SITE",
  "url": "$URL",
  "published_at": "$(date '+%Y-%m-%dT%H:%M:%S%z')",
  "style": "${style:-studio}"
}
JSON
echo "publish_json=$PJ"

# 6. проверка, что страница открывается
code="$(curl -s -o /dev/null -m 20 -w '%{http_code}' "$URL/?v=$(date +%s)" 2>/dev/null || true)"
code="${code:-000}"
echo "http=$code"
echo "url=$URL"
if [[ "$code" == "000" ]]; then
  echo "Публикация прошла, но открыть страницу отсюда не смог: сеть для этой команды закрыта. Откройте $URL сами." >&2
  exit 0
fi
[[ "$code" == "200" ]] || { echo "Страница отвечает $code. Подождите минуту и проверьте ещё раз." >&2; exit 1; }
