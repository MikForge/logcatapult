import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { AdapterManager } from "../src/adapters/adapter-manager.ts";
import { AdbServerManager } from "../src/adb/server-manager.ts";
import { loadConfig } from "../src/config.ts";
import { PanelController } from "../src/panel/panel-controller.ts";
import { WebPanelServer } from "../src/panel/web-server.ts";

describe("WebPanelServer", () => {
  it("serves static UI assets, state snapshot, SSE stream, adb version command, and rejects cross-origin POST", async () => {
    const tmpDir = mkdtempSync(path.join(os.tmpdir(), "logcatapult-panel-test-"));
    try {
      const cfgPath = path.join(tmpDir, "config.yaml");
      writeFileSync(
        cfgPath,
        `adb:\n  host: "127.0.0.1"\n  port: 5037\n  autoStartServer: false\noutput:\n  dir: "${tmpDir.replaceAll("\\", "/")}/logs"\n`,
        "utf8",
      );
      const config = loadConfig(cfgPath);
      const adapterManager = new AdapterManager(config.adapters.panel);
      const serverManager = new AdbServerManager(config.adb);
      const controller = new PanelController({
        appVersion: "0.1.0-test",
        config,
        serverManager,
        adapterManager,
      });
      const webServer = new WebPanelServer({
        controller,
        host: "127.0.0.1",
        port: 0,
      });

      const baseUrl = await webServer.start();
      try {
        // 1. 静态页面与资源
        const htmlResp = await fetch(`${baseUrl}/`);
        assert.equal(htmlResp.status, 200);
        const htmlText = await htmlResp.text();
        assert.match(htmlText, /Logcatapult/);
        assert.match(htmlText, /btn-fetch-crash/);
        assert.match(htmlText, /command-input/);

        const cssResp = await fetch(`${baseUrl}/assets/styles.css`);
        assert.equal(cssResp.status, 200);
        assert.match(cssResp.headers.get("content-type") ?? "", /text\/css/);

        const jsResp = await fetch(`${baseUrl}/assets/app.js`);
        assert.equal(jsResp.status, 200);
        assert.match(jsResp.headers.get("content-type") ?? "", /javascript/);

        const faviconResp = await fetch(`${baseUrl}/favicon.ico`);
        assert.equal(faviconResp.status, 200);
        assert.match(faviconResp.headers.get("content-type") ?? "", /image\/svg\+xml/);

        // 2. 状态快照
        const stateResp = await fetch(`${baseUrl}/api/state`);
        assert.equal(stateResp.status, 200);
        const snapshot = (await stateResp.json()) as { appVersion: string };
        assert.equal(snapshot.appVersion, "0.1.0-test");

        // 3. SSE 首帧推送
        const sseAbort = new AbortController();
        const sseResp = await fetch(`${baseUrl}/api/events`, { signal: sseAbort.signal });
        assert.equal(sseResp.status, 200);
        const reader = sseResp.body?.getReader();
        assert.ok(reader);
        const firstChunk = await reader.read();
        const sseText = new TextDecoder().decode(firstChunk.value);
        assert.match(sseText, /event: state/);
        sseAbort.abort();
        await reader.cancel().catch(() => {});

        // 4. 跨站 Origin 与端口不匹配拦截（403）
        const csrfResp = await fetch(`${baseUrl}/api/command/exec`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: "https://evil.example",
          },
          body: JSON.stringify({ mode: "adb", command: "version" }),
        });
        assert.equal(csrfResp.status, 403);

        const wrongPortResp = await fetch(`${baseUrl}/api/command/exec`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: "http://127.0.0.1:9999",
          },
          body: JSON.stringify({ mode: "adb", command: "version" }),
        });
        assert.equal(wrongPortResp.status, 403);

        // 5. 同端口回环地址等价 Origin（localhost <-> 127.0.0.1）允许执行
        const port = new URL(baseUrl).port;
        const loopbackResp = await fetch(`${baseUrl}/api/command/exec`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: `http://localhost:${port}`,
          },
          body: JSON.stringify({ mode: "adb", command: "version" }),
        });
        assert.equal(loopbackResp.status, 200);
        const loopbackResult = (await loopbackResp.json()) as {
          output: string;
          normalizedCommand: string;
        };
        assert.match(loopbackResult.normalizedCommand, /adb -P 5037 version/);
        assert.match(loopbackResult.output, /Android Debug Bridge version/i);

        // 6. 无 Origin 头同源执行宿主机 adb version
        const cmdResp = await fetch(`${baseUrl}/api/command/exec`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode: "adb", command: "version" }),
        });
        assert.equal(cmdResp.status, 200);
        const cmdResult = (await cmdResp.json()) as { output: string; normalizedCommand: string };
        assert.match(cmdResult.normalizedCommand, /adb -P 5037 version/);
        assert.match(cmdResult.output, /Android Debug Bridge version/i);
      } finally {
        await webServer.stop();
        await controller.stop();
      }
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("automatically falls back to the next available port when allowPortFallback is enabled", async () => {
    const net = await import("node:net");
    const tmpDir = mkdtempSync(path.join(os.tmpdir(), "logcatapult-panel-port-"));
    const blocker = net.createServer();
    try {
      await new Promise<void>((resolve) => blocker.listen(0, "127.0.0.1", () => resolve()));
      const busyPort = (blocker.address() as { port: number }).port;

      const cfgPath = path.join(tmpDir, "config.yaml");
      writeFileSync(
        cfgPath,
        `adb:\n  host: "127.0.0.1"\n  port: 5037\n  autoStartServer: false\noutput:\n  dir: "${tmpDir.replaceAll("\\", "/")}/logs"\n`,
        "utf8",
      );
      const config = loadConfig(cfgPath);
      const adapterManager = new AdapterManager(config.adapters.panel);
      const serverManager = new AdbServerManager(config.adb);
      const controller = new PanelController({
        appVersion: "0.1.0-test",
        config,
        serverManager,
        adapterManager,
      });

      const strictServer = new WebPanelServer({
        controller,
        host: "127.0.0.1",
        port: busyPort,
        allowPortFallback: false,
      });
      await assert.rejects(() => strictServer.start(), (err: NodeJS.ErrnoException) => err.code === "EADDRINUSE");

      const fallbackServer = new WebPanelServer({
        controller,
        host: "127.0.0.1",
        port: busyPort,
        allowPortFallback: true,
      });
      const fallbackUrl = await fallbackServer.start();
      try {
        assert.ok(fallbackServer.listeningPort > busyPort);
        const stateResp = await fetch(`${fallbackUrl}/api/state`);
        assert.equal(stateResp.status, 200);
      } finally {
        await fallbackServer.stop();
        await controller.stop();
      }
    } finally {
      await new Promise<void>((resolve) => blocker.close(() => resolve()));
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
