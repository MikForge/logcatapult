/**
 * @file 应用配置加载、校验与路径归一化模块
 * @description
 * 读取仓库根目录（最外层可执行文件同级目录）的 `config.yaml`（若未创建则回退读取
 * `config.example.yaml` 并给出提示），校验字段合法性，并将相对路径统一解析为绝对路径。
 */

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parse as parseYaml } from "yaml";

/** 支持的 Android Logcat 日志级别（按严重程度从低到高） */
export type LogLevel = "V" | "D" | "I" | "W" | "E" | "F";

/** 合法日志级别列表 */
const VALID_LOG_LEVELS: readonly LogLevel[] = ["V", "D", "I", "W", "E", "F"];

/** Web 可视化控制台默认监听端口（避开常见 8080 端口冲突，呼应 ADB 5037） */
export const DEFAULT_PANEL_PORT = 15037;

/** ADB 守护进程连接与内置二进制兜底配置 */
export interface AdbConfig {
  /** 本机原生 adb server 主机地址 */
  host: string;
  /** adb server 监听端口 */
  port: number;
  /** 内置兜底 adb 二进制路径（已归一化为绝对路径） */
  fallbackBinaryPath: string;
  /** 配置文件中的原始 fallbackBinaryPath 值，便于日志展示 */
  rawFallbackBinaryPath: string;
  /** 连接 adb server 失败时是否自动拉起守护进程 */
  autoStartServer: boolean;
  /** 断线或无设备时的重连重试间隔（毫秒） */
  reconnectIntervalMs: number;
}

/** 设备连接类型 */
export type DeviceConnectionType = "usb" | "tcp" | "emulator";

/** 目标设备传输类型过滤条件 */
export type DeviceTransportFilter = "any" | DeviceConnectionType;

/** 检测到多台在线设备时的处理策略 */
export type MultiDevicePolicy = "prompt" | "first" | "error";

/** 合法传输类型过滤枚举 */
const VALID_DEVICE_TRANSPORTS: readonly DeviceTransportFilter[] = ["any", "usb", "tcp", "emulator"];
/** 合法多设备策略枚举 */
const VALID_MULTI_DEVICE_POLICIES: readonly MultiDevicePolicy[] = ["prompt", "first", "error"];

/** 目标设备选择配置 */
export interface DeviceConfig {
  /** 指定设备序列号；为空字符串表示自动选择当前在线设备 */
  serial: string;
  /** 限定设备连接方式：any | usb | tcp | emulator */
  transport: DeviceTransportFilter;
  /** 未指定 serial 且同时存在多台在线设备时的策略：prompt | first | error */
  onMultiple: MultiDevicePolicy;
}

/** 日志过滤配置 */
export interface FilterConfig {
  /** 按应用包名动态追踪并过滤对应 PID；为空字符串表示不按包名过滤 */
  packageName: string;
  /** 按包名追踪时是否自动包含 `packageName:subproc` 等子进程 */
  includeSubprocesses: boolean;
  /** 动态 PID 轮询间隔（毫秒） */
  pidPollIntervalMs: number;
  /** 进程退出或崩溃后保留旧 PID 的宽限期（毫秒），避免尾部崩溃堆栈被丢弃 */
  exitedPidGraceMs: number;
  /** 首次连接设备时是否跳过历史环形缓冲区，仅采集当前时刻起的新增日志 */
  sinceNow: boolean;
  /** 额外指定的静态 PID 过滤列表 */
  pids: number[];
  /** 允许通过的 Logcat Tag 白名单；为空数组表示全部通过 */
  tags: string[];
  /** 最低日志级别 */
  minLevel: LogLevel;
  /** 采集的 Logcat 缓冲区列表 */
  buffers: string[];
}

/** 流式落盘配置 */
export interface OutputConfig {
  /** 日志输出目录（已归一化为绝对路径） */
  dir: string;
  /** 日志文件名模板，支持 `{date}` 与 `{serial}` 占位符 */
  filePattern: string;
  /** 单文件轮转大小上限（MB） */
  maxFileSizeMB: number;
  /** 单组日志保留的最大轮转文件数（0 表示不限制） */
  maxFiles: number;
  /** 内存缓冲区定时刷盘间隔（毫秒） */
  flushIntervalMs: number;
}

/** 可视化面板扩展配置（预留） */
export interface PanelConfig {
  /** 是否启用实时面板适配 */
  enabled: boolean;
  /** 面板服务监听地址 */
  host: string;
  /** 面板服务监听端口 */
  port: number;
}

/** 扩展适配层配置 */
export interface AdaptersConfig {
  /** 外部自定义解析脚本绝对路径列表 */
  parsers: string[];
  /** 面板适配器配置 */
  panel: PanelConfig;
}

/** 加载并校验后的完整运行期配置 */
export interface AppConfig {
  /** 项目根目录（最外层可执行文件所在目录） */
  rootDir: string;
  /** 实际加载的配置文件绝对路径 */
  configPath: string;
  /** 是否回退加载了 `config.example.yaml` */
  usedExampleFallback: boolean;
  /** ADB 连接与兜底配置 */
  adb: AdbConfig;
  /** 设备选择配置 */
  device: DeviceConfig;
  /** 日志过滤配置 */
  filter: FilterConfig;
  /** 流式落盘配置 */
  output: OutputConfig;
  /** 扩展适配层配置 */
  adapters: AdaptersConfig;
}

/**
 * 解析项目根目录路径：
 * 1. 优先使用 Go 启动器注入的 `LOGCATAPULT_ROOT` 环境变量（确保从任意 cwd 启动都准确）；
 * 2. 直接通过 `node app/dist/index.mjs`（精简分发布局）运行时，向上两级返回包根目录；
 * 3. 直接通过 `node dev/app/dist/index.mjs` 或 `node dev/app/src/index.ts` 运行时，向上三级返回仓库根目录。
 */
export function resolveRootDir(): string {
  const envRoot = process.env.LOGCATAPULT_ROOT?.trim();
  if (envRoot) {
    return path.resolve(envRoot);
  }
  const currentDir = path.dirname(fileURLToPath(import.meta.url));
  const twoUp = path.resolve(currentDir, "../..");
  const threeUp = path.resolve(currentDir, "../../..");
  if (
    path.basename(path.dirname(currentDir)) === "app" &&
    !existsSync(path.join(threeUp, "dev", "app"))
  ) {
    return twoUp;
  }
  return threeUp;
}

/**
 * 将相对路径基于 `rootDir` 转换为绝对路径；已经是绝对路径时直接规范化返回。
 */
function resolveFromRoot(rootDir: string, targetPath: string): string {
  return path.isAbsolute(targetPath)
    ? path.normalize(targetPath)
    : path.resolve(rootDir, targetPath);
}

/**
 * 将 Node.js `process.platform` 映射为统一的多架构目录平台名。
 */
function getRuntimePlatformTag(): string {
  switch (process.platform) {
    case "win32":
      return "windows";
    case "darwin":
      return "darwin";
    case "linux":
      return "linux";
    default:
      return process.platform;
  }
}

/**
 * 解析内置兜底 adb 二进制路径：
 * 1. Windows 平台下若配置未带 `.exe` 后缀且带后缀文件存在，则自动选用 `.exe` 文件，
 *    让同一份根目录 `config.yaml` 可以在 macOS / Linux 与 Windows 上直接通用；
 * 2. 当配置为默认路径（`./dev/libs/adb` 或 `./libs/adb`）时，按多架构优先顺序探测：
 *    `dev/libs/<platform>-<arch>` -> `dev/libs/<platform>` -> `dev/libs` ->
 *    `libs/<platform>-<arch>` -> `libs/<platform>` -> `libs`。
 */
export function resolveFallbackAdbPath(rootDir: string, rawPath: string): string {
  const applyWinExe = (basePath: string): string => {
    if (process.platform === "win32" && !basePath.toLowerCase().endsWith(".exe")) {
      const withExe = `${basePath}.exe`;
      if (existsSync(withExe) || !existsSync(basePath)) {
        return withExe;
      }
    }
    return basePath;
  };

  const resolved = applyWinExe(resolveFromRoot(rootDir, rawPath));
  const normalizedRaw = rawPath.replaceAll("\\", "/").replace(/^\.\//, "");
  if (normalizedRaw === "dev/libs/adb" || normalizedRaw === "libs/adb") {
    const platformTag = getRuntimePlatformTag();
    const archTag = process.arch;
    const candidates = [
      path.resolve(rootDir, "dev", "libs", `${platformTag}-${archTag}`, "adb"),
      path.resolve(rootDir, "dev", "libs", platformTag, "adb"),
      path.resolve(rootDir, "dev", "libs", "adb"),
      path.resolve(rootDir, "libs", `${platformTag}-${archTag}`, "adb"),
      path.resolve(rootDir, "libs", platformTag, "adb"),
      path.resolve(rootDir, "libs", "adb"),
    ].map(applyWinExe);

    for (const candidate of candidates) {
      if (existsSync(candidate)) {
        return candidate;
      }
    }
  }
  return resolved;
}

/** 类型守卫：确认对象为非空普通键值记录 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** 读取可选字符串字段 */
function readString(obj: Record<string, unknown>, key: string, fallback: string): string {
  const value = obj[key];
  if (value === undefined || value === null) {
    return fallback;
  }
  if (typeof value !== "string") {
    throw new Error(`配置项 "${key}" 必须是字符串。`);
  }
  return value.trim();
}

/** 读取可选布尔字段 */
function readBoolean(obj: Record<string, unknown>, key: string, fallback: boolean): boolean {
  const value = obj[key];
  if (value === undefined || value === null) {
    return fallback;
  }
  if (typeof value !== "boolean") {
    throw new Error(`配置项 "${key}" 必须是布尔值。`);
  }
  return value;
}

/** 读取可选正数字段 */
function readPositiveNumber(obj: Record<string, unknown>, key: string, fallback: number): number {
  const value = obj[key];
  if (value === undefined || value === null) {
    return fallback;
  }
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    throw new Error(`配置项 "${key}" 必须是大于 0 的数字。`);
  }
  return value;
}

/** 读取可选非负数字段（允许 0） */
function readNonNegativeNumber(obj: Record<string, unknown>, key: string, fallback: number): number {
  const value = obj[key];
  if (value === undefined || value === null) {
    return fallback;
  }
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    throw new Error(`配置项 "${key}" 必须是大于或等于 0 的数字。`);
  }
  return value;
}

/** 读取可选非负整数字段（允许 0） */
function readNonNegativeInteger(obj: Record<string, unknown>, key: string, fallback: number): number {
  const value = readNonNegativeNumber(obj, key, fallback);
  if (!Number.isInteger(value)) {
    throw new Error(`配置项 "${key}" 必须是大于或等于 0 的整数。`);
  }
  return value;
}

/** 读取可选端口号字段（1 ~ 65535） */
function readPort(obj: Record<string, unknown>, key: string, fallback: number): number {
  const value = readPositiveNumber(obj, key, fallback);
  if (!Number.isInteger(value) || value > 65535) {
    throw new Error(`配置项 "${key}" 必须是 1 到 65535 之间的整数端口。`);
  }
  return value;
}

/** 读取可选字符串数组字段 */
function readStringArray(
  obj: Record<string, unknown>,
  key: string,
  fallback: readonly string[],
): string[] {
  const value = obj[key];
  if (value === undefined || value === null) {
    return [...fallback];
  }
  if (!Array.isArray(value) || !value.every((item) => typeof item === "string")) {
    throw new Error(`配置项 "${key}" 必须是字符串数组。`);
  }
  return value.map((item) => item.trim()).filter((item) => item.length > 0);
}

/** 读取可选 PID 正整数数组字段 */
function readPidArray(obj: Record<string, unknown>, key: string): number[] {
  const value = obj[key];
  if (value === undefined || value === null) {
    return [];
  }
  if (
    !Array.isArray(value) ||
    !value.every((item) => typeof item === "number" && Number.isInteger(item) && item > 0)
  ) {
    throw new Error(`配置项 "${key}" 必须是正整数 PID 数组。`);
  }
  return [...new Set(value)];
}

/**
 * 加载并校验 YAML 配置文件。
 *
 * @param customConfigPath 命令行 `--config` 传入的自定义配置文件路径（可选）
 * @returns 归一化后的完整 {@link AppConfig}
 */
export function loadConfig(customConfigPath?: string): AppConfig {
  const rootDir = resolveRootDir();
  let configPath: string;
  let usedExampleFallback = false;

  if (customConfigPath) {
    configPath = path.resolve(customConfigPath);
    if (!existsSync(configPath)) {
      throw new Error(`指定的配置文件不存在：${configPath}`);
    }
  } else {
    const primaryPath = path.join(rootDir, "config.yaml");
    const examplePath = path.join(rootDir, "config.example.yaml");
    if (existsSync(primaryPath)) {
      configPath = primaryPath;
    } else if (existsSync(examplePath)) {
      configPath = examplePath;
      usedExampleFallback = true;
    } else {
      throw new Error(`未在根目录找到 config.yaml 或 config.example.yaml：${rootDir}`);
    }
  }

  const rawText = readFileSync(configPath, "utf8");
  const parsed: unknown = parseYaml(rawText);
  const root = isRecord(parsed) ? parsed : {};

  // 解析各个配置分段（若某段缺失则自动补默认值，避免用户精简配置后报错）
  const adbSection = isRecord(root.adb) ? root.adb : {};
  const deviceSection = isRecord(root.device) ? root.device : {};
  const filterSection = isRecord(root.filter) ? root.filter : {};
  const outputSection = isRecord(root.output) ? root.output : {};
  const adaptersSection = isRecord(root.adapters) ? root.adapters : {};
  const panelSection = isRecord(adaptersSection.panel) ? adaptersSection.panel : {};

  // 校验日志级别枚举（支持小写自动转大写）
  const rawLevel = readString(filterSection, "minLevel", "V").toUpperCase();
  if (!(VALID_LOG_LEVELS as readonly string[]).includes(rawLevel)) {
    throw new Error(
      `配置项 "filter.minLevel" 无效：${rawLevel}。可选值为 ${VALID_LOG_LEVELS.join(" | ")}。`,
    );
  }

  // 校验设备传输类型过滤与多设备处理策略（支持大小写自动转小写）
  const rawTransport = readString(deviceSection, "transport", "any").toLowerCase();
  if (!(VALID_DEVICE_TRANSPORTS as readonly string[]).includes(rawTransport)) {
    throw new Error(
      `配置项 "device.transport" 无效：${rawTransport}。可选值为 ${VALID_DEVICE_TRANSPORTS.join(" | ")}。`,
    );
  }
  const rawOnMultiple = readString(deviceSection, "onMultiple", "prompt").toLowerCase();
  if (!(VALID_MULTI_DEVICE_POLICIES as readonly string[]).includes(rawOnMultiple)) {
    throw new Error(
      `配置项 "device.onMultiple" 无效：${rawOnMultiple}。可选值为 ${VALID_MULTI_DEVICE_POLICIES.join(" | ")}。`,
    );
  }

  const rawFallbackBinaryPath = readString(adbSection, "fallbackBinaryPath", "./dev/libs/adb");
  const rawOutputDir = readString(outputSection, "dir", "./logs");
  const rawParsers = readStringArray(adaptersSection, "parsers", []);

  return {
    rootDir,
    configPath,
    usedExampleFallback,
    adb: {
      host: readString(adbSection, "host", "127.0.0.1"),
      port: readPort(adbSection, "port", 5037),
      rawFallbackBinaryPath,
      fallbackBinaryPath: resolveFallbackAdbPath(rootDir, rawFallbackBinaryPath),
      autoStartServer: readBoolean(adbSection, "autoStartServer", true),
      reconnectIntervalMs: readPositiveNumber(adbSection, "reconnectIntervalMs", 3000),
    },
    device: {
      serial: readString(deviceSection, "serial", ""),
      transport: rawTransport as DeviceTransportFilter,
      onMultiple: rawOnMultiple as MultiDevicePolicy,
    },
    filter: {
      packageName: readString(filterSection, "packageName", ""),
      includeSubprocesses: readBoolean(filterSection, "includeSubprocesses", true),
      pidPollIntervalMs: readPositiveNumber(filterSection, "pidPollIntervalMs", 1500),
      exitedPidGraceMs: readNonNegativeNumber(filterSection, "exitedPidGraceMs", 5000),
      sinceNow: readBoolean(filterSection, "sinceNow", false),
      pids: readPidArray(filterSection, "pids"),
      tags: readStringArray(filterSection, "tags", []),
      minLevel: rawLevel as LogLevel,
      buffers: readStringArray(filterSection, "buffers", ["main", "crash"]),
    },
    output: {
      dir: resolveFromRoot(rootDir, rawOutputDir),
      filePattern: readString(outputSection, "filePattern", "{date}_{serial}.log"),
      maxFileSizeMB: readPositiveNumber(outputSection, "maxFileSizeMB", 100),
      maxFiles: readNonNegativeInteger(outputSection, "maxFiles", 0),
      flushIntervalMs: readPositiveNumber(outputSection, "flushIntervalMs", 1000),
    },
    adapters: {
      parsers: rawParsers.map((parserPath) => resolveFromRoot(rootDir, parserPath)),
      panel: {
        enabled: readBoolean(panelSection, "enabled", false),
        host: readString(panelSection, "host", "127.0.0.1"),
        port: readPort(panelSection, "port", DEFAULT_PANEL_PORT),
      },
    },
  };
}
