/**
 * @file V8 协议抓包会话编排器
 * @description
 * 串联以下完整生命周期：
 * 1. 先行建立 `adb forward` 端口转发（保证冷启动竞态不丢首包）；
 * 2. 打开 {@link V8EventWriter} 准备无损落盘 `raw_events.jsonl`；
 * 3. 启动 {@link CdpClient} 以 50ms 高频轮询 `/json` 并注入幂等 hook 脚本；
 * 4. 可选强杀并冷启动目标应用；
 * 5. 串行消费 `Runtime.bindingCalled` 原始事件：
 *    - 原始事件保持无损落盘（白名单全量不截断、二进制 Base64 不篡改）；
 *    - 仅在宿主机侧通过只读 {@link SidecarFramer} 计算 `<HBB`/`<iii` 帧解析提示与半包警告；
 *    - 向 UI/SSE 发布轻量化 {@link V8EventSummary}（`preview` <= 4096 字符，绝不发送超大 Base64）；
 * 6. 退出时严格按 `cdp.stop()` -> `adb forward --remove` -> 写入 `uninstall_done`/`session_end` -> `flush()` + `close()` 顺序清理。
 */

import { EventEmitter } from "node:events";
import path from "node:path";
import { AdbServerManager } from "../adb/server-manager.ts";
import { loadConfig, resolveRootDir } from "../config.ts";
import {
  AdbForwardManager,
  type V8AdbForwarder,
} from "./adb-forward.ts";
import {
  CdpClient,
  type CdpBindingEvent,
  type CdpDisconnectEvent,
  type CdpLifecycleEvent,
  type CdpStateEvent,
} from "./cdp-client.ts";
import { V8EventWriter, type RawCaptureEventInput } from "./event-writer.ts";
import { buildInstallHookScript, buildUninstallHookScript } from "./hook-script.ts";
import { SidecarFramer } from "./sidecar-framer.ts";
import {
  CDP_BINDING_NAME,
  DEFAULT_HTTP_MAX_BODY,
  DEFAULT_HTTP_WHITELIST,
  DEFAULT_POLL_INTERVAL_MS,
  DEFAULT_REMOTE_PORT,
  type RawCaptureEvent,
  type SidecarFrameHint,
  type V8CaptureOptions,
  type V8CaptureSnapshot,
  type V8CaptureStatus,
  type V8ConnectMode,
  type V8EventSummary,
  type WsFramingMode,
} from "./types.ts";

/** UI/SSE 预览文本最大字符数 */
export const MAX_SUMMARY_PREVIEW_CHARS = 4096;
/** 二进制 Base64 预览最大字符数（防止通过 SSE 下发超大 Base64） */
const MAX_BINARY_PREVIEW_BASE64_CHARS = 128;

/** 归一化后的会话配置 */
interface NormalizedV8CaptureOptions {
  serial: string;
  remotePort: number;
  localPort: number;
  packageName?: string;
  coldStart: boolean;
  outDir: string;
  pollIntervalMs: number;
  httpMaxBody: number;
  httpWhitelist: string[];
  wsFraming: WsFramingMode;
  connectMode: V8ConnectMode;
  maxFileSizeMB: number;
}

/** {@link V8CaptureSession} 可选依赖注入（便于单元测试与复用 `AdbServerManager`） */
export interface V8CaptureSessionDeps {
  forwarder?: V8AdbForwarder;
  serverManager?: AdbServerManager;
  fetchImpl?: typeof fetch;
  now?: () => Date;
  defaultOutBaseDir?: string;
  connectTimeoutMs?: number;
  rpcTimeoutMs?: number;
  uninstallTimeoutMs?: number;
}

/**
 * 清洗目录名中的非法字符。
 */
function sanitizePathToken(value: string): string {
  return value.replace(/[^a-zA-Z0-9._-]/g, "_");
}

/**
 * 格式化时间戳目录后缀 `YYYY-MM-DD_HH-mm-ss`。
 */
function formatDirTimestamp(date: Date): string {
  const y = String(date.getFullYear());
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  const ss = String(date.getSeconds()).padStart(2, "0");
  return `${y}-${m}-${d}_${hh}-${mm}-${ss}`;
}

/**
 * 截断 UI 预览文本，保证严格不超过 {@link MAX_SUMMARY_PREVIEW_CHARS}。
 */
export function truncatePreview(text: string | null | undefined): string | undefined {
  if (typeof text !== "string" || text.length === 0) {
    return undefined;
  }
  if (text.length <= MAX_SUMMARY_PREVIEW_CHARS) {
    return text;
  }
  return `${text.slice(0, MAX_SUMMARY_PREVIEW_CHARS - 3)}...`;
}

/**
 * 判断对象是否为普通键值记录。
 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * 将任意字符串数组归一化为非空字符串数组。
 */
function normalizeHeaders(raw: unknown): Record<string, string> {
  if (!isRecord(raw)) {
    return {};
  }
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) {
    out[k] = typeof v === "string" ? v : String(v ?? "");
  }
  return out;
}

/**
 * 生成轻量化二进制预览（严禁透传完整超大 Base64）。
 */
function buildBinaryPreview(label: string, byteLength: number, payload: string): string {
  const prefix = payload.slice(0, MAX_BINARY_PREVIEW_BASE64_CHARS);
  const ellipsis = payload.length > MAX_BINARY_PREVIEW_BASE64_CHARS ? "..." : "";
  return truncatePreview(`[${label} ${byteLength}B] ${prefix}${ellipsis}`) ?? `[${label} ${byteLength}B]`;
}

/**
 * V8 协议抓包会话管理器。
 *
 * 触发事件：
 * - `"state"` (`V8CaptureSnapshot`)
 * - `"event"` (`V8EventSummary`)
 */
export class V8CaptureSession extends EventEmitter {
  private readonly rawOptions: V8CaptureOptions;
  private readonly normalized: NormalizedV8CaptureOptions;
  private readonly deps: V8CaptureSessionDeps;

  private forwarder: V8AdbForwarder | null = null;
  private writer: V8EventWriter | null = null;
  private cdp: CdpClient | null = null;
  private framer: SidecarFramer;

  private status: V8CaptureStatus = "idle";
  private localPort: number | null = null;
  private forwardedLocalPort: number | null = null;
  private epoch = 1;
  private activeContexts = 0;
  private outFilePath: string | null = null;
  private totalEvents = 0;
  private httpReqCount = 0;
  private httpResCount = 0;
  private wsOpenCount = 0;
  private wsFrameCount = 0;
  private readonly activeWsConns = new Set<string>();
  private readonly xhrMethodByReqId = new Map<string, string>();
  private readonly whitelistHits: Record<string, number> = {};
  private halfPacketWarnings = 0;
  private lastError: string | null = null;

  private started = false;
  private stopped = false;
  private startPromise: Promise<void> | null = null;
  private stopPromise: Promise<void> | null = null;
  private writeChain: Promise<void> = Promise.resolve();

  constructor(options: V8CaptureOptions, deps: V8CaptureSessionDeps = {}) {
    super();
    this.rawOptions = { ...options };
    this.deps = deps;

    const now = deps.now ?? (() => new Date());
    const serial = options.serial.trim();
    const defaultBaseDir =
      deps.defaultOutBaseDir ?? path.join(resolveRootDir(), "logs", "v8-capture");
    const defaultOutDir = path.join(
      defaultBaseDir,
      `${formatDirTimestamp(now())}_${sanitizePathToken(serial || "unknown")}`,
    );

    const whitelist =
      options.httpWhitelist && options.httpWhitelist.length > 0
        ? options.httpWhitelist.map((s) => s.trim()).filter(Boolean)
        : [...DEFAULT_HTTP_WHITELIST];

    this.normalized = {
      serial,
      remotePort: options.remotePort ?? DEFAULT_REMOTE_PORT,
      localPort: options.localPort ?? 0,
      packageName: options.packageName?.trim() || undefined,
      coldStart: Boolean(options.coldStart),
      outDir: options.outDir ? path.resolve(options.outDir) : defaultOutDir,
      pollIntervalMs: options.pollIntervalMs ?? DEFAULT_POLL_INTERVAL_MS,
      httpMaxBody: options.httpMaxBody ?? DEFAULT_HTTP_MAX_BODY,
      httpWhitelist: whitelist,
      wsFraming: options.wsFraming ?? "auto",
      connectMode: options.connectMode ?? "auto",
      maxFileSizeMB: options.maxFileSizeMB ?? 0,
    };

    for (const key of this.normalized.httpWhitelist) {
      this.whitelistHits[key] = 0;
    }

    this.framer = new SidecarFramer(this.normalized.wsFraming);
  }

  /**
   * 获取当前会话状态快照（浅拷贝防止外部意外篡改内部状态）。
   */
  getSnapshot(): V8CaptureSnapshot {
    return {
      status: this.status,
      capturing: this.status === "capturing",
      serial: this.normalized.serial,
      remotePort: this.normalized.remotePort,
      localPort: this.localPort,
      epoch: this.epoch,
      activeContexts: this.activeContexts,
      outFilePath: this.outFilePath,
      totalEvents: this.totalEvents,
      httpReqCount: this.httpReqCount,
      httpResCount: this.httpResCount,
      wsOpenCount: this.wsOpenCount,
      wsFrameCount: this.wsFrameCount,
      wsActiveConns: this.activeWsConns.size,
      whitelistHits: { ...this.whitelistHits },
      halfPacketWarnings: this.halfPacketWarnings,
      lastError: this.lastError,
      options: {
        ...this.rawOptions,
        serial: this.normalized.serial,
        remotePort: this.normalized.remotePort,
        localPort: this.normalized.localPort,
        packageName: this.normalized.packageName,
        coldStart: this.normalized.coldStart,
        outDir: this.normalized.outDir,
        pollIntervalMs: this.normalized.pollIntervalMs,
        httpMaxBody: this.normalized.httpMaxBody,
        httpWhitelist: [...this.normalized.httpWhitelist],
        wsFraming: this.normalized.wsFraming,
        connectMode: this.normalized.connectMode,
        maxFileSizeMB: this.normalized.maxFileSizeMB,
      },
    };
  }

  /**
   * 启动 V8 抓包会话（幂等）：
   * 先行转发 -> 打开 JSONL 写入器 -> 启动 50ms CDP 轮询 -> 可选强杀冷启动目标应用。
   */
  async start(): Promise<void> {
    if (this.startPromise) {
      return this.startPromise;
    }
    if (this.stopped) {
      throw new Error("V8CaptureSession 已停止，请创建新会话实例重新启动。");
    }
    this.started = true;
    this.startPromise = this.performStart();
    return this.startPromise;
  }

  /**
   * 停止抓包并有序清理（幂等）：
   * `cdp.stop()` -> `adb forward --remove` -> 写 `uninstall_done` / `session_end` -> `flush()` + `close()`。
   */
  async stop(): Promise<void> {
    if (this.stopPromise) {
      return this.stopPromise;
    }
    this.stopPromise = this.performStop();
    return this.stopPromise;
  }

  /**
   * 向原始事件流与 UI 事件流插入阶段书签（保持严格 `hostSeq` 顺序）。
   */
  async insertMark(label: string, syncedLogcat = false): Promise<V8EventSummary> {
    if (!this.writer || this.stopped) {
      throw new Error("V8 抓包会话尚未启动或已停止，无法插入书签。");
    }
    const trimmed = label.trim() || "mark";
    const epoch = this.cdp?.getEpoch() ?? this.epoch;
    return this.enqueueWriteAndEmit({
      kind: "stage_mark",
      epoch,
      ts: Date.now(),
      label: trimmed,
      syncedLogcat,
    });
  }

  /**
   * 实际执行启动编排。
   */
  private async performStart(): Promise<void> {
    if (!this.normalized.serial) {
      this.setError("缺少目标设备序列号 serial。");
      throw new Error(this.lastError!);
    }

    try {
      this.forwarder = this.resolveForwarder();
      this.setStatus("forwarding");

      const fwd = await this.forwarder.setupForward(
        this.normalized.serial,
        this.normalized.remotePort,
        this.normalized.localPort,
      );
      this.localPort = fwd.localPort;
      this.forwardedLocalPort = fwd.localPort;
      this.emitState();

      this.writer = new V8EventWriter({
        outDir: this.normalized.outDir,
        serial: this.normalized.serial,
        maxFileSizeMB: this.normalized.maxFileSizeMB,
      });
      this.outFilePath = await this.writer.open();

      await this.enqueueWriteAndEmit({
        kind: "lifecycle",
        epoch: this.epoch,
        ts: Date.now(),
        event: "session_start",
        detail: JSON.stringify({
          serial: this.normalized.serial,
          remotePort: this.normalized.remotePort,
          localPort: fwd.localPort,
          wsFraming: this.normalized.wsFraming,
          coldStart: this.normalized.coldStart,
          packageName: this.normalized.packageName ?? null,
        }),
      });

      const installScript = buildInstallHookScript({
        bindingName: CDP_BINDING_NAME,
        httpMaxBody: this.normalized.httpMaxBody,
        httpWhitelist: this.normalized.httpWhitelist,
      });
      const uninstallScript = buildUninstallHookScript();

      this.cdp = new CdpClient({
        localPort: fwd.localPort,
        bindingName: CDP_BINDING_NAME,
        installScript,
        uninstallScript,
        pollIntervalMs: this.normalized.pollIntervalMs,
        connectMode: this.normalized.connectMode,
        fetchImpl: this.deps.fetchImpl,
        connectTimeoutMs: this.deps.connectTimeoutMs,
        rpcTimeoutMs: this.deps.rpcTimeoutMs,
        uninstallTimeoutMs: this.deps.uninstallTimeoutMs,
      });
      this.bindCdpEvents(this.cdp);

      this.setStatus("waiting_target");
      await this.cdp.start();

      if (this.normalized.coldStart && this.normalized.packageName && !this.stopped) {
        await this.enqueueWriteAndEmit({
          kind: "lifecycle",
          epoch: this.epoch,
          ts: Date.now(),
          event: "cold_start",
          detail: this.normalized.packageName,
        });
        await this.forwarder.coldStartApp(
          this.normalized.serial,
          this.normalized.packageName,
        );
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.lastError = message;
      await this.cleanupAfterStartFailure();
      this.setStatus("error");
      throw error;
    }
  }

  /**
   * 启动阶段失败时的回滚清理（避免遗留端口转发或未关闭文件句柄）。
   */
  private async cleanupAfterStartFailure(): Promise<void> {
    this.stopped = true;
    if (this.cdp) {
      try {
        await this.cdp.stop();
      } catch {
        // 忽略回滚异常
      }
      this.cdp = null;
    }
    if (this.forwarder && this.forwardedLocalPort !== null) {
      try {
        await this.forwarder.removeForward(this.normalized.serial, this.forwardedLocalPort);
      } catch {
        // 忽略回滚异常
      }
      this.forwardedLocalPort = null;
    }
    if (this.writer) {
      try {
        await this.writeChain;
        await this.writer.flush();
        await this.writer.close();
      } catch {
        // 忽略回滚异常
      }
      this.writer = null;
    }
  }

  /**
   * 实际执行有序停机清理。
   */
  private async performStop(): Promise<void> {
    if (!this.started) {
      this.stopped = true;
      this.setStatus("idle");
      return;
    }
    if (this.stopped && !this.cdp && !this.writer && this.forwardedLocalPort === null) {
      return;
    }

    this.stopped = true;
    this.setStatus("stopping");

    // 1. 停止 CDP 并卸载 hook、移除 binding、关闭 WebSocket
    let uninstallDetail = "ok";
    if (this.cdp) {
      try {
        await this.cdp.stop();
      } catch (error) {
        uninstallDetail = `error: ${error instanceof Error ? error.message : String(error)}`;
      }
      this.cdp = null;
    }

    // 2. 等待已收到的 binding 事件全部落盘，保证严格顺序
    await this.writeChain.catch(() => {});

    // 3. 清理残留 WS 连接的半包状态
    if (this.activeWsConns.size > 0) {
      for (const connId of [...this.activeWsConns]) {
        const residue = this.framer.closeConn(connId);
        if (residue.hadResidue) {
          this.halfPacketWarnings += residue.warnings.length;
        }
      }
      this.activeWsConns.clear();
    }
    this.framer.reset();

    // 4. 移除 adb forward
    let forwardDetail = "removed";
    if (this.forwarder && this.forwardedLocalPort !== null) {
      try {
        await this.forwarder.removeForward(this.normalized.serial, this.forwardedLocalPort);
      } catch (error) {
        forwardDetail = `remove_failed: ${error instanceof Error ? error.message : String(error)}`;
      }
      this.forwardedLocalPort = null;
    }

    // 5. 写入 uninstall_done 与 session_end，并保证 flush + close
    if (this.writer) {
      try {
        await this.enqueueWriteAndEmit({
          kind: "lifecycle",
          epoch: this.epoch,
          ts: Date.now(),
          event: "uninstall_done",
          detail: `${uninstallDetail}; forward=${forwardDetail}`,
        });
        await this.enqueueWriteAndEmit({
          kind: "lifecycle",
          epoch: this.epoch,
          ts: Date.now(),
          event: "session_end",
          detail: `totalEvents=${this.totalEvents}`,
        });
        await this.writeChain.catch(() => {});
        await this.writer.flush();
      } finally {
        await this.writer.close().catch(() => {});
        this.writer = null;
      }
    }

    this.activeContexts = 0;
    this.localPort = null;
    this.xhrMethodByReqId.clear();
    this.setStatus("idle");
  }

  /**
   * 解析 ADB 转发器实例（优先使用注入替身，其次复用注入的 `AdbServerManager`）。
   */
  private resolveForwarder(): V8AdbForwarder {
    if (this.deps.forwarder) {
      return this.deps.forwarder;
    }
    const serverManager =
      this.deps.serverManager ?? new AdbServerManager(loadConfig().adb);
    return new AdbForwardManager(serverManager);
  }

  /**
   * 绑定 CDP 客户端事件监听器。
   */
  private bindCdpEvents(client: CdpClient): void {
    client.on("state", (evt: CdpStateEvent) => {
      if (this.stopped) {
        return;
      }
      this.epoch = evt.epoch;
      this.activeContexts = evt.activeContexts;
      if (
        evt.state === "waiting_target" ||
        evt.state === "capturing" ||
        evt.state === "reconnecting" ||
        evt.state === "stopping"
      ) {
        this.status = evt.state;
      }
      this.emitState();
    });

    client.on("lifecycle", (evt: CdpLifecycleEvent) => {
      if (this.stopped || !this.writer) {
        return;
      }
      this.epoch = Math.max(this.epoch, evt.epoch);
      void this.enqueueWriteAndEmit({
        kind: "lifecycle",
        epoch: evt.epoch,
        contextId: evt.contextId,
        ts: Date.now(),
        event: evt.event,
        detail: evt.detail,
      }).catch(() => {});
    });

    client.on("disconnect", (evt: CdpDisconnectEvent) => {
      if (this.stopped) {
        return;
      }
      // VM 重建断线时结算旧连接残留半包警告并重置 sidecar 分帧器
      for (const connId of [...this.activeWsConns]) {
        const closeInfo = this.framer.closeConn(connId);
        if (closeInfo.hadResidue) {
          this.halfPacketWarnings += closeInfo.warnings.length;
        }
      }
      this.activeWsConns.clear();
      this.framer.reset();
      this.epoch = evt.nextEpoch;
      this.emitState();
    });

    client.on("binding", (evt: CdpBindingEvent) => {
      this.handleBindingEvent(evt);
    });

    client.on("error", (err: Error) => {
      this.lastError = err.message;
      if (!this.stopped && this.writer) {
        void this.enqueueWriteAndEmit({
          kind: "hook_error",
          epoch: this.epoch,
          ts: Date.now(),
          source: "cdp_client",
          message: err.message,
        }).catch(() => {});
      }
      this.emitState();
    });
  }

  /**
   * 处理 `Runtime.bindingCalled` 回传的原始 JSON payload。
   */
  private handleBindingEvent(evt: CdpBindingEvent): void {
    if (!this.writer) {
      return;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(evt.payload);
    } catch (error) {
      void this.enqueueWriteAndEmit({
        kind: "hook_error",
        epoch: evt.epoch,
        contextId: evt.contextId,
        ts: Date.now(),
        source: "host_binding_parse",
        message: error instanceof Error ? error.message : String(error),
      }).catch(() => {});
      return;
    }

    if (!isRecord(parsed) || typeof parsed.kind !== "string") {
      void this.enqueueWriteAndEmit({
        kind: "hook_error",
        epoch: evt.epoch,
        contextId: evt.contextId,
        ts: Date.now(),
        source: "host_binding_schema",
        message: "收到格式非法的 hook 原始事件载荷",
      }).catch(() => {});
      return;
    }

    const input = {
      ...parsed,
      epoch: evt.epoch,
      contextId:
        evt.contextId ??
        (typeof parsed.contextId === "number" ? parsed.contextId : undefined),
    } as RawCaptureEventInput;

    void this.enqueueWriteAndEmit(input).catch(() => {});
  }

  /**
   * 串行执行：统计/只读分帧提示 -> 无损写入 JSONL -> 发射 UI 安全摘要与最新状态。
   */
  private enqueueWriteAndEmit(eventInput: RawCaptureEventInput): Promise<V8EventSummary> {
    const task = this.writeChain.then(async () => {
      if (!this.writer) {
        throw new Error("V8EventWriter 不可用");
      }

      const frameHint = this.updateStatsAndComputeFrameHint(eventInput);
      const stamped = await this.writer.writeEvent(eventInput);
      this.totalEvents += 1;

      const summary = this.buildEventSummary(stamped, frameHint);
      this.emit("event", summary);
      this.emitState();
      return summary;
    });

    this.writeChain = task.then(
      () => undefined,
      () => undefined,
    );
    return task;
  }

  /**
   * 更新统计计数器并执行只读 Sidecar 分帧解析（绝不修改 `eventInput` 原始数据）。
   */
  private updateStatsAndComputeFrameHint(
    event: RawCaptureEventInput,
  ): SidecarFrameHint | undefined {
    switch (event.kind) {
      case "xhr_req": {
        this.httpReqCount += 1;
        this.trackWhitelistHits(event.url);
        return undefined;
      }
      case "xhr_res": {
        this.httpResCount += 1;
        this.trackWhitelistHits(event.url);
        return undefined;
      }
      case "ws_open": {
        this.wsOpenCount += 1;
        if (event.connId) {
          this.activeWsConns.add(event.connId);
        }
        return undefined;
      }
      case "ws_frame": {
        this.wsFrameCount += 1;
        if (event.connId) {
          this.activeWsConns.add(event.connId);
        }
        if (event.dataType === "binary" && typeof event.payload === "string") {
          const decoded = Buffer.from(event.payload, "base64");
          const hint = this.framer.ingest(event.connId, event.dir, decoded);
          if (hint.truncatedWarning) {
            this.halfPacketWarnings += 1;
          }
          return hint;
        }
        return undefined;
      }
      case "ws_close": {
        if (event.connId) {
          this.activeWsConns.delete(event.connId);
          const closeInfo = this.framer.closeConn(event.connId);
          if (closeInfo.hadResidue) {
            this.halfPacketWarnings += closeInfo.warnings.length;
            const totalPending = closeInfo.warnings.reduce(
              (acc, item) => acc + item.pendingBytes,
              0,
            );
            return {
              format:
                this.normalized.wsFraming === "hbb" || this.normalized.wsFraming === "iii"
                  ? this.normalized.wsFraming
                  : "raw",
              framesDecoded: 0,
              pendingBytes: totalPending,
              truncatedWarning: true,
            };
          }
        }
        return undefined;
      }
      case "hook_error": {
        this.lastError = event.message;
        return undefined;
      }
      default:
        return undefined;
    }
  }

  /**
   * 按大小写不敏感子串规则记录白名单关键字命中次数。
   */
  private trackWhitelistHits(url: string): void {
    if (typeof url !== "string" || !url) {
      return;
    }
    const lowerUrl = url.toLowerCase();
    for (const keyword of this.normalized.httpWhitelist) {
      if (keyword && lowerUrl.includes(keyword.toLowerCase())) {
        this.whitelistHits[keyword] = (this.whitelistHits[keyword] ?? 0) + 1;
      }
    }
  }

  /**
   * 构建适合通过 SSE/UI 实时推送的轻量化 {@link V8EventSummary}。
   */
  private buildEventSummary(
    event: RawCaptureEvent,
    frameHint?: SidecarFrameHint,
  ): V8EventSummary {
    const base: V8EventSummary = {
      hostSeq: event.hostSeq,
      hostTs: event.hostTs,
      epoch: event.epoch,
      seq: event.seq,
      kind: event.kind,
      title: event.kind,
      summary: "",
    };

    switch (event.kind) {
      case "lifecycle": {
        base.title = `lifecycle:${event.event}`;
        base.summary = event.detail ? `${event.event} — ${event.detail}` : event.event;
        base.preview = truncatePreview(event.detail);
        break;
      }
      case "xhr_req": {
        const upperMethod = (event.method || "GET").toUpperCase();
        if (this.xhrMethodByReqId.size >= 2000) {
          const oldestKey = this.xhrMethodByReqId.keys().next().value;
          if (oldestKey !== undefined) {
            this.xhrMethodByReqId.delete(oldestKey);
          }
        }
        this.xhrMethodByReqId.set(event.reqId, upperMethod);
        base.reqId = event.reqId;
        base.method = event.method;
        base.url = event.url;
        base.whitelisted = event.whitelisted;
        base.byteLength = event.byteLength;
        base.truncated = event.truncated;
        base.headers = normalizeHeaders(event.headers);
        base.title = `${event.method} ${event.url}`;
        base.summary = `${event.byteLength}B${event.whitelisted ? " [白名单全量]" : ""}${event.truncated ? " [已截断]" : ""}`;
        base.preview =
          event.bodyEncoding === "base64" && event.body
            ? buildBinaryPreview("base64", event.byteLength, event.body)
            : truncatePreview(event.body);
        break;
      }
      case "xhr_res": {
        const matchedMethod = this.xhrMethodByReqId.get(event.reqId);
        if (matchedMethod !== undefined) {
          base.method = matchedMethod;
          this.xhrMethodByReqId.delete(event.reqId);
        }
        base.reqId = event.reqId;
        base.url = event.url;
        base.status = event.status;
        base.whitelisted = event.whitelisted;
        base.byteLength = event.byteLength;
        base.truncated = event.truncated;
        base.headers = normalizeHeaders(event.headers);
        base.title = `${event.status} ${event.url}`;
        base.summary = `${event.status} ${event.statusText || ""} · ${event.byteLength}B · ${event.durationMs}ms${event.whitelisted ? " [白名单全量]" : ""}${event.truncated ? " [已截断]" : ""}`.trim();
        base.preview =
          event.bodyEncoding === "base64" && event.body
            ? buildBinaryPreview("base64", event.byteLength, event.body)
            : truncatePreview(event.body);
        break;
      }
      case "ws_open": {
        base.connId = event.connId;
        base.url = event.url;
        base.title = `WS OPEN ${event.connId}`;
        base.summary = event.url;
        break;
      }
      case "ws_frame": {
        base.connId = event.connId;
        base.dir = event.dir;
        base.byteLength = event.byteLength;
        base.frameHint = frameHint;
        const dirLabel = event.dir === "send" ? "SEND" : "RECV";
        base.title = `WS ${dirLabel} ${event.connId}`;
        const hintLabel = frameHint
          ? ` · ${frameHint.format}(${frameHint.framesDecoded}帧, 待拼${frameHint.pendingBytes}B${frameHint.truncatedWarning ? ", 半包警告" : ""})`
          : "";
        base.summary = `${event.dataType} · ${event.byteLength}B${hintLabel}`;
        base.preview =
          event.dataType === "binary"
            ? buildBinaryPreview("binary", event.byteLength, event.payload)
            : truncatePreview(event.payload);
        break;
      }
      case "ws_close": {
        base.connId = event.connId;
        base.frameHint = frameHint;
        base.title = `WS CLOSE ${event.connId}`;
        const residueText = frameHint?.truncatedWarning
          ? ` · 残留半包警告 ${frameHint.pendingBytes}B`
          : "";
        base.summary = `code=${event.code ?? "-"}${event.reason ? ` (${event.reason})` : ""}${residueText}`;
        base.preview = frameHint?.truncatedWarning
          ? `连接关闭时仍有 ${frameHint.pendingBytes} 字节未闭合残留`
          : undefined;
        break;
      }
      case "stage_mark": {
        base.label = event.label;
        base.title = `书签: ${event.label}`;
        base.summary = event.syncedLogcat ? `${event.label}（已同步 Logcat）` : event.label;
        break;
      }
      case "hook_error": {
        base.title = `ERROR (${event.source})`;
        base.summary = event.message;
        base.preview = truncatePreview(event.message);
        break;
      }
    }

    return base;
  }

  private setStatus(status: V8CaptureStatus): void {
    this.status = status;
    this.emitState();
  }

  private setError(message: string): void {
    this.lastError = message;
    this.status = "error";
    this.emitState();
  }

  private emitState(): void {
    this.emit("state", this.getSnapshot());
  }
}
