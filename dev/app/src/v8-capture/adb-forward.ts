/**
 * @file ADB 端口转发与可选强杀冷启动管理模块
 * @description
 * 复用 {@link AdbServerManager}（内置兜底 ADB 二进制解析、远程 `-H` 与端口 `-P` 参数、设备传输连接），
 * 全部宿主机 `adb` 调用均采用 `execFile` 数组参数执行（严禁 shell 字符串拼接），
 * 并对设备序列号、端口号及 Android 应用包名进行严格白名单校验，防止命令注入。
 */

import { execFile } from "node:child_process";
import type { AdbServerManager } from "../adb/server-manager.ts";

/** 宿主机 `adb forward` 默认命令超时时间（毫秒） */
const DEFAULT_ADB_FORWARD_TIMEOUT_MS = 10_000;

/** 严格 Android 应用包名正则（至少两段点分标识符，禁止空白与特殊字符） */
export const ANDROID_PACKAGE_NAME_REGEX = /^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z0-9_]+)+$/;

/** 设备序列号安全正则（不允许空白、控制字符或以 `-` 开头） */
const SAFE_SERIAL_REGEX = /^[^\s\u0000-\u001f-]+[^\s\u0000-\u001f]*$/;

/** `setupForward` 返回结果 */
export interface ForwardResult {
  /** 宿主机本地监听端口 */
  localPort: number;
  /** 设备端目标端口 */
  remotePort: number;
}

/** 抽象 `execFile` 执行结果 */
export interface ExecFileOutput {
  stdout: string;
  stderr: string;
}

/** 可注入的 `execFile` 执行函数签名（便于单元测试 mock） */
export type ExecFileFn = (
  file: string,
  args: readonly string[],
  options: { timeout: number; windowsHide: boolean },
) => Promise<ExecFileOutput>;

/** {@link AdbForwardManager} 可选依赖注入 */
export interface AdbForwardManagerDeps {
  execFileFn?: ExecFileFn;
  timeoutMs?: number;
}

/** V8 抓包会话依赖的最小 ADB 转发/冷启动接口（便于测试替身注入） */
export interface V8AdbForwarder {
  setupForward(serial: string, remotePort: number, localPort?: number): Promise<ForwardResult>;
  removeForward(serial: string, localPort: number): Promise<void>;
  coldStartApp(serial: string, packageName: string): Promise<void>;
}

/**
 * 判断 `adb.host` 是否指向本机回环地址。
 */
export function isLocalAdbHost(host: string): boolean {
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
 * 校验设备序列号是否合法（拒绝空串、前导 `-`、空白与控制字符）。
 */
export function validateSerial(rawSerial: string): string {
  const serial = rawSerial.trim();
  if (!serial || !SAFE_SERIAL_REGEX.test(serial)) {
    throw new Error(`非法的设备序列号："${rawSerial}"`);
  }
  return serial;
}

/**
 * 校验端口号是否合法。
 */
export function validatePort(port: number, allowZero = false): number {
  const min = allowZero ? 0 : 1;
  if (!Number.isInteger(port) || port < min || port > 65535) {
    throw new Error(`无效端口号：${String(port)}（应为 ${min} ~ 65535 的整数）`);
  }
  return port;
}

/**
 * 严格校验 Android 应用包名，防止参数或命令注入。
 */
export function validatePackageName(rawPackageName: string): string {
  const packageName = rawPackageName.trim();
  if (!ANDROID_PACKAGE_NAME_REGEX.test(packageName)) {
    throw new Error(`非法的 Android 包名："${rawPackageName}"（示例：com.example.game）`);
  }
  return packageName;
}

/**
 * 构建 `adb` 公共连接参数：
 * - 非回环主机时追加 `-H <host>`
 * - 始终追加 `-P <port>`
 * - 若提供 `serial` 则追加 `-s <serial>`
 */
export function buildAdbBaseArgs(host: string, port: number, serial?: string): string[] {
  const args: string[] = [];
  const trimmedHost = host.trim();
  if (trimmedHost && !isLocalAdbHost(trimmedHost)) {
    args.push("-H", trimmedHost);
  }
  args.push("-P", String(validatePort(port, false)));
  if (serial !== undefined) {
    args.push("-s", validateSerial(serial));
  }
  return args;
}

/**
 * 解析 `adb forward tcp:<local> tcp:<remote>` stdout 中返回的分配端口。
 */
export function parseForwardedPort(stdout: string, requestedLocalPort: number): number {
  const trimmed = stdout.trim();
  if (trimmed) {
    const match = trimmed.match(/\b(\d{1,5})\b/);
    if (match) {
      const parsed = Number.parseInt(match[1], 10);
      if (Number.isInteger(parsed) && parsed >= 1 && parsed <= 65535) {
        return parsed;
      }
    }
  }
  if (requestedLocalPort >= 1 && requestedLocalPort <= 65535) {
    return requestedLocalPort;
  }
  throw new Error(`无法从 adb forward 输出解析本地端口：${JSON.stringify(stdout)}`);
}

/**
 * 默认 `execFile` Promise 封装（严格禁用 shell）。
 */
function defaultExecFile(
  file: string,
  args: readonly string[],
  options: { timeout: number; windowsHide: boolean },
): Promise<ExecFileOutput> {
  return new Promise((resolve, reject) => {
    execFile(
      file,
      [...args],
      {
        encoding: "utf8",
        timeout: options.timeout,
        windowsHide: options.windowsHide,
        shell: false,
      },
      (error, stdout, stderr) => {
        if (error) {
          const detail = [stderr, stdout].map((s) => String(s ?? "").trim()).filter(Boolean).join(" | ");
          const suffix = detail ? ` (${detail})` : "";
          reject(new Error(`执行 ${file} ${args.join(" ")} 失败：${error.message}${suffix}`, { cause: error }));
          return;
        }
        resolve({
          stdout: String(stdout ?? ""),
          stderr: String(stderr ?? ""),
        });
      },
    );
  });
}

/**
 * 判断 `adb forward --remove` 错误是否属于端口本就不存在的幂等场景。
 */
function isListenerMissingError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /listener\s+['"]?tcp:\d+['"]?\s+not\s+found|not\s+found/i.test(message);
}

/**
 * 基于 {@link AdbServerManager} 的 ADB 端口转发与冷启动管理器。
 */
export class AdbForwardManager implements V8AdbForwarder {
  private readonly serverManager: AdbServerManager;
  private readonly execFileFn: ExecFileFn;
  private readonly timeoutMs: number;

  constructor(serverManager: AdbServerManager, deps: AdbForwardManagerDeps = {}) {
    this.serverManager = serverManager;
    this.execFileFn = deps.execFileFn ?? defaultExecFile;
    this.timeoutMs = deps.timeoutMs ?? DEFAULT_ADB_FORWARD_TIMEOUT_MS;
  }

  /**
   * 建立 `adb forward tcp:<localPort> tcp:<remotePort>` 端口转发。
   * 当 `localPort` 为 `0` 或未指定时，由 adb 自动分配空闲本地端口并从 stdout 解析返回。
   */
  async setupForward(
    serial: string,
    remotePort: number,
    localPort = 0,
  ): Promise<ForwardResult> {
    const validSerial = validateSerial(serial);
    const validRemotePort = validatePort(remotePort, false);
    const validLocalPort = validatePort(localPort, true);

    await this.serverManager.ensureServerRunning();
    const adbBinary = await this.serverManager.ensureAdbBinary();
    const baseArgs = buildAdbBaseArgs(
      this.serverManager.adbHost,
      this.serverManager.adbPort,
      validSerial,
    );
    const args = [
      ...baseArgs,
      "forward",
      `tcp:${validLocalPort}`,
      `tcp:${validRemotePort}`,
    ];

    const { stdout } = await this.execFileFn(adbBinary, args, {
      timeout: this.timeoutMs,
      windowsHide: true,
    });
    const boundLocalPort = parseForwardedPort(stdout, validLocalPort);
    return {
      localPort: boundLocalPort,
      remotePort: validRemotePort,
    };
  }

  /**
   * 移除 `adb forward --remove tcp:<localPort>` 端口转发。
   * 监听本不存在时视为已清理并静默返回。
   */
  async removeForward(serial: string, localPort: number): Promise<void> {
    const validSerial = validateSerial(serial);
    const validLocalPort = validatePort(localPort, false);

    const adbBinary = await this.serverManager.ensureAdbBinary();
    const baseArgs = buildAdbBaseArgs(
      this.serverManager.adbHost,
      this.serverManager.adbPort,
      validSerial,
    );
    const args = [...baseArgs, "forward", "--remove", `tcp:${validLocalPort}`];

    try {
      await this.execFileFn(adbBinary, args, {
        timeout: this.timeoutMs,
        windowsHide: true,
      });
    } catch (error) {
      if (isListenerMissingError(error)) {
        return;
      }
      throw error;
    }
  }

  /**
   * 强杀并冷启动目标 Android 应用（通过短连接 {@link AdbServerManager.connectDevice} 执行，不干扰常驻采集流）。
   */
  async coldStartApp(serial: string, packageName: string): Promise<void> {
    const validSerial = validateSerial(serial);
    const validPackage = validatePackageName(packageName);

    const session = await this.serverManager.connectDevice({ serial: validSerial });
    try {
      await session.adb.subprocess.noneProtocol.spawnWaitText([
        "am",
        "force-stop",
        validPackage,
      ]);
      await session.adb.subprocess.noneProtocol.spawnWaitText([
        "monkey",
        "-p",
        validPackage,
        "-c",
        "android.intent.category.LAUNCHER",
        "1",
      ]);
    } finally {
      try {
        await session.transport.close();
      } catch {
        // 忽略临时 transport 关闭异常
      }
    }
  }
}
