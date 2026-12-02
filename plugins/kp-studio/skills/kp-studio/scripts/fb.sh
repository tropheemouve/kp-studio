#!/usr/bin/env bash
# kp-studio · вызов Firebase CLI без глобальной установки · by Mindhalla
# Использование: bash fb.sh <команда firebase>
# Если firebase уже установлен — используем его. Иначе запускаем официальный пакет firebase-tools
# через npx (нужен только Node.js; при первом запуске пакет скачивается из npm).
# Если node и npx нет в PATH (Node только что поставили), ищем их в стандартных папках: find-node.sh.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
# shellcheck source=find-node.sh
source "$HERE/find-node.sh"
kp_find_node || true
if command -v firebase >/dev/null 2>&1; then exec firebase "$@"; fi
if command -v npx >/dev/null 2>&1; then exec npx --yes firebase-tools@15 "$@"; fi
echo "Нет ни firebase, ни npx. Установите Node.js LTS: https://nodejs.org (см. references/publish-firebase.md, шаг 1)." >&2
exit 127
