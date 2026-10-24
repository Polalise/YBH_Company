@echo off
rem Starts the DevSpace Office server of this checkout (double-click or run from a shell).
rem Pass /nopause as the first argument to skip the final pause (automation).
rem Keep this file ASCII only: cmd reads it with the OEM code page.
chcp 65001 >nul
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0office-server.ps1" start
set "RC=%ERRORLEVEL%"
if /i not "%~1"=="/nopause" pause
exit /b %RC%
