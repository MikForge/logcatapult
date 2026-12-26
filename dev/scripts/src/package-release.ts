/**
 * @file 一键生成免安装绿色分发目录打包脚本
 * @description
 * 按目标操作系统与 CPU 架构组装「零安装、无 node_modules、无版本冲突」的绿色目录：
 * ```text
 * logcatapult-<platform>-<arch>/
 * ├── logcatapult[.exe]            # 纯 Go 原生启动器
 * ├── config.yaml                  # 默认配置文件（源自 config.example.yaml）
 * ├── app/dist/index.mjs           # 单文件合并后的核心引擎
 * └── libs/<platform>-<arch>/      # 内置便携 Node 与兜底 ADB（Windows 含 DLL）
 * ```
 */

import { execFileSync } from "node:child_process";
import { chmodSync, copyFileSync, existsSync, mkdirSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { downloadAdb, type TargetPlatform } from "./download-adb.ts";
import {
  DEFAULT_PORTABLE_NODE_VERSION,
  downloadNode,
  type NodeTargetArch,
} from "./download-node.ts";

/** 打包参数 */
export interface PackageReleaseOptions {
  /** 目标操作系统 */
  platform?: TargetPlatform;
  /** 目标 CPU 架构 */
  arch?: NodeTargetArch;
  /** 锁定的便携 Node 版本 */
  nodeVersion?: string;
  /** 输出目录路径（默认 `<rootDir>/release/logcatapult-<platform>-<arch>`） */
  outDir?: string;
  /** 仅复用 `dev/libs/` 本地缓存二进制，不发起网络下载 */
  noDownload?: boolean;
}

const VALID_PLATFORMS: readonly TargetPlatform[] = ["darwin", "linux", "windows"];
const VALID_ARCHES: readonly NodeTargetArch[] = ["arm64", "x64"];

function detectHostPlatform(): TargetPlatform {
  switch (process.platform) {
    case "darwin":
      return "darwin";
    case "linux":
      return "linux";
    case "win32":
      return "windows";
    default:
      throw new Error(`Unsupported host OS: ${process.platform}`);
  }
}

function detectHostArch(): NodeTargetArch {
  switch (process.arch) {
    case "arm64":
      return "arm64";
    case "x64":
      return "x64";
    default:
      throw new Error(`Unsupported host arch: ${process.arch}`);
  }
}

function getRepoRootDir(): string {
  const currentDir = path.dirname(fileURLToPath(import.meta.url));
  return path.resolve(currentDir, "../../..");
}

function getPlatformAdbFiles(platform: TargetPlatform): readonly string[] {
  return platform === "windows"
    ? ["adb.exe", "AdbWinApi.dll", "AdbWinUsbApi.dll"]
    : ["adb"];
}

/**
 * 执行免安装绿色目录组装。
 */
export async function packageRelease(options: PackageReleaseOptions = {}): Promise<string> {
  const rootDir = getRepoRootDir();
  const platform = options.platform ?? detectHostPlatform();
  const arch = options.arch ?? detectHostArch();
  const nodeVersion = options.nodeVersion ?? DEFAULT_PORTABLE_NODE_VERSION;
  const noDownload = Boolean(options.noDownload);

  const platformArchTag = `${platform}-${arch}`;
  const outDir = path.resolve(
    options.outDir ?? path.join(rootDir, "release", `logcatapult-${platformArchTag}`),
  );
  const appDir = path.join(rootDir, "dev", "app");
  const launcherDir = path.join(rootDir, "dev", "launcher");
  const bundleSrc = path.join(appDir, "dist", "index.mjs");
  const configSrc = path.join(rootDir, "config.example.yaml");
  const usageSrc = path.join(rootDir, "USAGE.md");

  const nodeFileName = platform === "windows" ? "node.exe" : "node";
  const launcherFileName = platform === "windows" ? "logcatapult.exe" : "logcatapult";
  const adbFiles = getPlatformAdbFiles(platform);

  const cachedNodeDir = path.join(rootDir, "dev", "libs", platformArchTag);
  const cachedNodePath = path.join(cachedNodeDir, nodeFileName);
  const cachedAdbDir = path.join(rootDir, "dev", "libs", platform);

  console.log(`[pack] 目标平台: ${platformArchTag}, 便携 Node: ${nodeVersion}`);
  console.log(`[pack] 输出目录: ${outDir}`);

  // 1. 构建单文件 dist/index.mjs
  console.log("[pack] 1/4 构建单文件业务脚本 dev/app/dist/index.mjs ...");
  const npmCmd = process.platform === "win32" ? "npm.cmd" : "npm";
  execFileSync(npmCmd, ["--prefix", appDir, "run", "build"], {
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (!existsSync(bundleSrc)) {
    throw new Error(`未找到打包产物：${bundleSrc}`);
  }

  // 2. 清理并创建发布目录，复制单文件 JS 与示例配置
  rmSync(outDir, { recursive: true, force: true });
  const outAppDistDir = path.join(outDir, "app", "dist");
  const outLibsArchDir = path.join(outDir, "libs", platformArchTag);
  mkdirSync(outAppDistDir, { recursive: true });
  mkdirSync(outLibsArchDir, { recursive: true });

  console.log("[pack] 2/4 交叉编译 Go 原生启动器 ...");
  const goArch = arch === "x64" ? "amd64" : "arm64";
  const goCacheDir = process.env.GOCACHE || path.join(os.tmpdir(), "logcatapult-go-cache");
  execFileSync(
    "go",
    ["build", "-ldflags=-s -w", "-o", path.join(outDir, launcherFileName), "."],
    {
      cwd: launcherDir,
      stdio: "inherit",
      env: {
        ...process.env,
        CGO_ENABLED: "0",
        GOOS: platform,
        GOARCH: goArch,
        GOCACHE: goCacheDir,
      },
    },
  );

  console.log("[pack] 3/4 组装单文件 app/dist/index.mjs、config.yaml 与 USAGE.md ...");
  copyFileSync(bundleSrc, path.join(outAppDistDir, "index.mjs"));
  if (existsSync(configSrc)) {
    copyFileSync(configSrc, path.join(outDir, "config.yaml"));
  }
  if (existsSync(usageSrc)) {
    copyFileSync(usageSrc, path.join(outDir, "USAGE.md"));
  }

  // 4. 准备内置便携 Node 与兜底 ADB（优先复用 dev/libs 缓存）
  console.log("[pack] 4/4 准备内置运行时 libs/ ...");
  if (!existsSync(cachedNodePath)) {
    if (noDownload) {
      console.warn(
        `[pack] --no-download：未在缓存中找到 ${cachedNodePath}，跳过复制便携 Node。`,
      );
    } else {
      await downloadNode({
        platform,
        arch,
        version: nodeVersion,
        outDir: cachedNodeDir,
      });
    }
  }
  if (existsSync(cachedNodePath)) {
    const destNode = path.join(outLibsArchDir, nodeFileName);
    copyFileSync(cachedNodePath, destNode);
    if (platform !== "windows") {
      chmodSync(destNode, 0o755);
    }
  }

  const allAdbCached = adbFiles.every((file) => existsSync(path.join(cachedAdbDir, file)));
  if (!allAdbCached) {
    if (noDownload) {
      console.warn(
        `[pack] --no-download：未在缓存中找到完整的 ${cachedAdbDir} ADB 文件，跳过复制内置 ADB。`,
      );
    } else {
      await downloadAdb({
        platform,
        outDir: cachedAdbDir,
      });
    }
  }
  if (adbFiles.every((file) => existsSync(path.join(cachedAdbDir, file)))) {
    for (const file of adbFiles) {
      const destFile = path.join(outLibsArchDir, file);
      copyFileSync(path.join(cachedAdbDir, file), destFile);
      if (platform !== "windows" && file === "adb") {
        chmodSync(destFile, 0o755);
      }
    }
  }

  console.log(`[pack] 打包完成：${outDir}`);
  return outDir;
}

function printUsage(): void {
  console.log(`Usage: package-release [options]

Builds a self-contained portable Logcatapult directory with the Go launcher,
single-file app/dist/index.mjs, config.yaml, and bundled Node/ADB binaries.

Options:
  --platform <darwin|linux|windows>  Target OS (default: current host OS)
  --arch <arm64|x64>                 Target CPU arch (default: current host arch)
  --node-version <vX.Y.Z>            Portable Node.js version (default: ${DEFAULT_PORTABLE_NODE_VERSION})
  --out-dir <dir>                    Output directory (default: release/logcatapult-<platform>-<arch>)
  --no-download                      Reuse cached dev/libs binaries only (do not download)
  -h, --help                         Show this help message`);
}

function parseArgs(argv: readonly string[]): { help: boolean; options: PackageReleaseOptions } {
  let help = false;
  let platform: TargetPlatform | undefined;
  let arch: NodeTargetArch | undefined;
  let nodeVersion: string | undefined;
  let outDir: string | undefined;
  let noDownload = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "-h" || arg === "--help") {
      help = true;
    } else if (arg === "--platform") {
      const value = argv[++i];
      if (!value || !(VALID_PLATFORMS as readonly string[]).includes(value)) {
        throw new Error(`Invalid --platform value: ${value ?? "(missing)"}. Expected darwin, linux, or windows.`);
      }
      platform = value as TargetPlatform;
    } else if (arg === "--arch") {
      const value = argv[++i];
      if (!value || !(VALID_ARCHES as readonly string[]).includes(value)) {
        throw new Error(`Invalid --arch value: ${value ?? "(missing)"}. Expected arm64 or x64.`);
      }
      arch = value as NodeTargetArch;
    } else if (arg === "--node-version") {
      const value = argv[++i];
      if (!value) {
        throw new Error("Missing value for --node-version.");
      }
      nodeVersion = value;
    } else if (arg === "--out-dir") {
      const value = argv[++i];
      if (!value) {
        throw new Error("Missing value for --out-dir.");
      }
      outDir = value;
    } else if (arg === "--no-download") {
      noDownload = true;
    } else {
      throw new Error(`Unknown option: ${arg}`);
    }
  }

  return {
    help,
    options: { platform, arch, nodeVersion, outDir, noDownload },
  };
}

async function main(): Promise<void> {
  const { help, options } = parseArgs(process.argv.slice(2));
  if (help) {
    printUsage();
    return;
  }
  await packageRelease(options);
}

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
