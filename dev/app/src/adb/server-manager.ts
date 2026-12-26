/**
 * @file ADB 守护进程连接与设备会话管理模块
 * @description
 * 基于 `@yume-chan/adb` 与 `@yume-chan/adb-server-node-tcp` 连接本机原生 adb server：
 * 1. 当连接失败且允许 `autoStartServer` 时，优先使用 `dev/libs/` 下的内置 adb 二进制兜底拉起守护进程，
 *    若内置二进制未下载则自动尝试调用系统 `PATH` 中的 `adb`；
 * 2. 连接成功后按 `device.serial`（或自动选择唯一在线设备）建立稳定 transport 与 `Adb` 实例。
 */

import { execFileSync, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { Adb, AdbServerClient, type AdbServerTransport } from "@yume-chan/adb";
import { AdbServerNodeTcpConnector } from "@yume-chan/adb-server-node-tcp";
import {
  resolveFallbackAdbPath,
  resolveRootDir,
  type AdbConfig,
  type DeviceTransportFilter,
} from "../config.ts";
import { downloadBundledAdb } from "./adb-downloader.ts";
import {
  diffDiscoveredDevices,
  mapAdbDevice,
  parseGetpropOutput,
  sortDiscoveredDevices,
  type DeviceListChangeEvent,
  type DiscoveredDevice,
} from "./device-discovery.ts";

/** 拉起本机 ADB 守护进程的默认超时时间（毫秒） */
const ADB_START_SERVER_TIMEOUT_MS = 10_000;
/** 单设备采集 `getprop` 元信息的超时时间（毫秒） */
const DEVICE_ENRICH_TIMEOUT_MS = 1500;
/** 订阅/查询的 ADB 设备状态集合 */
const TRACKED_DEVICE_STATES: readonly AdbServerClient.ConnectionState[] = [
  "device",
  "unauthorized",
  "offline",
];

/**
 * 已建立的设备连接会话句柄
 */
export interface DeviceSession {
  /** 设备序列号 */
  serial: string;
  /** 高层 `@yume-chan/adb` 实例 */
  adb: Adb;
  /** 底层 server transport（用于监听 `disconnected` 断线事件及关闭资源） */
  transport: AdbServerTransport;
}

/**
 * 可用的 ADB 二进制探测结果（供自检 `--check` 与兜底启动复用）
 */
export interface AdbBinaryProbe {
  /** 内置兜底路径是否存在 */
  fallbackExists: boolean;
  /** 内置兜底路径 */
  fallbackPath: string;
  /** 系统 PATH 中是否能找到 `adb` */
  systemAdbAvailable: boolean;
}

/**
 * `listDevices` 可选参数
 */
export interface ListDevicesOptions {
  /** 是否对在线设备并发读取 `getprop` 补全机型与系统版本，默认 true */
  enrich?: boolean;
  /** 按连接类型过滤（默认 `"any"`） */
  transport?: DeviceTransportFilter;
}

/**
 * `watchDevices` 可选参数
 */
export interface WatchDevicesOptions extends ListDevicesOptions {
  /** 用于提前取消监听的 AbortSignal */
  signal?: AbortSignal;
}

/**
 * 异步休眠工具函数。
 */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * 为 Promise 附加超时保护，超时后自动 reject 并清理定时器。
 */
async function withTimeout<T>(
  task: Promise<T>,
  timeoutMs: number,
  label: string,
): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`${label} 超时（>${timeoutMs}ms）`));
    }, timeoutMs);
    timer.unref();
  });
  try {
    return await Promise.race([task, timeoutPromise]);
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}

/**
 * 判断配置的 `adb.host` 是否指向本机回环地址。
 * 远端主机不可通过拉起本机 `adb start-server` 恢复。
 */
function isLocalAdbHost(host: string): boolean {
  const normalized = host.trim().toLowerCase();
  return (
    normalized === "127.0.0.1" ||
    normalized === "localhost" ||
    normalized === "::1" ||
    normalized === "[::1]" ||
    normalized === "0.0.0.0"
  );
}

/**
 * 异步执行 `adb -P <port> start-server`，避免同步阻塞事件循环或在 Windows 上继承句柄挂起。
 */
function spawnAdbStartServer(
  binaryPath: string,
  port: number,
  timeoutMs = ADB_START_SERVER_TIMEOUT_MS,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(binaryPath, ["-P", String(port), "start-server"], {
      stdio: "ignore",
      windowsHide: true,
    });

    let settled = false;
    const timer = setTimeout(() => {
      if (settled) {
        return;
      }
      settled = true;
      child.kill();
      reject(new Error(`启动 ADB Server 超时（>${timeoutMs}ms）：${binaryPath}`));
    }, timeoutMs);
    timer.unref();

    child.once("error", (error) => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timer);
      reject(error);
    });

    child.once("close", (code) => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timer);
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`adb start-server 异常退出（code=${String(code)}）`));
      }
    });
  });
}

/**
 * 检测本机是否安装有系统级 `adb`（仅作探测，不抛异常）。
 */
function hasSystemAdb(): boolean {
  try {
    execFileSync("adb", ["version"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

/**
 * 解析当前可用的内置兜底 `adb` 路径（支持在首次自动下载完成后立即命中新文件）。
 */
function resolveCurrentFallbackPath(adbConfig: AdbConfig): string {
  if (existsSync(adbConfig.fallbackBinaryPath)) {
    return adbConfig.fallbackBinaryPath;
  }
  return resolveFallbackAdbPath(resolveRootDir(), adbConfig.rawFallbackBinaryPath);
}

/**
 * 探测内置兜底 adb 二进制与系统 adb 的可用状态。
 */
export function probeAdbBinaries(adbConfig: AdbConfig): AdbBinaryProbe {
  const currentFallbackPath = resolveCurrentFallbackPath(adbConfig);
  return {
    fallbackExists: existsSync(currentFallbackPath),
    fallbackPath: currentFallbackPath,
    systemAdbAvailable: hasSystemAdb(),
  };
}

/**
 * ADB Server 管理器：负责守护进程保活、设备发现、实时热插拔监听与会话建连。
 */
export class AdbServerManager {
  private readonly adbConfig: AdbConfig;
  private readonly client: AdbServerClient;
  /** 记录上一次等待状态提示文本，避免每 3 秒重复刷屏 */
  private lastWaitNotice = "";

  constructor(adbConfig: AdbConfig) {
    this.adbConfig = adbConfig;

    // 使用 Node.js 原生 TCP 连接器对接本机 ADB 守护进程（默认 127.0.0.1:5037）
    const connector = new AdbServerNodeTcpConnector({
      host: adbConfig.host,
      port: adbConfig.port,
    });
    this.client = new AdbServerClient(connector);
  }

  /**
   * 尝试连接 ADB Server；若连接失败且开启 `autoStartServer`，自动按优先级拉起守护进程：
   * 1. 内置兜底二进制（`dev/libs/adb` 或 `libs/adb`，Windows 下匹配 `.exe`）；
   * 2. 系统环境变量 `PATH` 中的 `adb`；
   * 3. 若均不存在且未设置 `LOGCATAPULT_NO_AUTO_DOWNLOAD=1`，自动下载官方 Platform-Tools。
   */
  async ensureServerRunning(): Promise<number> {
    try {
      return await this.client.getVersion();
    } catch (firstError) {
      if (!this.adbConfig.autoStartServer) {
        throw new Error(
          `无法连接 ADB Server（${this.adbConfig.host}:${this.adbConfig.port}），且已禁用 autoStartServer。`,
          { cause: firstError },
        );
      }
      if (!isLocalAdbHost(this.adbConfig.host)) {
        throw new Error(
          `无法连接远端 ADB Server（${this.adbConfig.host}:${this.adbConfig.port}），跳过自动拉起本机守护进程。`,
          { cause: firstError },
        );
      }
    }

    const starterBinary = await this.ensureAdbBinary();
    console.log(
      `[adb] 未检测到运行中的守护进程，尝试使用 ${starterBinary} 拉起 adb server（端口 ${this.adbConfig.port}）...`,
    );

    await spawnAdbStartServer(starterBinary, this.adbConfig.port);

    // 守护进程刚启动时端口可能尚未完全监听，进行有限次短间隔探测
    const maxAttempts = 6;
    let lastError: unknown;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const version = await this.client.getVersion();
        console.log(`[adb] 守护进程已就绪（协议版本 ${version}）`);
        return version;
      } catch (error) {
        lastError = error;
        await sleep(300 * attempt);
      }
    }

    throw new Error(
      `已尝试启动 ADB Server，但仍无法连接 ${this.adbConfig.host}:${this.adbConfig.port}。`,
      { cause: lastError },
    );
  }

  /**
   * 发现当前连接的全部 Android 设备，并可选并发采集在线设备的 `getprop` 详情。
   */
  async listDevices(options: ListDevicesOptions = {}): Promise<DiscoveredDevice[]> {
    const enrich = options.enrich ?? true;
    const transportFilter = options.transport ?? "any";
    const rawDevices = await this.client.getDevices(TRACKED_DEVICE_STATES);
    const enriched = await this.enrichDeviceList(rawDevices, enrich);
    const filtered =
      transportFilter === "any"
        ? enriched
        : enriched.filter((device) => device.connectionType === transportFilter);
    return sortDiscoveredDevices(filtered);
  }

  /**
   * 基于 `track-devices` 持续监听设备热插拔与授权状态变化。
   * 首次建立后会立即回调一次当前快照，并缓存已在线设备的 `getprop` 属性避免重复查询。
   */
  async watchDevices(
    onChange: (event: DeviceListChangeEvent) => void,
    options: WatchDevicesOptions = {},
  ): Promise<{ stop: () => Promise<void> }> {
    const enrich = options.enrich ?? true;
    const transportFilter = options.transport ?? "any";
    const propsCache = new Map<string, Record<string, string>>();
    let stopped = false;
    let previousSnapshot: DiscoveredDevice[] = [];
    let emitChain: Promise<void> = Promise.resolve();

    const observer = await this.client.trackDevices({
      includeStates: TRACKED_DEVICE_STATES,
      signal: options.signal,
    });

    const handleSnapshot = async (
      rawDevices: readonly AdbServerClient.Device[],
      isInitial: boolean,
    ): Promise<void> => {
      if (stopped) {
        return;
      }
      // 清理已消失或 transportId 变更的缓存键，避免长期监听内存累积
      const activeKeys = new Set(rawDevices.map((d) => `${d.serial}:${d.transportId.toString()}`));
      for (const cachedKey of propsCache.keys()) {
        if (!activeKeys.has(cachedKey)) {
          propsCache.delete(cachedKey);
        }
      }

      const enriched = await this.enrichDeviceList(rawDevices, enrich, propsCache);
      if (stopped) {
        return;
      }
      const filtered =
        transportFilter === "any"
          ? enriched
          : enriched.filter((device) => device.connectionType === transportFilter);
      const nextSnapshot = sortDiscoveredDevices(filtered);
      const event = diffDiscoveredDevices(previousSnapshot, nextSnapshot);
      previousSnapshot = nextSnapshot;

      if (isInitial || event.added.length > 0 || event.removed.length > 0 || event.updated.length > 0) {
        onChange(event);
      }
    };

    const enqueueSnapshot = (
      rawDevices: readonly AdbServerClient.Device[],
      isInitial: boolean,
    ): void => {
      emitChain = emitChain
        .then(() => handleSnapshot(rawDevices, isInitial))
        .catch((error: unknown) => {
          if (!stopped) {
            const message = error instanceof Error ? error.message : String(error);
            console.error(`[adb] 处理设备列表变更异常：${message}`);
          }
        });
    };

    observer.onListChange((devices) => {
      enqueueSnapshot(devices, false);
    });
    observer.onError((error) => {
      if (!stopped) {
        console.error(`[adb] 设备监听连接异常：${error.message}`);
      }
    });

    await handleSnapshot(observer.current, true);

    return {
      stop: async () => {
        if (stopped) {
          return;
        }
        stopped = true;
        await observer.stop();
        await emitChain;
      },
    };
  }

  /**
   * 连接指定目标设备并建立 `Adb` 实例。
   * 若提供 `transportId`，优先按 `transportId` 精确绑定，避免同名重连竞态。
   */
  async connectDevice(target: { serial: string; transportId?: bigint }): Promise<DeviceSession> {
    const selector =
      target.transportId !== undefined
        ? { transportId: target.transportId }
        : { serial: target.serial };
    const transport = await this.client.createTransport(selector);
    const adb = new Adb(transport);
    this.clearWaitNotice();
    console.log(`[adb] 已连接设备：${target.serial}（transportId=${transport.transportId}）`);

    return {
      serial: target.serial,
      adb,
      transport,
    };
  }

  /**
   * 仅在等待状态描述发生变化时输出日志，避免轮询重连时重复刷屏。
   */
  logWaitNotice(message: string): void {
    if (message === this.lastWaitNotice) {
      return;
    }
    this.lastWaitNotice = message;
    console.log(message);
  }

  /**
   * 重置等待状态去重缓存（设备连接成功后调用）。
   */
  clearWaitNotice(): void {
    this.lastWaitNotice = "";
  }

  /**
   * 并发补全在线设备的 `getprop` 元信息（带超时与临时 transport 回收保护）。
   */
  private async enrichDeviceList(
    rawDevices: readonly AdbServerClient.Device[],
    enrich: boolean,
    propsCache?: Map<string, Record<string, string>>,
  ): Promise<DiscoveredDevice[]> {
    return Promise.all(
      rawDevices.map(async (raw) => {
        if (!enrich || raw.state !== "device") {
          return mapAdbDevice(raw);
        }

        const cacheKey = `${raw.serial}:${raw.transportId.toString()}`;
        const cached = propsCache?.get(cacheKey);
        if (cached) {
          return mapAdbDevice(raw, cached);
        }

        const props = await this.fetchDeviceProps(raw.transportId);
        if (props && propsCache) {
          propsCache.set(cacheKey, props);
        }
        return mapAdbDevice(raw, props);
      }),
    );
  }

  /**
   * 通过临时 transport 读取设备端 `getprop` 输出；失败或超时时静默返回 `undefined`。
   */
  private async fetchDeviceProps(
    transportId: bigint,
  ): Promise<Record<string, string> | undefined> {
    let transport: AdbServerTransport | null = null;
    try {
      const readTask = async (): Promise<Record<string, string>> => {
        transport = await this.client.createTransport({ transportId });
        const adb = new Adb(transport);
        const output = await adb.subprocess.noneProtocol.spawnWaitText(["getprop"]);
        return parseGetpropOutput(output);
      };
      return await withTimeout(readTask(), DEVICE_ENRICH_TIMEOUT_MS, "读取设备属性");
    } catch {
      return undefined;
    } finally {
      if (transport) {
        try {
          await (transport as AdbServerTransport).close();
        } catch {
          // 忽略已关闭或断线 transport 的清理错误
        }
      }
    }
  }

  /**
   * 校验无线调试主机端口地址（拒绝空白字符、控制字符或 `-` 开头防止参数注入）。
   */
  private validateWirelessAddress(rawAddress: string): string {
    const address = rawAddress.trim();
    if (!address || address.startsWith("-") || /[\s\u0000-\u001f]/.test(address)) {
      throw new Error(`非法的无线设备地址："${rawAddress}"（示例：192.168.1.10:5555）`);
    }
    return address;
  }

  /**
   * 获取当前 ADB Server 配置端口。
   */
  get adbPort(): number {
    return this.adbConfig.port;
  }

  /**
   * 获取当前 ADB Server 配置主机地址。
   */
  get adbHost(): string {
    return this.adbConfig.host;
  }

  /**
   * 无线连接设备（等价于 `adb connect <address>`）。
   */
  async wirelessConnect(address: string): Promise<void> {
    const normalized = this.validateWirelessAddress(address);
    await this.client.wireless.connect(normalized);
  }

  /**
   * 断开无线连接设备（等价于 `adb disconnect <address>`）。
   */
  async wirelessDisconnect(address: string): Promise<void> {
    const normalized = this.validateWirelessAddress(address);
    await this.client.wireless.disconnect(normalized);
  }

  /**
   * Android 11+ 无线调试配对（等价于 `adb pair <address> <code>`）。
   */
  async wirelessPair(address: string, code: string): Promise<void> {
    const normalized = this.validateWirelessAddress(address);
    const trimmedCode = code.trim();
    if (!/^\d{6}$/.test(trimmedCode)) {
      throw new Error("无线配对码必须是 6 位数字。");
    }
    await this.client.wireless.pair(normalized, trimmedCode);
  }

  /**
   * 异步确保存在可用的 `adb` 可执行文件路径（内置兜底优先，其次系统 PATH，缺失时按需自动下载官方 Platform-Tools）。
   */
  async ensureAdbBinary(): Promise<string> {
    const currentFallback = resolveCurrentFallbackPath(this.adbConfig);
    if (existsSync(currentFallback)) {
      return currentFallback;
    }
    if (hasSystemAdb()) {
      return "adb";
    }
    if (process.env.LOGCATAPULT_NO_AUTO_DOWNLOAD === "1") {
      throw new Error(
        `无法连接本机 ADB Server（${this.adbConfig.host}:${this.adbConfig.port}），` +
          `且未找到内置兜底二进制（${currentFallback}）或系统 adb。` +
          `请运行 node dev/scripts/src/download-adb.ts 下载内置 adb，或安装 Android Platform-Tools。`,
      );
    }
    console.log("[adb] 本机未检测到 adb，正在自动下载官方 Android Platform-Tools 到本地目录...");
    return downloadBundledAdb({ rootDir: resolveRootDir() });
  }

  /**
   * 解析当前可用的 `adb` 可执行文件路径（内置兜底优先，其次系统 PATH）。
   */
  resolveAdbBinary(): string {
    return this.selectStarterBinary();
  }

  /**
   * 选择用于拉起 ADB Server 的可执行文件路径。
   */
  private selectStarterBinary(): string {
    const currentFallback = resolveCurrentFallbackPath(this.adbConfig);
    if (existsSync(currentFallback)) {
      return currentFallback;
    }
    if (hasSystemAdb()) {
      return "adb";
    }
    throw new Error(
      `无法连接本机 ADB Server（${this.adbConfig.host}:${this.adbConfig.port}），` +
        `且未找到内置兜底二进制（${currentFallback}）或系统 adb。` +
        `请运行 node dev/scripts/src/download-adb.ts 下载内置 adb，或安装 Android Platform-Tools。`,
    );
  }
}
