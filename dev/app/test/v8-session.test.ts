/**
 * @file V8CaptureSession 端到端单元测试
 * @description
 * 使用 Mock ADB forwarder 与本地 Mock V8 Inspector HTTP + WS 服务器，完整验证：
 * 1. 先行 `setupForward` -> 启动 CDP 轮询 -> 可选 `coldStartApp` 顺序；
 * 2. `raw_events.jsonl` 无损落盘（白名单含 `decrpytKey` 全量不截断、二进制 Base64 不篡改）；
 * 3. `hostSeq` 严格单调递增；
 * 4. `insertMark()` 写入 `stage_mark` 并对齐事件流；
 * 5. 只读 Sidecar `<HBB` 分帧提示与半包警告；
 * 6. UI/SSE `V8EventSummary.preview` 严格 <= 4096 字符且不含超大 Base64；
 * 7. `stop()` 顺序执行 `uninstall` -> `removeBinding` -> `removeForward` -> `uninstall_done`/`session_end` -> `flush` + `close`。
 */

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import http from "node:http";
import type { Socket } from "node:net";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import {
  AdbForwardManager,
  buildAdbBaseArgs,
  parseForwardedPort,
  validatePackageName,
  type V8AdbForwarder,
} from "../src/v8-capture/adb-forward.ts";
import type { AdbServerManager } from "../src/adb/server-manager.ts";
import { MAX_SUMMARY_PREVIEW_CHARS, V8CaptureSession } from "../src/v8-capture/session.ts";
import type { RawCaptureEvent, V8EventSummary } from "../src/v8-capture/types.ts";

function encodeWsTextFrame(text: string): Buffer {
  const payload = Buffer.from(text, "utf8");
  const len = payload.length;
  if (len < 126) {
    return Buffer.concat([Buffer.from([0x81, len]), payload]);
  }
  if (len < 65536) {
    const header = Buffer.alloc(4);
    header[0] = 0x81;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
    return Buffer.concat([header, payload]);
  }
  const header = Buffer.alloc(10);
  header[0] = 0x81;
  header[1] = 127;
  header.writeBigUInt64BE(BigInt(len), 2);
  return Buffer.concat([header, payload]);
}

function encodeWsCloseFrame(code = 1000): Buffer {
  const buf = Buffer.alloc(4);
  buf[0] = 0x88;
  buf[1] = 2;
  buf.writeUInt16BE(code, 2);
  return buf;
}

class MiniWsParser {
  private buffer: Buffer = Buffer.alloc(0);

  push(chunk: Buffer): Array<{ opcode: number; payload: Buffer }> {
    this.buffer = Buffer.concat([this.buffer, chunk]);
    const frames: Array<{ opcode: number; payload: Buffer }> = [];
    while (this.buffer.length >= 2) {
      const opcode = this.buffer[0] & 0x0f;
      const masked = (this.buffer[1] & 0x80) !== 0;
      let len = this.buffer[1] & 0x7f;
      let offset = 2;
      if (len === 126) {
        if (this.buffer.length < 4) break;
        len = this.buffer.readUInt16BE(2);
        offset = 4;
      } else if (len === 127) {
        if (this.buffer.length < 10) break;
        len = Number(this.buffer.readBigUInt64BE(2));
        offset = 10;
      }
      const maskOffset = offset;
      if (masked) offset += 4;
      if (this.buffer.length < offset + len) break;
      const data = Buffer.from(this.buffer.subarray(offset, offset + len));
      if (masked) {
        const mask = this.buffer.subarray(maskOffset, maskOffset + 4);
        for (let i = 0; i < data.length; i++) data[i] ^= mask[i % 4];
      }
      this.buffer = this.buffer.subarray(offset + len);
      frames.push({ opcode, payload: data });
    }
    return frames;
  }
}

async function startSessionMockInspector(): Promise<{
  port: number;
  bindingName: () => string | null;
  sendBinding: (payload: Record<string, unknown>) => void;
  events: string[];
  close: () => Promise<void>;
}> {
  let activeSocket: Socket | null = null;
  let capturedBindingName: string | null = null;
  const events: string[] = [];

  const server = http.createServer((req, res) => {
    if (req.url === "/json") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify([
          {
            id: "session-v8",
            type: "node",
            webSocketDebuggerUrl: `ws://10.0.0.2:5959/session-v8`,
          },
        ]),
      );
      return;
    }
    res.writeHead(404);
    res.end();
  });

  server.on("upgrade", (req, socket: Socket) => {
    const key = req.headers["sec-websocket-key"];
    if (typeof key !== "string") {
      socket.destroy();
      return;
    }
    const accept = createHash("sha1")
      .update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`)
      .digest("base64");
    socket.write(
      [
        "HTTP/1.1 101 Switching Protocols",
        "Upgrade: websocket",
        "Connection: Upgrade",
        `Sec-WebSocket-Accept: ${accept}`,
        "",
        "",
      ].join("\r\n"),
    );
    activeSocket = socket;
    const parser = new MiniWsParser();
    socket.on("data", (chunk: Buffer) => {
      for (const frame of parser.push(chunk)) {
        if (frame.opcode === 0x08) {
          events.push("ws_close");
          try {
            socket.write(encodeWsCloseFrame(1000));
            socket.end();
          } catch {
            // ignore
          }
          return;
        }
        if (frame.opcode === 0x01) {
          const msg = JSON.parse(frame.payload.toString("utf8")) as {
            id: number;
            method: string;
            params?: Record<string, unknown>;
          };
          if (msg.method === "Runtime.addBinding") {
            capturedBindingName = String(msg.params?.name ?? "");
            events.push("addBinding");
          } else if (msg.method === "Runtime.removeBinding") {
            events.push("removeBinding");
          } else if (msg.method === "Runtime.evaluate") {
            const expr = String(msg.params?.expression ?? "");
            if (expr.includes("existing.uninstall")) {
              events.push("uninstall");
            } else {
              events.push("install");
            }
          }
          if (!socket.destroyed) {
            socket.write(encodeWsTextFrame(JSON.stringify({ id: msg.id, result: {} })));
          }
        }
      }
    });
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  const addr = server.address();
  assert(addr && typeof addr !== "string");

  return {
    port: addr.port,
    bindingName: () => capturedBindingName,
    events,
    sendBinding: (payload) => {
      assert(activeSocket && capturedBindingName);
      activeSocket.write(
        encodeWsTextFrame(
          JSON.stringify({
            method: "Runtime.bindingCalled",
            params: {
              name: capturedBindingName,
              payload: JSON.stringify(payload),
              executionContextId: 1,
            },
          }),
        ),
      );
    },
    close: async () => {
      activeSocket?.destroy();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}

async function waitFor(fn: () => boolean, timeoutMs = 4000, label = "condition"): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (fn()) return;
    await new Promise((r) => setTimeout(r, 15));
  }
  throw new Error(`Timed out waiting for ${label}`);
}

/** 构造一条 `<HBB` 格式帧（4 字节 LE 头 + payload）。 */
function makeHbbFrame(body: Buffer, f1 = 1, f2 = 2): Buffer {
  const header = Buffer.alloc(4);
  header.writeUInt16LE(body.length, 0);
  header.writeUInt8(f1, 2);
  header.writeUInt8(f2, 3);
  return Buffer.concat([header, body]);
}

describe("V8CaptureSession end-to-end", () => {
  it("验证无损 raw_events.jsonl、白名单全量、单调 hostSeq、insertMark、sidecar 半包提示、preview <= 4096 与有序清理", async () => {
    const tmpDir = mkdtempSync(path.join(os.tmpdir(), "logcatapult-v8-session-"));
    const mock = await startSessionMockInspector();
    const opsOrder: string[] = [];

    const mockForwarder: V8AdbForwarder = {
      setupForward: async (_serial, remotePort) => {
        opsOrder.push(`forward:${remotePort}->${mock.port}`);
        return { localPort: mock.port, remotePort };
      },
      removeForward: async (_serial, localPort) => {
        opsOrder.push(`removeForward:${localPort}`);
      },
      coldStartApp: async (_serial, pkg) => {
        opsOrder.push(`coldStart:${pkg}`);
      },
    };

    const session = new V8CaptureSession(
      {
        serial: "MOCK_DEV_01",
        remotePort: 5959,
        localPort: 0,
        packageName: "com.example.game",
        coldStart: true,
        outDir: tmpDir,
        pollIntervalMs: 25,
        wsFraming: "hbb",
      },
      { forwarder: mockForwarder },
    );

    const emitted: V8EventSummary[] = [];
    session.on("event", (summary: V8EventSummary) => {
      emitted.push(summary);
    });

    try {
      await session.start();
      await waitFor(
        () => session.getSnapshot().status === "capturing",
        4000,
        "session capturing",
      );

      // 验证先行 forward 再 coldStart
      assert.equal(opsOrder[0], `forward:5959->${mock.port}`);
      assert.equal(opsOrder[1], "coldStart:com.example.game");

      // 1. 白名单全量 HTTP 请求/响应（含拼写 decrpytKey，body > 4096 字符且无损落盘）
      const hugeWhitelistBody = JSON.stringify({ key: "A".repeat(8000) });
      mock.sendBinding({
        kind: "xhr_req",
        seq: 0,
        ts: Date.now(),
        reqId: "xhr_1",
        method: "POST",
        url: "https://game.example.com/api/decrpytKey?ver=1",
        whitelisted: true,
        headers: { "content-type": "application/json" },
        body: "{}",
        bodyEncoding: "text",
        byteLength: 2,
        truncated: false,
      });
      mock.sendBinding({
        kind: "xhr_res",
        seq: 1,
        ts: Date.now(),
        reqId: "xhr_1",
        url: "https://game.example.com/api/decrpytKey?ver=1",
        whitelisted: true,
        status: 200,
        statusText: "OK",
        responseType: "text",
        headers: { "content-type": "application/json", "x-custom": "full" },
        body: hugeWhitelistBody,
        bodyEncoding: "text",
        byteLength: Buffer.byteLength(hugeWhitelistBody),
        truncated: false,
        durationMs: 12,
      });

      // 2. 完整 + 半包合并的 <HBB 二进制 WS 帧
      const fullFrame = makeHbbFrame(Buffer.from("hello-world"), 7, 9);
      const splitFrame = makeHbbFrame(Buffer.from("0123456789"), 3, 4);
      const firstChunk = Buffer.concat([fullFrame, splitFrame.subarray(0, 6)]);
      const secondChunk = splitFrame.subarray(6);
      const firstB64 = firstChunk.toString("base64");
      const secondB64 = secondChunk.toString("base64");

      mock.sendBinding({
        kind: "ws_open",
        seq: 2,
        ts: Date.now(),
        connId: "ws_1",
        url: "wss://game.example.com/ws",
      });
      mock.sendBinding({
        kind: "ws_frame",
        seq: 3,
        ts: Date.now(),
        connId: "ws_1",
        dir: "recv",
        dataType: "binary",
        payload: firstB64,
        byteLength: firstChunk.length,
      });
      mock.sendBinding({
        kind: "ws_frame",
        seq: 4,
        ts: Date.now(),
        connId: "ws_1",
        dir: "recv",
        dataType: "binary",
        payload: secondB64,
        byteLength: secondChunk.length,
      });

      // 3. 超大二进制帧（独立连接 ws_2，验证 UI preview 绝不下发多 MB Base64）
      const hugeBinary = Buffer.alloc(60_000, 0xab);
      mock.sendBinding({
        kind: "ws_frame",
        seq: 5,
        ts: Date.now(),
        connId: "ws_2",
        dir: "send",
        dataType: "binary",
        payload: hugeBinary.toString("base64"),
        byteLength: hugeBinary.length,
      });

      // 4. 插入书签
      const mark = await session.insertMark("登录鉴权", true);
      assert.equal(mark.kind, "stage_mark");
      assert.equal(mark.label, "登录鉴权");

      // 5. 关闭连接前再发 3 字节残留以触发 closeConn 残留警告
      const trailingResidue = Buffer.from([0x10, 0x00, 0x01]);
      mock.sendBinding({
        kind: "ws_frame",
        seq: 6,
        ts: Date.now(),
        connId: "ws_1",
        dir: "recv",
        dataType: "binary",
        payload: trailingResidue.toString("base64"),
        byteLength: trailingResidue.length,
      });
      mock.sendBinding({
        kind: "ws_close",
        seq: 7,
        ts: Date.now(),
        connId: "ws_1",
        code: 1000,
        reason: "done",
      });

      await waitFor(
        () => emitted.some((e) => e.kind === "ws_close"),
        4000,
        "ws_close processed",
      );

      // 验证快照统计与 UI preview 长度限制
      const snap = session.getSnapshot();
      assert.equal(snap.httpReqCount, 1);
      assert.equal(snap.httpResCount, 1);
      assert.equal(snap.wsOpenCount, 1);
      assert.equal(snap.wsFrameCount, 4);
      assert.equal(snap.wsActiveConns, 1);
      assert.equal(snap.whitelistHits.decrpytKey, 2);
      assert.ok(snap.halfPacketWarnings >= 2, `期望至少 2 次半包警告，实际 ${snap.halfPacketWarnings}`);

      for (const summary of emitted) {
        if (summary.preview !== undefined) {
          assert.ok(
            summary.preview.length <= MAX_SUMMARY_PREVIEW_CHARS,
            `preview 超出上限: ${summary.preview.length}`,
          );
        }
      }

      // 验证 xhr_res 摘要继承了匹配 xhr_req 的 method（供前端屏蔽 GET/POST）
      const resSummary = emitted.find((e) => e.kind === "xhr_res" && e.reqId === "xhr_1");
      assert.equal(resSummary?.method, "POST");

      // 验证只读 sidecar framing hints
      const firstWsSummary = emitted.find((e) => e.kind === "ws_frame" && e.seq === 3);
      assert.equal(firstWsSummary?.frameHint?.format, "hbb");
      assert.equal(firstWsSummary?.frameHint?.framesDecoded, 1);
      assert.equal(firstWsSummary?.frameHint?.pendingBytes, 6);
      assert.equal(firstWsSummary?.frameHint?.truncatedWarning, true);

      const secondWsSummary = emitted.find((e) => e.kind === "ws_frame" && e.seq === 4);
      assert.equal(secondWsSummary?.frameHint?.framesDecoded, 1);
      assert.equal(secondWsSummary?.frameHint?.pendingBytes, 0);
      assert.equal(secondWsSummary?.frameHint?.truncatedWarning, false);

      const closeSummary = emitted.find((e) => e.kind === "ws_close");
      assert.equal(closeSummary?.frameHint?.truncatedWarning, true);
      assert.equal(closeSummary?.frameHint?.pendingBytes, 3);

      // 停机并验证有序清理
      const outPath = snap.outFilePath!;
      await session.stop();

      assert.equal(session.getSnapshot().status, "idle");
      assert.equal(opsOrder[2], `removeForward:${mock.port}`);
      assert.ok(mock.events.indexOf("uninstall") >= 0);
      assert.ok(mock.events.indexOf("removeBinding") > mock.events.indexOf("uninstall"));
      assert.ok(mock.events.indexOf("ws_close") > mock.events.indexOf("removeBinding"));

      // 读取落盘 JSONL 验证无损存储与单调 hostSeq
      const rawLines = readFileSync(outPath, "utf8")
        .trim()
        .split("\n")
        .map((line) => JSON.parse(line) as RawCaptureEvent);

      assert.ok(rawLines.length >= 10);
      for (let i = 1; i < rawLines.length; i++) {
        assert.equal(rawLines[i].hostSeq, rawLines[i - 1].hostSeq + 1);
        assert.ok(rawLines[i].hostTs >= rawLines[i - 1].hostTs);
      }

      const savedWhitelist = rawLines.find(
        (e): e is Extract<RawCaptureEvent, { kind: "xhr_res" }> => e.kind === "xhr_res",
      );
      assert.equal(savedWhitelist?.body, hugeWhitelistBody);
      assert.equal(savedWhitelist?.truncated, false);
      assert.equal(savedWhitelist?.headers["x-custom"], "full");

      const savedFirstFrame = rawLines.find(
        (e): e is Extract<RawCaptureEvent, { kind: "ws_frame" }> =>
          e.kind === "ws_frame" && e.seq === 3,
      );
      assert.equal(savedFirstFrame?.payload, firstB64, "raw_events.jsonl 中的 Base64 不得被分帧器修改");

      const savedEvents = rawLines
        .filter((e): e is Extract<RawCaptureEvent, { kind: "lifecycle" }> => e.kind === "lifecycle")
        .map((e) => e.event);
      assert.ok(savedEvents.includes("session_start"));
      assert.ok(savedEvents.includes("uninstall_done"));
      assert.ok(savedEvents.includes("session_end"));
      assert.ok(
        savedEvents.indexOf("uninstall_done") < savedEvents.indexOf("session_end"),
      );
    } finally {
      await session.stop();
      await mock.close();
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

describe("adb-forward validation & array args", () => {
  it("严格校验包名并构建非回环 -H 参数", () => {
    assert.equal(validatePackageName("com.example.my_game"), "com.example.my_game");
    assert.throws(() => validatePackageName("com.example; rm -rf /"));
    assert.throws(() => validatePackageName("-evil.pkg"));
    assert.throws(() => validatePackageName("com.example && id"));
    assert.deepEqual(buildAdbBaseArgs("127.0.0.1", 5037, "DEV123"), ["-P", "5037", "-s", "DEV123"]);
    assert.deepEqual(buildAdbBaseArgs("192.168.1.5", 5038, "DEV123"), [
      "-H",
      "192.168.1.5",
      "-P",
      "5038",
      "-s",
      "DEV123",
    ]);
    assert.equal(parseForwardedPort("45678\n", 0), 45678);
    assert.equal(parseForwardedPort("", 15959), 15959);
    assert.throws(() => parseForwardedPort("", 0));
  });

  it("setupForward 与 removeForward 通过数组参数调用 adb 且解析动态端口", async () => {
    const calls: string[][] = [];
    const fakeServerManager = {
      adbHost: "192.168.2.9",
      adbPort: 5037,
      ensureServerRunning: async () => 41,
      ensureAdbBinary: async () => "/fake/adb",
    } as unknown as AdbServerManager;

    const mgr = new AdbForwardManager(fakeServerManager, {
      execFileFn: async (file, args) => {
        calls.push([file, ...args]);
        return { stdout: args[args.indexOf("forward") + 1] === "tcp:0" ? "51234\n" : "", stderr: "" };
      },
    });

    const fwd = await mgr.setupForward("SERIAL01", 5959, 0);
    assert.deepEqual(fwd, { localPort: 51234, remotePort: 5959 });
    await mgr.removeForward("SERIAL01", 51234);

    assert.deepEqual(calls, [
      ["/fake/adb", "-H", "192.168.2.9", "-P", "5037", "-s", "SERIAL01", "forward", "tcp:0", "tcp:5959"],
      ["/fake/adb", "-H", "192.168.2.9", "-P", "5037", "-s", "SERIAL01", "forward", "--remove", "tcp:51234"],
    ]);
  });
});
