@echo off
rem Axon Viewer lokal starten: installiert und baut bei Bedarf, dann Dienst auf Port 3240.
rem Mit "start.bat dev" laeuft stattdessen der Entwicklungsmodus (Vite 5290 plus Dienst).
cd /d "%~dp0"

if not exist .env (
  echo .env fehlt. Bitte .env.example nach .env kopieren und ausfuellen.
  pause
  exit /b 1
)

if not exist node_modules (
  echo Installiere Abhaengigkeiten...
  call pnpm install || goto fehler
)

if /i "%~1"=="dev" (
  start "" cmd /c "ping -n 6 127.0.0.1 >nul & start http://localhost:5290/backoffice"
  call pnpm dev
  exit /b
)

if not exist web\dist\index.html goto bauen
if not exist server\dist\index.js goto bauen
goto starten

:bauen
echo Baue Web und Dienst...
call pnpm build || goto fehler

:starten
start "" cmd /c "ping -n 4 127.0.0.1 >nul & start http://localhost:3240/backoffice"
node server\dist\index.js
exit /b

:fehler
echo Fehler beim Vorbereiten, siehe Ausgabe oben.
pause >nul
exit /b 1
