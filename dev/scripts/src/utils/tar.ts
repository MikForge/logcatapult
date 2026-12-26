/**
 * @file 零依赖 TAR.GZ 按需提取工具
 * @description
 * 基于 Node.js 内置 `node:zlib`（gunzipSync）与标准 POSIX USTAR 512 字节块格式解析 `.tar.gz`，
 * 用于在 macOS / Linux 下直接从 Node.js 官方压缩包中提取 `bin/node`，无需依赖外部 `tar` 命令。
 */

import { gunzipSync } from "node:zlib";

/** TAR 标准数据块大小（字节），所有文件头与文件内容均按 512 字节对齐 */
const TAR_BLOCK_SIZE = 512;

/**
 * 判断从指定偏移开始的 512 字节块是否全为 0（TAR 归档结尾标记通常为连续两个全零块）。
 */
function isZeroBlock(buffer: Buffer, offset: number): boolean {
  const end = Math.min(buffer.length, offset + TAR_BLOCK_SIZE);
  for (let i = offset; i < end; i++) {
    if (buffer[i] !== 0) {
      return false;
    }
  }
  return true;
}

/**
 * 读取以 `\0` 结尾的固定长度 ASCII/UTF-8 字段字符串。
 */
function readNullTerminatedString(buffer: Buffer, start: number, length: number): string {
  const slice = buffer.subarray(start, start + length);
  const nullIndex = slice.indexOf(0);
  const effective = nullIndex === -1 ? slice : slice.subarray(0, nullIndex);
  return effective.toString("utf8");
}

/**
 * 规范化 TAR 归档路径（去除前导 `./`），兼容不同打包工具产生的路径前缀差异。
 */
function normalizeTarPath(rawPath: string): string {
  return rawPath.replace(/^\.\//, "");
}

/**
 * 从 PAX 扩展头（typeflag `'x'`）内容中解析 `path=` 字段值。
 * 每条记录格式为 `<十进制总字节长度> <key>=<value>\n`。
 */
function parsePaxPath(payload: Buffer): string | null {
  let cursor = 0;
  while (cursor < payload.length) {
    const spaceIndex = payload.indexOf(0x20, cursor);
    if (spaceIndex === -1) {
      break;
    }
    const lenText = payload.subarray(cursor, spaceIndex).toString("ascii").trim();
    const recordLength = Number.parseInt(lenText, 10);
    if (!Number.isInteger(recordLength) || recordLength <= 0 || cursor + recordLength > payload.length) {
      break;
    }
    const record = payload.subarray(spaceIndex + 1, cursor + recordLength).toString("utf8");
    const trimmed = record.endsWith("\n") ? record.slice(0, -1) : record;
    if (trimmed.startsWith("path=")) {
      return trimmed.slice("path=".length);
    }
    cursor += recordLength;
  }
  return null;
}

/**
 * 从 `.tar.gz` 缓冲区中提取指定路径列表的普通文件内容。
 *
 * POSIX USTAR 文件头（512 字节）关键字段偏移说明：
 * - [0, 100)：文件路径名（name）
 * - [124, 136)：八进制 ASCII 表示的文件字节大小（size）
 * - [156]：条目类型标志（typeflag），`'0'` 或 `'\0'` 表示普通文件，`'x'` 表示 PAX 扩展头
 * - [257, 262)：`"ustar"` 魔数，用于判断是否包含 prefix 扩展字段
 * - [345, 500)：路径前缀（prefix），与 name 以 `/` 拼接构成完整路径
 *
 * @param tarGzBuffer 完整的 `.tar.gz` 归档字节缓冲区
 * @param entryPaths 需要提取的归档内部完整路径（使用 POSIX `/` 分隔符）
 * @returns 以调用方传入的归档内路径为键、文件 Buffer 为值的 Map
 */
export function extractTarGzEntries(
  tarGzBuffer: Buffer,
  entryPaths: readonly string[],
): Map<string, Buffer> {
  const targetLookup = new Map<string, string>();
  for (const entryPath of entryPaths) {
    targetLookup.set(normalizeTarPath(entryPath), entryPath);
  }
  const results = new Map<string, Buffer>();

  if (targetLookup.size === 0) {
    return results;
  }

  // 先使用内置 gunzipSync 将 gzip 流解压为原始 TAR 字节流
  const tarBuffer = gunzipSync(tarGzBuffer);
  let offset = 0;
  let pendingPaxPath: string | null = null;

  // 逐块遍历 TAR 记录，全部目标条目提取完毕后提前结束
  while (offset + TAR_BLOCK_SIZE <= tarBuffer.length && results.size < targetLookup.size) {
    // 遇到全零块说明已到达归档结束标记
    if (isZeroBlock(tarBuffer, offset)) {
      break;
    }

    const name = readNullTerminatedString(tarBuffer, offset, 100);
    const sizeText = readNullTerminatedString(tarBuffer, offset + 124, 12).trim();
    const fileSize = sizeText.length > 0 ? Number.parseInt(sizeText, 8) : 0;

    if (!Number.isFinite(fileSize) || fileSize < 0) {
      throw new Error(`Invalid TAR entry size "${sizeText}" for entry "${name}".`);
    }

    // typeflag：0x30（字符 '0'）或 0x00 表示普通文件，0x78（字符 'x'）表示下一条目的 PAX 扩展头
    const typeFlag = tarBuffer[offset + 156];
    const magic = readNullTerminatedString(tarBuffer, offset + 257, 6);
    const prefix = magic.startsWith("ustar")
      ? readNullTerminatedString(tarBuffer, offset + 345, 155)
      : "";
    const ustarPath = prefix.length > 0 ? `${prefix}/${name}` : name;

    // 文件内容紧跟在 512 字节头块之后，末尾按 512 字节向上取整填充对齐
    const dataStart = offset + TAR_BLOCK_SIZE;
    const dataEnd = dataStart + fileSize;
    const paddedSize = Math.ceil(fileSize / TAR_BLOCK_SIZE) * TAR_BLOCK_SIZE;
    offset = dataStart + paddedSize;

    if (dataEnd > tarBuffer.length) {
      throw new Error(`Truncated TAR archive while reading entry "${ustarPath}".`);
    }

    if (typeFlag === 0x78) {
      pendingPaxPath = parsePaxPath(tarBuffer.subarray(dataStart, dataEnd));
      continue;
    }

    const resolvedPath = pendingPaxPath ?? ustarPath;
    pendingPaxPath = null;

    const isRegularFile = typeFlag === 0 || typeFlag === 0x30;
    const matchedKey = targetLookup.get(normalizeTarPath(resolvedPath));
    if (!isRegularFile || matchedKey === undefined) {
      continue;
    }

    // 拷贝独立 Buffer，避免大 TAR 缓冲区因引用切片无法被 GC 回收
    results.set(matchedKey, Buffer.from(tarBuffer.subarray(dataStart, dataEnd)));
  }

  return results;
}
