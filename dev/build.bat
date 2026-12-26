@echo off
setlocal

set "ARG1=%~1"

REM Locate dev\ directory and repository root
set "DEV_DIR=%~dp0"
for %%I in ("%DEV_DIR%..") do set "ROOT_DIR=%%~fI"
set "SCRIPTS_DIR=%DEV_DIR%scripts"
set "APP_DIR=%DEV_DIR%app"
set "LAUNCHER_DIR=%DEV_DIR%launcher"

REM Verify required tools
where npm >nul 2>&1
if errorlevel 1 (
  echo [build] ERROR: npm was not found in PATH. Please install Node.js and try again.
  goto :fail
)

where go >nul 2>&1
if errorlevel 1 (
  echo [build] ERROR: go was not found in PATH. Please install Go and try again.
  goto :fail
)

echo [build] 1/3 Building dev/scripts (TypeScript -^> JavaScript) ...
if not exist "%SCRIPTS_DIR%\node_modules" (
  call npm --prefix "%SCRIPTS_DIR%" install --no-audit --no-fund
  if errorlevel 1 goto :fail
)
call npm --prefix "%SCRIPTS_DIR%" run build
if errorlevel 1 goto :fail

echo [build] 2/3 Building dev/app (TypeScript -^> JavaScript) ...
if not exist "%APP_DIR%\node_modules" (
  call npm --prefix "%APP_DIR%" install --no-audit --no-fund
  if errorlevel 1 goto :fail
)
call npm --prefix "%APP_DIR%" run build
if errorlevel 1 goto :fail

echo [build] 3/3 Building Windows x64 launcher -^> %ROOT_DIR%\logcatapult.exe ...
pushd "%LAUNCHER_DIR%" || goto :fail
set "CGO_ENABLED=0"
set "GOOS=windows"
set "GOARCH=amd64"
go build -buildvcs=false -ldflags="-s -w" -o "%ROOT_DIR%\logcatapult.exe" .
set "BUILD_EXIT=%errorlevel%"
popd
if not "%BUILD_EXIT%"=="0" (
  set "EXIT_CODE=%BUILD_EXIT%"
  goto :fail_with_code
)

echo [build] Build complete: %ROOT_DIR%\logcatapult.exe
call :maybe_pause
exit /b 0

:fail
set "EXIT_CODE=%errorlevel%"
if "%EXIT_CODE%"=="0" set "EXIT_CODE=1"

:fail_with_code
echo.
echo [build] FAILED with exit code %EXIT_CODE%.
call :maybe_pause
exit /b %EXIT_CODE%

:maybe_pause
if /i "%ARG1%"=="--no-pause" goto :eof
echo %cmdcmdline% | find /i "/c" >nul
if not errorlevel 1 pause
goto :eof
