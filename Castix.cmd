@echo off
rem Lance Castix : demarre le serveur s'il ne tourne pas deja, puis ouvre l'app dans le navigateur.
title Castix
cd /d "%~dp0"

call :ping
if not errorlevel 1 goto open

echo.
echo   Demarrage de Castix...
echo   (une fenetre "Castix - serveur" s'ouvre en reduit : la fermer arrete Castix)
echo.
start "Castix - serveur" /min cmd /c "npm run dev"

set /a tries=0
:wait
set /a tries+=1
if %tries% gtr 90 goto failed
timeout /t 1 /nobreak >nul
call :ping
if errorlevel 1 goto wait

:open
start "" http://localhost:4100
exit /b 0

:failed
echo.
echo   Castix n'a pas demarre au bout de 90 secondes.
echo   Ouvre la fenetre "Castix - serveur" dans la barre des taches pour voir l'erreur.
echo.
pause
exit /b 1

rem Renvoie 0 si Castix repond deja sur le port 4100.
:ping
powershell -NoProfile -Command "try { Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 -MaximumRedirection 0 http://localhost:4100/login | Out-Null; exit 0 } catch { if ($_.Exception.Response) { exit 0 } else { exit 1 } }"
exit /b %errorlevel%
