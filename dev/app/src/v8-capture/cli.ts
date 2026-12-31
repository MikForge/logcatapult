/**
 * @file V8 协议抓包独立命令行入口
 * @description
 * 既支持 `node dev/app/src/v8-capture/cli.ts [选项]` 直接运行，
 * 也支持通过主入口 `logcatapult --v8-capture [选项]` 分发调用（兼容 `dist/index.mjs` 单文件打包）。
 */

import path from "node:path";
import { pathToFileURL } from "node:url";
import { resolveTargetDevice } from "../adb/device-selector.ts";
import { AdbServerManager } from "../adb/server-manager.ts";
import { loadConfig, type DeviceTransportFilter } from "../config.ts";
import { V8CaptureSession } from "./session.ts";
import {
  DEFAULT_HTTP_MAX_BODY,
  DEFAULT_HTTP_WHITELIST,
  DEFAULT_POLL_INTERVAL_MS,
  DEFAULT_REMOTE_PORT,
  type V8ConnectMode,
  type V8EventSummary,
  type WsFramingMode,
} from "./types.ts";

/** 合法的 WebSocket 宿主机侧分帧模式 */
const VALID_WS_FRAMING_MODES: readonly WsFramingMode[] = ["auto", "hbb", "iii", "off"];
/** 合法的 V8 Inspector 连接模式 */
const VALID_CONNECT_MODES: readonly V8ConnectMode[] = ["auto", "direct-ws", "cdp-json"];

/** 解析后的 V8 抓包 CLI 参数 */
export interface V8CaptureCliOptions {
  help: boolean;
  serial?: string;
  transport?: DeviceTransportFilter;
  select: boolean;
  remotePort: number;
  localPort: number;
  packageName?: string;
  coldStart: boolean;
  outDir?: string;
  pollIntervalMs: number;
  httpMaxBody: number;
  httpWhitelist?: string[];
  wsFraming: WsFramingMode;
  connectMode: V8ConnectMode;
  maxFileSizeMB: number;
  configPath?: string;
}

/**
 * 打印 V8 协议抓包命令帮助说明。
 */
export function printV8CaptureUsage(): void {
  console.log(`Logcatapult V8 协议抓包 CLI

用法：
  logcatapult --v8-capture [选项]
  node dev/app/src/v8-capture/cli.ts [选项]

设备选项：
  -s, --serial <serial>         指定目标设备序列号
  -d, --usb                     仅筛选 USB 设备
  --tcp                         仅筛选 TCP / 无线调试设备
  -e, --emulator                仅筛选模拟器设备
  -i, --select                  强制打开交互式设备选择菜单

抓包选项：
  --remote-port <port>          设备端 V8 Inspector 端口（默认 ${DEFAULT_REMOTE_PORT}）
  --local-port <port>           宿主机转发端口（默认 0 自动分配）
  --package <name>              冷启动目标 Android 包名（配合 --cold-start）
  --cold-start                  先行建立转发与轮询后强杀并冷启动目标应用
  --out <dir>                   原始事件 JSONL 输出目录
  --poll-interval-ms <ms>       /json 轮询间隔毫秒数（默认 ${DEFAULT_POLL_INTERVAL_MS}）
  --http-max-body <bytes>       非白名单 HTTP body 截断阈值（默认 ${DEFAULT_HTTP_MAX_BODY}）
  --http-whitelist <csv>        逗号分隔的 URL 关键字白名单（默认 ${DEFAULT_HTTP_WHITELIST.join(",")}）
  --ws-framing <mode>           WS 只读分帧提示模式：auto | hbb | iii | off（默认 auto）
  --connect-mode <mode>         连接模式：auto | direct-ws | cdp-json（默认 auto；LayaBox 可选 direct-ws）
  --max-file-mb <mb>            单文件轮转上限 MB，0 表示单文件不轮转（默认 0）
  --config <path>               指定 config.yaml 路径
  -h, --help                    输出本帮助信息`);
}

function setTransport(
  options: V8CaptureCliOptions,
  next: DeviceTransportFilter,
  flagName: string,
): void {
  if (options.transport !== undefined && options.transport !== next) {
    throw new Error(`参数冲突：${flagName} 不能与 --${options.transport} 同时使用。`);
  }
  options.transport = next;
}

function parseIntegerArg(raw: string | undefined, flag: string, min: number, max: number): number {
  const num = Number(raw);
  if (raw === undefined || raw.trim() === "" || !Number.isInteger(num) || num < min || num > max) {
    throw new Error(`无效的 ${flag} 参数值：${raw ?? "(missing)"}（应为 ${min} ~ ${max} 的整数）。`);
  }
  return num;
}

function parseNonNegativeNumberArg(raw: string | undefined, flag: string): number {
  const num = Number(raw);
  if (raw === undefined || raw.trim() === "" || !Number.isFinite(num) || num < 0) {
    throw new Error(`无效的 ${flag} 参数值：${raw ?? "(missing)"}（应为 >= 0 的数字）。`);
  }
  return num;
}

/**
 * 解析 V8 抓包 CLI 参数。
 */
export function parseV8CaptureArgs(argv: readonly string[]): V8CaptureCliOptions {
  const options: V8CaptureCliOptions = {
    help: false,
    select: false,
    remotePort: DEFAULT_REMOTE_PORT,
    localPort: 0,
    coldStart: false,
    pollIntervalMs: DEFAULT_POLL_INTERVAL_MS,
    httpMaxBody: DEFAULT_HTTP_MAX_BODY,
    wsFraming: "auto",
    connectMode: "auto",
    maxFileSizeMB: 0,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "-h" || arg === "--help") {
      options.help = true;
    } else if (arg === "-s" || arg === "--serial") {
      const value = argv[++i];
      if (!value) throw new Error(`缺少 ${arg} 参数值。`);
      options.serial = value.trim();
    } else if (arg === "-d" || arg === "--usb") {
      setTransport(options, "usb", arg);
    } else if (arg === "--tcp") {
      setTransport(options, "tcp", arg);
    } else if (arg === "-e" || arg === "--emulator") {
      setTransport(options, "emulator", arg);
    } else if (arg === "-i" || arg === "--select") {
      options.select = true;
    } else if (arg === "--remote-port") {
      options.remotePort = parseIntegerArg(argv[++i], arg, 1, 65535);
    } else if (arg === "--local-port") {
      options.localPort = parseIntegerArg(argv[++i], arg, 0, 65535);
    } else if (arg === "--package") {
      const value = argv[++i];
      if (!value) throw new Error(`缺少 ${arg} 参数值。`);
      options.packageName = value.trim();
    } else if (arg === "--cold-start") {
      options.coldStart = true;
    } else if (arg === "--out") {
      const value = argv[++i];
      if (!value) throw new Error(`缺少 ${arg} 参数值。`);
      options.outDir = path.resolve(value);
    } else if (arg === "--poll-interval-ms") {
      options.pollIntervalMs = parseIntegerArg(argv[++i], arg, 10, 60_000);
    } else if (arg === "--http-max-body") {
      options.httpMaxBody = parseIntegerArg(argv[++i], arg, 0, 100 * 1024 * 1024);
    } else if (arg === "--http-whitelist") {
      const value = argv[++i];
      if (value === undefined) throw new Error(`缺少 ${arg} 参数值。`);
      options.httpWhitelist = value
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);
    } else if (arg === "--ws-framing") {
      const value = (argv[++i] ?? "").trim().toLowerCase();
      if (!(VALID_WS_FRAMING_MODES as readonly string[]).includes(value)) {
        throw new Error(
          `无效的 --ws-framing 值：${value || "(missing)"}（可选：${VALID_WS_FRAMING_MODES.join(" | ")}）。`,
        );
      }
      options.wsFraming = value as WsFramingMode;
    } else if (arg === "--connect-mode") {
      const value = (argv[++i] ?? "").trim().toLowerCase();
      if (!(VALID_CONNECT_MODES as readonly string[]).includes(value)) {
        throw new Error(
          `无效的 --connect-mode 值：${value || "(missing)"}（可选：${VALID_CONNECT_MODES.join(" | ")}）。`,
        );
      }
      options.connectMode = value as V8ConnectMode;
    } else if (arg === "--max-file-mb") {
      options.maxFileSizeMB = parseNonNegativeNumberArg(argv[++i], arg);
    } else if (arg === "--config") {
      const value = argv[++i];
      if (!value) throw new Error(`缺少 ${arg} 参数值。`);
      options.configPath = value;
    } else {
      throw new Error(`未知 V8 抓包参数：${arg}（使用 --v8-capture --help 查看可用选项）`);
    }
  }

  if (options.coldStart && !options.packageName) {
    throw new Error("启用 --cold-start 时必须通过 --package <包名> 指定目标应用。");
  }

  return options;
}

/**
 * 格式化终端实时输出的单条事件摘要。
 */
function formatEventLine(event: V8EventSummary): string {
  const time = new Date(event.hostTs).toISOString().slice(11, 23);
  const tag = event.whitelisted ? " [WL]" : "";
  return `[${time}] #${event.hostSeq} e${event.epoch} ${event.title}${tag} ${event.summary}`;
}

/**
 * 执行 V8 协议抓包 CLI（复用 `config.yaml` 与交互式设备选择）。
 */
export async function runV8CaptureCli(argv: readonly string[]): Promise<void> {
  const options = parseV8CaptureArgs(argv);
  if (options.help) {
    printV8CaptureUsage();
    return;
  }

  const config = loadConfig(options.configPath);
  const serverManager = new AdbServerManager(config.adb);
  await serverManager.ensureServerRunning();

  const selection = await resolveTargetDevice(
    () => serverManager.listDevices({ enrich: true }),
    {
      serial: options.serial ?? config.device.serial,
      transport: options.transport ?? config.device.transport,
      onMultiple: config.device.onMultiple,
      forceInteractive: options.select,
    },
  );

  if (selection.kind === "cancelled") {
    console.log("[v8-capture] 已取消设备选择，退出。");
    return;
  }
  if (selection.kind === "wait") {
    throw new Error(selection.message);
  }

  const serial = selection.device.serial;
  const session = new V8CaptureSession(
    {
      serial,
      remotePort: options.remotePort,
      localPort: options.localPort,
      packageName: options.packageName,
      coldStart: options.coldStart,
      outDir: options.outDir,
      pollIntervalMs: options.pollIntervalMs,
      httpMaxBody: options.httpMaxBody,
      httpWhitelist: options.httpWhitelist,
      wsFraming: options.wsFraming,
      connectMode: options.connectMode,
      maxFileSizeMB: options.maxFileSizeMB,
    },
    { serverManager },
  );

  let lastStatus = "";
  session.on("state", (snapshot) => {
    const statusKey = `${snapshot.status}:${snapshot.epoch}:${snapshot.localPort ?? "-"}`;
    if (statusKey !== lastStatus) {
      lastStatus = statusKey;
      console.log(
        `[v8-capture] 状态=${snapshot.status} device=${snapshot.serial} remote=${snapshot.remotePort} local=${snapshot.localPort ?? "-"} epoch=${snapshot.epoch}`,
      );
    }
  });

  session.on("event", (summary) => {
    console.log(formatEventLine(summary));
  });

  let resolveExit: (() => void) | null = null;
  const exitPromise = new Promise<void>((resolve) => {
    resolveExit = resolve;
  });

  let shuttingDown = false;
  const shutdown = (signalName: string): void => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;
    console.log(`\n[v8-capture] 收到 ${signalName}，正在卸载 Hook、清理转发并刷盘...`);
    void session.stop().finally(() => {
      resolveExit?.();
    });
  };

  const onSigint = (): void => shutdown("SIGINT");
  const onSigterm = (): void => shutdown("SIGTERM");
  process.on("SIGINT", onSigint);
  process.on("SIGTERM", onSigterm);

  try {
    await session.start();
    const snap = session.getSnapshot();
    console.log(`[v8-capture] 原始事件输出文件：${snap.outFilePath ?? "(pending)"}`);
    console.log("[v8-capture] 抓包已就绪，按 Ctrl+C 停止并卸载 Hook...");
    await exitPromise;
  } finally {
    await session.stop();
    process.off("SIGINT", onSigint);
    process.off("SIGTERM", onSigterm);
  }
  console.log("[v8-capture] 已安全退出。");
}

// 仅在作为独立脚本 `node dev/app/src/v8-capture/cli.ts` 直接启动时自动执行；
// 防止被 esbuild 打包进 `dist/index.mjs` 时误触发。
const entryScript = process.argv[1];
if (
  entryScript &&
  /v8-capture[\\/]+cli\.(?:ts|js|mjs)$/i.test(entryScript) &&
  import.meta.url === pathToFileURL(path.resolve(entryScript)).href
) {
  runV8CaptureCli(process.argv.slice(2)).catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`错误：${message}`);
    process.exitCode = 1;
  });
}
