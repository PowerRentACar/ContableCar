#!/usr/bin/env sh
cd "$(dirname "$0")" || exit 1
printf '%s\n' 'Abre http://localhost:8000 con la URL /exec configurada.' 'Para terminar el servidor presiona Ctrl+C.'
python3 -m http.server 8000 --directory site
