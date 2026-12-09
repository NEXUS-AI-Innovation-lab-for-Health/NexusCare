@echo off
rem Demarre les services optionnels : transcription (Whisper local, US-21) et completion de formulaire (US-25).
cd /d "%~dp0.."
if not exist scripts\logs mkdir scripts\logs
del scripts\logs\done.flag 2>nul
set C=docker compose -f docker-compose.yml -f docker-compose.local-dns.yml
echo [%date% %time%] up extra (sans build) > scripts\logs\extra.log
%C% up -d --no-build transcription-api completion-formulaire >> scripts\logs\extra.log 2>&1
if errorlevel 1 (
  echo --- images absentes : build necessaire >> scripts\logs\extra.log
  %C% up -d --build transcription-api completion-formulaire >> scripts\logs\extra.log 2>&1
)
echo EXIT=%ERRORLEVEL% >> scripts\logs\extra.log
timeout /t 60 /nobreak >nul
docker compose ps -a > scripts\logs\ps.log 2>&1
docker compose logs --tail=40 transcription-api > scripts\logs\transcription.log 2>&1
docker compose logs --tail=40 completion-formulaire > scripts\logs\completion.log 2>&1
echo DONE > scripts\logs\done.flag
