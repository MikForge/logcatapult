#!/usr/bin/env bash
set -euo pipefail

# 定位 dev/ 目录与仓库根目录
DEV_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${DEV_DIR}/.." && pwd)"
SCRIPTS_DIR="${DEV_DIR}/scripts"
APP_DIR="${DEV_DIR}/app"
LAUNCHER_DIR="${DEV_DIR}/launcher"

echo "[build] 1/4 编译 dev/scripts (TypeScript -> JavaScript) ..."
if [[ ! -d "${SCRIPTS_DIR}/node_modules" ]]; then
  npm --prefix "${SCRIPTS_DIR}" install --no-audit --no-fund
fi
npm --prefix "${SCRIPTS_DIR}" run build

echo "[build] 2/4 编译 dev/app (TypeScript -> JavaScript) ..."
if [[ ! -d "${APP_DIR}/node_modules" ]]; then
  npm --prefix "${APP_DIR}" install --no-audit --no-fund
fi
npm --prefix "${APP_DIR}" run build

# 为受限环境提供可写的 Go 构建缓存目录
export GOCACHE="${GOCACHE:-${TMPDIR:-/tmp}/logcatapult-go-cache}"
HOST_GOOS="$(go env GOOS)"
HOST_GOARCH="$(go env GOARCH)"

echo "[build] 3/4 编译宿主机 (${HOST_GOOS}/${HOST_GOARCH}) 原生启动器 -> ${ROOT_DIR}/logcatapult ..."
(
  cd "${LAUNCHER_DIR}"
  CGO_ENABLED=0 GOOS="${HOST_GOOS}" GOARCH="${HOST_GOARCH}" go build -buildvcs=false -ldflags="-s -w" -o "${ROOT_DIR}/logcatapult" .
)

echo "[build] 4/4 交叉编译 Windows x64 启动器 -> ${ROOT_DIR}/logcatapult.exe ..."
(
  cd "${LAUNCHER_DIR}"
  CGO_ENABLED=0 GOOS=windows GOARCH=amd64 go build -buildvcs=false -ldflags="-s -w" -o "${ROOT_DIR}/logcatapult.exe" .
)

echo "[build] 全部构建完成："
ls -lh "${ROOT_DIR}/logcatapult" "${ROOT_DIR}/logcatapult.exe"
