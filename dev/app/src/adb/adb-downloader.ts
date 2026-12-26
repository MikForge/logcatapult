/**
 * @file 零依赖运行时 ADB 自动下载模块
 * @description
 * 当本机未检测到系统 `adb` 且内置目录也无兜底 `adb` 时，直接从 Google 官方
 * Android SDK Platform-Tools 仓库下载对应平台压缩包，使用 Node 内置 `node:zlib`
 * 按需解压并原子写入 `dev/libs/<platform>-<arch>/`（或精简包 `libs/<platform>-<arch>/`），
 * 实现 `git clone` 下来零 `npm install`、零手动下载即可使用。
 */

import { execFileSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import * as zlib from "node:zlib";

export type BundledAdbPlatform = "darwin" | "linux" | "windows";

export interface DownloadBundledAdbOptions {
  /** 项目根目录 */
  rootDir: string;
  /** 可选输出目录；省略时自动选择 `dev/libs/<platform>-<arch>` 或 `libs/<platform>-<arch>` */
  outDir?: string;
  /** 可选下载镜像根 URL（默认 `https://dl.google.com/android/repository`） */
  baseUrl?: string;
}

const DEFAULT_ADB_BASE_URL = "https://dl.google.com/android/repository";
const EOCD_SIGNATURE = 0x06054b50;
const CENTRAL_DIR_SIGNATURE = 0x02014b50;
const LOCAL_HEADER_SIGNATURE = 0x04034b50;
const EOCD_MIN_SIZE = 22;
const MAX_COMMENT_LENGTH = 0xffff;

const PLATFORM_ENTRIES: Record<BundledAdbPlatform, readonly string[]> = {
  darwin: ["platform-tools/adb"],
  linux: ["platform-tools/adb"],
  windows: [
    "platform-tools/adb.exe",
    "platform-tools/AdbWinApi.dll",
    "platform-tools/AdbWinUsbApi.dll",
  ],
};

/** 按目标目录去重并发下载，避免多个请求同时下载同一份 Platform-Tools */
const inFlightDownloads = new Map<string, Promise<string>>();

/** 延迟初始化的标准 IEEE 802.3 CRC32 查找表（供无 `zlib.crc32` 的 Node 20 运行时兜底） */
let crc32Table: Uint32Array | null = null;

function getCrc32Table(): Uint32Array {
  if (crc32Table) {
    return crc32Table;
  }
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let value = i;
    for (let bit = 0; bit < 8; bit++) {
      value = (value & 1) !== 0 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    }
    table[i] = value >>> 0;
  }
  crc32Table = table;
  return table;
}

function computeCrc32Fallback(data: Buffer): number {
  const table = getCrc32Table();
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    crc = table[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function computeCrc32(data: Buffer): number {
  const maybeNative = (zlib as { crc32?: (buf: Buffer) => number }).crc32;
  if (typeof maybeNative === "function") {
    return maybeNative(data) >>> 0;
  }
  return computeCrc32Fallback(data);
}

function findEndOfCentralDirectory(zipBuffer: Buffer): number {
  const minOffset = Math.max(0, zipBuffer.length - EOCD_MIN_SIZE - MAX_COMMENT_LENGTH);
  for (let offset = zipBuffer.length - EOCD_MIN_SIZE; offset >= minOffset; offset--) {
    if (zipBuffer.readUInt32LE(offset) === EOCD_SIGNATURE) {
      const commentLength = zipBuffer.readUInt16LE(offset + 20);
      if (offset + EOCD_MIN_SIZE + commentLength === zipBuffer.length) {
        return offset;
      }
    }
  }
  throw new Error("Invalid ZIP archive: End of Central Directory record not found.");
}

/**
 * 零依赖标准（非 ZIP64）ZIP 按需提取器，支持 Stored(0) 与 Deflated(8) 并校验 CRC32。
 */
export function extractZipEntries(
  zipBuffer: Buffer,
  wantedEntries: readonly string[],
): Map<string, Buffer> {
  const targets = new Set(wantedEntries);
  const results = new Map<string, Buffer>();
  if (targets.size === 0) {
    return results;
  }

  const eocdOffset = findEndOfCentralDirectory(zipBuffer);
  const totalEntries = zipBuffer.readUInt16LE(eocdOffset + 10);
  const centralDirSize = zipBuffer.readUInt32LE(eocdOffset + 12);
  const centralDirOffset = zipBuffer.readUInt32LE(eocdOffset + 16);

  if (
    totalEntries === 0xffff ||
    centralDirSize === 0xffffffff ||
    centralDirOffset === 0xffffffff
  ) {
    throw new Error("ZIP64 archives are not supported by this extractor.");
  }

  let offset = centralDirOffset;
  for (let i = 0; i < totalEntries && results.size < targets.size; i++) {
    if (offset + 46 > zipBuffer.length) {
      throw new Error("Invalid ZIP archive: truncated Central Directory header.");
    }
    if (zipBuffer.readUInt32LE(offset) !== CENTRAL_DIR_SIGNATURE) {
      throw new Error(`Invalid ZIP archive: bad Central Directory signature at offset ${offset}.`);
    }

    const compressionMethod = zipBuffer.readUInt16LE(offset + 10);
    const expectedCrc32 = zipBuffer.readUInt32LE(offset + 16);
    const compressedSize = zipBuffer.readUInt32LE(offset + 20);
    const uncompressedSize = zipBuffer.readUInt32LE(offset + 24);
    const fileNameLength = zipBuffer.readUInt16LE(offset + 28);
    const extraFieldLength = zipBuffer.readUInt16LE(offset + 30);
    const commentLength = zipBuffer.readUInt16LE(offset + 32);
    const localHeaderOffset = zipBuffer.readUInt32LE(offset + 42);

    const fileNameStart = offset + 46;
    const fileNameEnd = fileNameStart + fileNameLength;
    const entryName = zipBuffer.subarray(fileNameStart, fileNameEnd).toString("utf8");
    offset = fileNameEnd + extraFieldLength + commentLength;

    if (!targets.has(entryName)) {
      continue;
    }

    if (
      compressedSize === 0xffffffff ||
      uncompressedSize === 0xffffffff ||
      localHeaderOffset === 0xffffffff
    ) {
      throw new Error(`ZIP64 entry is not supported: ${entryName}`);
    }

    if (localHeaderOffset + 30 > zipBuffer.length) {
      throw new Error(`Invalid ZIP archive: truncated Local File Header for ${entryName}.`);
    }
    if (zipBuffer.readUInt32LE(localHeaderOffset) !== LOCAL_HEADER_SIGNATURE) {
      throw new Error(`Invalid ZIP archive: bad Local File Header signature for ${entryName}.`);
    }

    const localFileNameLength = zipBuffer.readUInt16LE(localHeaderOffset + 26);
    const localExtraFieldLength = zipBuffer.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + localFileNameLength + localExtraFieldLength;
    const dataEnd = dataStart + compressedSize;

    if (dataEnd > zipBuffer.length) {
      throw new Error(`Invalid ZIP archive: truncated payload for ${entryName}.`);
    }

    const compressedData = zipBuffer.subarray(dataStart, dataEnd);
    let data: Buffer;
    if (compressionMethod === 0) {
      data = Buffer.from(compressedData);
    } else if (compressionMethod === 8) {
      data = zlib.inflateRawSync(compressedData);
    } else {
      throw new Error(`Unsupported ZIP compression method (${compressionMethod}) for ${entryName}.`);
    }

    if (data.length !== uncompressedSize) {
      throw new Error(
        `Size mismatch for ${entryName}: expected ${uncompressedSize} bytes, got ${data.length} bytes.`,
      );
    }

    const actualCrc32 = computeCrc32(data);
    if (actualCrc32 !== expectedCrc32) {
      throw new Error(
        `CRC32 mismatch for ${entryName}: expected 0x${expectedCrc32.toString(16)}, got 0x${actualCrc32.toString(16)}.`,
      );
    }

    results.set(entryName, data);
  }

  return results;
}

function detectHostPlatform(): BundledAdbPlatform {
  switch (process.platform) {
    case "darwin":
      return "darwin";
    case "linux":
      return "linux";
    case "win32":
      return "windows";
    default:
      throw new Error(
        `当前操作系统不支持自动下载官方 ADB：${process.platform}，请手动安装 Android Platform-Tools。`,
      );
  }
}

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
 * 计算运行时内置 ADB 的默认存放目录：
 * - 源码仓库 / `git clone` 布局（存在 `dev/` 目录）：`dev/libs/<platform>-<arch>`；
 * - 绿色分发包布局：`libs/<platform>-<arch>`。
 */
export function resolveDefaultBundledAdbDir(
  rootDir: string,
  platformTag: BundledAdbPlatform = detectHostPlatform(),
  archTag: string = process.arch,
): string {
  if (existsSync(path.join(rootDir, "dev"))) {
    return path.join(rootDir, "dev", "libs", `${platformTag}-${archTag}`);
  }
  return path.join(rootDir, "libs", `${platformTag}-${archTag}`);
}

async function performDownload(options: DownloadBundledAdbOptions, outDir: string): Promise<string> {
  const platform = detectHostPlatform();
  const requiredEntries = PLATFORM_ENTRIES[platform];
  const baseUrl = (
    options.baseUrl ??
    process.env.LOGCATAPULT_ADB_URL_BASE ??
    DEFAULT_ADB_BASE_URL
  ).replace(/\/+$/, "");
  const url = `${baseUrl}/platform-tools-latest-${platform}.zip`;

  console.log(`[adb] 正在下载官方 Platform-Tools：${url}`);
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(
      `自动下载官方 ADB 失败：HTTP ${response.status} ${response.statusText}（${url}）。`,
    );
  }

  const zipBuffer = Buffer.from(await response.arrayBuffer());
  const extracted = extractZipEntries(zipBuffer, requiredEntries);

  for (const entry of requiredEntries) {
    if (!extracted.has(entry)) {
      throw new Error(`官方 Platform-Tools 压缩包缺少必要文件：${entry}`);
    }
  }

  mkdirSync(outDir, { recursive: true });
  for (const entry of requiredEntries) {
    const data = extracted.get(entry)!;
    const baseName = path.posix.basename(entry);
    const outputPath = path.join(outDir, baseName);
    writeFileAtomic(outputPath, data);
    if (platform !== "windows" && baseName === "adb") {
      chmodSync(outputPath, 0o755);
    }
  }

  const adbPath = path.join(outDir, platform === "windows" ? "adb.exe" : "adb");

  try {
    execFileSync(adbPath, ["version"], { encoding: "utf8", timeout: 5000, stdio: "pipe" });
  } catch (error) {
    if (platform === "linux" && process.arch === "arm64") {
      rmSync(adbPath, { force: true });
      throw new Error(
        "Google 官方 Linux Platform-Tools 仅提供 x86_64 二进制，无法在 linux-arm64 直接运行。请安装系统 adb（例如：sudo apt install adb）。",
        { cause: error },
      );
    }
    throw new Error(`已下载 adb，但执行冒烟自检失败（${adbPath}）。`, { cause: error });
  }

  console.log(`[adb] 官方 ADB 已自动就绪：${adbPath}`);
  return adbPath;
}

/**
 * 自动下载并提取当前平台官方 ADB 二进制到本地内置目录（带并发去重与原子写入）。
 */
export async function downloadBundledAdb(options: DownloadBundledAdbOptions): Promise<string> {
  const platform = detectHostPlatform();
  const outDir = path.resolve(
    options.outDir ?? resolveDefaultBundledAdbDir(options.rootDir, platform, process.arch),
  );
  const existing = inFlightDownloads.get(outDir);
  if (existing) {
    return existing;
  }

  const task = performDownload(options, outDir).finally(() => {
    inFlightDownloads.delete(outDir);
  });
  inFlightDownloads.set(outDir, task);
  return task;
}
