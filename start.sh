#!/usr/bin/env bash
set -euo pipefail

# Logcatapult macOS / Linux 一键启动脚本：
# 1. 优先复用内置便携版 Node.js（自动剥离宿主机 NODE_OPTIONS / NODE_PATH 防止版本冲突）；
# 2. 其次复用系统 PATH 中 >= v20 的 Node.js；
# 3. 若均未检测到，自动下载官方 LTS 便携版 Node.js 到 dev/libs/<os>-<arch>/（支持 npmmirror 备用镜像）；
# 4. 直接启动已打包进仓库的单文件 dev/app/dist/index.mjs（无需 npm install）。

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MIN_NODE_MAJOR=20
PORTABLE_NODE_VERSION="${LOGCATAPULT_PORTABLE_NODE_VERSION:-v24.24.0}"

# 定位单文件核心引擎入口
if [[ -f "${ROOT_DIR}/dev/app/dist/index.mjs" ]]; then
  ENTRY_SCRIPT="${ROOT_DIR}/dev/app/dist/index.mjs"
elif [[ -f "${ROOT_DIR}/app/dist/index.mjs" ]]; then
  ENTRY_SCRIPT="${ROOT_DIR}/app/dist/index.mjs"
else
  echo "[start] 错误：未找到单文件入口 dev/app/dist/index.mjs 或 app/dist/index.mjs。" >&2
  echo "[start] 请先执行 ./dev/build.sh 完成构建，或确认仓库克隆完整。" >&2
  exit 1
fi

# 识别操作系统与 CPU 架构（macOS 下兼容 Rosetta 识别 Apple Silicon）
detect_platform() {
  local uname_s
  uname_s="$(uname -s)"
  case "${uname_s}" in
    Darwin) echo "darwin" ;;
    Linux) echo "linux" ;;
    *)
      echo "[start] 错误：暂不支持自动引导当前系统 (${uname_s})，请手动安装 Node.js >= v${MIN_NODE_MAJOR}.0.0。" >&2
      exit 1
      ;;
  esac
}

detect_arch() {
  local platform="$1"
  local uname_m
  uname_m="$(uname -m)"
  if [[ "${platform}" == "darwin" ]] && [[ "$(sysctl -n hw.optional.arm64 2>/dev/null || true)" == "1" ]]; then
    echo "arm64"
    return
  fi
  case "${uname_m}" in
    x86_64|amd64) echo "x64" ;;
    arm64|aarch64) echo "arm64" ;;
    *)
      echo "[start] 错误：暂不支持自动引导当前 CPU 架构 (${uname_m})，请手动安装 Node.js >= v${MIN_NODE_MAJOR}.0.0。" >&2
      exit 1
      ;;
  esac
}

# 探测 Node 主版本号；参数 $2 为 1 时剥离 NODE_OPTIONS / NODE_PATH 防止外部变量搞崩探针
probe_node_major() {
  local candidate="$1"
  local strip_env="$2"
  local raw_ver
  if [[ "${strip_env}" == "1" ]]; then
    raw_ver="$(env -u NODE_OPTIONS -u NODE_PATH "${candidate}" -v 2>/dev/null || true)"
  else
    raw_ver="$("${candidate}" -v 2>/dev/null || true)"
  fi
  if [[ "${raw_ver}" =~ ^v?([0-9]+)\.[0-9]+ ]]; then
    echo "${BASH_REMATCH[1]}"
    return 0
  fi
  return 1
}

download_file() {
  local url="$1"
  local output_path="$2"
  if command -v curl >/dev/null 2>&1; then
    curl -fL --connect-timeout 15 --retry 2 -o "${output_path}" "${url}"
  elif command -v wget >/dev/null 2>&1; then
    wget -q --show-progress -O "${output_path}" "${url}"
  else
    echo "[start] 错误：未找到 curl 或 wget，无法自动下载便携版 Node.js。" >&2
    return 1
  fi
}

download_portable_node() {
  local platform="$1"
  local arch="$2"
  local target_dir="${ROOT_DIR}/dev/libs/${platform}-${arch}"
  local target_bin="${target_dir}/node"
  local base_name="node-${PORTABLE_NODE_VERSION}-${platform}-${arch}"
  local archive_entry="${base_name}/bin/node"
  local mirrors=()

  if [[ -n "${LOGCATAPULT_NODE_MIRROR:-}" ]]; then
    mirrors+=("${LOGCATAPULT_NODE_MIRROR%/}")
  else
    mirrors+=("https://nodejs.org/dist" "https://npmmirror.com/mirrors/node")
  fi

  mkdir -p "${target_dir}"
  local tmp_dir
  tmp_dir="$(mktemp -d "${TMPDIR:-/tmp}/logcatapult-node.XXXXXX")"
  local staged_bin="${target_dir}/.node.$$.tmp"
  local archive_path="${tmp_dir}/${base_name}.tar.gz"
  local success=0

  for mirror in "${mirrors[@]}"; do
    local url="${mirror}/${PORTABLE_NODE_VERSION}/${base_name}.tar.gz"
    echo "[start] 正在下载便携版 Node.js (${PORTABLE_NODE_VERSION}, ${platform}-${arch})：${url}" >&2
    rm -f "${archive_path}" "${staged_bin}"
    if ! download_file "${url}" "${archive_path}"; then
      echo "[start] 警告：从 ${mirror} 下载失败，尝试下一个镜像..." >&2
      continue
    fi
    if ! tar -xzf "${archive_path}" -C "${tmp_dir}" "${archive_entry}"; then
      echo "[start] 警告：解压 ${archive_path} 失败，尝试下一个镜像..." >&2
      continue
    fi
    if [[ ! -f "${tmp_dir}/${archive_entry}" ]]; then
      echo "[start] 警告：归档内缺少 ${archive_entry}，尝试下一个镜像..." >&2
      continue
    fi
    cp "${tmp_dir}/${archive_entry}" "${staged_bin}"
    chmod 755 "${staged_bin}"
    if [[ "${platform}" == "darwin" ]]; then
      xattr -d com.apple.quarantine "${staged_bin}" 2>/dev/null || true
    fi
    local probed_major
    probed_major="$(probe_node_major "${staged_bin}" 1 || true)"
    if [[ -n "${probed_major}" ]] && (( probed_major >= MIN_NODE_MAJOR )); then
      mv -f "${staged_bin}" "${target_bin}"
      success=1
      break
    fi
    echo "[start] 警告：下载的 Node.js 无法运行或版本低于 v${MIN_NODE_MAJOR}，尝试下一个镜像..." >&2
  done

  rm -rf "${tmp_dir}"
  rm -f "${staged_bin}"

  if [[ "${success}" != "1" ]]; then
    echo "[start] 错误：自动下载便携版 Node.js 失败。请检查网络后重试，或手动安装 Node.js >= v${MIN_NODE_MAJOR}.0.0。" >&2
    return 1
  fi
  echo "[start] 便携版 Node.js 已就绪：${target_bin}" >&2
}

PLATFORM="$(detect_platform)"
ARCH="$(detect_arch "${PLATFORM}")"

NODE_BIN=""
NODE_SOURCE=""
IS_BUNDLED=0

# 1. 显式环境变量 LOGCATAPULT_NODE
if [[ -n "${LOGCATAPULT_NODE:-}" ]]; then
  if [[ ! -x "${LOGCATAPULT_NODE}" ]]; then
    echo "[start] 错误：LOGCATAPULT_NODE 指向的文件不存在或不可执行：${LOGCATAPULT_NODE}" >&2
    exit 1
  fi
  env_major="$(probe_node_major "${LOGCATAPULT_NODE}" 0 || true)"
  if [[ -z "${env_major}" ]] || (( env_major < MIN_NODE_MAJOR )); then
    echo "[start] 错误：LOGCATAPULT_NODE 指定的 Node.js 版本低于 v${MIN_NODE_MAJOR}：${LOGCATAPULT_NODE}" >&2
    exit 1
  fi
  NODE_BIN="${LOGCATAPULT_NODE}"
  NODE_SOURCE="env:LOGCATAPULT_NODE"
  IS_BUNDLED=0
fi

# 2. 内置便携版 Node.js（优先多架构目录，兼容旧扁平布局）
if [[ -z "${NODE_BIN}" ]]; then
  candidates=(
    "${ROOT_DIR}/dev/libs/${PLATFORM}-${ARCH}/node|bundled:dev/libs/${PLATFORM}-${ARCH}"
    "${ROOT_DIR}/libs/${PLATFORM}-${ARCH}/node|bundled:libs/${PLATFORM}-${ARCH}"
    "${ROOT_DIR}/dev/libs/node|bundled:dev/libs"
    "${ROOT_DIR}/libs/node|bundled:libs"
  )
  for entry in "${candidates[@]}"; do
    cand_path="${entry%%|*}"
    cand_source="${entry##*|}"
    if [[ -f "${cand_path}" ]]; then
      chmod 755 "${cand_path}" 2>/dev/null || true
      cand_major="$(probe_node_major "${cand_path}" 1 || true)"
      if [[ -n "${cand_major}" ]] && (( cand_major >= MIN_NODE_MAJOR )); then
        NODE_BIN="${cand_path}"
        NODE_SOURCE="${cand_source}"
        IS_BUNDLED=1
        break
      fi
      echo "[start] 警告：内置运行时 ${cand_path} 无法执行或版本低于 v${MIN_NODE_MAJOR}，跳过。" >&2
    fi
  done
fi

# 3. 系统 PATH 中的 node（除非显式强制使用内置便携版）
if [[ -z "${NODE_BIN}" ]] && [[ "${LOGCATAPULT_FORCE_BUNDLED_NODE:-0}" != "1" ]]; then
  if sys_node="$(command -v node 2>/dev/null)"; then
    sys_major="$(probe_node_major "${sys_node}" 0 || true)"
    if [[ -n "${sys_major}" ]] && (( sys_major >= MIN_NODE_MAJOR )); then
      NODE_BIN="${sys_node}"
      NODE_SOURCE="system:PATH"
      IS_BUNDLED=0
    fi
  fi
fi

# 4. 自动下载便携版 Node.js 到本地 dev/libs/<platform>-<arch>/
if [[ -z "${NODE_BIN}" ]]; then
  download_portable_node "${PLATFORM}" "${ARCH}"
  NODE_BIN="${ROOT_DIR}/dev/libs/${PLATFORM}-${ARCH}/node"
  NODE_SOURCE="bundled:dev/libs/${PLATFORM}-${ARCH}"
  IS_BUNDLED=1
fi

export LOGCATAPULT_ROOT="${ROOT_DIR}"
export LOGCATAPULT_NODE_SOURCE="${NODE_SOURCE}"

if [[ "${IS_BUNDLED}" == "1" ]] && [[ "${LOGCATAPULT_KEEP_NODE_OPTIONS:-0}" != "1" ]]; then
  unset NODE_OPTIONS NODE_PATH
fi

if [[ $# -eq 0 ]]; then
  exec "${NODE_BIN}" "${ENTRY_SCRIPT}" --panel --open
else
  exec "${NODE_BIN}" "${ENTRY_SCRIPT}" "$@"
fi
