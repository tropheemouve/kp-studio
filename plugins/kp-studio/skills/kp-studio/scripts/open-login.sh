#!/usr/bin/env bash
# kp-studio · открыть человеку окно входа в Firebase · by Mindhalla
# Использование: bash open-login.sh
# Вход в Firebase требует живого терминала и браузера: агент сам войти не может и не должен.
# Скрипт открывает отдельное окно терминала с командой входа; человеку остаётся нажать Y и «Разрешить» в браузере.
set -uo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
FB="$HERE/fb.sh"
case "$(uname -s 2>/dev/null)" in
  Darwin)
    # путь передаётся аргументом и экранируется самим AppleScript: пробелы и кавычки в пути не мешают
    if osascript - "$FB" >/dev/null <<'AS'
on run argv
  tell application "Terminal"
    activate
    do script "bash " & quoted form of (item 1 of argv) & " login"
  end tell
end run
AS
    then echo "opened=terminal"; exit 0; fi ;;
  Linux)
    CMD="bash $(printf '%q' "$FB") login"
    for t in x-terminal-emulator gnome-terminal konsole xfce4-terminal xterm; do
      if command -v "$t" >/dev/null 2>&1; then
        case "$t" in gnome-terminal) "$t" -- bash -c "$CMD; exec bash" & ;; *) "$t" -e bash -c "$CMD; exec bash" & ;; esac
        echo "opened=$t"; exit 0
      fi
    done ;;
  MINGW*|MSYS*|CYGWIN*)
    cmd.exe /c start cmd /k "npx --yes firebase-tools@15 login" && { echo "opened=cmd"; exit 0; } ;;
esac
echo "opened=no"
echo "manual=Откройте терминал и выполните: npx --yes firebase-tools@15 login"
exit 1
