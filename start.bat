@echo off
setlocal
chcp 65001 >nul

set "ROOT_DIR=%~dp0"
if "%ROOT_DIR:~-1%"=="\" set "ROOT_DIR=%ROOT_DIR:~0,-1%"

if exist "%ROOT_DIR%\dev\app\dist\index.mjs" (
  set "ENTRY_SCRIPT=%ROOT_DIR%\dev\app\dist\index.mjs"
) else if exist "%ROOT_DIR%\app\dist\index.mjs" (
  set "ENTRY_SCRIPT=%ROOT_DIR%\app\dist\index.mjs"
) else (
  echo [start] ERROR: Entry bundle dev\app\dist\index.mjs or app\dist\index.mjs not found.
  echo [start] Please run dev\build.bat or verify the repository clone is complete.
  set "EXIT_CODE=1"
  goto finish
)

set "ARCH=x64"
if /i "%PROCESSOR_ARCHITECTURE%"=="ARM64" set "ARCH=arm64"
if /i "%PROCESSOR_ARCHITEW6432%"=="ARM64" set "ARCH=arm64"

set "NODE_KIND="
set "NODE_SOURCE="
set "NODE_BIN="

REM Fast path when portable Node is already downloaded locally
if "%LOGCATAPULT_NODE%"=="" if not "%LOGCATAPULT_FORCE_BUNDLED_NODE%"=="1" (
  if exist "%ROOT_DIR%\dev\libs\windows-%ARCH%\node.exe" (
    set "NODE_KIND=BUNDLED"
    set "NODE_SOURCE=bundled:dev/libs/windows-%ARCH%"
    set "NODE_BIN=%ROOT_DIR%\dev\libs\windows-%ARCH%\node.exe"
    goto run_app
  )
)

for /f "usebackq tokens=1,2,* delims=|" %%A in (`powershell -NoProfile -ExecutionPolicy Bypass -File "%ROOT_DIR%\dev\bootstrap.ps1"`) do (
  set "NODE_KIND=%%A"
  set "NODE_SOURCE=%%B"
  set "NODE_BIN=%%C"
)

if errorlevel 1 (
  set "EXIT_CODE=%ERRORLEVEL%"
  goto finish
)

if "%NODE_BIN%"=="" (
  echo [start] ERROR: Failed to resolve Node.js runtime.
  set "EXIT_CODE=1"
  goto finish
)

:run_app
set "LOGCATAPULT_ROOT=%ROOT_DIR%"
set "LOGCATAPULT_NODE_SOURCE=%NODE_SOURCE%"

if /i "%NODE_KIND%"=="BUNDLED" if not "%LOGCATAPULT_KEEP_NODE_OPTIONS%"=="1" (
  set "NODE_OPTIONS="
  set "NODE_PATH="
)

if "%~1"=="" (
  "%NODE_BIN%" "%ENTRY_SCRIPT%" --panel --open
) else (
  "%NODE_BIN%" "%ENTRY_SCRIPT%" %*
)
set "EXIT_CODE=%ERRORLEVEL%"

:finish
if not "%EXIT_CODE%"=="0" (
  echo %CMDCMDLINE% | find /i "/c" >nul
  if not errorlevel 1 pause
)
exit /b %EXIT_CODE%
