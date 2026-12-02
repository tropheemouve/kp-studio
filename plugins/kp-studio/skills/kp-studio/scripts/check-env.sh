#!/usr/bin/env bash
# kp-studio · проверка окружения перед публикацией · by Mindhalla
# Печатает строки key=value, по которым агент решает, какой шаг онбординга следующий.
# Ничего не устанавливает, не скачивает и не меняет.
set -uo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
os="$(uname -s 2>/dev/null || echo unknown)"
case "$os" in Darwin) os=macos;; Linux) os=linux;; MINGW*|MSYS*|CYGWIN*) os=windows;; esac
echo "os=$os"

# Node: из PATH или из стандартных папок, если приложение ещё не видит только что установленный Node
# shellcheck source=find-node.sh
source "$HERE/find-node.sh"
if kp_find_node; then
  v="$(node -v)"; echo "node=$v"
  [[ "$KP_NODE_FROM" == PATH ]] && echo "node_from=PATH" || echo "node_from=$KP_NODE_FROM (нет в PATH, скрипты kp-studio берут отсюда)"
  major="${v#v}"; major="${major%%.*}"
  if [[ "$major" -lt 18 ]]; then echo "node_ok=no (нужна версия 18 или новее)"; else echo "node_ok=yes"; fi
else
  echo "node=missing"; echo "node_ok=no"
fi
command -v npx >/dev/null 2>&1 && echo "npx=yes" || echo "npx=missing"
command -v brew >/dev/null 2>&1 && echo "brew=yes" || echo "brew=missing"
command -v winget >/dev/null 2>&1 && echo "winget=yes" || true

# инструмент Firebase: установлен, уже скачан через npx или ещё нет. Сами ничего не скачиваем:
# «npx --no» запускает пакет только из кэша и сразу выходит, если его там нет
ready=""
if command -v firebase >/dev/null 2>&1; then echo "firebase_cli=global $(firebase --version 2>/dev/null | tail -1)"; ready=1
elif command -v npx >/dev/null 2>&1; then
  if v="$(npx --no -- firebase-tools@15 --version 2>/dev/null | tail -1)" && [[ -n "$v" ]]; then echo "firebase_cli=npx $v (уже скачан)"; ready=1
  else echo "firebase_cli=npx (ещё не скачан: около 100 МБ из npm при первом входе или публикации)"; fi
else echo "firebase_cli=missing"; fi

# вход в Firebase: login:list не интерактивен. Пока инструмент не скачан, о входе ничего не известно
if [[ -n "$ready" ]]; then
  acct="$(bash "$HERE/fb.sh" login:list 2>/dev/null | grep -o 'Logged in as [^ ]*' | head -1 | sed 's/Logged in as //')"
  if [[ -n "$acct" ]]; then echo "firebase_login=$acct"; else echo "firebase_login=no"; fi
elif command -v npx >/dev/null 2>&1; then echo "firebase_login=unknown (узнаем после скачивания инструмента)"
fi

# Chrome нужен только для скриншотов и картинки-превью
chrome=""
for c in "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" "/Applications/Chromium.app/Contents/MacOS/Chromium" \
         "$(command -v google-chrome 2>/dev/null)" "$(command -v chromium 2>/dev/null)" "$(command -v chromium-browser 2>/dev/null)" \
         "/c/Program Files/Google/Chrome/Application/chrome.exe"; do
  [[ -n "$c" && -x "$c" ]] && { chrome="$c"; break; }
done
echo "chrome=${chrome:-missing}"
# Python 3.9+ нужен для проверки страницы (qa.py) и для страницы файлом (standalone.py).
# На macOS без инструментов разработчика python3 — заглушка, которая не запускается: проверяем запуском
if command -v python3 >/dev/null 2>&1 && python3 -c 'import sys; sys.exit(0 if sys.version_info >= (3, 9) else 1)' >/dev/null 2>&1; then
  echo "python3=yes"
else echo "python3=missing"; fi

# сеть для команд: песочница Claude Code или прокси могут её закрыть. Только заголовки, без скачивания
net() {
  command -v curl >/dev/null 2>&1 || { echo unknown; return; }
  local code; code="$(curl -s -o /dev/null -I --connect-timeout 5 -m 8 -w '%{http_code}' "$1" 2>/dev/null)"
  [[ "$code" =~ ^[1-5][0-9][0-9]$ ]] && echo ok || echo blocked
}
echo "net_npm=$(net https://registry.npmjs.org)"
echo "net_firebase=$(net https://firebase.googleapis.com)"
