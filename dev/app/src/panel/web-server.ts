/**
 * @file 零依赖 HTTP + SSE Web 控制台服务端
 * @description
 * 基于 Node 内置 `node:http` 提供静态前端资源、状态快照、SSE 实时日志流与全部 REST 控制接口；
 * 所有 `POST /api/*` 强制执行同源 `Origin` 校验，防止跨站网页调用本机 ADB 端口。
 */

import { createReadStream, existsSync, statSync } from "node:fs";
import http, { type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import type {
  ConsoleCommandMode,
  DeviceControlAction,
  PackageAction,
} from "./adb-toolbox.ts";
import { DEFAULT_PANEL_PORT } from "../config.ts";
import {
  DEFAULT_HTTP_MAX_BODY,
  DEFAULT_HTTP_WHITELIST,
  DEFAULT_REMOTE_PORT,
  type V8ConnectMode,
  type WsFramingMode,
} from "../v8-capture/types.ts";
import { getPanelCss, getPanelHtml, getPanelJs } from "./assets.ts";
import type { PanelController } from "./panel-controller.ts";

const MAX_JSON_BODY_BYTES = 1 * 1024 * 1024;
const MAX_APK_BODY_BYTES = 300 * 1024 * 1024;
const SSE_HEARTBEAT_MS = 15_000;

const FAVICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
  <rect width="32" height="32" rx="7" fill="#131922"/>
  <rect x="1" y="1" width="30" height="30" rx="6" fill="none" stroke="#1ca9c2" stroke-opacity="0.55" stroke-width="1.5"/>
  <text x="16" y="21" text-anchor="middle" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="14" font-weight="700" fill="#2cc2dc">LC</text>
</svg>`;

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "::1"]);

function normalizeHostName(hostname: string): string {
  const lower = hostname.toLowerCase();
  if (lower.startsWith("[") && lower.endsWith("]")) {
    return lower.slice(1, -1);
  }
  return lower;
}

function effectivePort(url: URL): string {
  if (url.port) {
    return url.port;
  }
  return url.protocol === "https:" ? "443" : "80";
}

/**
 * 校验同源 `Origin` 请求头（防止跨站 POST 操控本机 ADB）。
 * 允许完全同源，或在端口一致时将本机回环地址（localhost / 127.0.0.1 / ::1）视为等价。
 */
function isAllowedOrigin(req: IncomingMessage): boolean {
  const origin = req.headers.origin;
  if (!origin) {
    return true;
  }
  const reqHost = req.headers.host;
  if (!reqHost) {
    return false;
  }
  try {
    const parsedOrigin = new URL(origin);
    if (parsedOrigin.protocol !== "http:" && parsedOrigin.protocol !== "https:") {
      return false;
    }
    const parsedReqHost = new URL(`${parsedOrigin.protocol}//${reqHost}`);
    const originHost = normalizeHostName(parsedOrigin.hostname);
    const requestHost = normalizeHostName(parsedReqHost.hostname);
    if (effectivePort(parsedOrigin) !== effectivePort(parsedReqHost)) {
      return false;
    }
    if (originHost === requestHost) {
      return true;
    }
    return LOOPBACK_HOSTS.has(originHost) && LOOPBACK_HOSTS.has(requestHost);
  } catch {
    return false;
  }
}

/**
 * 发送 JSON 响应。
 */
function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Content-Length": Buffer.byteLength(body),
  });
  res.end(body);
}

/**
 * 读取完整请求体 Buffer（带大小上限保护）。
 */
function readBodyBuffer(req: IncomingMessage, maxBytes: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;

    req.on("data", (chunk: Buffer) => {
      total += chunk.length;
      if (total > maxBytes) {
        req.destroy();
        reject(new Error(`请求体超过允许上限（${Math.floor(maxBytes / (1024 * 1024))}MB）。`));
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

/**
 * 解析 JSON 请求体。
 */
async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const buffer = await readBodyBuffer(req, MAX_JSON_BODY_BYTES);
  if (buffer.length === 0) {
    return {};
  }
  const parsed: unknown = JSON.parse(buffer.toString("utf8"));
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Error("请求体必须是 JSON 对象。");
  }
  return parsed as Record<string, unknown>;
}

/**
 * Logcatapult Web 面板服务端
 */
export class WebPanelServer {
  private readonly controller: PanelController;
  private readonly host: string;
  private readonly port: number;
  private readonly allowPortFallback: boolean;
  private server: http.Server | null = null;
  private sseClients = new Set<ServerResponse>();
  private unsubscribers: Array<() => void> = [];
  private heartbeatTimer: NodeJS.Timeout | null = null;

  constructor(options: {
    controller: PanelController;
    host: string;
    port: number;
    allowPortFallback?: boolean;
  }) {
    this.controller = options.controller;
    this.host = options.host;
    this.port = options.port;
    this.allowPortFallback = options.allowPortFallback ?? false;
  }

  /**
   * 构造监听端口候选列表：
   * - 未启用回退或指定随机端口 `0` 时仅尝试目标端口；
   * - 若旧配置仍使用 `8080` 且被占用，自动跳转至新默认段 `15037 ~ 15056`；
   * - 其余端口被占用时依次顺延尝试后续 20 个端口。
   */
  private buildCandidatePorts(): number[] {
    if (!this.allowPortFallback || this.port === 0) {
      return [this.port];
    }
    const candidates: number[] = [this.port];
    const startFallback = this.port === 8080 ? DEFAULT_PANEL_PORT : this.port + 1;
    const endFallback = Math.min(65535, startFallback + 19);
    for (let p = startFallback; p <= endFallback; p++) {
      if (!candidates.includes(p)) {
        candidates.push(p);
      }
    }
    return candidates;
  }

  /**
   * 实际监听地址（随机端口 `0` 或自动回退时可获取真实端口号）。
   */
  get listeningPort(): number {
    const addr = this.server?.address() as AddressInfo | null;
    return addr?.port ?? this.port;
  }

  get url(): string {
    const displayHost = this.host === "0.0.0.0" ? "127.0.0.1" : this.host;
    return `http://${displayHost}:${this.listeningPort}`;
  }

  /**
   * 启动 HTTP + SSE 服务。
   */
  async start(): Promise<string> {
    if (this.server) {
      return this.url;
    }

    const server = http.createServer((req, res) => {
      void this.handleRequest(req, res).catch((error: unknown) => {
        if (!res.headersSent) {
          const message = error instanceof Error ? error.message : String(error);
          sendJson(res, 500, { error: message });
        } else {
          res.end();
        }
      });
    });

    this.unsubscribers.push(
      this.controller.onEvent("state", (snapshot) => {
        this.broadcastSse("state", snapshot);
      }),
      this.controller.onEvent("logs", (items) => {
        this.broadcastSse("logs", items);
      }),
      this.controller.onEvent("clear-logs", () => {
        this.broadcastSse("clear-logs", {});
      }),
      this.controller.onEvent("v8_state", (snapshot) => {
        this.broadcastSse("v8_state", snapshot);
      }),
      this.controller.onEvent("v8_events", (items) => {
        this.broadcastSse("v8_events", items);
      }),
      this.controller.onEvent("v8_clear", () => {
        this.broadcastSse("v8_clear", {});
      }),
    );

    this.heartbeatTimer = setInterval(() => {
      for (const client of this.sseClients) {
        try {
          client.write(": ping\n\n");
        } catch {
          this.sseClients.delete(client);
        }
      }
    }, SSE_HEARTBEAT_MS);
    this.heartbeatTimer.unref();

    const candidatePorts = this.buildCandidatePorts();
    let lastError: unknown;
    let bound = false;

    for (let i = 0; i < candidatePorts.length; i++) {
      const candidatePort = candidatePorts[i];
      try {
        await new Promise<void>((resolve, reject) => {
          server.once("error", reject);
          server.listen(candidatePort, this.host, () => {
            server.off("error", reject);
            resolve();
          });
        });
        bound = true;
        break;
      } catch (error) {
        lastError = error;
        const code = (error as NodeJS.ErrnoException | undefined)?.code;
        const hasNext = i < candidatePorts.length - 1;
        if ((code === "EADDRINUSE" || code === "EACCES") && hasNext) {
          const nextPort = candidatePorts[i + 1];
          console.warn(
            `[panel] 端口 ${candidatePort} 已被占用，正在自动切换至端口 ${nextPort}...`,
          );
          continue;
        }
        break;
      }
    }

    if (!bound) {
      if (this.heartbeatTimer) {
        clearInterval(this.heartbeatTimer);
        this.heartbeatTimer = null;
      }
      for (const unsub of this.unsubscribers) {
        unsub();
      }
      this.unsubscribers = [];
      throw lastError;
    }

    this.server = server;
    return this.url;
  }

  /**
   * 优雅停止 HTTP + SSE 服务。
   */
  async stop(): Promise<void> {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    for (const unsub of this.unsubscribers) {
      unsub();
    }
    this.unsubscribers = [];

    for (const client of this.sseClients) {
      try {
        client.end();
      } catch {
        // 忽略关闭错误
      }
    }
    this.sseClients.clear();

    if (!this.server) {
      return;
    }
    const active = this.server;
    this.server = null;
    await new Promise<void>((resolve) => {
      active.close(() => resolve());
    });
  }

  private broadcastSse(eventName: string, data: unknown): void {
    if (this.sseClients.size === 0) {
      return;
    }
    const frame = `event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const client of this.sseClients) {
      // 慢客户端背压保护：如果底层 Socket 缓冲过大则跳过实时日志/事件帧，绝不拖垮落盘
      if (
        (eventName === "logs" || eventName === "v8_events") &&
        client.writableLength > 512 * 1024
      ) {
        continue;
      }
      try {
        client.write(frame);
      } catch {
        this.sseClients.delete(client);
      }
    }
  }

  private async handleRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const reqUrl = new URL(req.url ?? "/", `http://${req.headers.host ?? "127.0.0.1"}`);
    const pathname = reqUrl.pathname;
    const method = (req.method ?? "GET").toUpperCase();

    // 静态前端资源路由
    if (method === "GET" && (pathname === "/" || pathname === "/index.html")) {
      const html = getPanelHtml();
      res.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "Content-Length": Buffer.byteLength(html),
      });
      res.end(html);
      return;
    }

    if (method === "GET" && pathname === "/assets/styles.css") {
      const css = getPanelCss();
      res.writeHead(200, {
        "Content-Type": "text/css; charset=utf-8",
        "Cache-Control": "no-store",
        "Content-Length": Buffer.byteLength(css),
      });
      res.end(css);
      return;
    }

    if (method === "GET" && pathname === "/assets/app.js") {
      const js = getPanelJs();
      res.writeHead(200, {
        "Content-Type": "application/javascript; charset=utf-8",
        "Cache-Control": "no-store",
        "Content-Length": Buffer.byteLength(js),
      });
      res.end(js);
      return;
    }

    if (method === "GET" && pathname === "/favicon.ico") {
      res.writeHead(200, {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Cache-Control": "public, max-age=86400",
        "Content-Length": Buffer.byteLength(FAVICON_SVG),
      });
      res.end(FAVICON_SVG);
      return;
    }

    // 所有 POST /api/* 校验同源 Origin
    if (pathname.startsWith("/api/") && method !== "GET" && !isAllowedOrigin(req)) {
      console.warn(
        `[panel] Origin 校验拒绝：method=${method} path=${pathname} origin=${req.headers.origin ?? "<none>"} host=${req.headers.host ?? "<none>"}`,
      );
      sendJson(res, 403, { error: "拒绝跨站请求（Origin 校验失败）。" });
      return;
    }

    // SSE 实时推送
    if (method === "GET" && pathname === "/api/events") {
      res.writeHead(200, {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      });
      res.flushHeaders();
      this.sseClients.add(res);

      // 首帧推送当前全局状态与最近日志缓冲
      res.write(`event: state\ndata: ${JSON.stringify(this.controller.getStateSnapshot())}\n\n`);
      const recent = this.controller.getRecentLogs();
      if (recent.length > 0) {
        res.write(`event: logs\ndata: ${JSON.stringify(recent)}\n\n`);
      }
      // 同步推送 V8 抓包状态与最近事件缓冲
      res.write(`event: v8_state\ndata: ${JSON.stringify(this.controller.getV8Snapshot())}\n\n`);
      const recentV8 = this.controller.getV8Events();
      if (recentV8.length > 0) {
        res.write(`event: v8_events\ndata: ${JSON.stringify(recentV8)}\n\n`);
      }

      req.on("close", () => {
        this.sseClients.delete(res);
      });
      return;
    }

    // 状态快照
    if (method === "GET" && pathname === "/api/state") {
      sendJson(res, 200, this.controller.getStateSnapshot());
      return;
    }

    // 设备管理接口
    if (method === "POST" && pathname === "/api/devices/refresh") {
      const devices = await this.controller.refreshDevices();
      sendJson(res, 200, { devices, state: this.controller.getStateSnapshot() });
      return;
    }

    if (method === "POST" && pathname === "/api/devices/select") {
      const body = await readJsonBody(req);
      const state = await this.controller.selectDevice(String(body.serial ?? ""));
      sendJson(res, 200, { state });
      return;
    }

    if (method === "POST" && pathname === "/api/devices/wireless") {
      const body = await readJsonBody(req);
      const action = String(body.action ?? "") as "connect" | "disconnect" | "pair";
      if (!["connect", "disconnect", "pair"].includes(action)) {
        sendJson(res, 400, { error: "无效的无线操作类型。" });
        return;
      }
      const result = await this.controller.performWirelessAction(
        action,
        String(body.address ?? ""),
        typeof body.code === "string" ? body.code : undefined,
      );
      sendJson(res, 200, result);
      return;
    }

    if (method === "GET" && pathname === "/api/devices/details") {
      const details = await this.controller.getSelectedDeviceDetails();
      sendJson(res, 200, details);
      return;
    }

    if (method === "GET" && pathname === "/api/devices/packages") {
      const all = reqUrl.searchParams.get("all") === "1";
      const packages = await this.controller.getSelectedDevicePackages(!all);
      sendJson(res, 200, { packages });
      return;
    }

    if (method === "POST" && pathname === "/api/devices/package-action") {
      const body = await readJsonBody(req);
      const action = String(body.action ?? "") as PackageAction;
      if (!["start", "force-stop", "clear", "app-info"].includes(action)) {
        sendJson(res, 400, { error: "无效的应用操作类型。" });
        return;
      }
      const result = await this.controller.performPackageAction(
        String(body.packageName ?? ""),
        action,
      );
      sendJson(res, 200, result);
      return;
    }

    if (method === "POST" && pathname === "/api/devices/control") {
      const body = await readJsonBody(req);
      const action = String(body.action ?? "") as DeviceControlAction;
      const result = await this.controller.performDeviceControl(
        action,
        typeof body.value === "string" ? body.value : undefined,
      );
      sendJson(res, 200, result);
      return;
    }

    if (method === "GET" && pathname === "/api/devices/screenshot") {
      const { png, savedPath } = await this.controller.takeScreenshot();
      res.writeHead(200, {
        "Content-Type": "image/png",
        "Cache-Control": "no-store",
        "Content-Length": png.length,
        "X-Saved-Path": encodeURIComponent(savedPath),
      });
      res.end(png);
      return;
    }

    if (method === "POST" && pathname === "/api/devices/install-apk") {
      const rawName = reqUrl.searchParams.get("filename") ?? "upload.apk";
      const apkBytes = await readBodyBuffer(req, MAX_APK_BODY_BYTES);
      const result = await this.controller.installApk(rawName, apkBytes);
      sendJson(res, 200, result);
      return;
    }

    // 采集控制接口
    if (method === "POST" && pathname === "/api/capture/start") {
      const body = await readJsonBody(req);
      const state = await this.controller.startCapture(
        typeof body.serial === "string" ? body.serial : undefined,
      );
      sendJson(res, 200, { state });
      return;
    }

    if (method === "POST" && pathname === "/api/capture/stop") {
      const state = await this.controller.stopCapture();
      sendJson(res, 200, { state });
      return;
    }

    if (method === "POST" && pathname === "/api/capture/filter") {
      const body = await readJsonBody(req);
      const restart = body.restart !== false;
      const state = await this.controller.updateFilter(body, restart);
      sendJson(res, 200, { state });
      return;
    }

    if (method === "POST" && pathname === "/api/capture/mark") {
      const body = await readJsonBody(req);
      const item = await this.controller.insertBookmark(
        typeof body.label === "string" ? body.label : "",
      );
      sendJson(res, 200, { item });
      return;
    }

    if (method === "POST" && pathname === "/api/capture/clear") {
      this.controller.clearLogsBuffer();
      sendJson(res, 200, { ok: true });
      return;
    }

    if (method === "GET" && pathname === "/api/capture/download") {
      const kind = reqUrl.searchParams.get("kind") === "crash" ? "crash" : "log";
      const targetPath =
        kind === "crash"
          ? this.controller.getLastCrashReportPath()
          : this.controller.getActiveLogFilePath();
      if (!targetPath || !existsSync(targetPath)) {
        sendJson(res, 404, { error: kind === "crash" ? "尚未生成崩溃报告。" : "当前暂无可下载的采集日志文件。" });
        return;
      }
      const stat = statSync(targetPath);
      const fileName = path.basename(targetPath);
      res.writeHead(200, {
        "Content-Type": "text/plain; charset=utf-8",
        "Content-Disposition": `attachment; filename="${fileName.replaceAll('"', "_")}"`,
        "Content-Length": stat.size,
      });
      createReadStream(targetPath).pipe(res);
      return;
    }

    // V8 协议抓包接口
    if (method === "GET" && pathname === "/api/v8/state") {
      sendJson(res, 200, {
        state: this.controller.getV8Snapshot(),
        events: this.controller.getV8Events(),
      });
      return;
    }

    if (method === "POST" && pathname === "/api/v8/start") {
      const body = await readJsonBody(req);
      const validFraming = new Set<WsFramingMode>(["auto", "hbb", "iii", "off"]);
      const validConnectModes = new Set<V8ConnectMode>(["auto", "direct-ws", "cdp-json"]);

      const rawSerial =
        body.serial !== undefined ? String(body.serial).trim() : undefined;
      const remotePort =
        body.remotePort !== undefined ? Number(body.remotePort) : DEFAULT_REMOTE_PORT;
      if (!Number.isInteger(remotePort) || remotePort < 1 || remotePort > 65535) {
        sendJson(res, 400, { error: "remotePort 必须是 1~65535 之间的整数。" });
        return;
      }

      const localPort = body.localPort !== undefined ? Number(body.localPort) : 0;
      if (!Number.isInteger(localPort) || localPort < 0 || localPort > 65535) {
        sendJson(res, 400, { error: "localPort 必须是 0~65535 之间的整数。" });
        return;
      }

      const httpMaxBody =
        body.httpMaxBody !== undefined ? Number(body.httpMaxBody) : DEFAULT_HTTP_MAX_BODY;
      if (!Number.isInteger(httpMaxBody) || httpMaxBody < 0) {
        sendJson(res, 400, { error: "httpMaxBody 必须是非负整数。" });
        return;
      }

      let wsFraming: WsFramingMode = "auto";
      if (body.wsFraming !== undefined) {
        const mode = String(body.wsFraming) as WsFramingMode;
        if (!validFraming.has(mode)) {
          sendJson(res, 400, { error: "无效的 wsFraming 模式（仅支持 auto / hbb / iii / off）。" });
          return;
        }
        wsFraming = mode;
      }

      let connectMode: V8ConnectMode = "auto";
      if (body.connectMode !== undefined) {
        const mode = String(body.connectMode) as V8ConnectMode;
        if (!validConnectModes.has(mode)) {
          sendJson(res, 400, {
            error: "无效的 connectMode 模式（仅支持 auto / direct-ws / cdp-json）。",
          });
          return;
        }
        connectMode = mode;
      }

      let httpWhitelist: string[] = [...DEFAULT_HTTP_WHITELIST];
      if (Array.isArray(body.httpWhitelist)) {
        httpWhitelist = body.httpWhitelist
          .map((item) => String(item).trim())
          .filter((item) => item.length > 0);
      } else if (typeof body.httpWhitelist === "string") {
        httpWhitelist = body.httpWhitelist
          .split(",")
          .map((item) => item.trim())
          .filter((item) => item.length > 0);
      }

      try {
        const state = await this.controller.startV8Capture({
          serial: rawSerial || undefined,
          remotePort,
          localPort,
          packageName:
            typeof body.packageName === "string" && body.packageName.trim()
              ? body.packageName.trim()
              : undefined,
          coldStart: Boolean(body.coldStart),
          wsFraming,
          connectMode,
          httpWhitelist,
          httpMaxBody,
        });
        sendJson(res, 200, { ok: true, state });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        sendJson(res, 400, { error: message });
      }
      return;
    }

    if (method === "POST" && pathname === "/api/v8/stop") {
      const state = await this.controller.stopV8Capture();
      sendJson(res, 200, { ok: true, state });
      return;
    }

    if (method === "POST" && pathname === "/api/v8/mark") {
      const body = await readJsonBody(req);
      const label = typeof body.label === "string" ? body.label.trim() : "";
      if (!label) {
        sendJson(res, 400, { error: "书签标签不能为空。" });
        return;
      }
      const syncLogcat = body.syncLogcat !== false;
      try {
        const { event, syncedLogcat } = await this.controller.insertV8Mark(
          label,
          syncLogcat,
        );
        sendJson(res, 200, { ok: true, event, syncedLogcat });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        sendJson(res, 409, { error: message });
      }
      return;
    }

    if (method === "POST" && pathname === "/api/v8/clear") {
      this.controller.clearV8Events();
      sendJson(res, 200, { ok: true });
      return;
    }

    if (method === "GET" && pathname === "/api/v8/download") {
      const targetPath = this.controller.getV8OutputFilePath();
      if (!targetPath || !existsSync(targetPath)) {
        sendJson(res, 404, { error: "当前暂无可下载的 raw_events.jsonl 文件。" });
        return;
      }
      const stat = statSync(targetPath);
      if (!stat.isFile()) {
        sendJson(res, 404, { error: "目标路径不是可下载文件。" });
        return;
      }
      const fileName = path.basename(targetPath).replaceAll('"', "_");
      res.writeHead(200, {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Content-Disposition": `attachment; filename="${fileName}"`,
        "Cache-Control": "no-store",
        "Content-Length": stat.size,
      });
      const stream = createReadStream(targetPath);
      stream.on("error", () => {
        if (!res.headersSent) {
          sendJson(res, 500, { error: "读取 raw_events.jsonl 失败。" });
        } else {
          res.destroy();
        }
      });
      stream.pipe(res);
      return;
    }

    // 获取崩溃日志接口
    if (method === "POST" && pathname === "/api/crash/fetch") {
      const body = await readJsonBody(req);
      const report = await this.controller.fetchCrashLogs(
        typeof body.packageName === "string" ? body.packageName : undefined,
      );
      sendJson(res, 200, report);
      return;
    }

    // 底部命令执行台接口
    if (method === "POST" && pathname === "/api/command/exec") {
      const body = await readJsonBody(req);
      const mode: ConsoleCommandMode = body.mode === "adb" ? "adb" : "shell";
      const command = typeof body.command === "string" ? body.command : "";
      const result = await this.controller.runCommand(mode, command);
      sendJson(res, 200, result);
      return;
    }

    if (method === "POST" && pathname === "/api/command/abort") {
      const aborted = this.controller.abortCommand();
      sendJson(res, 200, { aborted });
      return;
    }

    sendJson(res, 404, { error: `接口不存在：${method} ${pathname}` });
  }
}
