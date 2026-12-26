import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { crc32, deflateRawSync, gzipSync } from "node:zlib";
import { extractTarGzEntries } from "../src/utils/tar.ts";
import { computeCrc32Fallback, extractZipEntries } from "../src/utils/zip.ts";

interface ZipInputEntry {
  name: string;
  content: Buffer;
  method: 0 | 8;
  corruptCrc?: boolean;
}

function buildTestZip(entries: ZipInputEntry[]): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let localOffset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, "utf8");
    const payload = entry.method === 8 ? deflateRawSync(entry.content) : entry.content;
    const rawCrc = crc32(entry.content) >>> 0;
    const storedCrc = entry.corruptCrc ? (rawCrc ^ 0xffffffff) >>> 0 : rawCrc;

    const localHeader = Buffer.alloc(30 + nameBuf.length);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(entry.method, 8);
    localHeader.writeUInt32LE(storedCrc, 14);
    localHeader.writeUInt32LE(payload.length, 18);
    localHeader.writeUInt32LE(entry.content.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    nameBuf.copy(localHeader, 30);

    const centralHeader = Buffer.alloc(46 + nameBuf.length);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(entry.method, 10);
    centralHeader.writeUInt32LE(storedCrc, 16);
    centralHeader.writeUInt32LE(payload.length, 20);
    centralHeader.writeUInt32LE(entry.content.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt32LE(localOffset, 42);
    nameBuf.copy(centralHeader, 46);

    localParts.push(localHeader, payload);
    centralParts.push(centralHeader);
    localOffset += localHeader.length + payload.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(localOffset, 16);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

function buildTarEntry(name: string, data: Buffer, typeFlag: string, prefix = ""): Buffer {
  const header = Buffer.alloc(512, 0);
  header.write(name, 0, Math.min(100, Buffer.byteLength(name)), "utf8");
  header.write("0000755\0", 100, "ascii");
  header.write(data.length.toString(8).padStart(11, "0") + "\0", 124, "ascii");
  header[156] = typeFlag.charCodeAt(0);
  header.write("ustar\0", 257, "ascii");
  if (prefix) {
    header.write(prefix, 345, Math.min(155, Buffer.byteLength(prefix)), "utf8");
  }
  const padSize = (512 - (data.length % 512)) % 512;
  return Buffer.concat([header, data, Buffer.alloc(padSize, 0)]);
}

function buildPaxRecord(key: string, value: string): Buffer {
  const body = ` ${key}=${value}\n`;
  let totalLen = Buffer.byteLength(body, "utf8") + 1;
  while (Buffer.byteLength(`${totalLen}${body}`, "utf8") !== totalLen) {
    totalLen = Buffer.byteLength(`${totalLen}${body}`, "utf8");
  }
  return Buffer.from(`${totalLen}${body}`, "utf8");
}

describe("archive extractors", () => {
  it("extracts Stored and Deflated entries from ZIP and rejects CRC mismatches", () => {
    const zip = buildTestZip([
      { name: "platform-tools/adb", content: Buffer.from("stored-adb"), method: 0 },
      { name: "platform-tools/AdbWinApi.dll", content: Buffer.from("deflated-dll-".repeat(20)), method: 8 },
    ]);

    const extracted = extractZipEntries(zip, ["platform-tools/adb", "platform-tools/AdbWinApi.dll"]);
    assert.equal(extracted.get("platform-tools/adb")?.toString("utf8"), "stored-adb");
    assert.equal(
      extracted.get("platform-tools/AdbWinApi.dll")?.toString("utf8"),
      "deflated-dll-".repeat(20),
    );

    const badZip = buildTestZip([
      { name: "platform-tools/adb", content: Buffer.from("corrupted"), method: 8, corruptCrc: true },
    ]);
    assert.throws(() => extractZipEntries(badZip, ["platform-tools/adb"]), /CRC32 mismatch/);
  });

  it("extracts USTAR, leading ./, and PAX extended header entries from tar.gz", () => {
    const longPath = "node-v22.0.0-linux-x64/bin/node-with-a-very-long-directory-prefix/".repeat(2) + "node";
    const tar = Buffer.concat([
      buildTarEntry("./node-v22/bin/node", Buffer.from("ustar-node"), "0"),
      buildTarEntry("pax-header", buildPaxRecord("path", longPath), "x"),
      buildTarEntry("truncated", Buffer.from("pax-node"), "0"),
      Buffer.alloc(1024, 0),
    ]);
    const tarGz = gzipSync(tar);

    const extracted = extractTarGzEntries(tarGz, ["node-v22/bin/node", longPath]);
    assert.equal(extracted.get("node-v22/bin/node")?.toString("utf8"), "ustar-node");
    assert.equal(extracted.get(longPath)?.toString("utf8"), "pax-node");
  });

  it("matches native zlib.crc32 in pure-JS CRC32 fallback", () => {
    for (const sample of ["", "logcatapult", "中文 UTF-8 CRC 校验 1234567890"]) {
      const buf = Buffer.from(sample, "utf8");
      assert.equal(computeCrc32Fallback(buf), crc32(buf) >>> 0);
    }
  });
});
