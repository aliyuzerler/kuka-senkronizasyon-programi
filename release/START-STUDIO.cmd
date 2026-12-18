@echo off
setlocal
set "MRS_ROOT=%~dp0"
set "MRS_ELECTRON=%MRS_ROOT%runtime\electron\electron.exe"
if not exist "%MRS_ELECTRON%" (
  echo Electron calisma zamani bulunamadi. Paket eksik olabilir.
  pause
  exit /b 2
)
start "" "%MRS_ELECTRON%" "%MRS_ROOT%apps\desktop"
exit /b 0
