import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { RotatingFileWriter } from "../src/storage/rotating-file-writer.ts";

function withTempDir(fn: (dir: string) => Promise<void>): Promise<void> {
  const dir = mkdtempSync(path.join(os.tmpdir(), "logcatapult-test-"));
  return fn(dir).finally(() => {
    rmSync(dir, { recursive: true, force: true });
  });
}

describe("RotatingFileWriter", () => {
  it("sanitizes serial, batches writes, rotates by size, and prunes maxFiles", async () => {
    await withTempDir(async (dir) => {
      const rotatedPaths: string[] = [];
      const writer = new RotatingFileWriter({
        dir,
        filePattern: "{date}_{serial}.log",
        serial: "192.168.1.5:5555",
        maxFileSizeMB: 0.001, // 内部最小阈值 1024 字节
        maxFiles: 2,
        flushIntervalMs: 60_000,
        now: () => new Date(2026, 11, 26, 10, 0, 0),
        onRotate: (newPath) => rotatedPaths.push(newPath),
      });

      const initialPath = await writer.open();
      assert.equal(path.basename(initialPath), "2026-12-26_192.168.1.5_5555.log");

      // 写入多行触发至少 2 次轮转（每行约 400 字节）
      const line = "A".repeat(400);
      for (let i = 0; i < 8; i++) {
        await writer.writeLine(`${i}:${line}`);
      }
      await writer.close();

      assert.ok(rotatedPaths.length >= 2, "expected at least 2 rotations");
      const files = readdirSync(dir).sort();
      assert.equal(files.length, 2, `expected maxFiles=2 files kept, got: ${files.join(", ")}`);
      assert.equal(writer.filePath, rotatedPaths[rotatedPaths.length - 1]);
    });
  });

  it("resumes writing into an existing non-full file and skips full ones", async () => {
    await withTempDir(async (dir) => {
      const base = "2026-12-26_DEV1.log";
      const file1 = "2026-12-26_DEV1.1.log";
      writeFileSync(path.join(dir, base), "X".repeat(1200), "utf8");
      writeFileSync(path.join(dir, file1), "existing\n", "utf8");

      const writer = new RotatingFileWriter({
        dir,
        filePattern: "{date}_{serial}.log",
        serial: "DEV1",
        maxFileSizeMB: 0.001, // 1024 字节
        flushIntervalMs: 60_000,
        now: () => new Date(2026, 11, 26, 12, 0, 0),
      });

      const openedPath = await writer.open();
      assert.equal(path.basename(openedPath), file1);
      await writer.writeLine("appended");
      await writer.close();

      const content = readFileSync(path.join(dir, file1), "utf8");
      assert.equal(content, "existing\nappended\n");
    });
  });

  it("rolls over to a new file when local date changes", async () => {
    await withTempDir(async (dir) => {
      let currentDate = new Date(2026, 11, 26, 23, 59, 58);
      const rotated: string[] = [];

      const writer = new RotatingFileWriter({
        dir,
        filePattern: "{date}_{serial}.log",
        serial: "DEV2",
        maxFileSizeMB: 1,
        flushIntervalMs: 60_000,
        now: () => currentDate,
        onRotate: (newPath) => rotated.push(path.basename(newPath)),
      });

      const day1Path = await writer.open();
      assert.equal(path.basename(day1Path), "2026-12-26_DEV2.log");
      await writer.writeLine("day1-entry");
      await writer.flush();

      // 跨日后写入下一批日志
      currentDate = new Date(2026, 11, 27, 0, 0, 2);
      await writer.writeLine("day2-entry");
      await writer.close();

      assert.deepEqual(rotated, ["2026-12-27_DEV2.log"]);
      assert.equal(readFileSync(path.join(dir, "2026-12-26_DEV2.log"), "utf8"), "day1-entry\n");
      assert.equal(readFileSync(path.join(dir, "2026-12-27_DEV2.log"), "utf8"), "day2-entry\n");
    });
  });
});
