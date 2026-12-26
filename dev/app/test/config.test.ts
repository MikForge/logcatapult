import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { loadConfig } from "../src/config.ts";

function withTempRoot(fn: (rootDir: string) => void): void {
  const rootDir = mkdtempSync(path.join(os.tmpdir(), "logcatapult-test-"));
  const previousRoot = process.env.LOGCATAPULT_ROOT;
  process.env.LOGCATAPULT_ROOT = rootDir;
  try {
    fn(rootDir);
  } finally {
    if (previousRoot === undefined) {
      delete process.env.LOGCATAPULT_ROOT;
    } else {
      process.env.LOGCATAPULT_ROOT = previousRoot;
    }
    rmSync(rootDir, { recursive: true, force: true });
  }
}

describe("config loader", () => {
  it("falls back to config.example.yaml with backwards-compatible defaults", () => {
    withTempRoot((rootDir) => {
      writeFileSync(
        path.join(rootDir, "config.example.yaml"),
        `adb:\n  port: 5037\nfilter:\n  minLevel: "i"\n`,
        "utf8",
      );

      const cfg = loadConfig();
      assert.equal(cfg.usedExampleFallback, true);
      assert.equal(cfg.device.transport, "any");
      assert.equal(cfg.device.onMultiple, "prompt");
      assert.equal(cfg.filter.minLevel, "I");
      assert.equal(cfg.filter.includeSubprocesses, true);
      assert.equal(cfg.filter.pidPollIntervalMs, 1500);
      assert.equal(cfg.filter.exitedPidGraceMs, 5000);
      assert.equal(cfg.filter.sinceNow, false);
      assert.equal(cfg.output.maxFiles, 0);
    });
  });

  it("parses new optional fields and resolves compact libs/adb fallback", () => {
    withTempRoot((rootDir) => {
      const libsDir = path.join(rootDir, "libs");
      mkdirSync(libsDir, { recursive: true });
      const adbName = process.platform === "win32" ? "adb.exe" : "adb";
      const compactAdb = path.join(libsDir, adbName);
      writeFileSync(compactAdb, "bin", "utf8");

      const customPath = path.join(rootDir, "custom.yaml");
      writeFileSync(
        customPath,
        `device:
  transport: "USB"
  onMultiple: "FIRST"
filter:
  packageName: "com.demo.app"
  includeSubprocesses: false
  pidPollIntervalMs: 800
  exitedPidGraceMs: 0
  sinceNow: true
output:
  maxFiles: 5
`,
        "utf8",
      );

      const cfg = loadConfig(customPath);
      assert.equal(cfg.adb.fallbackBinaryPath, compactAdb);
      assert.equal(cfg.device.transport, "usb");
      assert.equal(cfg.device.onMultiple, "first");
      assert.equal(cfg.filter.includeSubprocesses, false);
      assert.equal(cfg.filter.pidPollIntervalMs, 800);
      assert.equal(cfg.filter.exitedPidGraceMs, 0);
      assert.equal(cfg.filter.sinceNow, true);
      assert.equal(cfg.output.maxFiles, 5);

      const platformTag = process.platform === "win32" ? "windows" : process.platform;
      const archAdbDir = path.join(rootDir, "libs", `${platformTag}-${process.arch}`);
      mkdirSync(archAdbDir, { recursive: true });
      const archAdb = path.join(archAdbDir, adbName);
      writeFileSync(archAdb, "arch-bin", "utf8");
      const cfgArch = loadConfig(customPath);
      assert.equal(cfgArch.adb.fallbackBinaryPath, archAdb);
    });
  });

  it("rejects invalid ports, levels, device enums, and negative maxFiles", () => {
    withTempRoot((rootDir) => {
      const badPort = path.join(rootDir, "bad-port.yaml");
      writeFileSync(badPort, "adb:\n  port: 70000\n", "utf8");
      assert.throws(() => loadConfig(badPort), /port/);

      const badLevel = path.join(rootDir, "bad-level.yaml");
      writeFileSync(badLevel, 'filter:\n  minLevel: "X"\n', "utf8");
      assert.throws(() => loadConfig(badLevel), /minLevel/);

      const badTransport = path.join(rootDir, "bad-transport.yaml");
      writeFileSync(badTransport, 'device:\n  transport: "bluetooth"\n', "utf8");
      assert.throws(() => loadConfig(badTransport), /device\.transport/);

      const badOnMultiple = path.join(rootDir, "bad-on-multiple.yaml");
      writeFileSync(badOnMultiple, 'device:\n  onMultiple: "random"\n', "utf8");
      assert.throws(() => loadConfig(badOnMultiple), /device\.onMultiple/);

      const badMaxFiles = path.join(rootDir, "bad-max-files.yaml");
      writeFileSync(badMaxFiles, "output:\n  maxFiles: -1\n", "utf8");
      assert.throws(() => loadConfig(badMaxFiles), /maxFiles/);

      const fractionalMaxFiles = path.join(rootDir, "frac-max-files.yaml");
      writeFileSync(fractionalMaxFiles, "output:\n  maxFiles: 1.5\n", "utf8");
      assert.throws(() => loadConfig(fractionalMaxFiles), /maxFiles/);
    });
  });
});
