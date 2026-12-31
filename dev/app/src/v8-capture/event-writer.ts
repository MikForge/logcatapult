/**
 * @file V8 抓包原始事件 JSONL 流式写入器
 * @description
 * 封装现有 {@link RotatingFileWriter}，将每条原始事件无损序列化为 `raw_events.jsonl`：
 * - 支持背压控制与定时刷盘；
 * - 分配严格递增的 `hostSeq` 与单调非递减的 `hostTs`；
 * - 当 `maxFileSizeMB <= 0`（默认）时写入单一文件，大于 0 时按指定 MB 自动轮转；
 * - 退出时保证 `flush()` 并 `close()` 完整落盘。
 */

import { RotatingFileWriter } from "../storage/rotating-file-writer.ts";
import type { RawCaptureEvent } from "./types.ts";

/** `maxFileSizeMB === 0` 时传给 `RotatingFileWriter` 的单文件超大上限（1 TB） */
const SINGLE_FILE_MAX_SIZE_MB = 1024 * 1024;
/** 默认定时刷盘间隔（毫秒） */
const DEFAULT_FLUSH_INTERVAL_MS = 500;
/** 默认原始事件文件名 */
export const RAW_EVENTS_FILE_NAME = "raw_events.jsonl";

/** 分布式 Omit，保留判别联合类型结构 */
export type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

/** 未附加宿主机 `hostSeq` / `hostTs` 的待落盘原始事件 */
export type RawCaptureEventInput = DistributiveOmit<RawCaptureEvent, "hostSeq" | "hostTs">;

/** {@link V8EventWriter} 初始化选项 */
export interface V8EventWriterOptions {
  /** 输出目录（绝对路径） */
  outDir: string;
  /** 设备序列号（仅透传给底层 writer 元数据） */
  serial: string;
  /** 单文件最大尺寸（MB）；`0` 或未指定表示单文件不轮转 */
  maxFileSizeMB?: number;
  /** 轮转保留最大文件数（0 表示不限制） */
  maxFiles?: number;
  /** 定时刷盘间隔（毫秒） */
  flushIntervalMs?: number;
  /** 自定义文件名（默认 `raw_events.jsonl`） */
  fileName?: string;
}

/**
 * 负责无损落盘 `raw_events.jsonl` 的流式事件写入器。
 */
export class V8EventWriter {
  private readonly writer: RotatingFileWriter;
  private nextHostSeq = 1;
  private lastHostTs = 0;
  private opened = false;
  private closed = false;
  private currentFilePath = "";

  constructor(options: V8EventWriterOptions) {
    const requestedMaxMB = options.maxFileSizeMB ?? 0;
    const effectiveMaxMB = requestedMaxMB > 0 ? requestedMaxMB : SINGLE_FILE_MAX_SIZE_MB;

    this.writer = new RotatingFileWriter({
      dir: options.outDir,
      filePattern: options.fileName ?? RAW_EVENTS_FILE_NAME,
      serial: options.serial,
      maxFileSizeMB: effectiveMaxMB,
      maxFiles: options.maxFiles ?? 0,
      flushIntervalMs: options.flushIntervalMs ?? DEFAULT_FLUSH_INTERVAL_MS,
      onRotate: (newFilePath) => {
        this.currentFilePath = newFilePath;
      },
    });
  }

  /** 当前正在写入的 `raw_events.jsonl` 绝对路径 */
  get filePath(): string {
    return this.currentFilePath || this.writer.filePath;
  }

  /** 已分配的最后一条 `hostSeq` */
  get lastHostSeq(): number {
    return this.nextHostSeq - 1;
  }

  /**
   * 打开底层输出目录与文件写入流。
   */
  async open(): Promise<string> {
    if (this.opened) {
      return this.filePath;
    }
    this.opened = true;
    this.currentFilePath = await this.writer.open();
    return this.currentFilePath;
  }

  /**
   * 为事件分配单调递增 `hostSeq` 与非递减 `hostTs`，并异步写入一行 JSONL。
   */
  async writeEvent(eventInput: RawCaptureEventInput): Promise<RawCaptureEvent> {
    if (this.closed) {
      throw new Error("V8EventWriter 已关闭，无法继续写入事件。");
    }
    if (!this.opened) {
      await this.open();
    }
    const hostSeq = this.nextHostSeq++;
    const now = Date.now();
    const hostTs = now >= this.lastHostTs ? now : this.lastHostTs;
    this.lastHostTs = hostTs;

    const stamped = {
      ...eventInput,
      hostSeq,
      hostTs,
    } as RawCaptureEvent;

    await this.writer.writeLine(JSON.stringify(stamped));
    return stamped;
  }

  /**
   * 立即刷新缓冲区到磁盘。
   */
  async flush(): Promise<void> {
    if (!this.opened) {
      return;
    }
    await this.writer.flush();
  }

  /**
   * 保证刷新残留缓冲并关闭底层写入流（幂等）。
   */
  async close(): Promise<void> {
    if (this.closed) {
      return;
    }
    this.closed = true;
    if (!this.opened) {
      return;
    }
    try {
      await this.writer.flush();
    } finally {
      await this.writer.close();
    }
  }
}
