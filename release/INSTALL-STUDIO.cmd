@echo off
setlocal
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Install-Studio.ps1"
set "MRS_EXIT=%ERRORLEVEL%"
pause
exit /b %MRS_EXIT%
