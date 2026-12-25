/**
 * @file 带背压控制与大小轮转的流式日志落盘器
 * @description
 * 负责将过滤后的日志行按 `{date}_{serial}.log` 模板写入磁盘，
 * 通过定时/定量聚合缓冲降低磁盘 syscall 次数，监听 `drain` 事件遵循 Node 写入流背压，
 * 并在单文件超出 `maxFileSizeMB` 上限时自动无缝切分序号文件。
 */

import { once } from "node:events";
import { createWriteStream, existsSync, mkdirSync, statSync, type WriteStream } from "node:fs";
import path from "node:path";

/** 内存缓冲区强制刷盘阈值（64 KB），避免高吞吐日志积压过多内存 */
const BUFFER_FLUSH_THRESHOLD_BYTES = 64 * 1024;

/**
 * {@link RotatingFileWriter} 初始化参数
 */
export interface RotatingFileWriterOptions {
  /** 日志输出目录（绝对路径） */
  dir: string;
  /** 文件名模板，支持 `{date}` 和 `{serial}` 占位符 */
  filePattern: string;
  /** 当前连接的设备序列号 */
  serial: string;
  /** 单文件轮转上限（MB） */
  maxFileSizeMB: number;
  /** 定时刷盘间隔（毫秒） */
  flushIntervalMs: number;
}

/**
 * 格式化本地日期为 `YYYY-MM-DD`。
 */
function formatLocalDate(date: Date): string {
  const year = String(date.getFullYear());
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * 清洗文件名中的非法字符（如 Wi-Fi ADB 序列号 `192.168.1.5:5555` 中的冒号在 Windows 下非法）。
 */
function sanitizeFileToken(value: string): string {
  return value.replace(/[^a-zA-Z0-9._-]/g, "_");
}

/**
 * 根据基础文件名与轮转序号拼接最终文件名：
 * - index === 0：`2026-12-26_SERIAL.log`
 * - index === 1：`2026-12-26_SERIAL.1.log`
 */
function buildIndexedFileName(baseFileName: string, index: number): string {
  if (index === 0) {
    return baseFileName;
  }
  const ext = path.posix.extname(baseFileName);
  const stem = ext ? baseFileName.slice(0, -ext.length) : baseFileName;
  return `${stem}.${index}${ext}`;
}

/**
 * 流式轮转文件写入器
 */
export class RotatingFileWriter {
  private readonly options: RotatingFileWriterOptions;
  private readonly maxFileBytes: number;
  private readonly baseFileName: string;

  private stream: WriteStream | null = null;
  private currentFilePath = "";
  private currentBytes = 0;
  private rotationIndex = 0;

  /** 待刷盘的文本行缓冲数组及估算字节数 */
  private pendingChunks: string[] = [];
  private pendingBytes = 0;
  private flushTimer: NodeJS.Timeout | null = null;
  private flushInFlight: Promise<void> = Promise.resolve();
  private closed = false;

  constructor(options: RotatingFileWriterOptions) {
    this.options = options;
    this.maxFileBytes = Math.max(1024, Math.floor(options.maxFileSizeMB * 1024 * 1024));

    const dateToken = formatLocalDate(new Date());
    const serialToken = sanitizeFileToken(options.serial || "unknown");
    this.baseFileName = options.filePattern
      .replaceAll("{date}", dateToken)
      .replaceAll("{serial}", serialToken);
  }

  /**
   * 当前正在写入的日志文件绝对路径。
   */
  get filePath(): string {
    return this.currentFilePath;
  }

  /**
   * 初始化输出目录、打开首个日志文件并启动定时刷盘定时器。
   */
  async open(): Promise<string> {
    mkdirSync(this.options.dir, { recursive: true });
    this.pickInitialRotationFile();
    this.openCurrentStream();

    this.flushTimer = setInterval(() => {
      void this.flush();
    }, this.options.flushIntervalMs);
    this.flushTimer.unref();

    return this.currentFilePath;
  }

  /**
   * 写入单行日志文本（内部自动追加 `\n`）。
   * 当缓冲区达到 64 KB 阈值时立即触发异步刷盘并等待背压释放。
   */
  async writeLine(line: string): Promise<void> {
    if (this.closed) {
      return;
    }
    const text = `${line}\n`;
    this.pendingChunks.push(text);
    this.pendingBytes += Buffer.byteLength(text, "utf8");

    if (this.pendingBytes >= BUFFER_FLUSH_THRESHOLD_BYTES) {
      await this.flush();
    }
  }

  /**
   * 将当前缓冲数据顺序刷新到磁盘（串行化执行避免并发写交错）。
   */
  async flush(): Promise<void> {
    const task = this.flushInFlight.then(() => this.drainPendingBuffer());
    this.flushInFlight = task.catch(() => {
      // 保持后续 flush 链路不被前一次错误永久短路
    });
    return task;
  }

  /**
   * 停止定时器、刷盘残留数据并优雅关闭底层文件句柄。
   */
  async close(): Promise<void> {
    if (this.closed) {
      return;
    }
    this.closed = true;

    if (this.flushTimer) {
      clearInterval(this.flushTimer);
      this.flushTimer = null;
    }

    await this.flush();

    if (this.stream) {
      const activeStream = this.stream;
      this.stream = null;
      await new Promise<void>((resolve, reject) => {
        activeStream.end((error?: Error | null) => {
          if (error) {
            reject(error);
          } else {
            resolve();
          }
        });
      });
    }
  }

  /**
   * 启动时扫描已有同名文件，若当前文件已达轮转上限则自动递增到下一个可用序号，
   * 避免进程重启后把已满文件继续写超上限。
   */
  private pickInitialRotationFile(): void {
    let index = 0;
    while (true) {
      const candidatePath = path.join(
        this.options.dir,
        buildIndexedFileName(this.baseFileName, index),
      );
      if (!existsSync(candidatePath)) {
        this.rotationIndex = index;
        this.currentFilePath = candidatePath;
        this.currentBytes = 0;
        return;
      }
      const stats = statSync(candidatePath);
      if (stats.size < this.maxFileBytes) {
        this.rotationIndex = index;
        this.currentFilePath = candidatePath;
        this.currentBytes = stats.size;
        return;
      }
      index++;
    }
  }

  /**
   * 打开当前 `currentFilePath` 对应的追加写入流。
   */
  private openCurrentStream(): void {
    this.stream = createWriteStream(this.currentFilePath, {
      flags: "a",
      encoding: "utf8",
    });
  }

  /**
   * 执行文件轮转：关闭旧文件流，递增序号并打开新文件。
   */
  private async rotateFile(): Promise<void> {
    if (this.stream) {
      const oldStream = this.stream;
      this.stream = null;
      await new Promise<void>((resolve, reject) => {
        oldStream.end((error?: Error | null) => {
          if (error) {
            reject(error);
          } else {
            resolve();
          }
        });
      });
    }

    this.rotationIndex++;
    this.currentFilePath = path.join(
      this.options.dir,
      buildIndexedFileName(this.baseFileName, this.rotationIndex),
    );
    this.currentBytes = 0;
    this.openCurrentStream();
    console.log(`[storage] 日志文件达到大小上限，已轮转至：${this.currentFilePath}`);
  }

  /**
   * 实际执行缓冲数据落盘，并在每次写入后严格遵守 WriteStream 的背压 `drain` 信号。
   */
  private async drainPendingBuffer(): Promise<void> {
    if (this.pendingChunks.length === 0 || !this.stream) {
      return;
    }

    const chunks = this.pendingChunks;
    this.pendingChunks = [];
    this.pendingBytes = 0;

    for (const chunk of chunks) {
      const chunkBytes = Buffer.byteLength(chunk, "utf8");
      // 若当前文件已有内容且追加本行会超出单文件上限，则先切分新文件再写入
      if (this.currentBytes > 0 && this.currentBytes + chunkBytes > this.maxFileBytes) {
        await this.rotateFile();
      }

      if (!this.stream) {
        return;
      }

      const canContinue = this.stream.write(chunk);
      this.currentBytes += chunkBytes;

      // 当底层内核写入缓冲满载时，等待 drain 事件后再继续消费后续日志，形成完整背压链
      if (!canContinue) {
        await once(this.stream, "drain");
      }
    }
  }
}
