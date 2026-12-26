import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const testDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(testDir, "../../..");

describe("start.sh standalone clone bootstrap", () => {
  it("runs --check from an isolated clone-like folder without node_modules", (t) => {
    if (process.platform === "win32") {
      t.skip("start.sh test runs on POSIX platforms only");
      return;
    }

    const tmpDir = mkdtempSync(path.join(os.tmpdir(), "logcatapult-clone-"));
    try {
      mkdirSync(path.join(tmpDir, "dev", "app", "dist"), { recursive: true });
      copyFileSync(path.join(repoRoot, "start.sh"), path.join(tmpDir, "start.sh"));
      chmodSync(path.join(tmpDir, "start.sh"), 0o755);
      copyFileSync(
        path.join(repoRoot, "config.example.yaml"),
        path.join(tmpDir, "config.example.yaml"),
      );
      copyFileSync(
        path.join(repoRoot, "dev", "app", "dist", "index.mjs"),
        path.join(tmpDir, "dev", "app", "dist", "index.mjs"),
      );

      const output = execFileSync("./start.sh", ["--check"], {
        cwd: tmpDir,
        encoding: "utf8",
      });
      assert.match(output, /=== 自检通过 ===/);
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("downloads portable Node from mirror, strips NODE_OPTIONS, and runs bundled index.mjs", (t) => {
    if (process.platform === "win32") {
      t.skip("start.sh test runs on POSIX platforms only");
      return;
    }

    const platform = process.platform === "darwin" ? "darwin" : "linux";
    const arch = process.arch === "arm64" ? "arm64" : "x64";
    const version = "v24.24.0";
    const baseName = `node-${version}-${platform}-${arch}`;

    const tmpDir = mkdtempSync(path.join(os.tmpdir(), "logcatapult-bootstrap-"));
    try {
      // 模拟精简仓库（无 node_modules）
      const cloneDir = path.join(tmpDir, "clone");
      mkdirSync(path.join(cloneDir, "dev", "app", "dist"), { recursive: true });
      copyFileSync(path.join(repoRoot, "start.sh"), path.join(cloneDir, "start.sh"));
      chmodSync(path.join(cloneDir, "start.sh"), 0o755);
      copyFileSync(
        path.join(repoRoot, "config.example.yaml"),
        path.join(cloneDir, "config.example.yaml"),
      );
      copyFileSync(
        path.join(repoRoot, "dev", "app", "dist", "index.mjs"),
        path.join(cloneDir, "dev", "app", "dist", "index.mjs"),
      );

      // 构造本地 file:// 镜像与便携 Node tar.gz 包
      const pkgRoot = path.join(tmpDir, "pkg");
      const fakeBinDir = path.join(pkgRoot, baseName, "bin");
      mkdirSync(fakeBinDir, { recursive: true });
      const escapedExecPath = process.execPath.replaceAll("'", "'\\''");
      const fakeNodePath = path.join(fakeBinDir, "node");
      writeFileSync(
        fakeNodePath,
        `#!/bin/sh\nif [ "$1" = "-v" ]; then\n  echo "${version}"\n  exit 0\nfi\nexec '${escapedExecPath}' "$@"\n`,
        "utf8",
      );
      chmodSync(fakeNodePath, 0o755);

      const mirrorDir = path.join(tmpDir, "mirror", version);
      mkdirSync(mirrorDir, { recursive: true });
      const tarPath = path.join(mirrorDir, `${baseName}.tar.gz`);
      execFileSync("tar", ["-czf", tarPath, "-C", pkgRoot, baseName]);

      const output = execFileSync("./start.sh", ["--check"], {
        cwd: cloneDir,
        encoding: "utf8",
        env: {
          ...process.env,
          LOGCATAPULT_FORCE_BUNDLED_NODE: "1",
          LOGCATAPULT_PORTABLE_NODE_VERSION: version,
          LOGCATAPULT_NODE_MIRROR: `file://${path.join(tmpDir, "mirror")}`,
          NODE_OPTIONS: "--invalid-flag-that-must-be-stripped",
        },
      });

      const expectedBundled = path.join(
        cloneDir,
        "dev",
        "libs",
        `${platform}-${arch}`,
        "node",
      );
      assert.ok(existsSync(expectedBundled));
      assert.match(output, new RegExp(`source=bundled:dev/libs/${platform}-${arch}`));
      assert.match(output, /=== 自检通过 ===/);
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
