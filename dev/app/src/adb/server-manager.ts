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
import type { AdbConfig } from "../config.ts";

/** 拉起本机 ADB 守护进程的默认超时时间（毫秒） */
const ADB_START_SERVER_TIMEOUT_MS = 10_000;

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
 * 异步休眠工具函数。
 */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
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
 * 探测内置兜底 adb 二进制与系统 adb 的可用状态。
 */
export function probeAdbBinaries(adbConfig: AdbConfig): AdbBinaryProbe {
  return {
    fallbackExists: existsSync(adbConfig.fallbackBinaryPath),
    fallbackPath: adbConfig.fallbackBinaryPath,
    systemAdbAvailable: hasSystemAdb(),
  };
}

/**
 * ADB Server 管理器
 */
export class AdbServerManager {
  private readonly adbConfig: AdbConfig;
  private readonly preferredSerial: string;
  private readonly client: AdbServerClient;
  /** 记录上一次等待状态提示文本，避免每 3 秒重复刷屏 */
  private lastWaitNotice = "";

  constructor(adbConfig: AdbConfig, preferredSerial: string) {
    this.adbConfig = adbConfig;
    this.preferredSerial = preferredSerial;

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
   * 2. 系统环境变量 `PATH` 中的 `adb`。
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

    const starterBinary = this.selectStarterBinary();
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
   * 查询在线授权设备并建立连接会话。
   * 若暂未找到匹配设备，返回 `null` 由上层重连循环按 `reconnectIntervalMs` 重试。
   */
  async tryConnectDevice(): Promise<DeviceSession | null> {
    const devices = await this.client.getDevices(["device", "unauthorized", "offline"]);
    const onlineDevices = devices.filter((device) => device.state === "device");

    if (devices.length === 0) {
      this.logWaitNotice("[adb] 当前未检测到任何设备，等待连接...");
      return null;
    }

    // 优先给出未授权/离线设备提示，帮助用户快速排查 USB 调试弹窗
    const target = this.preferredSerial
      ? devices.find((device) => device.serial === this.preferredSerial)
      : onlineDevices[0];

    if (!target) {
      if (this.preferredSerial) {
        this.logWaitNotice(
          `[adb] 未找到指定序列号设备 ${this.preferredSerial}，当前在线：${onlineDevices.map((d) => d.serial).join(", ") || "无"}`,
        );
      } else {
        this.logWaitNotice(
          `[adb] 检测到设备但均未处于就绪状态（${devices.map((d) => `${d.serial}:${d.state}`).join(", ")}），请在手机上确认 USB 调试授权。`,
        );
      }
      return null;
    }

    if (target.state !== "device") {
      this.logWaitNotice(
        `[adb] 目标设备 ${target.serial} 当前状态为 ${target.state}，等待变为 device...`,
      );
      return null;
    }

    this.lastWaitNotice = "";

    if (!this.preferredSerial && onlineDevices.length > 1) {
      console.log(
        `[adb] 检测到多台在线设备（${onlineDevices.map((d) => d.serial).join(", ")}），当前未指定 device.serial，已自动选择首台设备：${target.serial}`,
      );
    }

    const transport = await this.client.createTransport({ serial: target.serial });
    const adb = new Adb(transport);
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
  private logWaitNotice(message: string): void {
    if (message === this.lastWaitNotice) {
      return;
    }
    this.lastWaitNotice = message;
    console.log(message);
  }

  /**
   * 选择用于拉起 ADB Server 的可执行文件路径。
   */
  private selectStarterBinary(): string {
    if (existsSync(this.adbConfig.fallbackBinaryPath)) {
      return this.adbConfig.fallbackBinaryPath;
    }
    if (hasSystemAdb()) {
      return "adb";
    }
    throw new Error(
      `无法连接本机 ADB Server（${this.adbConfig.host}:${this.adbConfig.port}），` +
        `且未找到内置兜底二进制（${this.adbConfig.fallbackBinaryPath}）或系统 adb。` +
        `请运行 node dev/scripts/src/download-adb.ts 下载内置 adb，或安装 Android Platform-Tools。`,
    );
  }
}
