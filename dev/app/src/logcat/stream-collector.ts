/**
 * @file 基于 @yume-chan/adb 的 Logcat 流式采集器
 * @description
 * 使用 `adb.subprocess.noneProtocol.spawn` 直接拉起设备端 `logcat -v threadtime`，
 * 逐块消费 Web Streams `ReadableStream<Uint8Array>` 并按行解码（不缓存整块输出），
 * 通过 `await onEntry(entry)` 将落盘背压自然传回 ADB 数据流，避免高并发日志导致内存暴涨。
 */

import type { Adb, AdbNoneProtocolProcess } from "@yume-chan/adb";
import type { LogLevel } from "../config.ts";
import { matchesFilter, parseThreadTimeLine, type LogEntry } from "./parser.ts";

/** 同毫秒时间戳下记录已消费原始行的上限，防止极端日志风暴导致内存膨胀 */
const MAX_SEEN_AT_TIMESTAMP = 512;
/** 携带 `-T` 启动后在此时间内无有效输出即退出时，判定设备可能不支持 `-T` 并自动回退 */
const T_FLAG_FALLBACK_WINDOW_MS = 1000;

/**
 * 断线重连断点续采游标（按设备序列号维护）
 */
export interface LogcatResumeCursor {
  /** 最后消费到的 `threadtime` 时间戳（例如 `12-26 02:30:15.123`） */
  lastTimestamp: string;
  /** 该时间戳下已消费过的原始日志行集合，用于重连同毫秒去重 */
  seenRawAtTimestamp: Set<string>;
}

/**
 * 创建一个空的断点续采游标。
 */
export function createResumeCursor(): LogcatResumeCursor {
  return {
    lastTimestamp: "",
    seenRawAtTimestamp: new Set(),
  };
}

/**
 * {@link LogcatStreamCollector} 构造选项
 */
export interface LogcatStreamCollectorOptions {
  /** 已建立连接的 `@yume-chan/adb` 设备实例 */
  adb: Adb;
  /** 采集的日志缓冲区（例如 `["main", "crash"]`） */
  buffers: readonly string[];
  /** 最低日志级别 */
  minLevel: LogLevel;
  /** Tag 白名单（空数组表示不过滤 Tag） */
  tags: readonly string[];
  /** 动态获取当前允许通过的 PID 集合（返回 null 表示不过滤 PID） */
  getActivePids: () => ReadonlySet<number> | null;
  /** 在过滤前接收所有已解析的 `threadtime` 原始条目（用于 PID 冷启动与 Native Crash 瞬时追踪） */
  onRawEntry?: (entry: LogEntry) => void;
  /** 可选的断线重连断点续采游标 */
  resumeCursor?: LogcatResumeCursor;
  /** 首次无游标连接时是否使用 `-T 1` 跳过历史环形缓冲区 */
  sinceNow?: boolean;
  /** 每条通过过滤的日志回调（支持异步返回 Promise，用于背压控制） */
  onEntry: (entry: LogEntry) => Promise<void> | void;
}

/**
 * 比较两条 `threadtime` 时间戳字符串（格式 `MM-DD HH:MM:SS.mmm[mmm]`）。
 * - 正确处理跨年边界（`12-xx` -> `01-xx`）；
 * - 正确对齐毫秒与微秒小数位数。
 */
function compareLogTimestamps(a: string, b: string): number {
  if (a === b) {
    return 0;
  }
  const monthA = a.slice(0, 2);
  const monthB = b.slice(0, 2);
  if (monthA === "12" && monthB === "01") {
    return -1;
  }
  if (monthA === "01" && monthB === "12") {
    return 1;
  }

  const [secA, fracA = ""] = a.split(".");
  const [secB, fracB = ""] = b.split(".");
  if (secA !== secB) {
    return secA < secB ? -1 : 1;
  }
  const normFracA = fracA.padEnd(6, "0");
  const normFracB = fracB.padEnd(6, "0");
  return normFracA < normFracB ? -1 : normFracA > normFracB ? 1 : 0;
}

/**
 * 推进断点续采游标状态。
 */
function advanceResumeCursor(cursor: LogcatResumeCursor, entry: LogEntry): void {
  if (!cursor.lastTimestamp) {
    cursor.lastTimestamp = entry.timestamp;
    cursor.seenRawAtTimestamp.clear();
    cursor.seenRawAtTimestamp.add(entry.raw);
    return;
  }

  const cmp = compareLogTimestamps(entry.timestamp, cursor.lastTimestamp);
  if (cmp > 0) {
    cursor.lastTimestamp = entry.timestamp;
    cursor.seenRawAtTimestamp.clear();
    cursor.seenRawAtTimestamp.add(entry.raw);
  } else if (cmp === 0 && cursor.seenRawAtTimestamp.size < MAX_SEEN_AT_TIMESTAMP) {
    cursor.seenRawAtTimestamp.add(entry.raw);
  }
}

/**
 * 构建设备端 `logcat` 参数数组：
 * - `-v threadtime`：固定输出易解析且包含时间戳/PID/TID/级别/Tag 的标准格式；
 * - `-b <buffer>`：按配置挂载所需缓冲区；
 * - `-T <startSpec>`：可选，用于断线续采或跳过历史环形缓冲区；
 * - `*:<minLevel>`：提前在设备端过滤低于目标级别的无用日志，降低 USB/TCP 传输负载。
 */
function buildLogcatArgs(
  buffers: readonly string[],
  minLevel: LogLevel,
  startSpec?: string,
): string[] {
  const args = ["logcat", "-v", "threadtime"];
  for (const buffer of buffers) {
    args.push("-b", buffer);
  }
  if (startSpec) {
    // @yume-chan/adb 的 noneProtocol.spawn 通过 exec:command.join(" ") 发往设备 shell，含空格时间戳需加单引号
    const quotedSpec = /\s/.test(startSpec) ? `'${startSpec}'` : startSpec;
    args.push("-T", quotedSpec);
  }
  args.push(`*:${minLevel}`);
  return args;
}

/** 单次采集流运行结果统计 */
interface CollectorRunResult {
  /** 是否至少解析到一条有效 `threadtime` 日志行 */
  sawValidEntry: boolean;
  /** 本次运行耗时（毫秒） */
  elapsedMs: number;
}

/**
 * Logcat 流式采集器
 */
export class LogcatStreamCollector {
  private readonly options: LogcatStreamCollectorOptions;
  private readonly tagSet: ReadonlySet<string>;
  private activeProcess: AdbNoneProtocolProcess | null = null;
  private activeReader: ReturnType<AdbNoneProtocolProcess["output"]["getReader"]> | null = null;
  private stopped = false;

  constructor(options: LogcatStreamCollectorOptions) {
    this.options = options;
    this.tagSet = new Set(options.tags);
  }

  /**
   * 启动流式采集循环，直到设备断开、进程结束或调用 {@link stop}。
   * - 若提供了 `resumeCursor` 且有历史水位线，自动通过 `-T <lastTimestamp>` 续采并对同毫秒行去重；
   * - 若设备过旧不支持 `-T` 并在 1 秒内无有效输出退出，自动去掉 `-T` 并回退为客户端水位线过滤重试一次。
   */
  async run(): Promise<void> {
    this.stopped = false;
    const cursor = this.options.resumeCursor;
    const watermarkTimestamp = cursor?.lastTimestamp ?? "";
    const watermarkSeen = new Set(cursor?.seenRawAtTimestamp ?? []);

    const startSpec = watermarkTimestamp
      ? watermarkTimestamp
      : this.options.sinceNow
        ? "1"
        : undefined;

    const firstResult = await this.runOnce(startSpec, watermarkTimestamp, watermarkSeen, false);

    if (
      startSpec !== undefined &&
      !this.stopped &&
      !firstResult.sawValidEntry &&
      firstResult.elapsedMs < T_FLAG_FALLBACK_WINDOW_MS
    ) {
      console.warn(
        `[collector] logcat -T ${startSpec} 在 ${firstResult.elapsedMs}ms 内未产出有效日志即结束，自动回退为不带 -T 参数重试...`,
      );
      await this.runOnce(undefined, watermarkTimestamp, watermarkSeen, Boolean(watermarkTimestamp));
    }
  }

  /**
   * 主动停止当前采集进程并立即取消底层 reader。
   */
  async stop(): Promise<void> {
    this.stopped = true;
    const reader = this.activeReader;
    const proc = this.activeProcess;
    const cancelTask = reader ? reader.cancel().catch(() => {}) : Promise.resolve();
    const killTask = proc ? this.killActiveProcess(proc) : Promise.resolve();
    await Promise.all([cancelTask, killTask]);
  }

  /**
   * 执行单次设备端 `logcat` 子进程流消费。
   */
  private async runOnce(
    startSpec: string | undefined,
    watermarkTimestamp: string,
    watermarkSeen: ReadonlySet<string>,
    useClientWatermark: boolean,
  ): Promise<CollectorRunResult> {
    const startTime = Date.now();
    let sawValidEntry = false;
    const args = buildLogcatArgs(this.options.buffers, this.options.minLevel, startSpec);
    console.log(`[collector] 启动设备日志流：${args.join(" ")}`);

    const proc = await this.options.adb.subprocess.noneProtocol.spawn(args);
    this.activeProcess = proc;

    // 使用带 stream: true 状态的 TextDecoder 正确处理跨 TCP 包截断的多字节 UTF-8 中文字符
    const decoder = new TextDecoder("utf-8");
    const reader = proc.output.getReader();
    this.activeReader = reader;
    let carryOver = "";

    const handleParsedLine = async (line: string): Promise<void> => {
      const matched = await this.handleLine(
        line,
        watermarkTimestamp,
        watermarkSeen,
        useClientWatermark,
      );
      if (matched) {
        sawValidEntry = true;
      }
    };

    try {
      while (!this.stopped) {
        const { value, done } = await reader.read();
        if (done) {
          break;
        }
        if (!value || value.byteLength === 0) {
          continue;
        }

        const chunkText = decoder.decode(value, { stream: true });
        carryOver += chunkText;

        // 按换行符切分完整行，末尾未闭合的半行保留到下一块数据拼接
        const lines = carryOver.split(/\r?\n/);
        carryOver = lines.pop() ?? "";

        for (const line of lines) {
          if (this.stopped) {
            break;
          }
          await handleParsedLine(line);
        }
      }

      // 刷出解码器内部残留字节与最后一行未带换行符的内容
      const tail = carryOver + decoder.decode();
      if (!this.stopped && tail.length > 0) {
        await handleParsedLine(tail);
      }
    } catch (error) {
      if (!this.stopped) {
        throw error;
      }
    } finally {
      if (this.activeReader === reader) {
        this.activeReader = null;
      }
      try {
        reader.releaseLock();
      } catch {
        // 忽略 cancel 后的锁释放异常
      }
      this.activeProcess = null;
      await this.killActiveProcess(proc);
    }

    return {
      sawValidEntry,
      elapsedMs: Date.now() - startTime,
    };
  }

  /**
   * 解析、去重并过滤单行日志，通过后顺序等待业务回调完成。
   * 返回值表示该行是否为合法 `threadtime` 行（含被过滤或去重跳过的行）。
   */
  private async handleLine(
    line: string,
    watermarkTimestamp: string,
    watermarkSeen: ReadonlySet<string>,
    useClientWatermark: boolean,
  ): Promise<boolean> {
    if (!line) {
      return false;
    }
    const entry = parseThreadTimeLine(line);
    if (!entry) {
      return false;
    }

    // 断线续采去重：跳过水位线之前的旧日志（回退模式）及同毫秒已消费的重复行
    if (watermarkTimestamp) {
      const cmp = compareLogTimestamps(entry.timestamp, watermarkTimestamp);
      if (useClientWatermark && cmp < 0) {
        return true;
      }
      if (cmp === 0 && watermarkSeen.has(line)) {
        return true;
      }
    }

    if (this.options.resumeCursor) {
      advanceResumeCursor(this.options.resumeCursor, entry);
    }

    // 过滤前同步回调，用于 PID 冷启动与 Native Crash 辅助进程瞬时追踪
    this.options.onRawEntry?.(entry);

    const activePids = this.options.getActivePids();
    if (
      !matchesFilter(entry, {
        minLevel: this.options.minLevel,
        tags: this.tagSet,
        activePids,
      })
    ) {
      return true;
    }

    await this.options.onEntry(entry);
    return true;
  }

  /**
   * 安全终止设备端 logcat 子进程，屏蔽断线场景下重复 kill 抛出的异常。
   */
  private async killActiveProcess(proc: AdbNoneProtocolProcess): Promise<void> {
    try {
      await proc.kill();
    } catch {
      // 设备已物理断开时 kill 可能失败，直接忽略
    }
  }
}
