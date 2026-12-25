@echo off
setlocal

REM 定位 dev\ 目录与仓库根目录
set "DEV_DIR=%~dp0"
for %%I in ("%DEV_DIR%..") do set "ROOT_DIR=%%~fI"
set "SCRIPTS_DIR=%DEV_DIR%scripts"
set "APP_DIR=%DEV_DIR%app"
set "LAUNCHER_DIR=%DEV_DIR%launcher"

echo [build] 1/3 编译 dev/scripts (TypeScript -^> JavaScript) ...
if not exist "%SCRIPTS_DIR%\node_modules" (
  call npm --prefix "%SCRIPTS_DIR%" install --no-audit --no-fund
  if errorlevel 1 exit /b %errorlevel%
)
call npm --prefix "%SCRIPTS_DIR%" run build
if errorlevel 1 exit /b %errorlevel%

echo [build] 2/3 编译 dev/app (TypeScript -^> JavaScript) ...
if not exist "%APP_DIR%\node_modules" (
  call npm --prefix "%APP_DIR%" install --no-audit --no-fund
  if errorlevel 1 exit /b %errorlevel%
)
call npm --prefix "%APP_DIR%" run build
if errorlevel 1 exit /b %errorlevel%

echo [build] 3/3 编译 Windows x64 原生启动器 -^> %ROOT_DIR%\logcatapult.exe ...
pushd "%LAUNCHER_DIR%"
set "CGO_ENABLED=0"
set "GOOS=windows"
set "GOARCH=amd64"
go build -ldflags="-s -w" -o "%ROOT_DIR%\logcatapult.exe" .
set "BUILD_EXIT=%errorlevel%"
popd
if not "%BUILD_EXIT%"=="0" exit /b %BUILD_EXIT%

echo [build] 全部构建完成。
