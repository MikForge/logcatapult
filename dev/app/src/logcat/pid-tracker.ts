/**
 * @file 应用包名动态 PID 追踪器
 * @description
 * 在目标 Android 应用冷启动、被系统回收或崩溃重启时，其 PID 会发生变化。
 * 本模块通过 `@yume-chan/adb` 周期性执行 `pidof <packageName>`（兼容旧系统回退 `ps`），
 * 维护最新活跃 PID 集合并与配置中的静态 `filter.pids` 合并，保证日志采集不中断。
 */

import type { Adb } from "@yume-chan/adb";

/** 合法的 Android 应用包名 / 进程名字符集（用于防止拼装 shell 命令时产生注入风险） */
const SAFE_PACKAGE_NAME_REGEX = /^[a-zA-Z0-9._:]+$/;

/**
 * 从 `ps` / `ps -A` 输出文本中按进程名精确提取 PID 列表（兼容缺少 `pidof` 的旧 ROM）。
 */
function parsePidsFromPsOutput(output: string, packageName: string): number[] {
  const pids: number[] = [];
  const lines = output.split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      continue;
    }
    const columns = trimmed.split(/\s+/);
    // 标准 ps 输出最后一列为进程名（NAME），第二列通常为 PID
    const processName = columns[columns.length - 1];
    if (processName !== packageName || columns.length < 3) {
      continue;
    }
    const pid = Number.parseInt(columns[1], 10);
    if (Number.isInteger(pid) && pid > 0) {
      pids.push(pid);
    }
  }
  return pids;
}

/**
 * 从 `pidof` 输出文本中提取所有正整数 PID（多进程应用可能返回多个空格分隔的 PID）。
 */
function parsePidsFromPidofOutput(output: string): number[] {
  return output
    .trim()
    .split(/\s+/)
    .map((token) => Number.parseInt(token, 10))
    .filter((pid) => Number.isInteger(pid) && pid > 0);
}

/**
 * PID 追踪器：负责合并静态 PID 列表与包名对应的动态 PID 列表。
 */
export class PidTracker {
  private readonly adb: Adb;
  private readonly packageName: string;
  private readonly staticPids: readonly number[];
  private readonly pollIntervalMs: number;

  /** 是否启用了 PID 过滤（未配置 packageName 且静态 pids 为空时为 false） */
  private readonly filteringEnabled: boolean;
  /** 当前最新动态解析出的 PID 集合 */
  private dynamicPids: Set<number> = new Set();
  /** 轮询定时器句柄 */
  private timer: NodeJS.Timeout | null = null;
  /** 防止上一次查询未完成时并发重入 */
  private refreshing = false;
  /** 是否已停止 */
  private stopped = false;
  /** 上一次打印变更日志时的 PID 快照字符串，避免重复刷屏 */
  private lastSignature = "";

  constructor(
    adb: Adb,
    packageName: string,
    staticPids: readonly number[],
    pollIntervalMs = 2000,
  ) {
    this.adb = adb;
    this.packageName = packageName.trim();
    this.staticPids = [...new Set(staticPids)];
    this.pollIntervalMs = pollIntervalMs;
    this.filteringEnabled = this.packageName.length > 0 || this.staticPids.length > 0;

    if (this.packageName.length > 0 && !SAFE_PACKAGE_NAME_REGEX.test(this.packageName)) {
      throw new Error(`非法的包名格式："${this.packageName}"`);
    }
  }

  /**
   * 启动 PID 追踪：先立即执行一次同步刷新，再启动周期轮询定时器。
   */
  async start(): Promise<void> {
    this.stopped = false;
    if (!this.packageName) {
      return;
    }

    await this.refreshOnce();
    this.timer = setInterval(() => {
      void this.refreshOnce();
    }, this.pollIntervalMs);
    // 允许 Node 在仅剩此定时器时正常退出，不阻塞关闭流程
    this.timer.unref();
  }

  /**
   * 停止轮询定时器。
   */
  stop(): void {
    this.stopped = true;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  /**
   * 获取当前有效的 PID 过滤集合：
   * - 返回 `null`：未启用 PID/包名过滤，放行全部日志；
   * - 返回 `Set<number>`：仅放行集合内 PID 对应的日志。
   */
  getActivePids(): ReadonlySet<number> | null {
    if (!this.filteringEnabled) {
      return null;
    }
    const merged = new Set<number>(this.staticPids);
    for (const pid of this.dynamicPids) {
      merged.add(pid);
    }
    return merged;
  }

  /**
   * 单次查询目标包名对应的最新 PID 列表。
   */
  private async refreshOnce(): Promise<void> {
    if (this.stopped || this.refreshing || !this.packageName) {
      return;
    }
    this.refreshing = true;

    try {
      let pids: number[] = [];
      try {
        const pidofText = await this.adb.subprocess.noneProtocol.spawnWaitText([
          "pidof",
          this.packageName,
        ]);
        pids = parsePidsFromPidofOutput(pidofText);
      } catch {
        // 个别老旧 Android 版本不含 pidof，忽略异常并回退到 ps 解析
      }

      // 若 pidof 未获取到结果，尝试用 ps -A / ps 兜底匹配精确进程名
      if (pids.length === 0) {
        try {
          const psText = await this.adb.subprocess.noneProtocol.spawnWaitText("ps -A || ps");
          pids = parsePidsFromPsOutput(psText, this.packageName);
        } catch {
          // 断线瞬间会抛出异常，交给外层重连机制处理，这里静默忽略
        }
      }

      if (this.stopped) {
        return;
      }

      this.dynamicPids = new Set(pids);
      const signature = [...this.dynamicPids].sort((a, b) => a - b).join(",");
      if (signature !== this.lastSignature) {
        this.lastSignature = signature;
        if (this.dynamicPids.size > 0) {
          console.log(`[pid-tracker] 追踪到包名 ${this.packageName} 的 PID：[${signature}]`);
        } else {
          console.log(`[pid-tracker] 暂未检测到包名 ${this.packageName} 的运行进程，等待启动...`);
        }
      }
    } finally {
      this.refreshing = false;
    }
  }
}
