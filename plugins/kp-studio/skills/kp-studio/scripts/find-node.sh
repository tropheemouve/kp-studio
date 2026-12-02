# kp-studio · найти Node.js, если его нет в PATH · by Mindhalla
# Подключается через source из check-env.sh и fb.sh, сам не запускается.
# После установки Node.js приложение, в котором работает агент, часто не видит новую папку в PATH,
# пока его не перезапустить. Ищем Node в стандартных местах и добавляем найденную папку в PATH
# только для текущего запуска; настройки системы не меняются.
# Результат: KP_NODE_FROM=PATH | <папка, где нашёлся Node> | missing
kp_find_node() {
  if command -v node >/dev/null 2>&1; then KP_NODE_FROM=PATH; return 0; fi
  local d v cands=("/opt/homebrew/bin" "/usr/local/bin")
  # nvm: самая новая из установленных версий
  if [[ -d "$HOME/.nvm/versions/node" ]]; then
    v="$(ls -1 "$HOME/.nvm/versions/node" 2>/dev/null | sed -n 's/^v\([0-9][0-9.]*\)$/\1/p' | sort -t. -k1,1n -k2,2n -k3,3n | tail -1)"
    [[ -n "$v" ]] && cands+=("$HOME/.nvm/versions/node/v$v/bin")
  fi
  cands+=("$HOME/.volta/bin")
  # fnm: версия по умолчанию
  cands+=("$HOME/.local/share/fnm/aliases/default/bin" "$HOME/Library/Application Support/fnm/aliases/default/bin" "$HOME/.fnm/aliases/default/bin")
  # Windows (Git Bash, MSYS)
  cands+=("/c/Program Files/nodejs" "C:/Program Files/nodejs")
  for d in "${cands[@]}"; do
    if [[ -x "$d/node" || -x "$d/node.exe" ]]; then
      PATH="$d:$PATH"; export PATH; KP_NODE_FROM="$d"; return 0
    fi
  done
  KP_NODE_FROM=missing; return 1
}
