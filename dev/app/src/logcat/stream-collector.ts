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
  /** 每条通过过滤的日志回调（支持异步返回 Promise，用于背压控制） */
  onEntry: (entry: LogEntry) => Promise<void> | void;
}

/**
 * 构建设备端 `logcat` 参数数组：
 * - `-v threadtime`：固定输出易解析且包含时间戳/PID/TID/级别/Tag 的标准格式；
 * - `-b <buffer>`：按配置挂载所需缓冲区；
 * - `*:<minLevel>`：提前在设备端过滤低于目标级别的无用日志，降低 USB/TCP 传输负载。
 */
function buildLogcatArgs(buffers: readonly string[], minLevel: LogLevel): string[] {
  const args = ["logcat", "-v", "threadtime"];
  for (const buffer of buffers) {
    args.push("-b", buffer);
  }
  args.push(`*:${minLevel}`);
  return args;
}

/**
 * Logcat 流式采集器
 */
export class LogcatStreamCollector {
  private readonly options: LogcatStreamCollectorOptions;
  private readonly tagSet: ReadonlySet<string>;
  private activeProcess: AdbNoneProtocolProcess | null = null;
  private stopped = false;

  constructor(options: LogcatStreamCollectorOptions) {
    this.options = options;
    this.tagSet = new Set(options.tags);
  }

  /**
   * 启动流式采集循环，直到设备断开、进程结束或调用 {@link stop}。
   */
  async run(): Promise<void> {
    this.stopped = false;
    const args = buildLogcatArgs(this.options.buffers, this.options.minLevel);
    console.log(`[collector] 启动设备日志流：${args.join(" ")}`);

    const proc = await this.options.adb.subprocess.noneProtocol.spawn(args);
    this.activeProcess = proc;

    // 使用带 stream: true 状态的 TextDecoder 正确处理跨 TCP 包截断的多字节 UTF-8 中文字符
    const decoder = new TextDecoder("utf-8");
    const reader = proc.output.getReader();
    let carryOver = "";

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
          await this.handleLine(line);
        }
      }

      // 刷出解码器内部残留字节与最后一行未带换行符的内容
      const tail = carryOver + decoder.decode();
      if (!this.stopped && tail.length > 0) {
        await this.handleLine(tail);
      }
    } finally {
      reader.releaseLock();
      this.activeProcess = null;
      await this.killActiveProcess(proc);
    }
  }

  /**
   * 主动停止当前采集进程。
   */
  async stop(): Promise<void> {
    this.stopped = true;
    const proc = this.activeProcess;
    if (proc) {
      await this.killActiveProcess(proc);
    }
  }

  /**
   * 解析并过滤单行日志，通过后顺序等待业务回调完成。
   */
  private async handleLine(line: string): Promise<void> {
    if (!line) {
      return;
    }
    const entry = parseThreadTimeLine(line);
    if (!entry) {
      return;
    }

    const activePids = this.options.getActivePids();
    if (
      !matchesFilter(entry, {
        minLevel: this.options.minLevel,
        tags: this.tagSet,
        activePids,
      })
    ) {
      return;
    }

    await this.options.onEntry(entry);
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
