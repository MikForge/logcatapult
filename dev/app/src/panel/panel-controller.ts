/**
 * @file Web 控制台核心状态编排器
 * @description
 * 统一管理实时设备监听（`watchDevices`）、选中设备会话、Logcat 采集启停与动态过滤重配、
 * 书签打标、最近 3000 条日志环形缓存、非阻塞 80ms 批量 SSE 广播以及底部命令中断控制。
 */

import { EventEmitter } from "node:events";
import type { AdapterManager } from "../adapters/adapter-manager.ts";
import type { LogSessionContext } from "../adapters/types.ts";
import {
  toSerializableDevices,
  type DiscoveredDevice,
  type SerializableDiscoveredDevice,
} from "../adb/device-discovery.ts";
import type { AdbServerManager } from "../adb/server-manager.ts";
import type { AppConfig, LogLevel } from "../config.ts";
import { formatLogEntry, type LogEntry } from "../logcat/parser.ts";
import { PidTracker } from "../logcat/pid-tracker.ts";
import {
  LogcatStreamCollector,
  createResumeCursor,
  type LogcatResumeCursor,
} from "../logcat/stream-collector.ts";
import { RotatingFileWriter } from "../storage/rotating-file-writer.ts";
import { V8CaptureSession } from "../v8-capture/session.ts";
import {
  DEFAULT_HTTP_MAX_BODY,
  DEFAULT_HTTP_WHITELIST,
  DEFAULT_REMOTE_PORT,
  type V8CaptureOptions,
  type V8CaptureSnapshot,
  type V8ConnectMode,
  type V8EventSummary,
  type WsFramingMode,
} from "../v8-capture/types.ts";
import {
  captureScreenshot,
  executeConsoleCommand,
  getDeviceDetails,
  installApkBuffer,
  listPackages,
  runDeviceControl,
  runPackageAction,
  withDeviceSession,
  type ConsoleCommandMode,
  type ConsoleCommandResult,
  type DeviceControlAction,
  type DeviceDetailsInfo,
  type PackageAction,
} from "./adb-toolbox.ts";
import { fetchCrashReport, type CrashReportResult } from "./crash-fetcher.ts";

const VALID_LEVELS: readonly LogLevel[] = ["V", "D", "I", "W", "E", "F"];
const MAX_RING_BUFFER_ENTRIES = 3000;
const MAX_V8_RING_BUFFER_ENTRIES = 2000;
const LOG_FLUSH_BATCH_MS = 80;
const VALID_WS_FRAMING: readonly WsFramingMode[] = ["auto", "hbb", "iii", "off"];
const VALID_CONNECT_MODES: readonly V8ConnectMode[] = ["auto", "direct-ws", "cdp-json"];

/** 可注入的 V8 抓包会话接口（便于单元测试） */
export interface V8CaptureSessionLike {
  on(event: "state", listener: (snapshot: V8CaptureSnapshot) => void): unknown;
  on(event: "event", listener: (event: V8EventSummary) => void): unknown;
  off(event: "state", listener: (snapshot: V8CaptureSnapshot) => void): unknown;
  off(event: "event", listener: (event: V8EventSummary) => void): unknown;
  start(): Promise<void>;
  stop(): Promise<void>;
  insertMark(label: string, syncedLogcat?: boolean): Promise<V8EventSummary>;
  getSnapshot(): V8CaptureSnapshot;
}

export type V8CaptureSessionFactory = (
  options: V8CaptureOptions,
) => V8CaptureSessionLike;

/**
 * 构造默认待机态 V8 抓包快照。
 */
function createDefaultV8Snapshot(serial = "", outputDir = ""): V8CaptureSnapshot {
  return {
    status: "idle",
    capturing: false,
    serial,
    remotePort: DEFAULT_REMOTE_PORT,
    localPort: null,
    epoch: 0,
    activeContexts: 0,
    outFilePath: null,
    totalEvents: 0,
    httpReqCount: 0,
    httpResCount: 0,
    wsOpenCount: 0,
    wsFrameCount: 0,
    wsActiveConns: 0,
    whitelistHits: {},
    halfPacketWarnings: 0,
    lastError: null,
    options: {
      serial,
      remotePort: DEFAULT_REMOTE_PORT,
      localPort: 0,
      packageName: "",
      coldStart: false,
      outDir: outputDir,
      httpMaxBody: DEFAULT_HTTP_MAX_BODY,
      httpWhitelist: [...DEFAULT_HTTP_WHITELIST],
      wsFraming: "auto",
      connectMode: "auto",
    },
  };
}

/** 面板运行期过滤配置 */
export interface PanelFilterState {
  packageName: string;
  includeSubprocesses: boolean;
  sinceNow: boolean;
  pids: number[];
  tags: string[];
  minLevel: LogLevel;
  buffers: string[];
}

/** 推送给前端的单条日志结构 */
export interface PanelLogItem {
  id: number;
  kind: "log" | "mark";
  timestamp: string;
  pid: number;
  tid: number;
  level: LogLevel;
  tag: string;
  message: string;
  raw: string;
  meta?: Record<string, unknown>;
}

/** 推送给前端的全局快照状态 */
export interface PanelStateSnapshot {
  appVersion: string;
  adbServerStatus: "online" | "offline";
  adbServerError: string;
  adbHost: string;
  adbPort: number;
  devices: SerializableDiscoveredDevice[];
  selectedSerial: string;
  capturing: boolean;
  captureStatus: "idle" | "connecting" | "capturing" | "error";
  captureError: string;
  activeLogFilePath: string;
  totalCapturedLines: number;
  activePids: number[];
  filter: PanelFilterState;
  outputDir: string;
  loadedParsers: string[];
  commandRunning: boolean;
}

/** 采集会话内部句柄 */
interface ActiveCaptureSession {
  serial: string;
  transportId: bigint;
  collector: LogcatStreamCollector;
  pidTracker: PidTracker;
  writer: RotatingFileWriter;
  transport: { close: () => Promise<void>; disconnected: Promise<void> };
  sessionCtx: LogSessionContext;
  pidRefreshTimer: NodeJS.Timeout;
  stopPromise: Promise<void> | null;
}

/**
 * 归一化前端提交的过滤器补丁。
 */
function normalizeFilterPatch(
  current: PanelFilterState,
  patch: Partial<PanelFilterState>,
): PanelFilterState {
  const nextLevel =
    typeof patch.minLevel === "string" &&
    (VALID_LEVELS as readonly string[]).includes(patch.minLevel.toUpperCase())
      ? (patch.minLevel.toUpperCase() as LogLevel)
      : current.minLevel;

  const nextPids = Array.isArray(patch.pids)
    ? [
        ...new Set(
          patch.pids
            .map((v) => Number(v))
            .filter((n) => Number.isInteger(n) && n > 0),
        ),
      ]
    : current.pids;

  const nextTags = Array.isArray(patch.tags)
    ? [
        ...new Set(
          patch.tags.map((t) => String(t).trim()).filter((t) => t.length > 0),
        ),
      ]
    : current.tags;

  const nextBuffers = Array.isArray(patch.buffers)
    ? [
        ...new Set(
          patch.buffers.map((b) => String(b).trim()).filter((b) => b.length > 0),
        ),
      ]
    : current.buffers;

  return {
    packageName:
      typeof patch.packageName === "string"
        ? patch.packageName.trim()
        : current.packageName,
    includeSubprocesses:
      typeof patch.includeSubprocesses === "boolean"
        ? patch.includeSubprocesses
        : current.includeSubprocesses,
    sinceNow:
      typeof patch.sinceNow === "boolean" ? patch.sinceNow : current.sinceNow,
    pids: nextPids,
    tags: nextTags,
    minLevel: nextLevel,
    buffers: nextBuffers.length > 0 ? nextBuffers : ["main"],
  };
}

/**
 * 格式化当前本地时间为 `MM-DD HH:MM:SS.mmm`（用于插入书签标记行）。
 */
function formatLogTimestamp(date: Date): string {
  const mo = String(date.getMonth() + 1).padStart(2, "0");
  const da = String(date.getDate()).padStart(2, "0");
  const hh = String(date.getHours()).padStart(2, "0");
  const mi = String(date.getMinutes()).padStart(2, "0");
  const ss = String(date.getSeconds()).padStart(2, "0");
  const ms = String(date.getMilliseconds()).padStart(3, "0");
  return `${mo}-${da} ${hh}:${mi}:${ss}.${ms}`;
}

/**
 * Web 面板状态控制器
 */
export class PanelController {
  private readonly appVersion: string;
  private readonly config: AppConfig;
  private readonly serverManager: AdbServerManager;
  private readonly adapterManager: AdapterManager;
  private readonly events = new EventEmitter();

  private adbServerStatus: "online" | "offline" = "offline";
  private adbServerError = "";
  private devices: DiscoveredDevice[] = [];
  private selectedSerial: string;
  private filter: PanelFilterState;

  private captureStatus: "idle" | "connecting" | "capturing" | "error" = "idle";
  private captureError = "";
  private activeLogFilePath = "";
  private totalCapturedLines = 0;
  private activePids: number[] = [];

  private activeSession: ActiveCaptureSession | null = null;
  private resumeCursors = new Map<string, LogcatResumeCursor>();
  private deviceWatcher: { stop: () => Promise<void> } | null = null;
  private deviceWatchAbort: AbortController | null = null;

  private logSeq = 0;
  private logRingBuffer: PanelLogItem[] = [];
  private pendingSseLogs: PanelLogItem[] = [];
  private sseFlushTimer: NodeJS.Timeout | null = null;

  private activeCommandAbort: AbortController | null = null;
  private lastCrashReport: CrashReportResult | null = null;
  private stopped = false;

  private readonly v8SessionFactory: V8CaptureSessionFactory;
  private activeV8Session: V8CaptureSessionLike | null = null;
  private activeV8Listeners: {
    onState: (snapshot: V8CaptureSnapshot) => void;
    onEvent: (event: V8EventSummary) => void;
  } | null = null;
  private v8Snapshot: V8CaptureSnapshot;
  private v8RingBuffer: V8EventSummary[] = [];
  private v8SeenSeqs = new Set<number>();
  private pendingSseV8Events: V8EventSummary[] = [];
  private v8LastOutFilePath = "";

  constructor(options: {
    appVersion: string;
    config: AppConfig;
    serverManager: AdbServerManager;
    adapterManager: AdapterManager;
    initialSerial?: string;
    v8SessionFactory?: V8CaptureSessionFactory;
  }) {
    this.appVersion = options.appVersion;
    this.config = options.config;
    this.serverManager = options.serverManager;
    this.adapterManager = options.adapterManager;
    this.selectedSerial = options.initialSerial?.trim() || options.config.device.serial;
    this.v8SessionFactory =
      options.v8SessionFactory ??
      ((opts) => new V8CaptureSession(opts, { serverManager: this.serverManager }));
    this.v8Snapshot = createDefaultV8Snapshot(
      this.selectedSerial,
      this.config.output.dir,
    );
    this.filter = {
      packageName: options.config.filter.packageName,
      includeSubprocesses: options.config.filter.includeSubprocesses,
      sinceNow: options.config.filter.sinceNow,
      pids: [...options.config.filter.pids],
      tags: [...options.config.filter.tags],
      minLevel: options.config.filter.minLevel,
      buffers: [...options.config.filter.buffers],
    };
  }

  /**
   * 订阅控制器事件（`state`、`logs`、`clear-logs`、`v8_state`、`v8_events`、`v8_clear`）。
   */
  onEvent(
    eventName: "state",
    listener: (snapshot: PanelStateSnapshot) => void,
  ): () => void;
  onEvent(
    eventName: "logs",
    listener: (items: PanelLogItem[]) => void,
  ): () => void;
  onEvent(eventName: "clear-logs", listener: () => void): () => void;
  onEvent(
    eventName: "v8_state",
    listener: (snapshot: V8CaptureSnapshot) => void,
  ): () => void;
  onEvent(
    eventName: "v8_events",
    listener: (items: V8EventSummary[]) => void,
  ): () => void;
  onEvent(eventName: "v8_clear", listener: () => void): () => void;
  onEvent(
    eventName:
      | "state"
      | "logs"
      | "clear-logs"
      | "v8_state"
      | "v8_events"
      | "v8_clear",
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    listener: (...args: any[]) => void,
  ): () => void {
    this.events.on(eventName, listener);
    return () => {
      this.events.off(eventName, listener);
    };
  }

  /**
   * 获取当前完整状态快照。
   */
  getStateSnapshot(): PanelStateSnapshot {
    return {
      appVersion: this.appVersion,
      adbServerStatus: this.adbServerStatus,
      adbServerError: this.adbServerError,
      adbHost: this.serverManager.adbHost,
      adbPort: this.serverManager.adbPort,
      devices: toSerializableDevices(this.devices),
      selectedSerial: this.selectedSerial,
      capturing: this.captureStatus === "capturing" || this.captureStatus === "connecting",
      captureStatus: this.captureStatus,
      captureError: this.captureError,
      activeLogFilePath: this.activeLogFilePath,
      totalCapturedLines: this.totalCapturedLines,
      activePids: [...this.activePids],
      filter: {
        ...this.filter,
        pids: [...this.filter.pids],
        tags: [...this.filter.tags],
        buffers: [...this.filter.buffers],
      },
      outputDir: this.config.output.dir,
      loadedParsers: [...this.adapterManager.loadedParserNames],
      commandRunning: this.activeCommandAbort !== null,
    };
  }

  /**
   * 获取最近的日志环形缓存（用于新打开浏览器标签页首屏秒级回填）。
   */
  getRecentLogs(): PanelLogItem[] {
    return [...this.logRingBuffer];
  }

  /**
   * 获取当前最新落盘日志文件或最新崩溃报告路径（供下载接口复用）。
   */
  getActiveLogFilePath(): string {
    return this.activeLogFilePath;
  }

  getLastCrashReportPath(): string {
    return this.lastCrashReport?.savedPath ?? "";
  }

  /**
   * 获取当前 V8 协议抓包状态快照。
   */
  getV8Snapshot(): V8CaptureSnapshot {
    return {
      ...this.v8Snapshot,
      whitelistHits: { ...this.v8Snapshot.whitelistHits },
      options: {
        ...this.v8Snapshot.options,
        ...(this.v8Snapshot.options.httpWhitelist
          ? { httpWhitelist: [...this.v8Snapshot.options.httpWhitelist] }
          : {}),
      },
    };
  }

  /**
   * 获取最近的 V8 事件摘要环形缓存（上限 2000 条）。
   */
  getV8Events(): V8EventSummary[] {
    return [...this.v8RingBuffer];
  }

  /**
   * 获取当前或最近一次 V8 抓包的 `raw_events.jsonl` 落盘路径。
   */
  getV8OutputFilePath(): string {
    return this.v8Snapshot.outFilePath || this.v8LastOutFilePath;
  }

  /**
   * 启动 V8 协议抓包会话（若已有活跃会话则先干净停止卸载）。
   */
  async startV8Capture(
    params: Partial<V8CaptureOptions> = {},
  ): Promise<V8CaptureSnapshot> {
    const serial = (params.serial ?? this.selectedSerial).trim();
    if (!serial) {
      throw new Error("请先在左侧设备列表选择一台在线 Android 设备。");
    }

    const remotePort =
      params.remotePort !== undefined ? Number(params.remotePort) : DEFAULT_REMOTE_PORT;
    if (!Number.isInteger(remotePort) || remotePort < 1 || remotePort > 65535) {
      throw new Error("V8 远端端口必须是 1~65535 之间的整数。");
    }

    const localPort = params.localPort !== undefined ? Number(params.localPort) : 0;
    if (!Number.isInteger(localPort) || localPort < 0 || localPort > 65535) {
      throw new Error("本地转发端口必须是 0~65535 之间的整数。");
    }

    const wsFraming: WsFramingMode =
      params.wsFraming && VALID_WS_FRAMING.includes(params.wsFraming)
        ? params.wsFraming
        : "auto";

    const connectMode: V8ConnectMode =
      params.connectMode && VALID_CONNECT_MODES.includes(params.connectMode)
        ? params.connectMode
        : "auto";

    const httpMaxBody =
      params.httpMaxBody !== undefined ? Number(params.httpMaxBody) : DEFAULT_HTTP_MAX_BODY;
    if (!Number.isInteger(httpMaxBody) || httpMaxBody < 0) {
      throw new Error("httpMaxBody 必须是非负整数。");
    }

    const httpWhitelist = Array.isArray(params.httpWhitelist)
      ? [
          ...new Set(
            params.httpWhitelist
              .map((item) => String(item).trim())
              .filter((item) => item.length > 0),
          ),
        ]
      : [...DEFAULT_HTTP_WHITELIST];

    const normalizedOptions: V8CaptureOptions = {
      serial,
      remotePort,
      localPort,
      packageName:
        typeof params.packageName === "string" && params.packageName.trim()
          ? params.packageName.trim()
          : undefined,
      coldStart: Boolean(params.coldStart),
      outDir: params.outDir?.trim() || this.config.output.dir,
      pollIntervalMs: params.pollIntervalMs,
      httpMaxBody,
      httpWhitelist:
        httpWhitelist.length > 0 ? httpWhitelist : [...DEFAULT_HTTP_WHITELIST],
      wsFraming,
      connectMode,
      maxFileSizeMB: params.maxFileSizeMB,
    };

    if (this.activeV8Session) {
      await this.stopV8Capture();
    }

    // 新会话的 hostSeq 从 1 重新开始，先重置后端与前端的去重缓存及事件流缓冲（不删除磁盘文件）
    this.clearV8Events();
    this.ensureSseFlushTimer();

    const session = this.v8SessionFactory(normalizedOptions);
    const onState = (snapshot: V8CaptureSnapshot) => {
      if (this.activeV8Session !== session) {
        return;
      }
      this.applyV8Snapshot(snapshot);
    };
    const onEvent = (event: V8EventSummary) => {
      if (this.activeV8Session !== session) {
        return;
      }
      this.pushV8Event(event);
    };

    session.on("state", onState);
    session.on("event", onEvent);
    this.activeV8Session = session;
    this.activeV8Listeners = { onState, onEvent };
    this.applyV8Snapshot(session.getSnapshot());

    try {
      await session.start();
      if (this.activeV8Session === session) {
        this.applyV8Snapshot(session.getSnapshot());
      }
    } catch (error) {
      if (this.activeV8Session === session) {
        const message = error instanceof Error ? error.message : String(error);
        this.detachV8Session(session);
        this.applyV8Snapshot({
          ...this.v8Snapshot,
          status: "error",
          capturing: false,
          lastError: message,
        });
      }
      throw error;
    }

    return this.getV8Snapshot();
  }

  /**
   * 停止当前 V8 协议抓包会话并卸载 Hook。
   */
  async stopV8Capture(): Promise<V8CaptureSnapshot> {
    const session = this.activeV8Session;
    if (!session) {
      return this.getV8Snapshot();
    }

    try {
      await session.stop();
      this.applyV8Snapshot(session.getSnapshot());
    } finally {
      this.flushSseV8Events();
      this.detachV8Session(session);
      if (this.v8Snapshot.capturing || this.v8Snapshot.status === "stopping") {
        this.applyV8Snapshot({
          ...this.v8Snapshot,
          status: "idle",
          capturing: false,
        });
      }
    }

    return this.getV8Snapshot();
  }

  /**
   * 向活跃 V8 抓包会话写入阶段书签，并在 Logcat 正在采集时同步写入 Logcat 书签。
   */
  async insertV8Mark(
    label: string,
    syncLogcat = true,
  ): Promise<{ event: V8EventSummary; syncedLogcat: boolean }> {
    const session = this.activeV8Session;
    if (!session) {
      throw new Error("当前没有活跃的 V8 抓包会话，请先启动抓包后再打标。");
    }
    const cleanLabel = label.trim() || "阶段标记";
    const willSyncLogcat = Boolean(syncLogcat && this.activeSession);
    const event = await session.insertMark(cleanLabel, willSyncLogcat);
    this.pushV8Event(event);

    let syncedLogcat = false;
    if (willSyncLogcat && this.activeSession) {
      await this.insertBookmark(cleanLabel);
      syncedLogcat = true;
    }

    return { event, syncedLogcat };
  }

  /**
   * 清空服务端 V8 事件 UI 环形缓存（绝不删除磁盘 raw_events.jsonl）。
   */
  clearV8Events(): void {
    this.v8RingBuffer = [];
    this.v8SeenSeqs.clear();
    this.pendingSseV8Events = [];
    this.events.emit("v8_clear");
  }

  /**
   * 启动控制器：尝试确保 ADB Server 在线、启动热插拔监听，并在唯一在线设备或显式指定设备时自动连接采集。
   */
  async start(autoStartCapture = true): Promise<void> {
    this.stopped = false;
    await this.adapterManager.startPanels();

    this.ensureSseFlushTimer();

    await this.refreshDevices();

    if (autoStartCapture && this.selectedSerial) {
      const target = this.devices.find(
        (d) => d.serial === this.selectedSerial && d.state === "device",
      );
      if (target) {
        void this.startCapture().catch((error: unknown) => {
          const message = error instanceof Error ? error.message : String(error);
          this.captureStatus = "error";
          this.captureError = message;
          this.emitState();
        });
      }
    }
  }

  /**
   * 停止控制器：终止命令、停止采集与热插拔监听、停止面板适配器。
   */
  async stop(): Promise<void> {
    this.stopped = true;
    this.abortCommand();

    if (this.sseFlushTimer) {
      clearInterval(this.sseFlushTimer);
      this.sseFlushTimer = null;
    }

    await this.stopV8Capture();
    await this.stopCapture();
    await this.stopDeviceWatcher();
    await this.adapterManager.stopPanels();
  }

  /**
   * 主动检查/拉起 ADB Server、刷新设备列表并确保 `watchDevices` 处于活跃状态。
   */
  async refreshDevices(): Promise<SerializableDiscoveredDevice[]> {
    try {
      await this.serverManager.ensureServerRunning();
      this.adbServerStatus = "online";
      this.adbServerError = "";

      const list = await this.serverManager.listDevices({ enrich: true });
      this.applyDeviceSnapshot(list);

      if (!this.deviceWatcher && !this.stopped) {
        await this.ensureDeviceWatcher();
      }
    } catch (error) {
      this.adbServerStatus = "offline";
      this.adbServerError = error instanceof Error ? error.message : String(error);
    }

    this.emitState();
    return toSerializableDevices(this.devices);
  }

  /**
   * 切换当前选中设备（若切换了设备且原采集正在运行，自动停止旧会话）。
   */
  async selectDevice(serial: string): Promise<PanelStateSnapshot> {
    const trimmed = serial.trim();
    if (!trimmed) {
      throw new Error("设备序列号不能为空。");
    }

    if (this.selectedSerial !== trimmed && this.activeSession) {
      await this.stopCapture();
    }
    this.selectedSerial = trimmed;
    this.captureError = "";
    this.emitState();
    return this.getStateSnapshot();
  }

  /**
   * 启动实时 Logcat 采集与轮转落盘会话。
   */
  async startCapture(overrideSerial?: string): Promise<PanelStateSnapshot> {
    if (overrideSerial?.trim()) {
      await this.selectDevice(overrideSerial.trim());
    }

    const serial = this.selectedSerial.trim();
    if (!serial) {
      throw new Error("请先在左侧设备列表选择一台在线 Android 设备。");
    }

    if (this.activeSession) {
      await this.stopCapture();
    }

    this.captureStatus = "connecting";
    this.captureError = "";
    this.activePids = [];
    this.emitState();

    await this.serverManager.ensureServerRunning();
    this.adbServerStatus = "online";
    this.adbServerError = "";

    const targetDevice = this.devices.find((d) => d.serial === serial);
    if (targetDevice && targetDevice.state !== "device") {
      this.captureStatus = "error";
      this.captureError = `设备 ${serial} 当前状态为 ${targetDevice.state}，请先完成授权或重连。`;
      this.emitState();
      throw new Error(this.captureError);
    }

    let resumeCursor = this.resumeCursors.get(serial);
    if (!resumeCursor) {
      resumeCursor = createResumeCursor();
      this.resumeCursors.set(serial, resumeCursor);
    }

    let session: import("../adb/server-manager.ts").DeviceSession;
    try {
      session = await this.serverManager.connectDevice({
        serial,
        transportId: targetDevice?.transportId,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.captureStatus = "error";
      this.captureError = message;
      this.emitState();
      throw error;
    }

    const writer = new RotatingFileWriter({
      dir: this.config.output.dir,
      filePattern: this.config.output.filePattern,
      serial: session.serial,
      maxFileSizeMB: this.config.output.maxFileSizeMB,
      maxFiles: this.config.output.maxFiles,
      flushIntervalMs: this.config.output.flushIntervalMs,
      onRotate: (newFilePath) => {
        this.activeLogFilePath = newFilePath;
        if (this.activeSession) {
          this.activeSession.sessionCtx.logFilePath = newFilePath;
        }
        this.emitState();
      },
    });

    const logFilePath = await writer.open();
    this.activeLogFilePath = logFilePath;

    const sessionCtx: LogSessionContext = {
      serial: session.serial,
      logFilePath,
      startedAt: new Date().toISOString(),
    };
    await this.adapterManager.notifySessionStart(sessionCtx);

    const pidTracker = new PidTracker(
      session.adb,
      this.filter.packageName,
      this.filter.pids,
      {
        pollIntervalMs: this.config.filter.pidPollIntervalMs,
        includeSubprocesses: this.filter.includeSubprocesses,
        exitedPidGraceMs: this.config.filter.exitedPidGraceMs,
      },
    );
    await pidTracker.start();

    const collector = new LogcatStreamCollector({
      adb: session.adb,
      buffers: this.filter.buffers,
      minLevel: this.filter.minLevel,
      tags: this.filter.tags,
      getActivePids: () => pidTracker.getActivePids(),
      onRawEntry: (entry) => pidTracker.observeLogEntry(entry),
      resumeCursor,
      sinceNow: this.filter.sinceNow,
      onEntry: async (entry) => {
        const processed = await this.adapterManager.processEntry(entry, sessionCtx);
        if (!processed) {
          return;
        }
        const formatted = formatLogEntry(processed);
        await writer.writeLine(formatted);
        this.recordLogEntry(processed, formatted);
      },
    });

    const pidRefreshTimer = setInterval(() => {
      const currentSet = pidTracker.getActivePids();
      const next = currentSet ? [...currentSet].sort((a, b) => a - b) : [];
      if (next.join(",") !== this.activePids.join(",")) {
        this.activePids = next;
        this.emitState();
      }
    }, 1000);
    pidRefreshTimer.unref();

    const active: ActiveCaptureSession = {
      serial: session.serial,
      transportId: session.transport.transportId,
      collector,
      pidTracker,
      writer,
      transport: session.transport,
      sessionCtx,
      pidRefreshTimer,
      stopPromise: null,
    };
    this.activeSession = active;
    this.captureStatus = "capturing";
    this.captureError = "";
    const initialPids = pidTracker.getActivePids();
    this.activePids = initialPids ? [...initialPids].sort((a, b) => a - b) : [];
    this.emitState();

    // 异步运行采集，设备真实断线时 logcat 流结束或由 watchDevices 检测并触发清理
    void collector
      .run()
      .catch((error: unknown) => {
        if (this.activeSession === active) {
          this.captureError = error instanceof Error ? error.message : String(error);
        }
      })
      .finally(() => {
        if (this.activeSession === active) {
          const hadError = Boolean(this.captureError);
          void this.cleanupSession(active, hadError ? "error" : "idle");
        }
      });

    return this.getStateSnapshot();
  }

  /**
   * 停止当前采集会话并刷盘保存日志。
   */
  async stopCapture(): Promise<PanelStateSnapshot> {
    const current = this.activeSession;
    if (!current) {
      this.captureStatus = "idle";
      this.activePids = [];
      this.emitState();
      return this.getStateSnapshot();
    }
    await this.cleanupSession(current, "idle");
    return this.getStateSnapshot();
  }

  /**
   * 更新采集过滤条件；清除旧的断点续采游标避免跳过缓冲区日志。
   * 若 `restartIfRunning !== false`，自动平滑重启采集（或从停止/异常状态恢复启动）。
   */
  async updateFilter(
    patch: Partial<PanelFilterState>,
    restartIfRunning = true,
  ): Promise<PanelStateSnapshot> {
    this.filter = normalizeFilterPatch(this.filter, patch);
    const targetSerial = this.activeSession?.serial || this.selectedSerial.trim();
    if (targetSerial) {
      this.resumeCursors.delete(targetSerial);
    }
    this.emitState();

    if (restartIfRunning) {
      if (this.activeSession) {
        await this.startCapture(this.activeSession.serial);
      } else if (
        targetSerial &&
        this.devices.some((d) => d.serial === targetSerial && d.state === "device")
      ) {
        await this.startCapture(targetSerial);
      }
    }
    return this.getStateSnapshot();
  }

  /**
   * 在实时日志流与落盘文件中插入一条醒目的时间书签标记（Mark），便于复现问题前打点。
   */
  async insertBookmark(label = ""): Promise<PanelLogItem> {
    const now = new Date();
    const timestamp = formatLogTimestamp(now);
    const note = label.trim() || "手动标记";
    const lineText = `${timestamp}     0     0 I LogcatapultMark: ===== ${note} =====`;

    const item: PanelLogItem = {
      id: ++this.logSeq,
      kind: "mark",
      timestamp,
      pid: 0,
      tid: 0,
      level: "I",
      tag: "LogcatapultMark",
      message: `===== ${note} =====`,
      raw: lineText,
    };

    if (this.activeSession) {
      await this.activeSession.writer.writeLine(lineText);
    }

    this.pushLogItem(item);
    return item;
  }

  /**
   * 清空服务端环形缓存并通知所有前端清屏（不删除磁盘日志文件）。
   */
  clearLogsBuffer(): void {
    this.logRingBuffer = [];
    this.pendingSseLogs = [];
    this.events.emit("clear-logs");
  }

  /**
   * 无线调试操作（connect / disconnect / pair）。
   */
  async performWirelessAction(
    action: "connect" | "disconnect" | "pair",
    address: string,
    code?: string,
  ): Promise<{ message: string; devices: SerializableDiscoveredDevice[] }> {
    await this.serverManager.ensureServerRunning();
    this.adbServerStatus = "online";
    this.adbServerError = "";

    let message = "";
    if (action === "connect") {
      await this.serverManager.wirelessConnect(address);
      message = `已发起无线连接：${address}`;
    } else if (action === "disconnect") {
      await this.serverManager.wirelessDisconnect(address);
      message = `已断开无线设备：${address}`;
    } else {
      await this.serverManager.wirelessPair(address, code ?? "");
      message = `无线配对成功：${address}`;
    }

    const devices = await this.refreshDevices();
    return { message, devices };
  }

  /**
   * 获取当前选中设备硬件与系统详情。
   */
  async getSelectedDeviceDetails(): Promise<DeviceDetailsInfo> {
    const serial = this.requireOnlineSerial();
    const device = this.devices.find((d) => d.serial === serial);
    return withDeviceSession(
      this.serverManager,
      serial,
      (adb) => getDeviceDetails(adb, device),
      device?.transportId,
    );
  }

  /**
   * 读取当前选中设备已安装包名列表。
   */
  async getSelectedDevicePackages(thirdPartyOnly = true): Promise<string[]> {
    const serial = this.requireOnlineSerial();
    const device = this.devices.find((d) => d.serial === serial);
    return withDeviceSession(
      this.serverManager,
      serial,
      (adb) => listPackages(adb, thirdPartyOnly),
      device?.transportId,
    );
  }

  /**
   * 执行应用快捷操作（启动 / 强停 / 清数据 / 应用详情页）。
   */
  async performPackageAction(
    packageName: string,
    action: PackageAction,
  ): Promise<{ message: string }> {
    const serial = this.requireOnlineSerial();
    const device = this.devices.find((d) => d.serial === serial);
    const message = await withDeviceSession(
      this.serverManager,
      serial,
      (adb) => runPackageAction(adb, packageName, action),
      device?.transportId,
    );
    return { message };
  }

  /**
   * 执行设备快捷控制操作（按键 / 文本 / DeepLink / TCP5555 / 清日志 / 重启）。
   */
  async performDeviceControl(
    action: DeviceControlAction,
    value?: string,
  ): Promise<{ message: string }> {
    const serial = this.requireOnlineSerial();
    const device = this.devices.find((d) => d.serial === serial);
    const message = await withDeviceSession(
      this.serverManager,
      serial,
      (adb) => runDeviceControl(adb, action, value),
      device?.transportId,
    );
    return { message };
  }

  /**
   * 实时截屏并落盘保存。
   */
  async takeScreenshot(): Promise<{ png: Buffer; savedPath: string }> {
    const serial = this.requireOnlineSerial();
    const device = this.devices.find((d) => d.serial === serial);
    return withDeviceSession(
      this.serverManager,
      serial,
      (adb) => captureScreenshot(adb, serial, this.config.output.dir),
      device?.transportId,
    );
  }

  /**
   * 推送并覆盖安装 APK。
   */
  async installApk(fileName: string, apkBytes: Buffer): Promise<{ message: string }> {
    const serial = this.requireOnlineSerial();
    const device = this.devices.find((d) => d.serial === serial);
    const message = await withDeviceSession(
      this.serverManager,
      serial,
      (adb) => installApkBuffer(adb, fileName, apkBytes),
      device?.transportId,
    );
    return { message };
  }

  /**
   * 一键获取崩溃日志（`logcat -b crash -d` + `dumpsys dropbox`）并保存报告。
   */
  async fetchCrashLogs(filterPackage?: string): Promise<CrashReportResult> {
    const serial = this.requireOnlineSerial();
    const device = this.devices.find((d) => d.serial === serial);
    const pkg = filterPackage !== undefined ? filterPackage : this.filter.packageName;
    const report = await withDeviceSession(
      this.serverManager,
      serial,
      (adb) =>
        fetchCrashReport(adb, {
          serial,
          filterPackage: pkg,
          outputDir: this.config.output.dir,
        }),
      device?.transportId,
    );
    this.lastCrashReport = report;
    return report;
  }

  /**
   * 执行底部命令台指令（`shell` 或 `adb`）。
   */
  async runCommand(
    mode: ConsoleCommandMode,
    command: string,
  ): Promise<ConsoleCommandResult> {
    if (this.activeCommandAbort) {
      this.activeCommandAbort.abort();
      this.activeCommandAbort = null;
    }

    const controller = new AbortController();
    this.activeCommandAbort = controller;
    this.emitState();

    try {
      return await executeConsoleCommand({
        serverManager: this.serverManager,
        mode,
        command,
        selectedSerial: this.selectedSerial,
        signal: controller.signal,
      });
    } finally {
      if (this.activeCommandAbort === controller) {
        this.activeCommandAbort = null;
        this.emitState();
      }
    }
  }

  /**
   * 终止当前正在执行的底部命令。
   */
  abortCommand(): boolean {
    if (!this.activeCommandAbort) {
      return false;
    }
    this.activeCommandAbort.abort();
    this.activeCommandAbort = null;
    this.emitState();
    return true;
  }

  private requireOnlineSerial(): string {
    const serial = this.selectedSerial.trim();
    if (!serial) {
      throw new Error("请先选择一台在线 Android 设备。");
    }
    const found = this.devices.find((d) => d.serial === serial);
    if (found && found.state !== "device") {
      throw new Error(`设备 ${serial} 当前状态为 ${found.state}，无法执行此操作。`);
    }
    return serial;
  }

  private applyDeviceSnapshot(nextDevices: readonly DiscoveredDevice[]): void {
    this.devices = [...nextDevices];
    const online = this.devices.filter((d) => d.state === "device");

    // 若未选择设备且当前恰好只有 1 台在线设备，自动选中方便开箱即用
    if (!this.selectedSerial && online.length === 1) {
      this.selectedSerial = online[0].serial;
    }

    // 通过 track-devices 真实设备列表检测断线（避免依赖部分 adb 实现会立即返回的 wait-for-any-disconnect）
    const active = this.activeSession;
    if (active) {
      const stillOnline = this.devices.some(
        (d) =>
          d.serial === active.serial &&
          d.transportId === active.transportId &&
          d.state === "device",
      );
      if (!stillOnline) {
        this.captureError = `设备 ${active.serial} 已断开连接`;
        void this.cleanupSession(active, "error");
      }
    }
  }

  private async ensureDeviceWatcher(): Promise<void> {
    if (this.deviceWatcher) {
      return;
    }
    this.deviceWatchAbort = new AbortController();
    this.deviceWatcher = await this.serverManager.watchDevices(
      (event) => {
        this.adbServerStatus = "online";
        this.adbServerError = "";
        this.applyDeviceSnapshot(event.devices);
        this.emitState();
      },
      {
        enrich: true,
        signal: this.deviceWatchAbort.signal,
      },
    );
  }

  private async stopDeviceWatcher(): Promise<void> {
    if (this.deviceWatchAbort) {
      this.deviceWatchAbort.abort();
      this.deviceWatchAbort = null;
    }
    if (this.deviceWatcher) {
      const watcher = this.deviceWatcher;
      this.deviceWatcher = null;
      await watcher.stop().catch(() => {});
    }
  }

  private async cleanupSession(
    session: ActiveCaptureSession,
    nextStatus: "idle" | "error",
  ): Promise<void> {
    if (session.stopPromise) {
      return session.stopPromise;
    }
    session.stopPromise = (async () => {
      clearInterval(session.pidRefreshTimer);
      if (this.activeSession === session) {
        this.activeSession = null;
      }

      session.pidTracker.stop();
      await session.collector.stop();
      await session.transport.close().catch(() => {});
      await session.writer.close().catch(() => {});
      await this.adapterManager.notifySessionEnd(session.sessionCtx);

      if (!this.activeSession) {
        this.captureStatus = nextStatus;
        this.activePids = [];
        this.emitState();
      }
    })();
    return session.stopPromise;
  }

  private recordLogEntry(entry: LogEntry, formatted: string): void {
    this.totalCapturedLines++;
    const item: PanelLogItem = {
      id: ++this.logSeq,
      kind: "log",
      timestamp: entry.timestamp,
      pid: entry.pid,
      tid: entry.tid,
      level: entry.level,
      tag: entry.tag,
      message: entry.message,
      raw: formatted,
      ...(entry.meta && Object.keys(entry.meta).length > 0
        ? { meta: entry.meta }
        : {}),
    };
    this.pushLogItem(item);
  }

  private pushLogItem(item: PanelLogItem): void {
    this.logRingBuffer.push(item);
    if (this.logRingBuffer.length > MAX_RING_BUFFER_ENTRIES) {
      this.logRingBuffer.splice(0, this.logRingBuffer.length - MAX_RING_BUFFER_ENTRIES);
    }
    // SSE 队列设上限，避免浏览器长时间挂起造成服务端内存积压
    if (this.pendingSseLogs.length < 1500) {
      this.pendingSseLogs.push(item);
    }
  }

  private ensureSseFlushTimer(): void {
    if (this.sseFlushTimer) {
      return;
    }
    this.sseFlushTimer = setInterval(() => {
      this.flushSseLogs();
      this.flushSseV8Events();
    }, LOG_FLUSH_BATCH_MS);
    this.sseFlushTimer.unref();
  }

  private detachV8Session(session: V8CaptureSessionLike): void {
    if (this.activeV8Session === session) {
      if (this.activeV8Listeners) {
        session.off("state", this.activeV8Listeners.onState);
        session.off("event", this.activeV8Listeners.onEvent);
        this.activeV8Listeners = null;
      }
      this.activeV8Session = null;
    }
  }

  private applyV8Snapshot(snapshot: V8CaptureSnapshot): void {
    this.v8Snapshot = {
      ...snapshot,
      whitelistHits: { ...snapshot.whitelistHits },
      options: {
        ...snapshot.options,
        ...(snapshot.options.httpWhitelist
          ? { httpWhitelist: [...snapshot.options.httpWhitelist] }
          : {}),
      },
    };
    if (snapshot.outFilePath) {
      this.v8LastOutFilePath = snapshot.outFilePath;
    }
    this.events.emit("v8_state", this.getV8Snapshot());
  }

  private pushV8Event(item: V8EventSummary): void {
    if (this.v8SeenSeqs.has(item.hostSeq)) {
      return;
    }
    this.v8SeenSeqs.add(item.hostSeq);
    this.v8RingBuffer.push(item);
    if (this.v8RingBuffer.length > MAX_V8_RING_BUFFER_ENTRIES) {
      const dropped = this.v8RingBuffer.splice(
        0,
        this.v8RingBuffer.length - MAX_V8_RING_BUFFER_ENTRIES,
      );
      for (const old of dropped) {
        this.v8SeenSeqs.delete(old.hostSeq);
      }
    }
    if (this.pendingSseV8Events.length < 1500) {
      this.pendingSseV8Events.push(item);
    }
  }

  private flushSseV8Events(): void {
    if (this.pendingSseV8Events.length === 0) {
      return;
    }
    const batch = this.pendingSseV8Events;
    this.pendingSseV8Events = [];
    this.events.emit("v8_events", batch);
  }

  private flushSseLogs(): void {
    if (this.pendingSseLogs.length === 0) {
      return;
    }
    const batch = this.pendingSseLogs;
    this.pendingSseLogs = [];
    this.events.emit("logs", batch);
  }

  private emitState(): void {
    this.events.emit("state", this.getStateSnapshot());
  }
}
