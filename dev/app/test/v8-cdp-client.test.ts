/**
 * @file CdpClient 单元测试（零依赖本地 Mock HTTP + RFC6455 WebSocket V8 Inspector 服务器）
 * @description
 * 覆盖：
 * 1. 冷启动场景下 `/json` 延迟就绪高频轮询连接；
 * 2. `webSocketDebuggerUrl` 主机与端口自动重写为 `127.0.0.1:<localPort>`；
 * 3. `Runtime.executionContextCreated` 触发新上下文幂等重注入；
 * 4. WebSocket 异常断开后自动递增 `epoch` 并回退 `/json` 重连（模拟热更新 VM 重建）；
 * 5. `stop()` 严格按照 `Runtime.evaluate(uninstall)` -> `Runtime.removeBinding` -> WS 关闭 顺序退出。
 */

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import http from "node:http";
import type { Socket } from "node:net";
import { describe, it } from "node:test";
import vm from "node:vm";
import {
  CdpClient,
  pickInspectorTarget,
  rewriteInspectorWsUrl,
  type CdpBindingEvent,
  type CdpDisconnectEvent,
} from "../src/v8-capture/cdp-client.ts";

/**
 * 编码单条服务端 -> 客户端未掩码 RFC6455 文本帧。
 */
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

/**
 * 编码服务端 Close 帧（status 1000）。
 */
function encodeWsCloseFrame(code = 1000): Buffer {
  const buf = Buffer.alloc(4);
  buf[0] = 0x88;
  buf[1] = 2;
  buf.writeUInt16BE(code, 2);
  return buf;
}

/**
 * 最小 RFC6455 帧解码器（处理掩码客户端帧、分片缓冲、Close 与 Ping）。
 */
class MiniWsFrameParser {
  private buffer: Buffer = Buffer.alloc(0);

  push(chunk: Buffer): Array<{ opcode: number; payload: Buffer }> {
    this.buffer = Buffer.concat([this.buffer, chunk]);
    const frames: Array<{ opcode: number; payload: Buffer }> = [];

    while (this.buffer.length >= 2) {
      const b0 = this.buffer[0];
      const b1 = this.buffer[1];
      const opcode = b0 & 0x0f;
      const masked = (b1 & 0x80) !== 0;
      let payloadLen = b1 & 0x7f;
      let offset = 2;

      if (payloadLen === 126) {
        if (this.buffer.length < 4) break;
        payloadLen = this.buffer.readUInt16BE(2);
        offset = 4;
      } else if (payloadLen === 127) {
        if (this.buffer.length < 10) break;
        payloadLen = Number(this.buffer.readBigUInt64BE(2));
        offset = 10;
      }

      const maskOffset = offset;
      if (masked) {
        offset += 4;
      }
      if (this.buffer.length < offset + payloadLen) {
        break;
      }

      const data = Buffer.from(this.buffer.subarray(offset, offset + payloadLen));
      if (masked) {
        const mask = this.buffer.subarray(maskOffset, maskOffset + 4);
        for (let i = 0; i < data.length; i++) {
          data[i] ^= mask[i % 4];
        }
      }

      this.buffer = this.buffer.subarray(offset + payloadLen);
      frames.push({ opcode, payload: data });
    }

    return frames;
  }
}

interface RecordedCdpCall {
  connIndex: number;
  method: string;
  params: Record<string, unknown>;
}

interface MockInspectorHandle {
  port: number;
  calls: RecordedCdpCall[];
  timeline: string[];
  getJsonRequests: () => number;
  getConnectionsCount: () => number;
  sendEvent: (connIndex: number, method: string, params: Record<string, unknown>) => void;
  dropConnection: (connIndex: number) => void;
  close: () => Promise<void>;
}

/**
 * 启动本地零依赖 Mock V8 Inspector HTTP + WS 服务器。
 */
async function startMockInspector(options: {
  readyAfterJsonRequests?: number;
  useListFallback?: boolean;
  hangHttpJson?: boolean;
  advertisedHost?: string;
  advertisedPort?: number;
  onCall?: (
    call: RecordedCdpCall,
  ) => { result?: Record<string, unknown>; error?: { code: number; message: string } } | undefined;
} = {}): Promise<MockInspectorHandle> {
  const calls: RecordedCdpCall[] = [];
  const timeline: string[] = [];
  const sockets = new Map<number, Socket>();
  let jsonRequests = 0;
  let connCounter = 0;

  const server = http.createServer((req, res) => {
    const reqUrl = req.url ?? "";
    if (reqUrl === "/json" || reqUrl === "/json/list") {
      jsonRequests += 1;
      if (options.hangHttpJson) {
        // 模拟 LayaBox / LayaNative 等不实现 /json HTTP 接口、挂起无响应的直连 WS 调试服务
        return;
      }
      const required = options.readyAfterJsonRequests ?? 1;
      if (jsonRequests < required) {
        res.writeHead(503, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "not ready" }));
        return;
      }
      if (options.useListFallback && reqUrl === "/json") {
        res.writeHead(404);
        res.end("not found");
        return;
      }
      const advertisedHost = options.advertisedHost ?? "10.0.2.15";
      const advertisedPort = options.advertisedPort ?? 9999;
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify([
          {
            id: "mock-v8-target",
            type: "node",
            title: "MockCocosVM",
            webSocketDebuggerUrl: `ws://${advertisedHost}:${advertisedPort}/mock-v8-target`,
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

    const connIndex = connCounter++;
    sockets.set(connIndex, socket);
    timeline.push(`ws_open:${connIndex}`);

    const parser = new MiniWsFrameParser();
    socket.on("data", (chunk: Buffer) => {
      const frames = parser.push(chunk);
      for (const frame of frames) {
        if (frame.opcode === 0x08) {
          timeline.push(`ws_close:${connIndex}`);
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
          const call: RecordedCdpCall = {
            connIndex,
            method: msg.method,
            params: msg.params ?? {},
          };
          calls.push(call);
          const expr = typeof call.params.expression === "string" ? call.params.expression : "";
          if (msg.method === "Runtime.evaluate" && expr.includes("UNINSTALL_HOOK")) {
            timeline.push(`uninstall:${connIndex}`);
          } else if (msg.method === "Runtime.evaluate" && expr.includes("INSTALL_HOOK")) {
            const ctx = call.params.contextId ?? "default";
            timeline.push(`install:${connIndex}:${String(ctx)}`);
          } else {
            timeline.push(`${msg.method}:${connIndex}`);
          }

          const custom = options.onCall?.(call);
          const reply = custom?.error
            ? JSON.stringify({ id: msg.id, error: custom.error })
            : JSON.stringify({ id: msg.id, result: custom?.result ?? {} });
          if (!socket.destroyed) {
            socket.write(encodeWsTextFrame(reply));
          }
        }
      }
    });

    socket.on("close", () => {
      sockets.delete(connIndex);
    });
  });

  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve());
  });
  const addr = server.address();
  assert(addr && typeof addr !== "string");

  return {
    port: addr.port,
    calls,
    timeline,
    getJsonRequests: () => jsonRequests,
    getConnectionsCount: () => connCounter,
    sendEvent: (connIndex, method, params) => {
      const sock = sockets.get(connIndex);
      if (sock && !sock.destroyed) {
        sock.write(encodeWsTextFrame(JSON.stringify({ method, params })));
      }
    },
    dropConnection: (connIndex) => {
      const sock = sockets.get(connIndex);
      if (sock && !sock.destroyed) {
        sock.destroy();
      }
    },
    close: async () => {
      for (const sock of sockets.values()) {
        sock.destroy();
      }
      sockets.clear();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}

/**
 * 轮询等待条件满足（带超时保护）。
 */
async function waitFor(fn: () => boolean, timeoutMs = 4000, label = "condition"): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (fn()) {
      return;
    }
    await new Promise((r) => setTimeout(r, 15));
  }
  throw new Error(`Timed out waiting for ${label}`);
}

describe("cdp-client URL helpers", () => {
  it("将 webSocketDebuggerUrl 主机和端口重写为 127.0.0.1:<localPort>", () => {
    const rewritten = rewriteInspectorWsUrl("ws://192.168.1.99:5959/devtools/page/abc?x=1", 43210);
    assert.equal(rewritten, "ws://127.0.0.1:43210/devtools/page/abc?x=1");
  });

  it("优先挑选 type=node 的调试目标", () => {
    const picked = pickInspectorTarget([
      { id: "1", type: "other", webSocketDebuggerUrl: "ws://127.0.0.1:1/other" },
      { id: "2", type: "node", webSocketDebuggerUrl: "ws://127.0.0.1:1/node" },
    ]);
    assert.equal(picked?.id, "2");
  });
});

describe("CdpClient lifecycle & reconnect", () => {
  it("支持冷启动延迟 /json、/json/list 回退、端口重写、新上下文重注入与有序停机", async () => {
    const mock = await startMockInspector({
      readyAfterJsonRequests: 3,
      useListFallback: true,
      advertisedHost: "10.9.8.7",
      advertisedPort: 5959,
    });
    const bindings: CdpBindingEvent[] = [];

    const client = new CdpClient({
      localPort: mock.port,
      bindingName: "__testBind__",
      installScript: "/* INSTALL_HOOK */",
      uninstallScript: "/* UNINSTALL_HOOK */",
      pollIntervalMs: 25,
    });
    client.on("binding", (evt: CdpBindingEvent) => {
      bindings.push(evt);
    });

    try {
      await client.start();
      await waitFor(
        () => mock.timeline.includes("install:0:default"),
        4000,
        "initial hook install",
      );

      assert.ok(mock.getJsonRequests() >= 3, "应经历多次延迟轮询后再连接");
      assert.deepEqual(mock.timeline.slice(0, 4), [
        "ws_open:0",
        "Runtime.enable:0",
        "Runtime.addBinding:0",
        "install:0:default",
      ]);

      // 模拟新建执行上下文触发重注入
      mock.sendEvent(0, "Runtime.executionContextCreated", {
        context: { id: 42, name: "hot-update-ctx" },
      });
      await waitFor(
        () => mock.timeline.includes("install:0:42"),
        3000,
        "re-inject into contextId=42",
      );
      assert.deepEqual(client.getActiveContextIds(), [42]);

      // 模拟 bindingCalled 事件分发（仅匹配 bindingName）
      mock.sendEvent(0, "Runtime.bindingCalled", {
        name: "otherBinding",
        payload: "ignore-me",
        executionContextId: 42,
      });
      mock.sendEvent(0, "Runtime.bindingCalled", {
        name: "__testBind__",
        payload: JSON.stringify({ kind: "stage_mark", label: "hello" }),
        executionContextId: 42,
      });
      await waitFor(() => bindings.length === 1, 3000, "binding event");
      assert.equal(bindings[0].epoch, 1);
      assert.equal(bindings[0].contextId, 42);
      assert.equal(JSON.parse(bindings[0].payload).label, "hello");

      // 有序停机：uninstall -> removeBinding -> ws_close
      await client.stop();
      await waitFor(
        () => mock.timeline.includes("ws_close:0"),
        3000,
        "ws close during stop",
      );

      const uninstallDefaultIdx = mock.timeline.indexOf("uninstall:0");
      const removeBindingIdx = mock.timeline.indexOf("Runtime.removeBinding:0");
      const wsCloseIdx = mock.timeline.indexOf("ws_close:0");
      assert.ok(uninstallDefaultIdx >= 0, "stop() 必须发送 uninstall evaluate");
      assert.ok(removeBindingIdx > uninstallDefaultIdx, "removeBinding 必须在 uninstall 之后");
      assert.ok(wsCloseIdx > removeBindingIdx, "WS 关闭必须在 removeBinding 之后");
      assert.equal(client.getState(), "stopped");
    } finally {
      await client.stop();
      await mock.close();
    }
  });

  it("WS 意外断开后自动递增 epoch 并回退 /json 重连重注入", async () => {
    const mock = await startMockInspector({
      advertisedHost: "172.16.0.2",
      advertisedPort: 8888,
    });
    const disconnects: CdpDisconnectEvent[] = [];

    const client = new CdpClient({
      localPort: mock.port,
      bindingName: "__testBind__",
      installScript: "/* INSTALL_HOOK */",
      uninstallScript: "/* UNINSTALL_HOOK */",
      pollIntervalMs: 25,
    });
    client.on("disconnect", (evt: CdpDisconnectEvent) => {
      disconnects.push(evt);
    });

    try {
      await client.start();
      await waitFor(
        () => mock.timeline.includes("install:0:default"),
        4000,
        "first connection install",
      );
      assert.equal(client.getEpoch(), 1);

      // 模拟热更新重启 VM 导致 WS 强断
      mock.dropConnection(0);

      await waitFor(
        () => mock.timeline.includes("install:1:default"),
        4000,
        "second connection install after reconnect",
      );
      assert.equal(disconnects.length, 1);
      assert.equal(disconnects[0].epoch, 1);
      assert.equal(disconnects[0].nextEpoch, 2);
      assert.equal(client.getEpoch(), 2);
      assert.equal(mock.getConnectionsCount(), 2);
    } finally {
      await client.stop();
      await mock.close();
    }
  });

  it("当 /json 与 /json/list 挂起无响应时自动回退直连 ws://127.0.0.1:<localPort>/（兼容 LayaBox）", async () => {
    const mock = await startMockInspector({
      hangHttpJson: true,
    });
    const bindings: CdpBindingEvent[] = [];

    const client = new CdpClient({
      localPort: mock.port,
      bindingName: "__testBind__",
      installScript: "/* INSTALL_HOOK */",
      uninstallScript: "/* UNINSTALL_HOOK */",
      pollIntervalMs: 25,
      pollFetchTimeoutMs: 200,
    });
    client.on("binding", (evt: CdpBindingEvent) => {
      bindings.push(evt);
    });

    try {
      await client.start();
      await waitFor(
        () => mock.timeline.includes("install:0:default"),
        4000,
        "direct-ws initial hook install",
      );

      assert.deepEqual(mock.timeline.slice(0, 4), [
        "ws_open:0",
        "Runtime.enable:0",
        "Runtime.addBinding:0",
        "install:0:default",
      ]);

      mock.sendEvent(0, "Runtime.bindingCalled", {
        name: "__testBind__",
        payload: JSON.stringify({ kind: "stage_mark", label: "layabox-ok" }),
      });
      await waitFor(() => bindings.length === 1, 3000, "direct-ws binding event");
      assert.equal(JSON.parse(bindings[0].payload).label, "layabox-ok");

      // 断线后应记住 preferDirectWs 并快速直连重连
      const reqsBeforeDrop = mock.getJsonRequests();
      mock.dropConnection(0);
      await waitFor(
        () => mock.timeline.includes("install:1:default"),
        4000,
        "direct-ws fast reconnect",
      );
      assert.equal(client.getEpoch(), 2);
      assert.equal(mock.getJsonRequests(), reqsBeforeDrop, "direct-ws 重连应直接走 WS，不再阻塞等待 /json");

      await client.stop();
      await waitFor(
        () => mock.timeline.includes("ws_close:1"),
        3000,
        "direct-ws close during stop",
      );
      assert.equal(client.getState(), "stopped");
    } finally {
      await client.stop();
      await mock.close();
    }
  });

  it("当无默认执行上下文（LayaBox -32000）时自动注入并卸载显式 contextId", async () => {
    const mock = await startMockInspector({
      hangHttpJson: true,
      onCall: (call) => {
        if (call.method === "Runtime.enable") {
          setTimeout(() => {
            mock.sendEvent(call.connIndex, "Runtime.executionContextCreated", {
              context: { id: 1, origin: "", name: "layabox" },
            });
          }, 0);
          return { result: {} };
        }
        if (
          call.method === "Runtime.evaluate" &&
          typeof call.params.contextId !== "number"
        ) {
          return {
            error: {
              code: -32000,
              message: "Cannot find default execution context",
            },
          };
        }
        return undefined;
      },
    });
    const bindings: CdpBindingEvent[] = [];
    const lifecycles: string[] = [];

    const client = new CdpClient({
      localPort: mock.port,
      bindingName: "__testBind__",
      installScript: "/* INSTALL_HOOK */",
      uninstallScript: "/* UNINSTALL_HOOK */",
      pollIntervalMs: 25,
      pollFetchTimeoutMs: 200,
    });
    client.on("binding", (evt: CdpBindingEvent) => bindings.push(evt));
    client.on("lifecycle", (evt) => lifecycles.push(evt.event));

    try {
      await client.start();
      await waitFor(
        () => mock.timeline.includes("install:0:1"),
        4000,
        "explicit contextId=1 install",
      );
      await waitFor(
        () => client.getState() === "capturing",
        2000,
        "capturing state without default context",
      );
      assert.ok(lifecycles.includes("no_default_context"));

      mock.sendEvent(0, "Runtime.bindingCalled", {
        name: "__testBind__",
        payload: JSON.stringify({ kind: "stage_mark", label: "ctx1-ok" }),
        executionContextId: 1,
      });
      await waitFor(() => bindings.length === 1, 2000, "binding from ctx1");
      assert.equal(JSON.parse(bindings[0].payload).label, "ctx1-ok");

      await client.stop();
      await waitFor(
        () => mock.timeline.includes("ws_close:0"),
        3000,
        "ws close after uninstall",
      );

      const uninstallCtx1 = mock.calls.findIndex(
        (c) =>
          c.method === "Runtime.evaluate" &&
          c.params.contextId === 1 &&
          typeof c.params.expression === "string" &&
          c.params.expression.includes("UNINSTALL_HOOK"),
      );
      const removeBindingIdx = mock.calls.findIndex((c) => c.method === "Runtime.removeBinding");
      assert.ok(uninstallCtx1 >= 0, "stop() 必须按 contextId=1 发送 uninstall");
      assert.ok(removeBindingIdx > uninstallCtx1, "removeBinding 必须在 uninstall(contextId=1) 之后");
      assert.equal(client.getState(), "stopped");
    } finally {
      await client.stop();
      await mock.close();
    }
  });

  it("超长脚本自动分块 Runtime.evaluate，单帧不超过 8 KB 并可完整重建执行", async () => {
    const padding = "x".repeat(12_000);
    const largeScript = `globalThis.__chunkResult = "${padding}" + "\\nend";`;
    const evalExpressions: string[] = [];
    const maxRawFrameBytes = { value: 0 };

    const mock = await startMockInspector({
      onCall: (call) => {
        if (call.method === "Runtime.evaluate" && typeof call.params.expression === "string") {
          const serialized = JSON.stringify(call.params);
          maxRawFrameBytes.value = Math.max(
            maxRawFrameBytes.value,
            Buffer.byteLength(serialized, "utf8"),
          );
          evalExpressions.push(call.params.expression);
        }
        return undefined;
      },
    });

    const client = new CdpClient({
      localPort: mock.port,
      bindingName: "__testBind__",
      installScript: largeScript,
      uninstallScript: "/* UNINSTALL_HOOK */",
      pollIntervalMs: 25,
      maxEvalChunkChars: 3500,
    });

    try {
      await client.start();
      await waitFor(
        () => evalExpressions.some((expr) => expr.includes("(0,eval)")),
        4000,
        "chunked eval completion",
      );

      assert.ok(evalExpressions.length >= 5, "超长脚本应拆分为 init + 多片 + eval");
      assert.ok(
        maxRawFrameBytes.value < 8192,
        `单帧过大：${maxRawFrameBytes.value} bytes`,
      );

      const sandbox = vm.createContext({ globalThis: {} as Record<string, unknown> });
      for (const expr of evalExpressions) {
        vm.runInContext(expr, sandbox);
      }
      assert.equal(
        (sandbox.globalThis as Record<string, unknown>).__chunkResult,
        `${padding}\nend`,
      );
      const remainingSymbols = Object.getOwnPropertySymbols(sandbox.globalThis);
      assert.equal(remainingSymbols.length, 0, "执行后应清理临时 Symbol");
    } finally {
      await client.stop();
      await mock.close();
    }
  });

  it("connectMode=direct-ws 跳过 /json 直接建立 WS 连接", async () => {
    const mock = await startMockInspector({
      hangHttpJson: true,
    });
    const client = new CdpClient({
      localPort: mock.port,
      bindingName: "__testBind__",
      installScript: "/* INSTALL_HOOK */",
      uninstallScript: "/* UNINSTALL_HOOK */",
      pollIntervalMs: 25,
      connectMode: "direct-ws",
    });

    try {
      await client.start();
      await waitFor(
        () => mock.timeline.includes("install:0:default"),
        2000,
        "direct-ws explicit mode install",
      );
      assert.equal(mock.getJsonRequests(), 0, "direct-ws 模式不应请求 /json");
      await client.stop();
      assert.equal(client.getState(), "stopped");
    } finally {
      await client.stop();
      await mock.close();
    }
  });
});
