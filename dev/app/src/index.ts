/**
 * @file Logcatapult 核心应用 CLI 入口与生命周期编排
 * @description
 * 由最外层 Go 原生启动器（`logcatapult` / `logcatapult.exe`）调用执行，也可通过 `node ./dev/app/dist/index.js` 直接运行。
 * 负责加载根目录 `config.yaml`、加载扩展解析脚本、维护 ADB Server 与设备重连循环、
 * 协同 PID 追踪器、Logcat 流式采集器与大小轮转落盘器，并在收到 SIGINT/SIGTERM 时优雅刷盘退出。
 */

import { spawn } from "node:child_process";
import { AdapterManager } from "./adapters/adapter-manager.ts";
import type { LogSessionContext } from "./adapters/types.ts";
import {
  formatAndroidVersionLabel,
  formatDiscoveredDevicesTable,
  serializeDiscoveredDevicesJson,
  toSerializableDevices,
  type DeviceListChangeEvent,
} from "./adb/device-discovery.ts";
import { resolveTargetDevice } from "./adb/device-selector.ts";
import { AdbServerManager, probeAdbBinaries } from "./adb/server-manager.ts";
import { loadConfig, type DeviceTransportFilter } from "./config.ts";
import { formatLogEntry } from "./logcat/parser.ts";
import { PidTracker } from "./logcat/pid-tracker.ts";
import { LogcatStreamCollector, createResumeCursor, type LogcatResumeCursor } from "./logcat/stream-collector.ts";
import { PanelController } from "./panel/panel-controller.ts";
import { WebPanelServer } from "./panel/web-server.ts";
import { RotatingFileWriter } from "./storage/rotating-file-writer.ts";
import { runV8CaptureCli } from "./v8-capture/cli.ts";

/** 应用版本号 */
const APP_VERSION = "0.1.0";

/** 解析后的命令行选项 */
interface CliOptions {
  /** 是否显示帮助信息 */
  help: boolean;
  /** 是否显示版本号 */
  version: boolean;
  /** 是否仅运行环境与配置自检 */
  check: boolean;
  /** 是否启动 Web 可视化控制台 */
  panel: boolean;
  /** 启动 Web 控制台后是否尝试自动打开系统浏览器 */
  open: boolean;
  /** 是否强制进入命令行采集模式（覆盖 config.yaml 的 panel.enabled） */
  cli: boolean;
  /** 覆盖面板监听地址 */
  host?: string;
  /** 覆盖面板监听端口 */
  port?: number;
  /** 是否进入设备发现列表模式 */
  devices: boolean;
  /** 设备发现模式下是否持续监听热插拔与状态变更 */
  watch: boolean;
  /** 设备发现模式下是否输出 JSON / NDJSON */
  json: boolean;
  /** 是否强制进入交互式设备选择菜单 */
  select: boolean;
  /** 覆盖配置文件中的目标设备序列号 */
  serial?: string;
  /** 覆盖配置文件中的连接类型过滤 */
  transport?: DeviceTransportFilter;
  /** 自定义配置文件路径（覆盖默认根目录 `config.yaml`） */
  configPath?: string;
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
 * 在交互式桌面环境下尝试使用系统默认浏览器打开控制台 URL（失败时静默忽略）。
 */
function tryOpenBrowser(url: string): void {
  if (process.env.CI || process.env.LOGCATAPULT_NO_OPEN === "1") {
    return;
  }
  if (process.platform === "linux" && !process.env.DISPLAY && !process.env.WAYLAND_DISPLAY) {
    return;
  }
  try {
    let child;
    if (process.platform === "win32") {
      child = spawn("cmd", ["/c", "start", "", url], {
        detached: true,
        stdio: "ignore",
        windowsHide: true,
      });
    } else if (process.platform === "darwin") {
      child = spawn("open", [url], {
        detached: true,
        stdio: "ignore",
      });
    } else {
      child = spawn("xdg-open", [url], {
        detached: true,
        stdio: "ignore",
      });
    }
    child.on("error", () => {});
    child.unref();
  } catch {
    // 忽略无桌面环境下的打开失败
  }
}

/**
 * 打印命令行使用说明。
 */
function printUsage(): void {
  console.log(`Logcatapult v${APP_VERSION}

用法：
  ./start.sh                                       （macOS/Linux 免安装一键启动 Web 控制台并打开浏览器）
  start.bat                                        （Windows 双击或终端一键启动 Web 控制台并打开浏览器）
  logcatapult [选项]
  logcatapult --panel [--open] [--host 127.0.0.1] [--port 15037]
  logcatapult --devices [--watch] [--json] [--usb|--tcp|--emulator]
  logcatapult --v8-capture [选项]                  （V8 Inspector HTTP/WS 协议抓包，--v8-capture --help 查看详情）
  logcatapult --launcher-info                      （查看启动器寻址到的根目录与 Node 运行时）
  logcatapult --script <custom.js> [脚本参数...]   （由最外层原生启动器直接执行任意 JS）

Web 可视化控制台：
  --panel, --ui              启动本地 Web 控制台（设备管理、实时 Logcat、崩溃日志、ADB 工具箱与命令台）
  --open                     启动 Web 控制台后自动在默认浏览器中打开
  --cli                      强制使用命令行采集模式（覆盖 config.yaml 中的 adapters.panel.enabled）
  --host <host>              覆盖面板监听地址（默认读取 config.yaml 中的 adapters.panel.host）
  --port <port>              覆盖面板监听端口（默认读取 config.yaml 中的 adapters.panel.port）

设备发现与选择：
  --devices, --list-devices  列出当前连接的 Android 设备（含型号、连接方式与系统版本）
  -w, --watch                配合 --devices 持续监听设备热插拔与授权状态变更
  --json                     配合 --devices 输出 JSON（搭配 --watch 时输出 NDJSON）
  -s, --serial <serial>      指定目标设备序列号（覆盖 config.yaml）
  -d, --usb                  仅筛选 USB 连接设备
  --tcp                      仅筛选 TCP / 无线调试设备
  -e, --emulator             仅筛选模拟器设备
  -i, --select               强制打开交互式终端菜单选择目标设备

通用选项：
  --config <path>            指定配置文件路径（默认读取最外层同级目录 ./config.yaml）
  --check                    自检模式：校验配置、Node 运行时、内置 ADB 状态及解析插件加载
  -v, --version              输出版本号
  -h, --help                 输出本帮助信息`);
}

/**
 * 设置互斥的传输类型过滤参数（`--usb` / `--tcp` / `--emulator`）。
 */
function setTransportOption(options: CliOptions, next: DeviceTransportFilter, flagName: string): void {
  if (options.transport !== undefined && options.transport !== next) {
    throw new Error(`参数冲突：${flagName} 不能与 --${options.transport} 同时使用。`);
  }
  options.transport = next;
}

/**
 * 解析命令行参数。
 */
function parseArgs(argv: readonly string[]): CliOptions {
  const options: CliOptions = {
    help: false,
    version: false,
    check: false,
    panel: false,
    open: false,
    cli: false,
    devices: false,
    watch: false,
    json: false,
    select: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "-h" || arg === "--help") {
      options.help = true;
    } else if (arg === "-v" || arg === "--version") {
      options.version = true;
    } else if (arg === "--check") {
      options.check = true;
    } else if (arg === "--panel" || arg === "--ui") {
      options.panel = true;
    } else if (arg === "--open") {
      options.open = true;
    } else if (arg === "--cli") {
      options.cli = true;
    } else if (arg === "--host") {
      const value = argv[++i];
      if (!value) {
        throw new Error("缺少 --host 参数值。");
      }
      options.host = value.trim();
    } else if (arg === "--port") {
      const value = argv[++i];
      const port = Number(value);
      if (!value || !Number.isInteger(port) || port < 1 || port > 65535) {
        throw new Error(`无效的 --port 端口值：${value ?? "(missing)"}（应为 1 ~ 65535 的整数）。`);
      }
      options.port = port;
    } else if (arg === "--devices" || arg === "--list-devices") {
      options.devices = true;
    } else if (arg === "-w" || arg === "--watch") {
      options.watch = true;
    } else if (arg === "--json") {
      options.json = true;
    } else if (arg === "-i" || arg === "--select") {
      options.select = true;
    } else if (arg === "-d" || arg === "--usb") {
      setTransportOption(options, "usb", arg);
    } else if (arg === "--tcp") {
      setTransportOption(options, "tcp", arg);
    } else if (arg === "-e" || arg === "--emulator") {
      setTransportOption(options, "emulator", arg);
    } else if (arg === "-s" || arg === "--serial") {
      const value = argv[++i];
      if (!value) {
        throw new Error(`缺少 ${arg} 参数值。`);
      }
      options.serial = value.trim();
    } else if (arg === "--config") {
      const value = argv[++i];
      if (!value) {
        throw new Error("缺少 --config 参数值。");
      }
      options.configPath = value;
    } else {
      throw new Error(`未知参数：${arg}（使用 --help 查看可用选项）`);
    }
  }

  if (options.panel && options.cli) {
    throw new Error("参数冲突：--panel 不能与 --cli 同时使用。");
  }
  if (options.watch && !options.devices) {
    throw new Error("--watch 仅可配合 --devices 使用。");
  }
  if (options.json && !options.devices) {
    throw new Error("--json 仅可配合 --devices 使用。");
  }

  return options;
}

/**
 * 格式化输出设备热插拔变更事件（文本模式）。
 */
function printDeviceChangeEvent(event: DeviceListChangeEvent): void {
  for (const device of event.added) {
    console.log(
      `[+ 接入] ${device.serial}  ${device.state}  ${device.connectionType}  ${device.displayName}  ${formatAndroidVersionLabel(device)}`,
    );
  }
  for (const device of event.removed) {
    console.log(`[- 拔出] ${device.serial}  (${device.connectionType})  ${device.displayName}`);
  }
  for (const item of event.updated) {
    console.log(
      `[~ 状态变更] ${item.current.serial}: ${item.previous.state} -> ${item.current.state}  ${item.current.displayName}  ${formatAndroidVersionLabel(item.current)}`,
    );
  }
}

/**
 * 执行 `--devices` 设备发现命令（支持单次快照、`--watch` 实时监听与 `--json` 输出）。
 */
async function runDevicesCommand(options: CliOptions): Promise<void> {
  const config = loadConfig(options.configPath);
  const effectiveTransport = options.transport ?? "any";
  const serverManager = new AdbServerManager(config.adb);

  await serverManager.ensureServerRunning();

  if (!options.watch) {
    const devices = await serverManager.listDevices({
      enrich: true,
      transport: effectiveTransport,
    });
    if (options.json) {
      console.log(serializeDiscoveredDevicesJson(devices));
    } else {
      console.log(formatDiscoveredDevicesTable(devices));
    }
    return;
  }

  const abortController = new AbortController();
  let isInitial = true;
  let resolveDone: (() => void) | null = null;
  const donePromise = new Promise<void>((resolve) => {
    resolveDone = resolve;
  });

  const watcher = await serverManager.watchDevices(
    (event) => {
      if (options.json) {
        console.log(
          JSON.stringify({
            type: isInitial ? "snapshot" : "change",
            timestamp: new Date().toISOString(),
            devices: toSerializableDevices(event.devices),
            added: toSerializableDevices(event.added),
            removed: toSerializableDevices(event.removed),
            updated: event.updated.map((item) => ({
              previous: toSerializableDevices([item.previous])[0],
              current: toSerializableDevices([item.current])[0],
            })),
          }),
        );
      } else if (isInitial) {
        console.log(formatDiscoveredDevicesTable(event.devices));
        console.log("\n正在实时监听设备热插拔与状态变化（按 Ctrl+C 退出）...");
      } else {
        printDeviceChangeEvent(event);
      }
      isInitial = false;
    },
    {
      enrich: true,
      transport: effectiveTransport,
      signal: abortController.signal,
    },
  );

  let stopping = false;
  const stopWatching = (): void => {
    if (stopping) {
      return;
    }
    stopping = true;
    abortController.abort();
    void watcher.stop().finally(() => {
      resolveDone?.();
    });
  };

  process.on("SIGINT", stopWatching);
  process.on("SIGTERM", stopWatching);
  try {
    await donePromise;
  } finally {
    process.off("SIGINT", stopWatching);
    process.off("SIGTERM", stopWatching);
  }
}

/**
 * 输出自检摘要（无需连接真机即可验证「最外层 exe -> Node -> JS -> config.yaml -> 插件」完整链路）。
 */
async function runSelfCheck(options: CliOptions): Promise<void> {
  const config = loadConfig(options.configPath);
  const adapterManager = new AdapterManager(config.adapters.panel);
  await adapterManager.loadParsers(config.adapters.parsers);
  const adbProbe = probeAdbBinaries(config.adb);
  const effectiveSerial = options.serial ?? config.device.serial;
  const effectiveTransport = options.transport ?? config.device.transport;

  const nodeSource = process.env.LOGCATAPULT_NODE_SOURCE ?? "direct";
  console.log("=== Logcatapult 运行环境自检 ===");
  console.log(`版本:            v${APP_VERSION}`);
  console.log(`项目根目录:      ${config.rootDir}`);
  console.log(`Node 运行时:     ${process.execPath} (${process.version}, source=${nodeSource})`);
  console.log(
    `配置文件:        ${config.configPath}${config.usedExampleFallback ? "（回退使用示例配置）" : ""}`,
  );
  console.log(`ADB 守护进程:    ${config.adb.host}:${config.adb.port} (autoStart=${config.adb.autoStartServer})`);
  console.log(
    `内置兜底 ADB:    ${adbProbe.fallbackPath} (${adbProbe.fallbackExists ? "已就绪" : "未下载"})`,
  );
  console.log(`系统 PATH ADB:   ${adbProbe.systemAdbAvailable ? "可用" : "未检测到"}`);
  console.log(
    `设备选择策略:    serial=${effectiveSerial || "自动选择"}, transport=${effectiveTransport}, onMultiple=${config.device.onMultiple}`,
  );
  console.log(
    `过滤规则:        package=${config.filter.packageName || "(无)"}, subprocesses=${config.filter.includeSubprocesses}, sinceNow=${config.filter.sinceNow}, pids=[${config.filter.pids.join(", ")}], level>=${config.filter.minLevel}, buffers=[${config.filter.buffers.join(", ")}]`,
  );
  console.log(
    `日志落盘目录:    ${config.output.dir} (pattern=${config.output.filePattern}, max=${config.output.maxFileSizeMB}MB, maxFiles=${config.output.maxFiles || "unlimited"})`,
  );
  console.log(
    `扩展解析插件:    ${adapterManager.loadedParserNames.length > 0 ? adapterManager.loadedParserNames.join(", ") : "(无)"}`,
  );
  console.log(`面板扩展预留:    ${config.adapters.panel.enabled ? `enabled (${config.adapters.panel.host}:${config.adapters.panel.port})` : "disabled"}`);
  console.log("=== 自检通过 ===");
}

/**
 * 正式采集主循环：负责 ADB Server 保活、设备发现与锁定选择、断点续采重连与优雅退出。
 */
async function runCollectorLoop(options: CliOptions): Promise<void> {
  const config = loadConfig(options.configPath);
  if (config.usedExampleFallback) {
    console.warn(
      `[config] 未找到根目录 config.yaml，当前回退使用示例配置：${config.configPath}`,
    );
  }

  const adapterManager = new AdapterManager(config.adapters.panel);
  await adapterManager.loadParsers(config.adapters.parsers);

  const serverManager = new AdbServerManager(config.adb);
  const resumeCursors = new Map<string, LogcatResumeCursor>();

  // 合并 CLI 与配置文件设备选择策略；一旦选定目标设备即锁定序列号防止断线重连窜台
  const effectiveTransport: DeviceTransportFilter = options.transport ?? config.device.transport;
  let lockedSerial = options.serial ?? config.device.serial;
  let pendingInteractive = options.select;

  let shuttingDown = false;
  let activeCollector: LogcatStreamCollector | null = null;
  let activePidTracker: PidTracker | null = null;
  let activeTransportClose: (() => Promise<void>) | null = null;

  const requestShutdown = (signalName: string): void => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;
    console.log(`\n[main] 收到退出信号 ${signalName}，正在停止采集并刷盘...`);
    activePidTracker?.stop();
    void activeCollector?.stop();
    void activeTransportClose?.();
  };

  process.on("SIGINT", () => requestShutdown("SIGINT"));
  process.on("SIGTERM", () => requestShutdown("SIGTERM"));

  console.log(`[main] Logcatapult v${APP_VERSION} 已启动，根目录：${config.rootDir}`);
  await adapterManager.startPanels();

  try {
    while (!shuttingDown) {
      let writer: RotatingFileWriter | null = null;
      let sessionCtx: LogSessionContext | null = null;
      let pidTracker: PidTracker | null = null;
      let collector: LogcatStreamCollector | null = null;
      let transport: { close: () => Promise<void>; disconnected: Promise<void> } | null = null;

      await serverManager.ensureServerRunning();

      // 设备选择策略异常（如非交互终端多设备 / 类型冲突）直接上抛退出，不陷入死循环重试
      const selection = await resolveTargetDevice(
        () => serverManager.listDevices({ enrich: true }),
        {
          serial: lockedSerial,
          transport: effectiveTransport,
          onMultiple: config.device.onMultiple,
          forceInteractive: pendingInteractive,
        },
      );

      if (selection.kind === "cancelled") {
        console.log("[main] 已取消设备选择，退出。");
        break;
      }

      if (selection.kind === "wait") {
        serverManager.logWaitNotice(selection.message);
        await sleep(config.adb.reconnectIntervalMs);
        continue;
      }

      // 锁定选中的设备序列号，后续断线重连仅重连该设备
      lockedSerial = selection.device.serial;
      pendingInteractive = false;

      try {
        const session = await serverManager.connectDevice({
          serial: selection.device.serial,
          transportId: selection.device.transportId,
        });

        transport = session.transport;
        activeTransportClose = () => session.transport.close();

        let resumeCursor = resumeCursors.get(session.serial);
        if (!resumeCursor) {
          resumeCursor = createResumeCursor();
          resumeCursors.set(session.serial, resumeCursor);
        }

        writer = new RotatingFileWriter({
          dir: config.output.dir,
          filePattern: config.output.filePattern,
          serial: session.serial,
          maxFileSizeMB: config.output.maxFileSizeMB,
          maxFiles: config.output.maxFiles,
          flushIntervalMs: config.output.flushIntervalMs,
          onRotate: (newFilePath) => {
            if (sessionCtx) {
              sessionCtx.logFilePath = newFilePath;
            }
          },
        });
        const logFilePath = await writer.open();
        console.log(`[storage] 流式落盘文件：${logFilePath}`);

        sessionCtx = {
          serial: session.serial,
          logFilePath,
          startedAt: new Date().toISOString(),
        };
        await adapterManager.notifySessionStart(sessionCtx);

        pidTracker = new PidTracker(
          session.adb,
          config.filter.packageName,
          config.filter.pids,
          {
            pollIntervalMs: config.filter.pidPollIntervalMs,
            includeSubprocesses: config.filter.includeSubprocesses,
            exitedPidGraceMs: config.filter.exitedPidGraceMs,
          },
        );
        activePidTracker = pidTracker;
        await pidTracker.start();

        collector = new LogcatStreamCollector({
          adb: session.adb,
          buffers: config.filter.buffers,
          minLevel: config.filter.minLevel,
          tags: config.filter.tags,
          getActivePids: () => pidTracker!.getActivePids(),
          onRawEntry: (entry) => pidTracker!.observeLogEntry(entry),
          resumeCursor,
          sinceNow: config.filter.sinceNow,
          onEntry: async (entry) => {
            // 经统一适配层依次执行外部解析插件与面板分发钩子
            const processed = await adapterManager.processEntry(entry, sessionCtx!);
            if (!processed) {
              return;
            }
            await writer!.writeLine(formatLogEntry(processed));
          },
        });
        activeCollector = collector;

        // 同时等待采集流结束或底层 transport 断线，任一发生即清理会话并进入重连
        await Promise.race([
          collector.run(),
          session.transport.disconnected.then(() => {
            if (!shuttingDown) {
              console.log(`[adb] 设备 ${session.serial} 已断开连接，准备重连...`);
            }
          }),
        ]);
      } catch (error) {
        if (!shuttingDown) {
          const message = error instanceof Error ? error.message : String(error);
          console.error(`[main] 采集会话异常：${message}`);
        }
      } finally {
        activeCollector = null;
        activePidTracker = null;
        activeTransportClose = null;

        pidTracker?.stop();
        await collector?.stop();

        if (transport) {
          try {
            await transport.close();
          } catch {
            // 忽略已断开 transport 的关闭错误
          }
        }

        if (writer) {
          try {
            await writer.close();
          } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            console.error(`[storage] 关闭日志文件失败：${message}`);
          }
        }

        if (sessionCtx) {
          await adapterManager.notifySessionEnd(sessionCtx);
        }
      }

      if (!shuttingDown) {
        await sleep(config.adb.reconnectIntervalMs);
      }
    }
  } finally {
    await adapterManager.stopPanels();
  }

  console.log("[main] 已安全退出。");
}

/**
 * 启动本地 Web 可视化控制台（设备管理、实时 Logcat、崩溃日志、ADB 工具箱与命令执行台）。
 */
async function runPanelMode(options: CliOptions): Promise<void> {
  const config = loadConfig(options.configPath);
  if (config.usedExampleFallback) {
    console.warn(
      `[config] 未找到根目录 config.yaml，当前回退使用示例配置：${config.configPath}`,
    );
  }

  const adapterManager = new AdapterManager(config.adapters.panel);
  await adapterManager.loadParsers(config.adapters.parsers);

  const serverManager = new AdbServerManager(config.adb);
  const controller = new PanelController({
    appVersion: APP_VERSION,
    config,
    serverManager,
    adapterManager,
    initialSerial: options.serial,
  });

  const host = options.host ?? config.adapters.panel.host;
  const port = options.port ?? config.adapters.panel.port;
  const webServer = new WebPanelServer({
    controller,
    host,
    port,
    allowPortFallback: options.port === undefined,
  });

  const url = await webServer.start();
  console.log(`[panel] Logcatapult Web 控制台已启动：${url}`);
  if (options.open) {
    tryOpenBrowser(url);
  }
  await controller.start(true);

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
    console.log(`\n[panel] 收到退出信号 ${signalName}，正在停止采集并关闭控制台...`);
    void (async () => {
      await controller.stop();
      await webServer.stop();
      resolveExit?.();
    })();
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  try {
    await exitPromise;
  } finally {
    process.off("SIGINT", shutdown);
    process.off("SIGTERM", shutdown);
  }
  console.log("[panel] 已安全退出。");
}

/**
 * 程序主入口函数。
 */
async function main(): Promise<void> {
  const rawArgs = process.argv.slice(2);
  if (rawArgs.includes("--v8-capture")) {
    const v8Args = rawArgs.filter((arg) => arg !== "--v8-capture");
    await runV8CaptureCli(v8Args);
    return;
  }
  const options = parseArgs(rawArgs);
  if (options.help) {
    printUsage();
    return;
  }
  if (options.version) {
    console.log(APP_VERSION);
    return;
  }
  if (options.check) {
    await runSelfCheck(options);
    return;
  }
  if (options.devices) {
    await runDevicesCommand(options);
    return;
  }
  if (options.cli) {
    await runCollectorLoop(options);
    return;
  }
  if (options.panel) {
    await runPanelMode(options);
    return;
  }
  const peekConfig = loadConfig(options.configPath);
  if (peekConfig.adapters.panel.enabled) {
    await runPanelMode(options);
    return;
  }
  await runCollectorLoop(options);
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`错误：${message}`);
  process.exitCode = 1;
});
