@echo off
setlocal
set "MRS_TARGET=%~dp0"
cd /d "%TEMP%"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%MRS_TARGET%Uninstall-Studio.ps1" -Destination "%MRS_TARGET%"
set "MRS_EXIT=%ERRORLEVEL%"
pause
exit /b %MRS_EXIT%
