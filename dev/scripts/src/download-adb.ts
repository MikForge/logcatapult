/**
 * @file 官方 ADB 二进制下载脚本
 * @description
 * 从 Google 官方 Android SDK Platform-Tools 仓库下载对应平台压缩包，
 * 仅提取运行所需的 ADB 二进制与动态库并原子写入 `dev/libs/` 目录（默认忽略提交），
 * 供主程序在原生 adb 守护进程不可用时作为内置二进制兜底拉起。
 */

import { execFileSync } from "node:child_process";
import { chmodSync, mkdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { extractZipEntries } from "./utils/zip.ts";

/** 支持下载的目标操作系统标识（与 Google 官方下载包命名一致） */
export type TargetPlatform = "darwin" | "linux" | "windows";

/**
 * {@link downloadAdb} 的配置参数
 */
export interface DownloadAdbOptions {
  /** 目标平台；省略时自动检测当前运行宿主机平台 */
  platform?: TargetPlatform;
  /** 输出目录路径；省略时默认为 `dev/libs/` */
  outDir?: string;
}

/** 合法的目标平台白名单，用于参数校验与类型收窄 */
const VALID_PLATFORMS: readonly TargetPlatform[] = ["darwin", "linux", "windows"];

/**
 * 各平台需要从 Platform-Tools 压缩包中提取的最小运行时文件清单：
 * - macOS / Linux：仅需单文件可执行程序 `adb`
 * - Windows：除 `adb.exe` 外还必须携带同级依赖 DLL，否则启动时会报缺少动态库
 */
const PLATFORM_ENTRIES: Record<TargetPlatform, readonly string[]> = {
  darwin: ["platform-tools/adb"],
  linux: ["platform-tools/adb"],
  windows: [
    "platform-tools/adb.exe",
    "platform-tools/AdbWinApi.dll",
    "platform-tools/AdbWinUsbApi.dll",
  ],
};

/**
 * 将 Node.js 的 `process.platform` 映射为 Google 官方下载包使用的平台名称。
 */
function detectHostPlatform(): TargetPlatform {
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
 * 类型守卫：判断任意字符串是否为受支持的目标平台名称。
 */
function isTargetPlatform(value: string): value is TargetPlatform {
  return (VALID_PLATFORMS as readonly string[]).includes(value);
}

/**
 * 基于当前模块所在路径计算默认的 `dev/libs/<platform>` 目录绝对路径。
 * 源码直跑位于 `dev/scripts/src/`，编译产物位于 `dev/scripts/dist/`，向上两级均为 `dev/`。
 */
function getDefaultLibsDir(platform: TargetPlatform): string {
  const currentDir = path.dirname(fileURLToPath(import.meta.url));
  return path.resolve(currentDir, "../../libs", platform);
}

/**
 * 原子写入文件：先写入带进程 PID 后缀的临时文件，再通过 `renameSync` 覆盖目标路径，
 * 防止下载或写入中断时在 `dev/libs/` 下留下损坏的半截二进制或残留临时文件。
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
 * 下载并提取指定平台的 ADB 运行时文件到目标目录。
 *
 * @param options 可选的平台与输出目录配置
 * @returns 最终生成的 `adb`（或 `adb.exe`）文件绝对路径
 */
export async function downloadAdb(options: DownloadAdbOptions = {}): Promise<string> {
  const hostPlatform = detectHostPlatform();
  const platform = options.platform ?? hostPlatform;
  const outDir = path.resolve(options.outDir ?? getDefaultLibsDir(platform));
  const requiredEntries = PLATFORM_ENTRIES[platform];
  const url = `https://dl.google.com/android/repository/platform-tools-latest-${platform}.zip`;

  console.log(`Downloading ${url} ...`);
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to download platform-tools: HTTP ${response.status} ${response.statusText}`);
  }

  // 将响应体读取为 Buffer 后使用零依赖 ZIP 提取器按需解压目标文件
  const zipBuffer = Buffer.from(await response.arrayBuffer());
  console.log(`Extracting adb runtime files into ${outDir} ...`);
  const extracted = extractZipEntries(zipBuffer, requiredEntries);

  // 确保所需文件全部存在后再开始落盘，避免只写入部分 DLL 导致运行异常
  for (const entry of requiredEntries) {
    if (!extracted.has(entry)) {
      throw new Error(`Required entry missing from archive: ${entry}`);
    }
  }

  mkdirSync(outDir, { recursive: true });

  for (const entry of requiredEntries) {
    const data = extracted.get(entry)!;
    const baseName = path.posix.basename(entry);
    const outputPath = path.join(outDir, baseName);
    writeFileAtomic(outputPath, data);
    // POSIX 系统必须赋予可执行权限（0755），否则后续 spawn adb 会触发 EACCES
    if (platform !== "windows" && baseName === "adb") {
      chmodSync(outputPath, 0o755);
    }
  }

  const adbFileName = platform === "windows" ? "adb.exe" : "adb";
  const adbPath = path.join(outDir, adbFileName);
  console.log(`Done: ${adbPath}`);

  // 仅当下载目标与当前宿主机平台一致时执行 `--version` 自检，交叉下载跳过运行验证
  if (platform === hostPlatform) {
    const versionOutput = execFileSync(adbPath, ["--version"], { encoding: "utf8" }).trim();
    if (versionOutput) {
      console.log(versionOutput);
    }
  }

  return adbPath;
}

/**
 * 打印命令行帮助说明。
 */
function printUsage(): void {
  console.log(`Usage: download-adb [darwin|linux|windows] [options]

Downloads the official Android SDK Platform-Tools archive and extracts the adb
runtime files into dev/libs/. If no platform is provided, the current operating
system is detected automatically.

Options:
  --platform <darwin|linux|windows>  Target platform to download
  --out-dir <dir>                    Output directory (default: dev/libs/<platform>)
  -h, --help                         Show this help message`);
}

/**
 * 解析命令行参数，支持位置参数或 `--platform` / `--out-dir` 命名参数。
 */
function parseArgs(argv: readonly string[]): { help: boolean; options: DownloadAdbOptions } {
  let help = false;
  let platform: TargetPlatform | undefined;
  let outDir: string | undefined;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "-h" || arg === "--help") {
      help = true;
    } else if (arg === "--platform") {
      const value = argv[++i];
      if (!value || !isTargetPlatform(value)) {
        throw new Error(`Invalid --platform value: ${value ?? "(missing)"}. Expected darwin, linux, or windows.`);
      }
      if (platform !== undefined) {
        throw new Error("Platform specified more than once.");
      }
      platform = value;
    } else if (arg === "--out-dir") {
      const value = argv[++i];
      if (!value) {
        throw new Error("Missing value for --out-dir.");
      }
      outDir = value;
    } else if (arg.startsWith("-")) {
      throw new Error(`Unknown option: ${arg}`);
    } else {
      if (!isTargetPlatform(arg)) {
        throw new Error(`Invalid platform: ${arg}. Expected darwin, linux, or windows.`);
      }
      if (platform !== undefined) {
        throw new Error("Platform specified more than once.");
      }
      platform = arg;
    }
  }

  return {
    help,
    options: { platform, outDir },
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
  await downloadAdb(options);
}

// 仅在作为命令行入口直接执行时触发 main()，作为模块被 import 复用时不产生副作用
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
