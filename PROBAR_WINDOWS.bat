@echo off
cd /d "%~dp0"
echo Abre http://localhost:8000 con la URL /exec configurada.
echo Para terminar el servidor presiona Ctrl+C.
python -m http.server 8000 --directory site
pause
