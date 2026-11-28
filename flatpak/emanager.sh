#!/bin/sh
# 5e Manager (Flatpak): avvia il server locale (web app + WebSocket multiplayer)
# e apre la pagina nel browser di sistema. I dati persistono in XDG_DATA_HOME.
set -e

export PORT="${DND5E_PORT:-3001}"
export HOST=127.0.0.1
export DND5E_DATA_DIR="${XDG_DATA_HOME:-$HOME/.local/share}/5emanager"
export DND5E_STATIC_DIR=/app/share/5emanager/web

mkdir -p "$DND5E_DATA_DIR"

echo "5e Manager: http://127.0.0.1:${PORT}  (dati: ${DND5E_DATA_DIR})"

node /app/lib/5emanager/server/src/index.mjs &
SERVER_PID=$!

if [ "${1:-}" != "--no-browser" ]; then
  ( sleep 1; xdg-open "http://127.0.0.1:${PORT}" ) >/dev/null 2>&1 &
fi

# resta in primo piano finché il server gira
wait "$SERVER_PID"
