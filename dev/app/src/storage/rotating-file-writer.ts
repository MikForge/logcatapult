/**
 * @file 带背压控制与大小轮转的流式日志落盘器
 * @description
 * 负责将过滤后的日志行按 `{date}_{serial}.log` 模板写入磁盘，
 * 通过定时/定量聚合缓冲降低磁盘 syscall 次数，监听 `drain` 事件遵循 Node 写入流背压，
 * 并在单文件超出 `maxFileSizeMB` 上限时自动无缝切分序号文件。
 */

import { once } from "node:events";
import {
  createWriteStream,
  existsSync,
  mkdirSync,
  rmSync,
  statSync,
  type WriteStream,
} from "node:fs";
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
  /** 单组日志保留的最大轮转文件数（0 表示不限制） */
  maxFiles?: number;
  /** 定时刷盘间隔（毫秒） */
  flushIntervalMs: number;
  /** 自定义时钟函数（供单元测试验证跨日轮转） */
  now?: () => Date;
  /** 发生大小轮转或跨日切分时触发的回调 */
  onRotate?: (newFilePath: string) => void;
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
  private readonly maxFiles: number;
  private readonly serialToken: string;
  private readonly usesDateToken: boolean;
  private readonly now: () => Date;

  private currentDateToken: string;
  private baseFileName: string;
  private knownFiles: string[] = [];

  private stream: WriteStream | null = null;
  private streamError: Error | null = null;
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
    this.maxFiles = Math.max(0, Math.floor(options.maxFiles ?? 0));
    this.serialToken = sanitizeFileToken(options.serial || "unknown");
    this.usesDateToken = options.filePattern.includes("{date}");
    this.now = options.now ?? (() => new Date());

    this.currentDateToken = formatLocalDate(this.now());
    this.baseFileName = this.buildBaseFileName(this.currentDateToken);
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
    this.pruneOldFiles();

    this.flushTimer = setInterval(() => {
      void this.flush().catch((error: unknown) => {
        const message = error instanceof Error ? error.message : String(error);
        console.error(`[storage] 定时刷盘失败：${message}`);
      });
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
    if (this.streamError) {
      throw this.streamError;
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

    try {
      await this.flush();
    } finally {
      await this.closeCurrentStream();
    }
  }

  /**
   * 基于日期令牌与清洗后的设备序列号生成基础文件名。
   */
  private buildBaseFileName(dateToken: string): string {
    return this.options.filePattern
      .replaceAll("{date}", dateToken)
      .replaceAll("{serial}", this.serialToken);
  }

  /**
   * 启动时扫描已有同名序号文件，记录已存在文件队列，
   * 若当前文件已达轮转上限则自动递增到下一个可用序号，
   * 避免进程重启后把已满文件继续写超上限。
   */
  private pickInitialRotationFile(): void {
    this.knownFiles = [];
    let selectedIndex = -1;
    let selectedPath = "";
    let selectedBytes = 0;

    let index = 0;
    while (true) {
      const candidatePath = path.join(
        this.options.dir,
        buildIndexedFileName(this.baseFileName, index),
      );
      if (!existsSync(candidatePath)) {
        if (selectedIndex === -1) {
          selectedIndex = index;
          selectedPath = candidatePath;
          selectedBytes = 0;
          this.knownFiles.push(candidatePath);
        }
        break;
      }

      this.knownFiles.push(candidatePath);
      const stats = statSync(candidatePath);
      if (selectedIndex === -1 && stats.size < this.maxFileBytes) {
        selectedIndex = index;
        selectedPath = candidatePath;
        selectedBytes = stats.size;
      }
      index++;
    }

    this.rotationIndex = selectedIndex;
    this.currentFilePath = selectedPath;
    this.currentBytes = selectedBytes;
  }

  /**
   * 按 `maxFiles` 配置清理最旧的历史轮转文件（始终保留当前正在写入的文件）。
   */
  private pruneOldFiles(): void {
    if (this.maxFiles <= 0) {
      return;
    }
    while (this.knownFiles.length > this.maxFiles) {
      const oldest = this.knownFiles[0];
      if (!oldest || oldest === this.currentFilePath) {
        break;
      }
      this.knownFiles.shift();
      try {
        rmSync(oldest, { force: true });
        console.log(`[storage] 已清理超出保留上限的历史日志：${oldest}`);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.error(`[storage] 清理历史日志失败 ${oldest}：${message}`);
      }
    }
  }

  /**
   * 打开当前 `currentFilePath` 对应的追加写入流并绑定错误捕获监听器。
   */
  private openCurrentStream(): void {
    this.streamError = null;
    const stream = createWriteStream(this.currentFilePath, {
      flags: "a",
      encoding: "utf8",
    });
    stream.on("error", (error: Error) => {
      this.streamError = error;
    });
    this.stream = stream;
  }

  /**
   * 安全关闭当前底层写入流。
   */
  private async closeCurrentStream(): Promise<void> {
    if (!this.stream) {
      return;
    }
    const activeStream = this.stream;
    this.stream = null;

    if (this.streamError) {
      activeStream.destroy();
      return;
    }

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

  /**
   * 执行大小轮转：关闭旧文件流，递增序号并打开新文件，触发清理与回调。
   */
  private async rotateFile(): Promise<void> {
    await this.closeCurrentStream();

    this.rotationIndex++;
    this.currentFilePath = path.join(
      this.options.dir,
      buildIndexedFileName(this.baseFileName, this.rotationIndex),
    );
    this.currentBytes = 0;
    this.knownFiles.push(this.currentFilePath);
    this.openCurrentStream();
    this.pruneOldFiles();
    this.options.onRotate?.(this.currentFilePath);
    console.log(`[storage] 日志文件达到大小上限，已轮转至：${this.currentFilePath}`);
  }

  /**
   * 执行跨日切分：切换到新日期的基础文件名并重新定位初始文件。
   */
  private async rolloverForNewDate(newDateToken: string): Promise<void> {
    await this.closeCurrentStream();

    this.currentDateToken = newDateToken;
    this.baseFileName = this.buildBaseFileName(newDateToken);
    this.pickInitialRotationFile();
    this.openCurrentStream();
    this.pruneOldFiles();
    this.options.onRotate?.(this.currentFilePath);
    console.log(`[storage] 检测到跨日（${newDateToken}），已切换日志文件：${this.currentFilePath}`);
  }

  /**
   * 实际执行缓冲数据批量落盘，并在背压触发时等待 WriteStream 的 `drain` 信号。
   */
  private async drainPendingBuffer(): Promise<void> {
    if (this.pendingChunks.length === 0 || !this.stream) {
      return;
    }
    if (this.streamError) {
      throw this.streamError;
    }

    if (this.usesDateToken) {
      const latestDateToken = formatLocalDate(this.now());
      if (latestDateToken !== this.currentDateToken) {
        await this.rolloverForNewDate(latestDateToken);
      }
    }

    const chunks = this.pendingChunks;
    this.pendingChunks = [];
    this.pendingBytes = 0;

    let idx = 0;
    while (idx < chunks.length) {
      if (this.streamError) {
        throw this.streamError;
      }
      if (!this.stream) {
        return;
      }

      const batchParts: string[] = [];
      let batchBytes = 0;

      while (idx < chunks.length) {
        const chunk = chunks[idx];
        const chunkBytes = Buffer.byteLength(chunk, "utf8");

        // 当前批次已有数据且加上本行会超出上限时，先刷出本批
        if (batchParts.length > 0 && this.currentBytes + batchBytes + chunkBytes > this.maxFileBytes) {
          break;
        }
        // 当前批次为空但已有旧内容且本行会超限时，先轮转新文件
        if (batchParts.length === 0 && this.currentBytes > 0 && this.currentBytes + chunkBytes > this.maxFileBytes) {
          await this.rotateFile();
          break;
        }

        batchParts.push(chunk);
        batchBytes += chunkBytes;
        idx++;

        // 空文件且单行本身已达上限时立即单独落盘，避免死循环
        if (this.currentBytes === 0 && batchBytes >= this.maxFileBytes) {
          break;
        }
      }

      if (batchParts.length === 0) {
        continue;
      }

      if (this.streamError) {
        throw this.streamError;
      }
      if (!this.stream) {
        return;
      }

      const canContinue = this.stream.write(batchParts.join(""));
      this.currentBytes += batchBytes;

      // 当底层内核写入缓冲满载时，等待 drain 事件后再继续消费后续日志，形成完整背压链
      if (!canContinue) {
        await once(this.stream, "drain");
      }
    }
  }
}
