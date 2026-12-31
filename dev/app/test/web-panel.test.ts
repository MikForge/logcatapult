import { EventEmitter } from "node:events";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { AdapterManager } from "../src/adapters/adapter-manager.ts";
import { AdbServerManager } from "../src/adb/server-manager.ts";
import { loadConfig } from "../src/config.ts";
import { PanelController, type V8CaptureSessionLike } from "../src/panel/panel-controller.ts";
import { WebPanelServer } from "../src/panel/web-server.ts";
import type {
  V8CaptureOptions,
  V8CaptureSnapshot,
  V8EventSummary,
} from "../src/v8-capture/types.ts";

class FakeV8Session extends EventEmitter implements V8CaptureSessionLike {
  readonly options: V8CaptureOptions;
  private snapshot: V8CaptureSnapshot;
  private seq = 0;
  stopCalls = 0;
  readonly marks: string[] = [];

  constructor(options: V8CaptureOptions, outFilePath: string) {
    super();
    this.options = options;
    this.snapshot = {
      status: "idle",
      capturing: false,
      serial: options.serial,
      remotePort: options.remotePort ?? 5959,
      localPort: options.localPort ?? 0,
      epoch: 0,
      activeContexts: 0,
      outFilePath,
      totalEvents: 0,
      httpReqCount: 0,
      httpResCount: 0,
      wsOpenCount: 0,
      wsFrameCount: 0,
      wsActiveConns: 0,
      whitelistHits: {},
      halfPacketWarnings: 0,
      lastError: null,
      options,
    };
  }

  async start(): Promise<void> {
    this.snapshot = {
      ...this.snapshot,
      status: "capturing",
      capturing: true,
      localPort: 45959,
      epoch: 1,
      activeContexts: 1,
      whitelistHits: { packageVersion: 1 },
    };
    this.emit("state", this.getSnapshot());
    const ev: V8EventSummary = {
      hostSeq: ++this.seq,
      hostTs: Date.now(),
      epoch: 1,
      kind: "lifecycle",
      title: "session_start",
      summary: "fake session started",
    };
    this.snapshot.totalEvents += 1;
    this.emit("event", ev);
  }

  async stop(): Promise<void> {
    this.stopCalls += 1;
    this.snapshot = {
      ...this.snapshot,
      status: "idle",
      capturing: false,
      activeContexts: 0,
    };
    this.emit("state", this.getSnapshot());
  }

  async insertMark(label: string, _syncedLogcat?: boolean): Promise<V8EventSummary> {
    this.marks.push(label);
    const ev: V8EventSummary = {
      hostSeq: ++this.seq,
      hostTs: Date.now(),
      epoch: 1,
      kind: "stage_mark",
      title: label,
      summary: `stage_mark: ${label}`,
      label,
    };
    this.snapshot.totalEvents += 1;
    this.emit("event", ev);
    return ev;
  }

  getSnapshot(): V8CaptureSnapshot {
    return {
      ...this.snapshot,
      whitelistHits: { ...this.snapshot.whitelistHits },
    };
  }
}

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

  it("supports V8 capture REST APIs, SSE forwarding, mark sync, download guards, origin guard, and clean shutdown", async () => {
    const tmpDir = mkdtempSync(path.join(os.tmpdir(), "logcatapult-panel-v8-"));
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
      const rawJsonlPath = path.join(tmpDir, "raw_events.jsonl");

      const createdSessions: FakeV8Session[] = [];
      const controller = new PanelController({
        appVersion: "0.1.0-test",
        config,
        serverManager,
        adapterManager,
        initialSerial: "TEST_SERIAL_1",
        v8SessionFactory: (opts) => {
          const s = new FakeV8Session(opts, rawJsonlPath);
          createdSessions.push(s);
          return s;
        },
      });
      const webServer = new WebPanelServer({
        controller,
        host: "127.0.0.1",
        port: 0,
      });

      const baseUrl = await webServer.start();
      try {
        // 1. HTML includes V8 tab elements
        const htmlResp = await fetch(`${baseUrl}/`);
        assert.equal(htmlResp.status, 200);
        const htmlText = await htmlResp.text();
        assert.match(htmlText, /tab-v8/);
        assert.match(htmlText, /panel-v8/);
        assert.match(htmlText, /btn-v8-toggle/);

        // 2. GET /api/v8/state default idle
        const initStateResp = await fetch(`${baseUrl}/api/v8/state`);
        assert.equal(initStateResp.status, 200);
        const initState = (await initStateResp.json()) as {
          state: V8CaptureSnapshot;
          events: V8EventSummary[];
        };
        assert.equal(initState.state.status, "idle");
        assert.equal(initState.state.capturing, false);
        assert.deepEqual(initState.events, []);

        // 3. GET /api/v8/download returns 404 when absent
        const missingDlResp = await fetch(`${baseUrl}/api/v8/download`);
        assert.equal(missingDlResp.status, 404);

        // 4. Cross-origin POST /api/v8/start rejected (403)
        const csrfResp = await fetch(`${baseUrl}/api/v8/start`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: "https://evil.example",
          },
          body: JSON.stringify({ remotePort: 5959 }),
        });
        assert.equal(csrfResp.status, 403);
        assert.equal(createdSessions.length, 0);

        // 5. Validation rejects invalid wsFraming / remotePort
        const badPortResp = await fetch(`${baseUrl}/api/v8/start`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ remotePort: 99999 }),
        });
        assert.equal(badPortResp.status, 400);

        const badFramingResp = await fetch(`${baseUrl}/api/v8/start`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ wsFraming: "invalid" }),
        });
        assert.equal(badFramingResp.status, 400);

        const badModeResp = await fetch(`${baseUrl}/api/v8/start`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ connectMode: "invalid" }),
        });
        assert.equal(badModeResp.status, 400);

        // 6. POST /api/v8/start starts capture with defaults
        const startResp = await fetch(`${baseUrl}/api/v8/start`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            remotePort: 5959,
            packageName: "com.example.game",
            coldStart: true,
            wsFraming: "hbb",
            connectMode: "direct-ws",
            httpWhitelist: ["packageVersion", "decrpytKey"],
          }),
        });
        assert.equal(startResp.status, 200);
        const started = (await startResp.json()) as { ok: boolean; state: V8CaptureSnapshot };
        assert.equal(started.ok, true);
        assert.equal(started.state.status, "capturing");
        assert.equal(started.state.serial, "TEST_SERIAL_1");
        assert.equal(started.state.localPort, 45959);
        const firstSession = createdSessions[0];
        assert.ok(firstSession);
        assert.equal(firstSession.options.wsFraming, "hbb");
        assert.equal(firstSession.options.connectMode, "direct-ws");
        assert.deepEqual(firstSession.options.httpWhitelist, ["packageVersion", "decrpytKey"]);

        // 7. SSE initial frame pushes v8_state and v8_events
        const sseAbort = new AbortController();
        const sseResp = await fetch(`${baseUrl}/api/events`, { signal: sseAbort.signal });
        assert.equal(sseResp.status, 200);
        const reader = sseResp.body?.getReader();
        assert.ok(reader);
        const firstChunk = await reader.read();
        const sseText = new TextDecoder().decode(firstChunk.value);
        assert.match(sseText, /event: v8_state/);
        assert.match(sseText, /event: v8_events/);
        sseAbort.abort();
        await reader.cancel().catch(() => {});

        // 8. POST /api/v8/mark (syncLogcat=true calls insertBookmark when Logcat active; false skips)
        let bookmarkCalls: string[] = [];
        const origInsertBookmark = controller.insertBookmark.bind(controller);
        // Simulate an active Logcat session for sync verification
        (controller as unknown as { activeSession: object | null }).activeSession = {};
        controller.insertBookmark = async (label = "") => {
          bookmarkCalls.push(label);
          return {
            id: 999,
            kind: "mark",
            timestamp: "01-01 00:00:00.000",
            pid: 0,
            tid: 0,
            level: "I",
            tag: "LogcatapultMark",
            message: label,
            raw: label,
          };
        };

        try {
          const markResp = await fetch(`${baseUrl}/api/v8/mark`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ label: "登录鉴权", syncLogcat: true }),
          });
          assert.equal(markResp.status, 200);
          const markResult = (await markResp.json()) as {
            ok: boolean;
            event: V8EventSummary;
            syncedLogcat: boolean;
          };
          assert.equal(markResult.ok, true);
          assert.equal(markResult.event.kind, "stage_mark");
          assert.equal(markResult.event.label, "登录鉴权");
          assert.equal(markResult.syncedLogcat, true);
          assert.deepEqual(bookmarkCalls, ["登录鉴权"]);

          const markNoSyncResp = await fetch(`${baseUrl}/api/v8/mark`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ label: "进主城", syncLogcat: false }),
          });
          assert.equal(markNoSyncResp.status, 200);
          const markNoSync = (await markNoSyncResp.json()) as {
            ok: boolean;
            syncedLogcat: boolean;
          };
          assert.equal(markNoSync.ok, true);
          assert.equal(markNoSync.syncedLogcat, false);
          assert.deepEqual(bookmarkCalls, ["登录鉴权"]);
        } finally {
          controller.insertBookmark = origInsertBookmark;
          (controller as unknown as { activeSession: object | null }).activeSession = null;
        }

        // 9. GET /api/v8/download streams raw_events.jsonl when present
        writeFileSync(rawJsonlPath, '{"hostSeq":1,"kind":"lifecycle"}\n', "utf8");
        const dlResp = await fetch(`${baseUrl}/api/v8/download`);
        assert.equal(dlResp.status, 200);
        assert.match(dlResp.headers.get("content-disposition") ?? "", /attachment; filename="raw_events\.jsonl"/);
        const dlText = await dlResp.text();
        assert.equal(dlText, '{"hostSeq":1,"kind":"lifecycle"}\n');

        // 10. POST /api/v8/clear clears UI buffer only (never removes disk file)
        const clearResp = await fetch(`${baseUrl}/api/v8/clear`, { method: "POST" });
        assert.equal(clearResp.status, 200);
        const afterClearResp = await fetch(`${baseUrl}/api/v8/state`);
        const afterClear = (await afterClearResp.json()) as { events: V8EventSummary[] };
        assert.equal(afterClear.events.length, 0);
        assert.equal(existsSync(rawJsonlPath), true);

        // 11. POST /api/v8/stop stops V8 capture cleanly
        const stopResp = await fetch(`${baseUrl}/api/v8/stop`, { method: "POST" });
        assert.equal(stopResp.status, 200);
        const stopped = (await stopResp.json()) as { ok: boolean; state: V8CaptureSnapshot };
        assert.equal(stopped.ok, true);
        assert.equal(stopped.state.status, "idle");
        assert.equal(firstSession.stopCalls, 1);

        // 12. Starting a second capture session (with events already in buffer, no manual clear)
        // resets hostSeq dedup so new hostSeq=1 events are accepted and v8_clear is emitted
        let v8ClearCount = 0;
        const offClear = controller.onEvent("v8_clear", () => {
          v8ClearCount += 1;
        });
        try {
          await controller.startV8Capture({ remotePort: 5959 });
          const secondSession = createdSessions[1];
          assert.ok(secondSession);
          assert.equal(v8ClearCount, 1);
          assert.equal(controller.getV8Events().length, 1);
          assert.equal(controller.getV8Events()[0].hostSeq, 1);
          await controller.insertV8Mark("二轮书签", false);
          assert.equal(controller.getV8Events().length, 2);

          // Third session started WITHOUT any manual clear in between
          await controller.startV8Capture({ remotePort: 5959 });
          const thirdSession = createdSessions[2];
          assert.ok(thirdSession);
          assert.equal(secondSession.stopCalls, 1);
          assert.equal(v8ClearCount, 2);
          const thirdEvents = controller.getV8Events();
          assert.equal(thirdEvents.length, 1);
          assert.equal(thirdEvents[0].hostSeq, 1);
          assert.equal(thirdEvents[0].title, "session_start");

          // 13. controller.stop() also stops any active V8 capture
          await controller.stop();
          assert.equal(thirdSession.stopCalls, 1);
        } finally {
          offClear();
        }
      } finally {
        await webServer.stop();
        await controller.stop();
      }
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
