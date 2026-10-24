@echo off
setlocal
rem Starts the DevSpace Office server of this checkout (double-click or run from a shell).
rem Pass /nopause as the first argument to skip the final pause (automation).
rem Keep this file ASCII only: cmd reads it with the OEM code page.
rem The console code page is switched to UTF-8 for the run and restored before exit.
set "OLDCP="
set "CPLINE="
for /f "tokens=*" %%a in ('chcp') do set "CPLINE=%%a"
if defined CPLINE for %%a in (%CPLINE%) do set "OLDCP=%%a"
if defined OLDCP (echo %OLDCP%| findstr /r "^[0-9][0-9]*$" >nul) || set "OLDCP="
chcp 65001 >nul
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0office-server.ps1" start
set "RC=%ERRORLEVEL%"
if /i not "%~1"=="/nopause" pause
if defined OLDCP chcp %OLDCP% >nul
endlocal & exit /b %RC%
