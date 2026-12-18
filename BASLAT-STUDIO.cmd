@echo off
set "APP=%~dp0apps\desktop"
set "ELECTRON=%APP%\node_modules\electron\dist\electron.exe"
if not exist "%ELECTRON%" (
  echo Electron kurulu degil. apps\desktop klasorunde pnpm install --frozen-lockfile calistirin.
  pause
  exit /b 1
)
if not exist "%APP%\dist\index.html" (
  echo Arayuz derlenmemis. apps\desktop klasorunde pnpm run build calistirin.
  pause
  exit /b 1
)
start "" "%ELECTRON%" "%APP%"
