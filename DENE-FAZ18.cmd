@echo off
setlocal
cd /d "%~dp0"
if not exist ".pixi\envs\default\python.exe" (
  echo Faz 18 Python ortami bulunamadi.
  exit /b 2
)
if not exist "core\build-phase18-clean\eigen_fk_cli.exe" (
  echo Faz 18 Eigen araci derlenmemis. Once cmake -S core -B core/build-phase18-clean -G Ninja ve cmake --build core/build-phase18-clean calistirin.
  exit /b 2
)
set "PATH=%CD%\.pixi\envs\default\Library\bin;%PATH%"
echo Faz 18: ornek URDF uzerinde cevrimdisi Pinocchio-Eigen karsilastirmasi
echo Bu test gercek robotu veya emniyeti dogrulamaz.
echo {"schemaVersion":1,"command":"compare_reference_kinematics","scenarioId":"phase18-reference-six"} | ".pixi\envs\default\python.exe" "core\verification\compare_reference.py"
set "MRS18_EXIT=%ERRORLEVEL%"
if not "%~1"=="--no-pause" pause
exit /b %MRS18_EXIT%
