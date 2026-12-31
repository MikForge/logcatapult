/**
 * @file 零依赖 V8 Inspector / CDP WebSocket 客户端
 * @description
 * 使用 Node.js 原生 `fetch` 与 `WebSocket` 实现：
 * 1. 按 `pollIntervalMs`（默认 50ms）高频轮询 `http://127.0.0.1:<localPort>/json`（回退 `/json/list`）；
 * 2. 自动将目标 `webSocketDebuggerUrl` 的主机与端口重写为 `127.0.0.1:<localPort>`，规避真机内网地址/端口不一致；
 * 3. 连接后顺序执行 `Runtime.enable` -> `Runtime.addBinding` -> `Runtime.evaluate(installScript)`；
 * 4. 监听 `Runtime.executionContextCreated` 并幂等重注入新建上下文（兼容热更新 VM 重建）；
 * 5. 监听 `Runtime.bindingCalled` 回传原始 JSON payload；
 * 6. WebSocket 断开/异常后触发 disconnect、递增 `epoch` 并自动回退 `/json` 轮询重连；
 * 7. `stop()` 严格按 `Runtime.evaluate(uninstallScript)` -> `Runtime.removeBinding` -> 关闭 WS 顺序优雅退出（每步独立超时）。
 */

import { EventEmitter } from "node:events";
import type { V8ConnectMode } from "./types.ts";

/** 默认 CDP 绑定函数名（与 `types.ts` 中的 `CDP_BINDING_NAME` 保持一致） */
const DEFAULT_BINDING_NAME = "__logcatapultV8Capture__";
/** 默认 `/json` 轮询间隔（毫秒） */
const DEFAULT_POLL_INTERVAL_MS = 50;
/** 默认单次 `/json` 探测超时（毫秒） */
const DEFAULT_POLL_FETCH_TIMEOUT_MS = 350;
/** 默认 WS 建连超时（毫秒） */
const DEFAULT_CONNECT_TIMEOUT_MS = 5000;
/** 默认单次 CDP RPC 超时（毫秒） */
const DEFAULT_RPC_TIMEOUT_MS = 2500;
/** 默认卸载/移除绑定单步超时（毫秒） */
const DEFAULT_UNINSTALL_TIMEOUT_MS = 2000;
/** 默认关闭 WS 等待超时（毫秒） */
const DEFAULT_CLOSE_TIMEOUT_MS = 1000;
/** 单次 `Runtime.evaluate` 最大字符分块（规避 LayaBox `libwebsockets` 10 KB 接收缓冲上限导致的 SIGTRAP 崩溃） */
const DEFAULT_MAX_EVAL_CHUNK_CHARS = 3500;

/** Inspector `/json` 返回的目标描述结构 */
export interface InspectorTarget {
  id?: string;
  title?: string;
  type?: string;
  url?: string;
  webSocketDebuggerUrl?: string;
}

/** CDP 客户端连接状态 */
export type CdpClientState =
  | "idle"
  | "waiting_target"
  | "capturing"
  | "reconnecting"
  | "stopping"
  | "stopped";

/** `Runtime.bindingCalled` 事件载荷 */
export interface CdpBindingEvent {
  payload: string;
  epoch: number;
  contextId?: number;
}

/** 状态变更事件载荷 */
export interface CdpStateEvent {
  state: CdpClientState;
  epoch: number;
  activeContexts: number;
  detail?: string;
}

/** 生命周期事件载荷 */
export interface CdpLifecycleEvent {
  event: string;
  detail?: string;
  epoch: number;
  contextId?: number;
}

/** 断线事件载荷 */
export interface CdpDisconnectEvent {
  epoch: number;
  nextEpoch: number;
  reason: string;
}

/** {@link CdpClient} 初始化配置 */
export interface CdpClientOptions {
  /** 宿主机已转发的本地调试端口 */
  localPort: number;
  /** CDP 绑定函数名（默认 `__logcatapultV8Capture__`） */
  bindingName?: string;
  /** 幂等安装脚本源码 */
  installScript: string;
  /** 幂等卸载脚本源码 */
  uninstallScript: string;
  /** `/json` 轮询间隔（毫秒，默认 50） */
  pollIntervalMs?: number;
  /** 单次 `/json` fetch 超时（毫秒） */
  pollFetchTimeoutMs?: number;
  /** WebSocket 建连超时（毫秒） */
  connectTimeoutMs?: number;
  /** 常规 CDP RPC 超时（毫秒） */
  rpcTimeoutMs?: number;
  /** 退出卸载阶段每步超时（毫秒） */
  uninstallTimeoutMs?: number;
  /** 单次 `Runtime.evaluate` 最大字符分块（默认 3500，超出时自动分块上传后执行） */
  maxEvalChunkChars?: number;
  /** 连接模式：`auto`（默认）/ `direct-ws`（LayaBox 等直连 WS）/ `cdp-json`（仅 `/json` 发现） */
  connectMode?: V8ConnectMode;
  /** 自定义 `fetch` 实现（供单元测试注入） */
  fetchImpl?: typeof fetch;
}

/** CDP RPC 返回错误 */
interface CdpRpcError {
  code?: number;
  message?: string;
  data?: unknown;
}

/** 通用 CDP 消息包 */
interface CdpMessage {
  id?: number;
  method?: string;
  params?: Record<string, unknown>;
  result?: Record<string, unknown>;
  error?: CdpRpcError;
}

/** 等待响应的 RPC 条目 */
interface PendingRpc {
  method: string;
  resolve: (value: Record<string, unknown>) => void;
  reject: (error: Error) => void;
  timer: NodeJS.Timeout;
}

/**
 * 将 `webSocketDebuggerUrl` 的 host 与 port 重写为 `127.0.0.1:<localPort>`，
 * 保留原始协议、路径与查询参数。
 */
export function rewriteInspectorWsUrl(rawUrl: string, localPort: number): string {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== "ws:" && parsed.protocol !== "wss:") {
    throw new Error(`不支持的 Inspector WebSocket 协议：${parsed.protocol}`);
  }
  parsed.hostname = "127.0.0.1";
  parsed.port = String(localPort);
  return parsed.toString();
}

/**
 * 从 `/json` 或 `/json/list` 响应数组中挑选具备有效 `webSocketDebuggerUrl` 的目标。
 * 优先选择 `type === "node"` 或 `type === "page"` 的条目。
 */
export function pickInspectorTarget(rawTargets: unknown): InspectorTarget | null {
  if (!Array.isArray(rawTargets)) {
    return null;
  }
  const candidates = rawTargets.filter(
    (item): item is InspectorTarget =>
      typeof item === "object" &&
      item !== null &&
      typeof (item as InspectorTarget).webSocketDebuggerUrl === "string" &&
      (item as InspectorTarget).webSocketDebuggerUrl!.trim().length > 0,
  );
  if (candidates.length === 0) {
    return null;
  }
  const preferred =
    candidates.find((item) => item.type === "node") ??
    candidates.find((item) => item.type === "page");
  return preferred ?? candidates[0];
}

/**
 * 判断对象是否为普通记录。
 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * 零依赖 V8 Inspector / CDP 会话客户端。
 *
 * 触发事件：
 * - `"binding"` (`CdpBindingEvent`)
 * - `"state"` (`CdpStateEvent`)
 * - `"lifecycle"` (`CdpLifecycleEvent`)
 * - `"disconnect"` (`CdpDisconnectEvent`)
 * - `"error"` (`Error`)
 */
export class CdpClient extends EventEmitter {
  private readonly localPort: number;
  private readonly bindingName: string;
  private readonly installScript: string;
  private readonly uninstallScript: string;
  private readonly pollIntervalMs: number;
  private readonly pollFetchTimeoutMs: number;
  private readonly connectTimeoutMs: number;
  private readonly rpcTimeoutMs: number;
  private readonly uninstallTimeoutMs: number;
  private readonly maxEvalChunkChars: number;
  private readonly connectMode: V8ConnectMode;
  private readonly fetchImpl: typeof fetch;

  private state: CdpClientState = "idle";
  private epoch = 1;
  private started = false;
  private stopped = false;
  private connected = false;
  private nextRpcId = 1;

  private ws: WebSocket | null = null;
  private readonly pendingRpcs = new Map<number, PendingRpc>();
  private readonly activeContextIds = new Set<number>();
  private readonly injectedContextIds = new Set<number>();
  private readonly pendingContextInjections = new Set<number>();
  private bindingReady = false;
  private defaultInjected = false;
  private initialSetupComplete = false;
  private preferDirectWs = false;

  private loopPromise: Promise<void> | null = null;
  private stopPromise: Promise<void> | null = null;
  private activeSetupPromise: Promise<void> | null = null;
  private pollAbortController: AbortController | null = null;
  private sleepCancel: (() => void) | null = null;
  private activeDisconnectTrigger: ((reason: string) => void) | null = null;

  constructor(options: CdpClientOptions) {
    super();
    this.localPort = options.localPort;
    this.bindingName = options.bindingName ?? DEFAULT_BINDING_NAME;
    this.installScript = options.installScript;
    this.uninstallScript = options.uninstallScript;
    this.pollIntervalMs = Math.max(10, options.pollIntervalMs ?? DEFAULT_POLL_INTERVAL_MS);
    this.pollFetchTimeoutMs = Math.max(200, options.pollFetchTimeoutMs ?? DEFAULT_POLL_FETCH_TIMEOUT_MS);
    this.connectTimeoutMs = Math.max(500, options.connectTimeoutMs ?? DEFAULT_CONNECT_TIMEOUT_MS);
    this.rpcTimeoutMs = Math.max(500, options.rpcTimeoutMs ?? DEFAULT_RPC_TIMEOUT_MS);
    this.uninstallTimeoutMs = Math.max(300, options.uninstallTimeoutMs ?? DEFAULT_UNINSTALL_TIMEOUT_MS);
    this.maxEvalChunkChars = Math.max(256, options.maxEvalChunkChars ?? DEFAULT_MAX_EVAL_CHUNK_CHARS);
    this.connectMode = options.connectMode ?? "auto";
    this.fetchImpl = options.fetchImpl ?? globalThis.fetch;
  }

  /**
   * 获取当前连接代次（每次意外断线重连后递增）。
   */
  getEpoch(): number {
    return this.epoch;
  }

  /**
   * 获取当前已追踪的活跃执行上下文 ID 列表。
   */
  getActiveContextIds(): number[] {
    return [...this.activeContextIds];
  }

  /**
   * 当前是否处于已注入连接的 WebSocket 会话中。
   */
  isConnected(): boolean {
    return this.connected;
  }

  /**
   * 获取当前客户端状态。
   */
  getState(): CdpClientState {
    return this.state;
  }

  /**
   * 启动后台 `/json` 轮询与 CDP 注入循环（立即返回，不阻塞冷启动流程）。
   */
  async start(): Promise<void> {
    if (this.started || this.stopped) {
      return;
    }
    this.started = true;
    this.setState("waiting_target", `开始轮询 127.0.0.1:${this.localPort}/json`);
    this.loopPromise = this.runPollLoop().catch((error: unknown) => {
      if (!this.stopped) {
        const err = error instanceof Error ? error : new Error(String(error));
        this.emitErrorSafely(err);
      }
    });
  }

  /**
   * 停止轮询并按严格顺序执行卸载清理：
   * `Runtime.evaluate(uninstallScript)` -> `Runtime.removeBinding` -> 关闭 WebSocket。
   * 幂等：重复调用会等待同一清理 Promise 完成。
   */
  async stop(): Promise<void> {
    if (this.stopPromise) {
      return this.stopPromise;
    }
    this.stopPromise = this.performStop();
    return this.stopPromise;
  }

  /**
   * 实际执行有序停机逻辑。
   */
  private async performStop(): Promise<void> {
    if (!this.started) {
      this.stopped = true;
      this.setState("stopped");
      return;
    }
    this.stopped = true;
    this.setState("stopping");

    this.pollAbortController?.abort();
    this.sleepCancel?.();
    this.sleepCancel = null;

    // 等待正在进行的初始注入流程让出，避免卸载后又补发一次 install
    if (this.activeSetupPromise) {
      await Promise.race([
        this.activeSetupPromise.catch(() => {}),
        this.delayWithoutCancel(Math.min(this.rpcTimeoutMs, 1000)),
      ]);
    }

    const activeWs = this.ws;
    if (activeWs) {
      await this.orderedTeardownSocket(activeWs);
    }

    this.activeDisconnectTrigger?.("stopped");
    this.activeDisconnectTrigger = null;

    if (this.loopPromise) {
      await this.loopPromise.catch(() => {});
      this.loopPromise = null;
    }

    this.connected = false;
    this.activeContextIds.clear();
    this.injectedContextIds.clear();
    this.pendingContextInjections.clear();
    this.defaultInjected = false;
    this.bindingReady = false;
    this.preferDirectWs = false;
    this.setState("stopped");
  }

  /**
   * 后台主循环：轮询 Inspector 调试目标 -> 建连注入 -> 等待断线 -> 递增 `epoch` 并重试。
   */
  private async runPollLoop(): Promise<void> {
    let isReconnect = false;

    while (!this.stopped) {
      this.setState(
        isReconnect ? "reconnecting" : "waiting_target",
        isReconnect
          ? `等待 VM 重建，重新轮询 127.0.0.1:${this.localPort}/json (epoch=${this.epoch})`
          : `轮询 127.0.0.1:${this.localPort}/json`,
      );

      const target = await this.pollInspectorTarget();
      if (this.stopped) {
        break;
      }
      if (!target || !target.webSocketDebuggerUrl) {
        await this.sleepInterruptible(this.pollIntervalMs);
        continue;
      }

      let wsUrl: string;
      try {
        wsUrl = rewriteInspectorWsUrl(target.webSocketDebuggerUrl, this.localPort);
      } catch (error) {
        this.emitErrorSafely(
          error instanceof Error ? error : new Error(`重写调试地址失败：${String(error)}`),
        );
        await this.sleepInterruptible(this.pollIntervalMs);
        continue;
      }

      const connectionResult = await this.runSingleConnection(wsUrl, target);
      if (this.connectMode === "auto" && target.title === "direct-ws") {
        this.preferDirectWs = connectionResult.wasOpen;
      }
      if (this.stopped) {
        break;
      }

      if (connectionResult.wasOpen) {
        const prevEpoch = this.epoch;
        this.epoch += 1;
        isReconnect = true;
        this.emitLifecycle("ws_disconnect", connectionResult.reason, prevEpoch);
        const disconnectEvent: CdpDisconnectEvent = {
          epoch: prevEpoch,
          nextEpoch: this.epoch,
          reason: connectionResult.reason,
        };
        this.emit("disconnect", disconnectEvent);
        this.setState("reconnecting", `连接已断开（${connectionResult.reason}），准备重连`);
      }

      await this.sleepInterruptible(this.pollIntervalMs);
    }
  }

  /**
   * 探测 `/json`（回退 `/json/list`）获取调试目标；
   * 若端口已监听但不响应 HTTP `/json`（例如 LayaBox / LayaNative 等直连 WebSocket 的 V8 Inspector），
   * 自动回退为直连 `ws://127.0.0.1:<localPort>/`。
   */
  private async pollInspectorTarget(): Promise<InspectorTarget | null> {
    if (this.connectMode === "direct-ws" || (this.connectMode === "auto" && this.preferDirectWs)) {
      return {
        title: "direct-ws",
        type: "node",
        webSocketDebuggerUrl: `ws://127.0.0.1:${this.localPort}/`,
      };
    }

    const endpoints = [
      `http://127.0.0.1:${this.localPort}/json`,
      `http://127.0.0.1:${this.localPort}/json/list`,
    ];
    let sawHttpValidEmptyOrNotReady = false;
    let shouldTryDirectWs = false;

    for (const endpoint of endpoints) {
      if (this.stopped) {
        return null;
      }
      const controller = new AbortController();
      this.pollAbortController = controller;
      const timeout = setTimeout(() => controller.abort(), this.pollFetchTimeoutMs);
      timeout.unref?.();
      try {
        const response = await this.fetchImpl(endpoint, { signal: controller.signal });
        if (response.ok) {
          try {
            const json: unknown = await response.json();
            const picked = pickInspectorTarget(json);
            if (picked) {
              return picked;
            }
            if (Array.isArray(json)) {
              sawHttpValidEmptyOrNotReady = true;
            } else {
              shouldTryDirectWs = true;
            }
          } catch {
            // 返回 200 但非 JSON，可能是直连 WS 调试端口
            shouldTryDirectWs = true;
          }
          continue;
        }
        if (response.status === 502 || response.status === 503) {
          sawHttpValidEmptyOrNotReady = true;
        } else if (
          response.status === 400 ||
          response.status === 404 ||
          response.status === 426 ||
          response.status === 501
        ) {
          shouldTryDirectWs = true;
        }
      } catch (error) {
        const err = error as { name?: string; cause?: { code?: string }; code?: string };
        const code = err?.cause?.code ?? err?.code ?? "";
        if (err?.name === "AbortError") {
          shouldTryDirectWs = true;
        } else if (code !== "ECONNREFUSED") {
          // 例如 Empty reply / socket hang up，常见于直连 WebSocket 的嵌入式 Inspector
          shouldTryDirectWs = true;
        }
      } finally {
        clearTimeout(timeout);
        if (this.pollAbortController === controller) {
          this.pollAbortController = null;
        }
      }
    }

    if (
      this.connectMode === "auto" &&
      shouldTryDirectWs &&
      !sawHttpValidEmptyOrNotReady &&
      !this.stopped
    ) {
      return {
        title: "direct-ws",
        type: "node",
        webSocketDebuggerUrl: `ws://127.0.0.1:${this.localPort}/`,
      };
    }
    return null;
  }

  /**
   * 建立单次 WebSocket 会话、完成注入并一直维持直到断开或主动停止。
   */
  private async runSingleConnection(
    wsUrl: string,
    target: InspectorTarget,
  ): Promise<{ wasOpen: boolean; reason: string }> {
    this.activeContextIds.clear();
    this.injectedContextIds.clear();
    this.pendingContextInjections.clear();
    this.bindingReady = false;
    this.defaultInjected = false;
    this.initialSetupComplete = false;

    let socket: WebSocket;
    try {
      socket = new WebSocket(wsUrl);
    } catch (error) {
      return {
        wasOpen: false,
        reason: error instanceof Error ? error.message : String(error),
      };
    }

    this.ws = socket;
    let wasOpen = false;
    let closedSettled = false;

    let resolveClosed!: (reason: string) => void;
    const closedPromise = new Promise<string>((resolve) => {
      resolveClosed = (reason: string) => {
        if (closedSettled) {
          return;
        }
        closedSettled = true;
        resolve(reason);
      };
    });

    this.activeDisconnectTrigger = resolveClosed;

    let openSettled = false;
    let resolveOpen!: (ok: boolean) => void;
    const openPromise = new Promise<boolean>((resolve) => {
      resolveOpen = (ok: boolean) => {
        if (openSettled) {
          return;
        }
        openSettled = true;
        resolve(ok);
      };
    });

    const connectTimer = setTimeout(() => {
      if (!openSettled) {
        try {
          socket.close();
        } catch {
          // 忽略关闭异常
        }
        resolveOpen(false);
        resolveClosed("connect timeout");
      }
    }, this.connectTimeoutMs);
    connectTimer.unref?.();

    const onOpen = (): void => {
      clearTimeout(connectTimer);
      wasOpen = true;
      resolveOpen(true);
    };

    const onMessage = (event: MessageEvent): void => {
      this.handleWsMessage(socket, event.data);
    };

    const onClose = (event: CloseEvent): void => {
      clearTimeout(connectTimer);
      const reason = event.reason || `code=${String(event.code)}`;
      this.rejectAllPendingRpcs(new Error(`CDP WebSocket 已关闭（${reason}）`));
      resolveOpen(false);
      resolveClosed(reason);
    };

    const onError = (): void => {
      clearTimeout(connectTimer);
      const reason = "websocket error";
      this.rejectAllPendingRpcs(new Error("CDP WebSocket 发生错误"));
      resolveOpen(false);
      resolveClosed(reason);
    };

    socket.addEventListener("open", onOpen);
    socket.addEventListener("message", onMessage);
    socket.addEventListener("close", onClose);
    socket.addEventListener("error", onError);

    try {
      const opened = await openPromise;
      if (!opened || this.stopped) {
        return { wasOpen, reason: this.stopped ? "stopped" : "open failed" };
      }

      this.connected = true;
      this.emitLifecycle(
        "cdp_connected",
        target.title ? `${target.title} (${wsUrl})` : wsUrl,
        this.epoch,
      );

      const setupTask = this.installInitialHook(socket);
      this.activeSetupPromise = setupTask;
      try {
        await setupTask;
      } catch (error) {
        if (!this.stopped) {
          this.emitErrorSafely(
            error instanceof Error ? error : new Error(String(error)),
          );
          try {
            socket.close(1011, "setup failed");
          } catch {
            // 忽略异常
          }
          resolveClosed(error instanceof Error ? error.message : String(error));
        }
      } finally {
        if (this.activeSetupPromise === setupTask) {
          this.activeSetupPromise = null;
        }
      }

      if (!this.stopped && !closedSettled) {
        this.setState("capturing", `已连接 ${wsUrl} (epoch=${this.epoch})`);
      }

      const closeReason = await closedPromise;
      return { wasOpen, reason: closeReason };
    } finally {
      clearTimeout(connectTimer);
      socket.removeEventListener("open", onOpen);
      socket.removeEventListener("message", onMessage);
      socket.removeEventListener("close", onClose);
      socket.removeEventListener("error", onError);
      this.connected = false;
      this.bindingReady = false;
      this.activeDisconnectTrigger = null;
      if (this.ws === socket) {
        this.ws = null;
      }
      this.rejectAllPendingRpcs(new Error("CDP 连接已结束"));
    }
  }

  /**
   * 建连后的严格注入顺序：
   * 1. `Runtime.enable`
   * 2. `Runtime.addBinding({ name: bindingName })`
   * 3. `Runtime.evaluate({ expression: installScript, silent: true, returnByValue: true })`
   * 4. 对期间已上报的新建 `contextId` 补发幂等注入。
   */
  private async installInitialHook(socket: WebSocket): Promise<void> {
    if (this.stopped) {
      return;
    }
    await this.sendRpc(socket, "Runtime.enable", {}, this.rpcTimeoutMs);
    if (this.stopped) {
      return;
    }
    await this.sendRpc(
      socket,
      "Runtime.addBinding",
      { name: this.bindingName },
      this.rpcTimeoutMs,
    );
    this.bindingReady = true;
    if (this.stopped) {
      return;
    }
    try {
      await this.evaluateScript(socket, this.installScript, undefined, this.rpcTimeoutMs);
      this.defaultInjected = true;
      this.emitLifecycle("hook_installed", "default context", this.epoch);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (/cannot find default execution context|no default execution context/i.test(message)) {
        // 嵌入式 V8（如 LayaBox）可能不标记默认上下文，仅通过 executionContextCreated 暴露显式 contextId
        this.defaultInjected = false;
        this.emitLifecycle("no_default_context", message, this.epoch);
      } else {
        throw error;
      }
    }

    this.initialSetupComplete = true;
    const queued = [...new Set([...this.pendingContextInjections, ...this.activeContextIds])];
    this.pendingContextInjections.clear();
    for (const contextId of queued) {
      if (this.stopped) {
        break;
      }
      await this.injectIntoContext(socket, contextId);
    }
  }

  /**
   * 向指定 `executionContextId` 幂等注入 hook 脚本。
   */
  private async injectIntoContext(socket: WebSocket, contextId: number): Promise<void> {
    if (this.stopped || this.ws !== socket || socket.readyState !== WebSocket.OPEN) {
      return;
    }
    if (this.injectedContextIds.has(contextId)) {
      return;
    }
    this.injectedContextIds.add(contextId);
    try {
      await this.evaluateScript(socket, this.installScript, contextId, this.rpcTimeoutMs);
      this.emitLifecycle("hook_reinjected", `contextId=${contextId}`, this.epoch, contextId);
    } catch (error) {
      this.injectedContextIds.delete(contextId);
      if (!this.stopped) {
        this.emitErrorSafely(
          error instanceof Error
            ? error
            : new Error(`向 contextId=${contextId} 注入失败：${String(error)}`),
        );
      }
    }
  }

  /**
   * 停机阶段严格按顺序执行：`Runtime.evaluate(uninstall)` -> `Runtime.removeBinding` -> 关闭 WS。
   */
  private async orderedTeardownSocket(socket: WebSocket): Promise<void> {
    const isOpen = socket.readyState === WebSocket.OPEN;

    if (isOpen) {
      // 1. 卸载默认上下文与已注入的新上下文 Hook（每步独立超时保护）
      if (this.defaultInjected || this.injectedContextIds.size === 0) {
        try {
          await this.evaluateScript(
            socket,
            this.uninstallScript,
            undefined,
            this.uninstallTimeoutMs,
          );
        } catch {
          // VM 可能已销毁或超时，继续后续清理
        }
      }

      for (const contextId of this.injectedContextIds) {
        if (socket.readyState !== WebSocket.OPEN) {
          break;
        }
        try {
          await this.evaluateScript(
            socket,
            this.uninstallScript,
            contextId,
            this.uninstallTimeoutMs,
          );
        } catch {
          // 忽略已失效上下文的卸载异常
        }
      }

      // 2. 移除 CDP binding
      if (socket.readyState === WebSocket.OPEN) {
        try {
          await this.sendRpc(
            socket,
            "Runtime.removeBinding",
            { name: this.bindingName },
            this.uninstallTimeoutMs,
          );
        } catch {
          // 忽略移除绑定超时/失败，继续关闭 WS
        }
      }
    }

    // 3. 清理残留 RPC 并关闭 WebSocket
    this.rejectAllPendingRpcs(new Error("CDP 客户端已停止"));
    if (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING) {
      await new Promise<void>((resolve) => {
        let done = false;
        const finish = (): void => {
          if (done) {
            return;
          }
          done = true;
          clearTimeout(timer);
          socket.removeEventListener("close", finish);
          resolve();
        };
        const timer = setTimeout(finish, DEFAULT_CLOSE_TIMEOUT_MS);
        timer.unref?.();
        socket.addEventListener("close", finish);
        try {
          socket.close(1000, "capture stopped");
        } catch {
          finish();
        }
      });
    }
  }

  /**
   * 解析并分发单条 CDP WebSocket JSON 消息。
   */
  private handleWsMessage(socket: WebSocket, rawData: unknown): void {
    const text = typeof rawData === "string" ? rawData : String(rawData ?? "");
    let message: CdpMessage;
    try {
      const parsed: unknown = JSON.parse(text);
      if (!isRecord(parsed)) {
        return;
      }
      message = parsed as CdpMessage;
    } catch {
      return;
    }

    if (typeof message.id === "number") {
      const pending = this.pendingRpcs.get(message.id);
      if (!pending) {
        return;
      }
      this.pendingRpcs.delete(message.id);
      clearTimeout(pending.timer);
      if (message.error) {
        const errMsg = message.error.message || `CDP ${pending.method} 返回错误`;
        pending.reject(new Error(errMsg));
      } else {
        pending.resolve(isRecord(message.result) ? message.result : {});
      }
      return;
    }

    const method = message.method;
    const params = isRecord(message.params) ? message.params : {};

    if (method === "Runtime.bindingCalled") {
      if (params.name === this.bindingName && typeof params.payload === "string") {
        const contextId =
          typeof params.executionContextId === "number" ? params.executionContextId : undefined;
        const bindingEvent: CdpBindingEvent = {
          payload: params.payload,
          epoch: this.epoch,
          contextId,
        };
        this.emit("binding", bindingEvent);
      }
      return;
    }

    if (method === "Runtime.executionContextCreated") {
      const context = isRecord(params.context) ? params.context : null;
      const contextId = context && typeof context.id === "number" ? context.id : undefined;
      if (contextId !== undefined) {
        this.activeContextIds.add(contextId);
        this.emitStateSnapshot();
        if (
          this.bindingReady &&
          (this.defaultInjected || this.initialSetupComplete) &&
          !this.stopped
        ) {
          void this.injectIntoContext(socket, contextId);
        } else {
          this.pendingContextInjections.add(contextId);
        }
      }
      return;
    }

    if (method === "Runtime.executionContextDestroyed") {
      const contextId =
        typeof params.executionContextId === "number" ? params.executionContextId : undefined;
      if (contextId !== undefined) {
        this.activeContextIds.delete(contextId);
        this.injectedContextIds.delete(contextId);
        this.pendingContextInjections.delete(contextId);
        this.emitStateSnapshot();
      }
      return;
    }

    if (method === "Runtime.executionContextsCleared") {
      this.activeContextIds.clear();
      this.injectedContextIds.clear();
      this.pendingContextInjections.clear();
      this.emitStateSnapshot();
    }
  }

  /**
   * 执行脚本：短脚本直接单次 `Runtime.evaluate`；超长脚本自动按 `maxEvalChunkChars`
   * 分块写入临时全局 Symbol 数组并 `(0, eval)(join(""))`，避免嵌入式 V8（如 LayaBox
   * `libconch.so`）接收单帧大包触发 `libwebsockets` 缓冲上限崩溃。
   */
  private async evaluateScript(
    socket: WebSocket,
    expression: string,
    contextId: number | undefined,
    timeoutMs: number,
  ): Promise<Record<string, unknown>> {
    const baseParams: Record<string, unknown> = {
      silent: true,
      returnByValue: true,
    };
    if (typeof contextId === "number") {
      baseParams.contextId = contextId;
    }

    if (expression.length <= this.maxEvalChunkChars) {
      return this.sendRpc(
        socket,
        "Runtime.evaluate",
        { ...baseParams, expression },
        timeoutMs,
      );
    }

    const keyLit = JSON.stringify(
      `__lc_v8_chunk_${Date.now()}_${this.nextRpcId}__`,
    );
    const globalRef = 'typeof globalThis!=="undefined"?globalThis:this';

    await this.sendRpc(
      socket,
      "Runtime.evaluate",
      {
        ...baseParams,
        expression: `((g)=>{g[Symbol.for(${keyLit})]=[];})(${globalRef})`,
      },
      timeoutMs,
    );

    for (let offset = 0; offset < expression.length; offset += this.maxEvalChunkChars) {
      const chunk = expression.slice(offset, offset + this.maxEvalChunkChars);
      await this.sendRpc(
        socket,
        "Runtime.evaluate",
        {
          ...baseParams,
          expression: `((g)=>{g[Symbol.for(${keyLit})].push(${JSON.stringify(chunk)});})(${globalRef})`,
        },
        timeoutMs,
      );
    }

    return this.sendRpc(
      socket,
      "Runtime.evaluate",
      {
        ...baseParams,
        expression: `((g)=>{var k=Symbol.for(${keyLit}),a=g[k];delete g[k];return (0,eval)(a?a.join(""):"");})(${globalRef})`,
      },
      timeoutMs,
    );
  }

  /**
   * 发送一条带超时保护的 CDP JSON-RPC 请求。
   */
  private sendRpc(
    socket: WebSocket,
    method: string,
    params: Record<string, unknown>,
    timeoutMs: number,
  ): Promise<Record<string, unknown>> {
    if (socket.readyState !== WebSocket.OPEN) {
      return Promise.reject(new Error(`WebSocket 未连接，无法调用 ${method}`));
    }
    const id = this.nextRpcId++;
    const payload = JSON.stringify({ id, method, params });

    return new Promise<Record<string, unknown>>((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this.pendingRpcs.delete(id)) {
          reject(new Error(`CDP 调用 ${method} 超时（>${timeoutMs}ms）`));
        }
      }, timeoutMs);
      timer.unref?.();

      this.pendingRpcs.set(id, { method, resolve, reject, timer });
      try {
        socket.send(payload);
      } catch (error) {
        if (this.pendingRpcs.delete(id)) {
          clearTimeout(timer);
          reject(error instanceof Error ? error : new Error(String(error)));
        }
      }
    });
  }

  /**
   * 拒绝并清空所有尚未响应的 CDP RPC Promise。
   */
  private rejectAllPendingRpcs(error: Error): void {
    for (const [, pending] of this.pendingRpcs) {
      clearTimeout(pending.timer);
      pending.reject(error);
    }
    this.pendingRpcs.clear();
  }

  /**
   * 更新状态并对外发布 `"state"` 事件。
   */
  private setState(next: CdpClientState, detail?: string): void {
    this.state = next;
    const payload: CdpStateEvent = {
      state: this.state,
      epoch: this.epoch,
      activeContexts: this.activeContextIds.size,
      detail,
    };
    this.emit("state", payload);
  }

  /**
   * 仅在 `activeContexts` 数量变化时推送当前状态快照。
   */
  private emitStateSnapshot(): void {
    const payload: CdpStateEvent = {
      state: this.state,
      epoch: this.epoch,
      activeContexts: this.activeContextIds.size,
    };
    this.emit("state", payload);
  }

  /**
   * 发送内部生命周期事件。
   */
  private emitLifecycle(
    event: string,
    detail: string | undefined,
    epoch: number,
    contextId?: number,
  ): void {
    const payload: CdpLifecycleEvent = {
      event,
      detail,
      epoch,
      contextId,
    };
    this.emit("lifecycle", payload);
  }

  /**
   * 安全发射 `"error"` 事件（无监听器时避免 Node `EventEmitter` 抛未捕获异常）。
   */
  private emitErrorSafely(error: Error): void {
    if (this.listenerCount("error") > 0) {
      this.emit("error", error);
    }
  }

  /**
   * 可被 `stop()` 立即打断的休眠。
   */
  private sleepInterruptible(ms: number): Promise<void> {
    if (this.stopped) {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        if (this.sleepCancel === cancel) {
          this.sleepCancel = null;
        }
        resolve();
      }, ms);
      timer.unref?.();
      const cancel = (): void => {
        clearTimeout(timer);
        if (this.sleepCancel === cancel) {
          this.sleepCancel = null;
        }
        resolve();
      };
      this.sleepCancel = cancel;
    });
  }

  /**
   * 简单延时（用于等待在途任务超时让出）。
   */
  private delayWithoutCancel(ms: number): Promise<void> {
    return new Promise((resolve) => {
      const timer = setTimeout(resolve, ms);
      timer.unref?.();
    });
  }
}
