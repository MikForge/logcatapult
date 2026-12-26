/**
 * @file 零依赖 ZIP 按需提取工具
 * @description
 * 基于 Node.js 内置的 `node:zlib`（inflateRawSync 与 crc32）实现标准（非 ZIP64）
 * ZIP 归档的中央目录解析与指定条目提取，避免引入第三方解压依赖或依赖系统 `unzip` 命令。
 */

import * as zlib from "node:zlib";

/** 标准 IEEE 802.3 CRC32 查找表（延迟初始化，供低版本 Node 无 `zlib.crc32` 时兜底） */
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

/**
 * 纯 JS 计算无符号 CRC32（兼容未内置 `zlib.crc32` 的低版本 Node.js 运行时）。
 */
export function computeCrc32Fallback(data: Buffer): number {
  const table = getCrc32Table();
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    crc = table[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * 计算缓冲区无符号 CRC32：优先调用内置原生 `zlib.crc32`，缺失时回退纯 JS 实现。
 */
function computeCrc32(data: Buffer): number {
  const maybeNative = (zlib as { crc32?: (buf: Buffer) => number }).crc32;
  if (typeof maybeNative === "function") {
    return maybeNative(data) >>> 0;
  }
  return computeCrc32Fallback(data);
}

/** EOCD（End of Central Directory，中央目录结束记录）签名：PK\x05\x06 */
const EOCD_SIGNATURE = 0x06054b50;
/** Central Directory Header（中央目录文件头）签名：PK\x01\x02 */
const CENTRAL_DIR_SIGNATURE = 0x02014b50;
/** Local File Header（本地文件头）签名：PK\x03\x04 */
const LOCAL_HEADER_SIGNATURE = 0x04034b50;
/** EOCD 记录固定最小长度（不含末尾注释字段），单位字节 */
const EOCD_MIN_SIZE = 22;
/** ZIP 规范允许的归档注释最大长度（uint16 最大值 65535） */
const MAX_COMMENT_LENGTH = 0xffff;

/**
 * 从缓冲区末尾反向扫描并定位 EOCD 记录起始偏移。
 *
 * 之所以从后向前扫描，是因为 EOCD 位于归档尾部，且末尾可能附带变长注释；
 * 只有当「签名匹配」且「offset + 22 + commentLength 恰好等于文件总长度」时，
 * 才能确认这是真正的 EOCD 记录而非文件数据中的偶发字节冲突。
 *
 * @param zipBuffer 完整的 ZIP 归档字节缓冲区
 * @returns EOCD 记录在缓冲区中的起始字节偏移
 */
function findEndOfCentralDirectory(zipBuffer: Buffer): number {
  const minOffset = Math.max(0, zipBuffer.length - EOCD_MIN_SIZE - MAX_COMMENT_LENGTH);
  for (let offset = zipBuffer.length - EOCD_MIN_SIZE; offset >= minOffset; offset--) {
    if (zipBuffer.readUInt32LE(offset) === EOCD_SIGNATURE) {
      // EOCD 偏移 +20 处为 uint16 注释长度字段
      const commentLength = zipBuffer.readUInt16LE(offset + 20);
      if (offset + EOCD_MIN_SIZE + commentLength === zipBuffer.length) {
        return offset;
      }
    }
  }
  throw new Error("Invalid ZIP archive: End of Central Directory record not found.");
}

/**
 * 从标准（非 ZIP64）ZIP 缓冲区中提取指定路径列表的文件内容。
 *
 * 解析流程：
 * 1. 定位 EOCD，读取总条目数、中央目录大小和中央目录起始偏移；
 * 2. 遍历中央目录头（每个固定 46 字节 + 变长文件名/扩展字段/注释），筛选目标条目；
 * 3. 根据记录中的本地文件头偏移跳转到数据区，支持 Stored(0) 与 Deflated(8)；
 * 4. 校验解压后字节长度与无符号 CRC32，确保提取结果完整无损。
 *
 * @param zipBuffer 完整的 ZIP 归档字节缓冲区
 * @param entryPaths 需要提取的归档内部路径（使用 POSIX `/` 分隔符）
 * @returns 以归档内路径为键、解压后文件 Buffer 为值的 Map
 */
export function extractZipEntries(
  zipBuffer: Buffer,
  entryPaths: readonly string[],
): Map<string, Buffer> {
  const targets = new Set(entryPaths);
  const results = new Map<string, Buffer>();

  // 未指定任何目标条目时直接返回空结果，避免无效扫描
  if (targets.size === 0) {
    return results;
  }

  // 解析 EOCD 关键字段（均为小端序）：
  // +10: totalEntries (uint16), +12: centralDirSize (uint32), +16: centralDirOffset (uint32)
  const eocdOffset = findEndOfCentralDirectory(zipBuffer);
  const totalEntries = zipBuffer.readUInt16LE(eocdOffset + 10);
  const centralDirSize = zipBuffer.readUInt32LE(eocdOffset + 12);
  const centralDirOffset = zipBuffer.readUInt32LE(eocdOffset + 16);

  // 遇到全 F 占位值说明是 ZIP64 扩展格式，本工具聚焦轻量安装包场景，直接提示不支持
  if (
    totalEntries === 0xffff ||
    centralDirSize === 0xffffffff ||
    centralDirOffset === 0xffffffff
  ) {
    throw new Error("ZIP64 archives are not supported by this extractor.");
  }

  let offset = centralDirOffset;
  // 找到全部目标条目后可提前终止遍历，节省大归档解析开销
  for (let i = 0; i < totalEntries && results.size < targets.size; i++) {
    if (offset + 46 > zipBuffer.length) {
      throw new Error("Invalid ZIP archive: truncated Central Directory header.");
    }
    if (zipBuffer.readUInt32LE(offset) !== CENTRAL_DIR_SIGNATURE) {
      throw new Error(`Invalid ZIP archive: bad Central Directory signature at offset ${offset}.`);
    }

    // 读取中央目录头字段（固定长度 46 字节，均为小端序）：
    // +10: 压缩算法, +16: CRC32, +20: 压缩后大小, +24: 原始大小
    // +28: 文件名长度, +30: 扩展字段长度, +32: 注释长度, +42: 本地文件头偏移
    const compressionMethod = zipBuffer.readUInt16LE(offset + 10);
    const expectedCrc32 = zipBuffer.readUInt32LE(offset + 16);
    const compressedSize = zipBuffer.readUInt32LE(offset + 20);
    const uncompressedSize = zipBuffer.readUInt32LE(offset + 24);
    const fileNameLength = zipBuffer.readUInt16LE(offset + 28);
    const extraFieldLength = zipBuffer.readUInt16LE(offset + 30);
    const commentLength = zipBuffer.readUInt16LE(offset + 32);
    const localHeaderOffset = zipBuffer.readUInt32LE(offset + 42);

    // 文件名紧跟在 46 字节固定头之后
    const fileNameStart = offset + 46;
    const fileNameEnd = fileNameStart + fileNameLength;
    const entryName = zipBuffer.subarray(fileNameStart, fileNameEnd).toString("utf8");

    // 推进游标到下一个中央目录记录起始位置
    offset = fileNameEnd + extraFieldLength + commentLength;

    if (!targets.has(entryName)) {
      continue;
    }

    // 单个条目使用 ZIP64 哨兵值时拒绝解析，避免错误切片
    if (
      compressedSize === 0xffffffff ||
      uncompressedSize === 0xffffffff ||
      localHeaderOffset === 0xffffffff
    ) {
      throw new Error(`ZIP64 entry is not supported: ${entryName}`);
    }

    // 校验并解析本地文件头（固定长度 30 字节）
    if (localHeaderOffset + 30 > zipBuffer.length) {
      throw new Error(`Invalid ZIP archive: truncated Local File Header for ${entryName}.`);
    }
    if (zipBuffer.readUInt32LE(localHeaderOffset) !== LOCAL_HEADER_SIGNATURE) {
      throw new Error(`Invalid ZIP archive: bad Local File Header signature for ${entryName}.`);
    }

    // 本地文件头的扩展字段长度可能与中央目录不同，必须以本地文件头字段为准定位数据起点
    // +26: 本地文件名长度 (uint16), +28: 本地扩展字段长度 (uint16)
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
      // Stored（无压缩）：拷贝出独立 Buffer 避免与大 zipBuffer 共享底层内存
      data = Buffer.from(compressedData);
    } else if (compressionMethod === 8) {
      // Deflated（原始 DEFLATE 流，不含 zlib/gzip 包装头）
      data = zlib.inflateRawSync(compressedData);
    } else {
      throw new Error(`Unsupported ZIP compression method (${compressionMethod}) for ${entryName}.`);
    }

    // 校验解压后长度与预期一致
    if (data.length !== uncompressedSize) {
      throw new Error(
        `Size mismatch for ${entryName}: expected ${uncompressedSize} bytes, got ${data.length} bytes.`,
      );
    }

    // 优先使用原生 zlib.crc32，缺失时自动回退纯 JS 实现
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
