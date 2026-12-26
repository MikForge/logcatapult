/**
 * @file ADB 快捷工具箱与底部命令执行台后端服务
 * @description
 * 封装所有独立短连接 ADB 操作（设备硬件概况、包管理、应用启停清数据、按键/文本/DeepLink 注入、
 * 实时截屏、纯协议推送安装 APK、无线 TCP5555 开启、设备重启）以及底部常驻命令行执行引擎
 * （同时支持 `shell` 设备端命令与 `adb` 宿主机命令，内置超时、取消与输出截断保护）。
 */

import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { Adb } from "@yume-chan/adb";
import { ReadableStream } from "@yume-chan/stream-extra";
import type { DiscoveredDevice } from "../adb/device-discovery.ts";
import type { AdbServerManager } from "../adb/server-manager.ts";

/** 合法 Android 应用包名正则 */
const SAFE_PACKAGE_REGEX = /^[a-zA-Z0-9._:]+$/;
/** PNG 文件头魔数 */
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
/** 单次控制台命令最大输出字节上限（512 KB） */
const MAX_COMMAND_OUTPUT_BYTES = 512 * 1024;
/** 单次控制台命令默认超时时间（15 秒） */
const DEFAULT_COMMAND_TIMEOUT_MS = 15_000;

/** 设备详细概况 */
export interface DeviceDetailsInfo {
  serial: string;
  batteryLevel: number | null;
  batteryCharging: boolean | null;
  screenSize: string;
  screenDensity: string;
  wlanIp: string;
  uptime: string;
  dataStorage: string;
  fingerprint: string;
  abi: string;
}

/** 支持的应用快捷操作 */
export type PackageAction = "start" | "force-stop" | "clear" | "app-info";

/** 支持的设备快捷控制操作 */
export type DeviceControlAction =
  | "key"
  | "text"
  | "deeplink"
  | "tcpip5555"
  | "clear-logcat"
  | "reboot"
  | "reboot-bootloader"
  | "reboot-recovery";

/** 常用按键白名单 */
const ALLOWED_KEYEVENTS: Record<string, string> = {
  HOME: "KEYCODE_HOME",
  BACK: "KEYCODE_BACK",
  APP_SWITCH: "KEYCODE_APP_SWITCH",
  POWER: "KEYCODE_POWER",
  VOLUME_UP: "KEYCODE_VOLUME_UP",
  VOLUME_DOWN: "KEYCODE_VOLUME_DOWN",
  ENTER: "KEYCODE_ENTER",
};

/** 底部命令执行模式 */
export type ConsoleCommandMode = "shell" | "adb";

/** 底部命令执行结果 */
export interface ConsoleCommandResult {
  mode: ConsoleCommandMode;
  normalizedCommand: string;
  output: string;
  durationMs: number;
  exitCode: number | null;
  timedOut: boolean;
  truncated: boolean;
}

/**
 * 清洗文件名中的非法字符。
 */
function sanitizeFileToken(value: string): string {
  return value.replace(/[^a-zA-Z0-9._-]/g, "_");
}

/**
 * 生成时间戳文件名片段 `YYYY-MM-DD_HH-mm-ss`。
 */
function formatFileTimestamp(date: Date): string {
  const y = String(date.getFullYear());
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  const ss = String(date.getSeconds()).padStart(2, "0");
  return `${y}-${m}-${d}_${hh}-${mm}-${ss}`;
}

/**
 * 使用独立短连接执行单次设备端 ADB 操作，确保不影响正在运行的 Logcat 采集会话。
 */
export async function withDeviceSession<T>(
  serverManager: AdbServerManager,
  serial: string,
  fn: (adb: Adb) => Promise<T>,
  transportId?: bigint,
): Promise<T> {
  const session = await serverManager.connectDevice({ serial, transportId });
  try {
    return await fn(session.adb);
  } finally {
    try {
      await session.transport.close();
    } catch {
      // 忽略关闭瞬间的断开错误
    }
  }
}

/**
 * 单引号 shell 转义，避免输入文本或 URL 被设备端 `/system/bin/sh` 注入执行。
 */
function shellQuote(value: string): string {
  return `'${value.replaceAll("'", `'\\''`)}'`;
}

/**
 * 采集设备硬件与系统详细概况（电池、屏幕、IP、运行时长、存储、指纹）。
 */
export async function getDeviceDetails(
  adb: Adb,
  device?: DiscoveredDevice,
): Promise<DeviceDetailsInfo> {
  const runSafe = async (args: string[]): Promise<string> => {
    try {
      return (await adb.subprocess.noneProtocol.spawnWaitText(args)).trim();
    } catch {
      return "";
    }
  };

  const [batteryText, sizeText, densityText, ipText, uptimeText, dfText, fingerprint, abi] =
    await Promise.all([
      runSafe(["dumpsys", "battery"]),
      runSafe(["wm", "size"]),
      runSafe(["wm", "density"]),
      runSafe(["ip", "-f", "inet", "addr", "show", "wlan0"]),
      runSafe(["uptime"]),
      runSafe(["df", "-h", "/data"]),
      runSafe(["getprop", "ro.build.fingerprint"]),
      runSafe(["getprop", "ro.product.cpu.abi"]),
    ]);

  const levelMatch = /level:\s*(\d+)/.exec(batteryText);
  const batteryLevel = levelMatch ? Number.parseInt(levelMatch[1], 10) : null;
  const batteryCharging = batteryText
    ? /AC powered:\s*true|USB powered:\s*true|Wireless powered:\s*true/i.test(batteryText)
    : null;

  const sizeMatch = /Override size:\s*(\S+)|Physical size:\s*(\S+)/.exec(sizeText);
  const screenSize = sizeMatch ? (sizeMatch[1] ?? sizeMatch[2] ?? "-") : "-";

  const densityMatch = /Override density:\s*(\d+)|Physical density:\s*(\d+)/.exec(densityText);
  const screenDensity = densityMatch ? `${densityMatch[1] ?? densityMatch[2]} dpi` : "-";

  const ipMatch = /inet\s+(\d+\.\d+\.\d+\.\d+)/.exec(ipText);
  const wlanIp = ipMatch ? ipMatch[1] : "-";

  let dataStorage = "-";
  const dfLines = dfText.split(/\r?\n/).filter(Boolean);
  if (dfLines.length >= 2) {
    const cols = dfLines[dfLines.length - 1].trim().split(/\s+/);
    if (cols.length >= 5) {
      dataStorage = `${cols[2]} / ${cols[1]} (${cols[4]})`;
    }
  }

  return {
    serial: device?.serial ?? adb.serial,
    batteryLevel,
    batteryCharging,
    screenSize,
    screenDensity,
    wlanIp,
    uptime: uptimeText || "-",
    dataStorage,
    fingerprint: fingerprint || "-",
    abi: abi || device?.abi || "-",
  };
}

/**
 * 读取设备已安装包名列表。
 */
export async function listPackages(adb: Adb, thirdPartyOnly = true): Promise<string[]> {
  const args = thirdPartyOnly ? ["pm", "list", "packages", "-3"] : ["pm", "list", "packages"];
  const output = await adb.subprocess.noneProtocol.spawnWaitText(args);
  const packages: string[] = [];
  for (const line of output.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (trimmed.startsWith("package:")) {
      const pkg = trimmed.slice("package:".length).trim();
      if (pkg) {
        packages.push(pkg);
      }
    }
  }
  return packages.sort((a, b) => a.localeCompare(b));
}

/**
 * 对指定应用执行快捷操作（启动 / 强停 / 清除数据 / 打开系统应用详情页）。
 */
export async function runPackageAction(
  adb: Adb,
  packageName: string,
  action: PackageAction,
): Promise<string> {
  const pkg = packageName.trim();
  if (!pkg || !SAFE_PACKAGE_REGEX.test(pkg)) {
    throw new Error(`非法的应用包名："${packageName}"`);
  }

  if (action === "force-stop") {
    const out = await adb.subprocess.noneProtocol.spawnWaitText(["am", "force-stop", pkg]);
    return out.trim() || `已强行停止 ${pkg}`;
  }

  if (action === "clear") {
    const out = await adb.subprocess.noneProtocol.spawnWaitText(["pm", "clear", pkg]);
    return out.trim() || `已清除 ${pkg} 数据`;
  }

  if (action === "app-info") {
    const out = await adb.subprocess.noneProtocol.spawnWaitText([
      "am",
      "start",
      "-a",
      "android.settings.APPLICATION_DETAILS_SETTINGS",
      "-d",
      `package:${pkg}`,
    ]);
    return out.trim() || `已打开 ${pkg} 应用详情页`;
  }

  // start：优先解析主启动 Activity 再调用 am start，回退 monkey
  try {
    const resolved = await adb.subprocess.noneProtocol.spawnWaitText([
      "cmd",
      "package",
      "resolve-activity",
      "--brief",
      pkg,
    ]);
    const component = resolved
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .pop();
    if (component && component.includes("/")) {
      const out = await adb.subprocess.noneProtocol.spawnWaitText([
        "am",
        "start",
        "-n",
        component,
      ]);
      return out.trim() || `已启动 ${component}`;
    }
  } catch {
    // 老版本 Android 不支持 cmd package，回退 monkey
  }

  const out = await adb.subprocess.noneProtocol.spawnWaitText([
    "monkey",
    "-p",
    pkg,
    "-c",
    "android.intent.category.LAUNCHER",
    "1",
  ]);
  return out.trim() || `已尝试启动 ${pkg}`;
}

/**
 * 执行设备快捷控制操作（按键、输入文本、打开 DeepLink、TCP5555、清日志、重启）。
 */
export async function runDeviceControl(
  adb: Adb,
  action: DeviceControlAction,
  value?: string,
): Promise<string> {
  switch (action) {
    case "key": {
      const key = (value ?? "").trim().toUpperCase();
      const keyCode = ALLOWED_KEYEVENTS[key];
      if (!keyCode) {
        throw new Error(`不支持的按键指令："${value ?? ""}"`);
      }
      await adb.subprocess.noneProtocol.spawnWaitText(["input", "keyevent", keyCode]);
      return `已发送按键 ${key}`;
    }

    case "text": {
      const text = value ?? "";
      if (!text) {
        throw new Error("请输入要发送的文本内容。");
      }
      // Android `input text` 中空格需转义为 `%s`
      const escaped = text.replaceAll(" ", "%s");
      await adb.subprocess.noneProtocol.spawnWaitText([
        "input",
        "text",
        shellQuote(escaped),
      ]);
      return `已注入文本（${text.length} 字符）`;
    }

    case "deeplink": {
      const uri = (value ?? "").trim();
      if (!uri || !/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(uri)) {
        throw new Error("请输入合法的 DeepLink 或 URL（需包含 scheme://）。");
      }
      const out = await adb.subprocess.noneProtocol.spawnWaitText([
        "am",
        "start",
        "-a",
        "android.intent.action.VIEW",
        "-d",
        shellQuote(uri),
      ]);
      return out.trim() || `已打开 ${uri}`;
    }

    case "tcpip5555": {
      const out = await adb.tcpip.setPort(5555);
      return out.trim() || "已开启设备端 TCP 5555 端口（可拔掉 USB 后无线连接）。";
    }

    case "clear-logcat": {
      await adb.subprocess.noneProtocol.spawnWaitText(["logcat", "-c"]);
      return "已清空设备端 Logcat 缓冲区。";
    }

    case "reboot":
      await adb.power.reboot();
      return "已发送设备重启指令。";

    case "reboot-bootloader":
      await adb.power.bootloader();
      return "已发送重启至 Bootloader 指令。";

    case "reboot-recovery":
      await adb.power.recovery();
      return "已发送重启至 Recovery 指令。";

    default:
      throw new Error(`未知控制动作：${String(action)}`);
  }
}

/**
 * 截取设备屏幕 PNG 并保存一份到本地 `screenshots/` 目录。
 */
export async function captureScreenshot(
  adb: Adb,
  serial: string,
  outputDir: string,
): Promise<{ png: Buffer; savedPath: string }> {
  const raw = await adb.subprocess.noneProtocol.spawnWait(["screencap", "-p"]);
  const png = Buffer.from(raw);
  if (png.length < 8 || !png.subarray(0, 8).equals(PNG_SIGNATURE)) {
    throw new Error("设备返回的截屏数据不是有效的 PNG 图像。");
  }

  const screenshotsDir = path.join(outputDir, "screenshots");
  mkdirSync(screenshotsDir, { recursive: true });
  const fileName = `shot_${formatFileTimestamp(new Date())}_${sanitizeFileToken(serial)}.png`;
  const savedPath = path.join(screenshotsDir, fileName);
  writeFileSync(savedPath, png);

  return { png, savedPath };
}

/**
 * 通过 `@yume-chan/adb` 纯协议 `sync` 推送 APK 至设备临时目录并执行覆盖安装。
 */
export async function installApkBuffer(
  adb: Adb,
  fileName: string,
  apkBytes: Buffer,
): Promise<string> {
  if (apkBytes.length === 0) {
    throw new Error("APK 文件内容为空。");
  }

  const remotePath = `/data/local/tmp/logcatapult_${Date.now()}_${sanitizeFileToken(fileName || "app.apk")}`;
  const sync = await adb.sync();
  try {
    const fileStream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array(apkBytes));
        controller.close();
      },
    });
    await sync.write({
      filename: remotePath,
      file: fileStream,
      permission: 0o644,
    });
  } finally {
    await sync.dispose().catch(() => {});
  }

  try {
    const installOutput = await adb.subprocess.noneProtocol.spawnWaitText([
      "pm",
      "install",
      "-r",
      shellQuote(remotePath),
    ]);
    const trimmed = installOutput.trim();
    if (!/Success/i.test(trimmed)) {
      throw new Error(trimmed || "APK 安装失败。");
    }
    return trimmed;
  } finally {
    await adb.rm(remotePath, { force: true }).catch(() => {});
  }
}

/**
 * 解析类 Shell 引号分隔的参数字符串（用于 `adb` 模式命令参数拆分）。
 */
export function splitCommandArgs(input: string): string[] {
  const args: string[] = [];
  let current = "";
  let quote: '"' | "'" | null = null;
  let escaping = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (escaping) {
      current += ch;
      escaping = false;
      continue;
    }
    if (ch === "\\" && quote !== "'") {
      escaping = true;
      continue;
    }
    if (quote) {
      if (ch === quote) {
        quote = null;
      } else {
        current += ch;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (/\s/.test(ch)) {
      if (current.length > 0) {
        args.push(current);
        current = "";
      }
      continue;
    }
    current += ch;
  }

  if (quote) {
    throw new Error("命令存在未闭合的引号。");
  }
  if (current.length > 0) {
    args.push(current);
  }
  return args;
}

/** 属于 ADB Server 级而非设备级的子命令（无需自动注入 `-s <serial>`） */
const SERVER_LEVEL_ADB_SUBCOMMANDS = new Set([
  "version",
  "help",
  "devices",
  "connect",
  "disconnect",
  "pair",
  "start-server",
  "kill-server",
  "mdns",
  "host-features",
]);

/**
 * 剥离用户输入 `shell` 命令前可能习惯性携带的 `adb shell` 或 `adb -s xxx shell` 前缀。
 */
export function stripLeadingAdbShellPrefix(raw: string): string {
  const trimmed = raw.trim();
  const match = /^adb(?:\s+(?:-s\s+\S+|-d|-e))?\s+shell\s+([\s\S]+)$/i.exec(trimmed);
  return match ? match[1].trim() : trimmed;
}

/**
 * 底部命令执行台核心实现：
 * - `mode: "shell"`：在当前选中设备执行 shell 命令；
 * - `mode: "adb"`：在宿主机执行内置/系统 `adb` 子命令（自动注入 `-P` 与可选 `-s`）。
 */
export async function executeConsoleCommand(options: {
  serverManager: AdbServerManager;
  mode: ConsoleCommandMode;
  command: string;
  selectedSerial?: string;
  timeoutMs?: number;
  signal?: AbortSignal;
}): Promise<ConsoleCommandResult> {
  const rawCommand = options.command.trim();
  if (!rawCommand) {
    throw new Error("命令内容不能为空。");
  }

  const timeoutMs = options.timeoutMs ?? DEFAULT_COMMAND_TIMEOUT_MS;
  const startTime = Date.now();

  if (options.mode === "shell") {
    const serial = options.selectedSerial?.trim();
    if (!serial) {
      throw new Error("当前未连接目标设备，无法执行设备 Shell 命令（可切换为“宿主机 ADB”模式）。");
    }
    const normalized = stripLeadingAdbShellPrefix(rawCommand);
    if (!normalized) {
      throw new Error("请输入具体的设备 Shell 命令。");
    }

    return withDeviceSession(options.serverManager, serial, async (adb) => {
      const proc = await adb.subprocess.noneProtocol.spawn(normalized);
      const reader = proc.output.getReader();
      const chunks: Buffer[] = [];
      let totalBytes = 0;
      let timedOut = false;
      let truncated = false;
      let aborted = false;

      const stopProcess = (): void => {
        void reader.cancel().catch(() => {});
        void Promise.resolve(proc.kill()).catch(() => {});
      };

      const timer = setTimeout(() => {
        timedOut = true;
        stopProcess();
      }, timeoutMs);
      timer.unref();

      const onAbort = (): void => {
        aborted = true;
        stopProcess();
      };
      options.signal?.addEventListener("abort", onAbort, { once: true });

      try {
        while (true) {
          const { value, done } = await reader.read();
          if (done) {
            break;
          }
          if (!value || value.byteLength === 0) {
            continue;
          }
          const remaining = MAX_COMMAND_OUTPUT_BYTES - totalBytes;
          if (remaining <= 0) {
            truncated = true;
            stopProcess();
            break;
          }
          if (value.byteLength > remaining) {
            chunks.push(Buffer.from(value.subarray(0, remaining)));
            totalBytes += remaining;
            truncated = true;
            stopProcess();
            break;
          }
          chunks.push(Buffer.from(value));
          totalBytes += value.byteLength;
        }
      } catch {
        // 超时、终止或设备断开时的取消异常统一收敛为输出结果
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", onAbort);
        try {
          reader.releaseLock();
        } catch {
          // 忽略已取消 reader 的释放错误
        }
        await Promise.resolve(proc.kill()).catch(() => {});
      }

      let output = Buffer.concat(chunks).toString("utf8");
      if (aborted) {
        output += `${output && !output.endsWith("\n") ? "\n" : ""}[已手动终止命令]`;
      } else if (timedOut) {
        output += `${output && !output.endsWith("\n") ? "\n" : ""}[命令执行超时（>${timeoutMs}ms），已自动终止]`;
      } else if (truncated) {
        output += `${output && !output.endsWith("\n") ? "\n" : ""}[输出超过 512KB，已截断]`;
      }

      return {
        mode: "shell",
        normalizedCommand: normalized,
        output,
        durationMs: Date.now() - startTime,
        exitCode: timedOut || aborted ? null : 0,
        timedOut,
        truncated,
      };
    });
  }

  // mode === "adb"
  const rawTokens = splitCommandArgs(rawCommand);
  const tokens =
    rawTokens.length > 0 && /^adb(?:\.exe)?$/i.test(rawTokens[0])
      ? rawTokens.slice(1)
      : rawTokens;
  if (tokens.length === 0) {
    throw new Error("请输入具体的 adb 子命令（例如 version、devices -l）。");
  }

  for (const token of tokens) {
    if (token === "-H" || token === "-L" || token.startsWith("-H") || token.startsWith("-L")) {
      throw new Error(`出于安全隔离考虑，禁止在面板中重定向 ADB Server 参数：${token}`);
    }
  }

  const finalArgs: string[] = ["-P", String(options.serverManager.adbPort)];
  const hasExplicitSelector = tokens.some(
    (t) => t === "-s" || t === "-d" || t === "-e" || t === "-t",
  );
  const firstSub = tokens[0].toLowerCase();
  if (
    !hasExplicitSelector &&
    options.selectedSerial &&
    !SERVER_LEVEL_ADB_SUBCOMMANDS.has(firstSub)
  ) {
    finalArgs.push("-s", options.selectedSerial);
  }
  finalArgs.push(...tokens);

  const adbBinary = await options.serverManager.ensureAdbBinary();
  const normalizedCommand = `adb ${finalArgs.join(" ")}`;

  return new Promise<ConsoleCommandResult>((resolve, reject) => {
    const child = spawn(adbBinary, finalArgs, {
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    });

    const chunks: Buffer[] = [];
    let totalBytes = 0;
    let truncated = false;
    let timedOut = false;
    let aborted = false;

    const appendChunk = (chunk: Buffer): void => {
      if (truncated) {
        return;
      }
      const remaining = MAX_COMMAND_OUTPUT_BYTES - totalBytes;
      if (remaining <= 0) {
        truncated = true;
        child.kill();
        return;
      }
      if (chunk.length > remaining) {
        chunks.push(chunk.subarray(0, remaining));
        totalBytes += remaining;
        truncated = true;
        child.kill();
        return;
      }
      chunks.push(chunk);
      totalBytes += chunk.length;
    };

    child.stdout.on("data", appendChunk);
    child.stderr.on("data", appendChunk);

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill();
    }, timeoutMs);
    timer.unref();

    const onAbort = (): void => {
      aborted = true;
      child.kill();
    };
    options.signal?.addEventListener("abort", onAbort, { once: true });

    child.once("error", (error) => {
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", onAbort);
      reject(error);
    });

    child.once("close", (code) => {
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", onAbort);

      let output = Buffer.concat(chunks).toString("utf8");
      if (aborted) {
        output += `${output && !output.endsWith("\n") ? "\n" : ""}[已手动终止命令]`;
      } else if (timedOut) {
        output += `${output && !output.endsWith("\n") ? "\n" : ""}[命令执行超时（>${timeoutMs}ms），已自动终止]`;
      } else if (truncated) {
        output += `${output && !output.endsWith("\n") ? "\n" : ""}[输出超过 512KB，已截断]`;
      }

      resolve({
        mode: "adb",
        normalizedCommand,
        output,
        durationMs: Date.now() - startTime,
        exitCode: code,
        timedOut,
        truncated,
      });
    });
  });
}
