import assert from "node:assert/strict";
import { existsSync, mkdtempSync, rmSync, statSync } from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import * as zlib from "node:zlib";
import { downloadBundledAdb, extractZipEntries } from "../src/adb/adb-downloader.ts";

function buildZip(entries: Array<{ name: string; content: Buffer; corruptCrc?: boolean }>): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, "utf8");
    const compressed = zlib.deflateRawSync(entry.content);
    const nativeCrc = (zlib as { crc32: (buf: Buffer) => number }).crc32(entry.content) >>> 0;
    const crc = entry.corruptCrc ? (nativeCrc ^ 0xffffffff) >>> 0 : nativeCrc;

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0, 6);
    localHeader.writeUInt16LE(8, 8);
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(entry.content.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0, 8);
    centralHeader.writeUInt16LE(8, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(entry.content.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    localParts.push(localHeader, nameBuf, compressed);
    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

describe("adb-downloader", () => {
  it("rejects ZIP entries with corrupted CRC32", () => {
    const zip = buildZip([
      {
        name: "platform-tools/adb",
        content: Buffer.from("fake-adb-binary"),
        corruptCrc: true,
      },
    ]);
    assert.throws(() => extractZipEntries(zip, ["platform-tools/adb"]), /CRC32 mismatch/);
  });

  it("downloads, deduplicates concurrent calls, and marks adb executable", async (t) => {
    if (process.platform === "win32") {
      t.skip("POSIX shell stub smoke check is skipped on Windows");
      return;
    }

    const platformTag = process.platform === "darwin" ? "darwin" : "linux";
    const zipBuffer = buildZip([
      {
        name: "platform-tools/adb",
        content: Buffer.from('#!/bin/sh\necho "Android Debug Bridge version 1.0.41"\n', "utf8"),
      },
    ]);

    let requestCount = 0;
    const server = http.createServer((req, res) => {
      requestCount++;
      if (req.url === `/platform-tools-latest-${platformTag}.zip`) {
        setTimeout(() => {
          res.writeHead(200, {
            "Content-Type": "application/zip",
            "Content-Length": zipBuffer.length,
          });
          res.end(zipBuffer);
        }, 25);
        return;
      }
      res.writeHead(404);
      res.end("not found");
    });

    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    const tmpDir = mkdtempSync(path.join(os.tmpdir(), "logcatapult-adb-dl-"));
    try {
      const port = (server.address() as AddressInfo).port;
      const baseUrl = `http://127.0.0.1:${port}`;

      // Create dev/ so repo layout puts binary under dev/libs/<platform>-<arch>/adb
      const devDir = path.join(tmpDir, "dev");
      const { mkdirSync } = await import("node:fs");
      mkdirSync(devDir, { recursive: true });

      const [pathA, pathB] = await Promise.all([
        downloadBundledAdb({ rootDir: tmpDir, baseUrl }),
        downloadBundledAdb({ rootDir: tmpDir, baseUrl }),
      ]);

      assert.equal(requestCount, 1);
      assert.equal(pathA, pathB);
      assert.equal(
        pathA,
        path.join(tmpDir, "dev", "libs", `${platformTag}-${process.arch}`, "adb"),
      );
      assert.ok(existsSync(pathA));
      const mode = statSync(pathA).mode & 0o111;
      assert.notEqual(mode, 0);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
