/**
 * @file Logcatapult 核心应用 CLI 入口与生命周期编排
 * @description
 * 由最外层 Go 原生启动器（`logcatapult` / `logcatapult.exe`）调用执行，也可通过 `node ./dev/app/dist/index.js` 直接运行。
 * 负责加载根目录 `config.yaml`、加载扩展解析脚本、维护 ADB Server 与设备重连循环、
 * 协同 PID 追踪器、Logcat 流式采集器与大小轮转落盘器，并在收到 SIGINT/SIGTERM 时优雅刷盘退出。
 */

import { AdapterManager } from "./adapters/adapter-manager.ts";
import type { LogSessionContext } from "./adapters/types.ts";
import { AdbServerManager, probeAdbBinaries } from "./adb/server-manager.ts";
import { loadConfig } from "./config.ts";
import { formatLogEntry } from "./logcat/parser.ts";
import { PidTracker } from "./logcat/pid-tracker.ts";
import { LogcatStreamCollector, createResumeCursor, type LogcatResumeCursor } from "./logcat/stream-collector.ts";
import { RotatingFileWriter } from "./storage/rotating-file-writer.ts";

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
 * 打印命令行使用说明。
 */
function printUsage(): void {
  console.log(`Logcatapult v${APP_VERSION}

用法：
  logcatapult [选项]
  logcatapult --launcher-info                      （查看启动器寻址到的根目录与 Node 运行时）
  logcatapult --script <custom.js> [脚本参数...]   （由最外层原生启动器直接执行任意 JS）

选项：
  --config <path>   指定配置文件路径（默认读取最外层同级目录 ./config.yaml）
  --check           自检模式：校验配置、Node 运行时、内置 ADB 状态及解析插件加载
  -v, --version     输出版本号
  -h, --help        输出本帮助信息`);
}

/**
 * 解析命令行参数。
 */
function parseArgs(argv: readonly string[]): CliOptions {
  const options: CliOptions = {
    help: false,
    version: false,
    check: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "-h" || arg === "--help") {
      options.help = true;
    } else if (arg === "-v" || arg === "--version") {
      options.version = true;
    } else if (arg === "--check") {
      options.check = true;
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

  return options;
}

/**
 * 输出自检摘要（无需连接真机即可验证「最外层 exe -> Node -> JS -> config.yaml -> 插件」完整链路）。
 */
async function runSelfCheck(options: CliOptions): Promise<void> {
  const config = loadConfig(options.configPath);
  const adapterManager = new AdapterManager(config.adapters.panel);
  await adapterManager.loadParsers(config.adapters.parsers);
  const adbProbe = probeAdbBinaries(config.adb);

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
  console.log(`目标设备序列号:  ${config.device.serial || "自动选择在线设备"}`);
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
 * 正式采集主循环：负责 ADB Server 保活、设备发现、断点续采重连与优雅退出。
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

  const serverManager = new AdbServerManager(config.adb, config.device.serial);
  const resumeCursors = new Map<string, LogcatResumeCursor>();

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

      try {
        await serverManager.ensureServerRunning();
        const session = await serverManager.tryConnectDevice();
        if (!session) {
          await sleep(config.adb.reconnectIntervalMs);
          continue;
        }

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
 * 程序主入口函数。
 */
async function main(): Promise<void> {
  const options = parseArgs(process.argv.slice(2));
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
  await runCollectorLoop(options);
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`错误：${message}`);
  process.exitCode = 1;
});
