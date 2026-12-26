/**
 * @file 便携 Node.js 运行时下载脚本
 * @description
 * 从 Node.js 官方镜像下载指定平台与架构的发布包，仅提取单文件 `node` / `node.exe`
 * 并原子写入 `dev/libs/` 目录（默认忽略提交），配合最外层 Go 原生启动器实现目标机器免安装运行。
 */

import { execFileSync } from "node:child_process";
import { chmodSync, mkdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { extractTarGzEntries } from "./utils/tar.ts";
import { extractZipEntries } from "./utils/zip.ts";

/** 支持下载的目标操作系统标识 */
export type NodeTargetPlatform = "darwin" | "linux" | "windows";
/** 支持下载的 CPU 架构标识 */
export type NodeTargetArch = "arm64" | "x64";

/** 默认锁定的便携版 Node.js 官方 LTS 版本（Krypton），避免不同打包机版本漂移 */
export const DEFAULT_PORTABLE_NODE_VERSION = "v24.24.0";

/**
 * {@link downloadNode} 的配置参数
 */
export interface DownloadNodeOptions {
  /** 目标操作系统；省略时自动检测当前宿主机 */
  platform?: NodeTargetPlatform;
  /** 目标 CPU 架构；省略时自动检测当前宿主机 */
  arch?: NodeTargetArch;
  /** Node.js 版本号（例如 `v24.24.0`）；省略时默认使用 {@link DEFAULT_PORTABLE_NODE_VERSION} */
  version?: string;
  /** 输出目录；省略时默认为 `dev/libs/<platform>-<arch>/` */
  outDir?: string;
}

const VALID_PLATFORMS: readonly NodeTargetPlatform[] = ["darwin", "linux", "windows"];
const VALID_ARCHES: readonly NodeTargetArch[] = ["arm64", "x64"];

/**
 * 将宿主机 `process.platform` 映射为下载脚本统一的平台名称。
 */
function detectHostPlatform(): NodeTargetPlatform {
  switch (process.platform) {
    case "darwin":
      return "darwin";
    case "linux":
      return "linux";
    case "win32":
      return "windows";
    default:
      throw new Error(
        `Unsupported host OS: ${process.platform}. Please specify darwin, linux, or windows.`,
      );
  }
}

/**
 * 将宿主机 `process.arch` 映射为 Node.js 官方归档使用的架构名称。
 */
function detectHostArch(): NodeTargetArch {
  switch (process.arch) {
    case "arm64":
      return "arm64";
    case "x64":
      return "x64";
    default:
      throw new Error(
        `Unsupported host architecture: ${process.arch}. Please specify arm64 or x64.`,
      );
  }
}

/**
 * 规范化版本号前缀：确保版本号始终以 `v` 开头（例如 `24.24.0` -> `v24.24.0`）。
 */
function normalizeVersion(rawVersion: string): string {
  const trimmed = rawVersion.trim();
  const normalized = trimmed.startsWith("v") ? trimmed : `v${trimmed}`;
  if (!/^v\d+\.\d+\.\d+(-[\w.]+)?$/.test(normalized)) {
    throw new Error(`Invalid Node.js version: ${rawVersion}. Expected format like ${DEFAULT_PORTABLE_NODE_VERSION}.`);
  }
  return normalized;
}

/**
 * 计算默认的 `dev/libs/<platform>-<arch>` 输出目录绝对路径。
 * 源码直跑位于 `dev/scripts/src/`，编译产物位于 `dev/scripts/dist/`，向上两级均为 `dev/`。
 */
function getDefaultLibsDir(platform: NodeTargetPlatform, arch: NodeTargetArch): string {
  const currentDir = path.dirname(fileURLToPath(import.meta.url));
  return path.resolve(currentDir, "../../libs", `${platform}-${arch}`);
}

/**
 * 原子写入文件：先写入临时文件再重命名覆盖，防止中断产生损坏的可执行文件或残留临时文件。
 */
function writeFileAtomic(targetPath: string, data: Buffer): void {
  const tmpPath = `${targetPath}.${process.pid}.tmp`;
  try {
    writeFileSync(tmpPath, data);
    renameSync(tmpPath, targetPath);
  } catch (error) {
    rmSync(tmpPath, { force: true });
    throw error;
  }
}

/**
 * 下载并提取便携版 Node.js 单文件运行时到目标目录。
 *
 * 归档差异说明：
 * - Windows：发布包为 `.zip`，内部可执行文件路径为 `node-vX-win-<arch>/node.exe`；
 * - macOS / Linux：发布包为 `.tar.gz`，内部可执行文件路径为 `node-vX-<os>-<arch>/bin/node`。
 *
 * @param options 可选的平台、架构、版本与输出目录参数
 * @returns 最终生成的 `node`（或 `node.exe`）绝对路径
 */
export async function downloadNode(options: DownloadNodeOptions = {}): Promise<string> {
  const hostPlatform = detectHostPlatform();
  const hostArch = detectHostArch();
  const platform = options.platform ?? hostPlatform;
  const arch = options.arch ?? hostArch;
  const version = normalizeVersion(options.version ?? DEFAULT_PORTABLE_NODE_VERSION);
  const outDir = path.resolve(options.outDir ?? getDefaultLibsDir(platform, arch));

  const archivePlatform = platform === "windows" ? "win" : platform;
  const baseName = `node-${version}-${archivePlatform}-${arch}`;
  const isWindows = platform === "windows";
  const ext = isWindows ? "zip" : "tar.gz";
  const url = `https://nodejs.org/dist/${version}/${baseName}.${ext}`;
  const archiveEntry = isWindows ? `${baseName}/node.exe` : `${baseName}/bin/node`;
  const outputFileName = isWindows ? "node.exe" : "node";

  console.log(`Downloading ${url} ...`);
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to download Node.js runtime: HTTP ${response.status} ${response.statusText}`);
  }

  const archiveBuffer = Buffer.from(await response.arrayBuffer());
  console.log(`Extracting ${archiveEntry} into ${outDir} ...`);

  // 根据压缩格式分别调用零依赖 ZIP / TAR.GZ 提取器，避免依赖系统解压工具
  const extracted = isWindows
    ? extractZipEntries(archiveBuffer, [archiveEntry])
    : extractTarGzEntries(archiveBuffer, [archiveEntry]);

  const nodeBinary = extracted.get(archiveEntry);
  if (!nodeBinary) {
    throw new Error(`Required entry missing from Node.js archive: ${archiveEntry}`);
  }

  mkdirSync(outDir, { recursive: true });
  const targetPath = path.join(outDir, outputFileName);
  writeFileAtomic(targetPath, nodeBinary);

  // macOS / Linux 下赋予可执行权限
  if (!isWindows) {
    chmodSync(targetPath, 0o755);
  }

  console.log(`Done: ${targetPath}`);

  // 仅当目标平台和架构都与当前宿主机一致时运行 `-v` 做冒烟校验
  if (platform === hostPlatform && arch === hostArch) {
    const versionOut = execFileSync(targetPath, ["-v"], { encoding: "utf8" }).trim();
    console.log(`Verified portable Node.js version: ${versionOut}`);
  }

  return targetPath;
}

/**
 * 打印命令行帮助信息。
 */
function printUsage(): void {
  console.log(`Usage: download-node [options]

Downloads the official portable Node.js binary into dev/libs/ so the outer
launcher executable can run JS scripts without requiring a global Node install.

Options:
  --platform <darwin|linux|windows>  Target OS (default: current host OS)
  --arch <arm64|x64>                 Target CPU arch (default: current host arch)
  --version <vX.Y.Z>                 Node.js version (default: ${DEFAULT_PORTABLE_NODE_VERSION})
  --out-dir <dir>                    Output directory (default: dev/libs/<platform>-<arch>)
  -h, --help                         Show this help message`);
}

/**
 * 解析命令行参数。
 */
function parseArgs(argv: readonly string[]): { help: boolean; options: DownloadNodeOptions } {
  let help = false;
  let platform: NodeTargetPlatform | undefined;
  let arch: NodeTargetArch | undefined;
  let version: string | undefined;
  let outDir: string | undefined;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "-h" || arg === "--help") {
      help = true;
    } else if (arg === "--platform") {
      const value = argv[++i];
      if (!value || !(VALID_PLATFORMS as readonly string[]).includes(value)) {
        throw new Error(`Invalid --platform value: ${value ?? "(missing)"}. Expected darwin, linux, or windows.`);
      }
      platform = value as NodeTargetPlatform;
    } else if (arg === "--arch") {
      const value = argv[++i];
      if (!value || !(VALID_ARCHES as readonly string[]).includes(value)) {
        throw new Error(`Invalid --arch value: ${value ?? "(missing)"}. Expected arm64 or x64.`);
      }
      arch = value as NodeTargetArch;
    } else if (arg === "--version") {
      const value = argv[++i];
      if (!value) {
        throw new Error("Missing value for --version.");
      }
      version = value;
    } else if (arg === "--out-dir") {
      const value = argv[++i];
      if (!value) {
        throw new Error("Missing value for --out-dir.");
      }
      outDir = value;
    } else {
      throw new Error(`Unknown option: ${arg}`);
    }
  }

  return {
    help,
    options: { platform, arch, version, outDir },
  };
}

/**
 * CLI 主入口函数。
 */
async function main(): Promise<void> {
  const { help, options } = parseArgs(process.argv.slice(2));
  if (help) {
    printUsage();
    return;
  }
  await downloadNode(options);
}

// 仅在直接通过 Node 执行本文件时启动 CLI
const isEntrypoint =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isEntrypoint) {
  main().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`Error: ${message}`);
    process.exitCode = 1;
  });
}
