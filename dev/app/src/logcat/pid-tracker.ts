/**
 * @file 应用包名动态 PID 追踪器
 * @description
 * 在目标 Android 应用冷启动、被系统回收或崩溃重启时，其 PID 会发生变化。
 * 本模块通过 `@yume-chan/adb` 周期性执行 `pidof <packageName>`（兼容旧系统回退 `ps`），
 * 维护最新活跃 PID 集合并与配置中的静态 `filter.pids` 合并，保证日志采集不中断。
 */

import type { Adb } from "@yume-chan/adb";
import type { LogEntry } from "./parser.ts";

/** 合法的 Android 应用包名 / 进程名字符集（用于防止拼装 shell 命令时产生注入风险） */
const SAFE_PACKAGE_NAME_REGEX = /^[a-zA-Z0-9._:]+$/;

/** Android 8+ 冷启动日志格式：`Start proc 12345:com.example.app:remote/u0a123 ...` */
const START_PROC_V8_REGEX = /\bStart proc (\d+):([a-zA-Z0-9._:]+)\//;
/** Android 5~7 冷启动日志格式：`Start proc com.example.app for activity ...: pid=12345 ...` */
const START_PROC_LEGACY_REGEX = /\bStart proc ([a-zA-Z0-9._:]+)\s+.*?\bpid=(\d+)\b/;
/** Native Tombstone 崩溃头标识：`>>> com.example.app <<<` */
const TOMBSTONE_PROC_REGEX = />>>\s*([a-zA-Z0-9._:]+)\s*<<</;

/**
 * {@link PidTracker} 可选运行参数
 */
export interface PidTrackerOptions {
  /** 动态轮询间隔（毫秒），默认 1500 */
  pollIntervalMs?: number;
  /** 按包名追踪时是否自动包含 `packageName:subproc` 等子进程，默认 true */
  includeSubprocesses?: boolean;
  /** 进程退出或崩溃后保留旧 PID 的宽限期（毫秒），默认 5000 */
  exitedPidGraceMs?: number;
  /** 自定义时钟函数（供单元测试注入） */
  now?: () => number;
}

/**
 * 判断设备上的进程名是否匹配目标应用包名（严格以 `:` 分隔子进程，避免误匹配 `com.example.app2`）。
 */
export function matchesPackageProcessName(
  processName: string,
  packageName: string,
  includeSubprocesses = true,
): boolean {
  if (processName === packageName) {
    return true;
  }
  if (includeSubprocesses && !packageName.includes(":")) {
    return processName.startsWith(`${packageName}:`);
  }
  return false;
}

/**
 * 检测 `ps` 输出文本中是否至少包含一行有效的正整数 PID 数据行。
 */
function hasPsProcessRows(output: string): boolean {
  const lines = output.split(/\r?\n/);
  let pidColIndex = 1;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      continue;
    }
    const columns = trimmed.split(/\s+/);
    const headerPidIndex = columns.indexOf("PID");
    if (headerPidIndex !== -1 && (columns.includes("USER") || columns.includes("NAME") || columns.includes("CMD"))) {
      pidColIndex = headerPidIndex;
      continue;
    }
    if (columns.length > pidColIndex) {
      const pid = Number.parseInt(columns[pidColIndex], 10);
      if (Number.isInteger(pid) && pid > 0) {
        return true;
      }
    }
  }
  return false;
}

/**
 * 从 `ps` / `ps -A` 输出文本中按进程名提取 PID 列表（兼容 Toybox 与旧版 Toolbox）。
 * 自动识别表头行并动态定位 `PID` 列索引。
 */
export function parsePidsFromPsOutput(
  output: string,
  packageName: string,
  includeSubprocesses = true,
): number[] {
  const pids = new Set<number>();
  const lines = output.split(/\r?\n/);
  let pidColIndex = 1;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      continue;
    }
    const columns = trimmed.split(/\s+/);
    const headerPidIndex = columns.indexOf("PID");
    if (headerPidIndex !== -1 && (columns.includes("USER") || columns.includes("NAME") || columns.includes("CMD"))) {
      pidColIndex = headerPidIndex;
      continue;
    }

    // 标准 ps 输出最后一列为进程名（NAME/CMD）
    const processName = columns[columns.length - 1];
    if (
      columns.length <= pidColIndex ||
      !matchesPackageProcessName(processName, packageName, includeSubprocesses)
    ) {
      continue;
    }
    const pid = Number.parseInt(columns[pidColIndex], 10);
    if (Number.isInteger(pid) && pid > 0) {
      pids.add(pid);
    }
  }
  return [...pids];
}

/**
 * 从 `pidof` 输出文本中提取所有正整数 PID（多进程应用可能返回多个空格分隔的 PID）。
 */
function parsePidsFromPidofOutput(output: string): number[] {
  return [
    ...new Set(
      output
        .trim()
        .split(/\s+/)
        .map((token) => Number.parseInt(token, 10))
        .filter((pid) => Number.isInteger(pid) && pid > 0),
    ),
  ];
}

/**
 * PID 追踪器：负责合并静态 PID 列表、包名动态 PID（含子进程）及退出/崩溃宽限期 PID。
 */
export class PidTracker {
  private readonly adb: Adb;
  private readonly packageName: string;
  private readonly staticPids: readonly number[];
  private readonly pollIntervalMs: number;
  private readonly includeSubprocesses: boolean;
  private readonly exitedPidGraceMs: number;
  private readonly now: () => number;

  /** 是否启用了 PID 过滤（未配置 packageName 且静态 pids 为空时为 false） */
  private readonly filteringEnabled: boolean;
  /** 当前最新动态解析出的 PID 集合 */
  private dynamicPids: Set<number> = new Set();
  /** 已退出/崩溃或临时放行的辅助进程 PID 过期时间戳（ms） */
  private exitedPidDeadlines: Map<number, number> = new Map();
  /** 缓存首个在当前设备上返回有效进程行的 ps 命令（`["ps", "-A"]` 或 `["ps"]`） */
  private resolvedPsCommand: readonly string[] | null = null;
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
    options: number | PidTrackerOptions = {},
  ) {
    const resolvedOptions: PidTrackerOptions =
      typeof options === "number" ? { pollIntervalMs: options } : options;

    this.adb = adb;
    this.packageName = packageName.trim();
    this.staticPids = [...new Set(staticPids)];
    this.pollIntervalMs = resolvedOptions.pollIntervalMs ?? 1500;
    this.includeSubprocesses = resolvedOptions.includeSubprocesses ?? true;
    this.exitedPidGraceMs = resolvedOptions.exitedPidGraceMs ?? 5000;
    this.now = resolvedOptions.now ?? Date.now;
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
   * 从原始日志流中瞬时捕获冷启动新 PID 与 Native Tombstone 崩溃辅助进程 PID，
   * 避免两次轮询之间的窗口丢失首屏启动日志或 `crash_dump` 堆栈。
   */
  observeLogEntry(entry: LogEntry): void {
    if (this.stopped || !this.packageName) {
      return;
    }

    // 1. 冷启动瞬时 PID 捕获
    if (entry.tag === "ActivityManager" && entry.message.includes("Start proc ")) {
      let pid: number | null = null;
      let processName: string | null = null;

      const v8Match = START_PROC_V8_REGEX.exec(entry.message);
      if (v8Match) {
        pid = Number.parseInt(v8Match[1], 10);
        processName = v8Match[2];
      } else {
        const legacyMatch = START_PROC_LEGACY_REGEX.exec(entry.message);
        if (legacyMatch) {
          processName = legacyMatch[1];
          pid = Number.parseInt(legacyMatch[2], 10);
        }
      }

      if (
        pid !== null &&
        Number.isInteger(pid) &&
        pid > 0 &&
        processName !== null &&
        matchesPackageProcessName(processName, this.packageName, this.includeSubprocesses)
      ) {
        this.exitedPidDeadlines.delete(pid);
        if (!this.dynamicPids.has(pid)) {
          this.dynamicPids.add(pid);
          console.log(
            `[pid-tracker] 瞬时捕获冷启动进程 ${processName} (PID=${pid})`,
          );
          this.updateSignature();
        }
      }
      return;
    }

    // 2. Native Tombstone 崩溃堆栈捕获（crash_dump 辅助进程本身 PID 与应用不同）
    if (entry.tag === "DEBUG" && entry.message.includes(">>>")) {
      const tombstoneMatch = TOMBSTONE_PROC_REGEX.exec(entry.message);
      if (
        tombstoneMatch &&
        matchesPackageProcessName(tombstoneMatch[1], this.packageName, this.includeSubprocesses)
      ) {
        const graceMs = Math.max(this.exitedPidGraceMs, 5000);
        this.exitedPidDeadlines.set(entry.pid, this.now() + graceMs);
        console.log(
          `[pid-tracker] 检测到目标进程 ${tombstoneMatch[1]} 的 Native 崩溃转储，临时放行 PID=${entry.pid}（${graceMs}ms）`,
        );
      }
    }
  }

  /**
   * 获取当前有效的 PID 过滤集合：
   * - 返回 `null`：未启用 PID/包名过滤，放行全部日志；
   * - 返回 `Set<number>`：仅放行静态 PID、当前活跃 PID 及未过期的宽限期 PID。
   */
  getActivePids(): ReadonlySet<number> | null {
    if (!this.filteringEnabled) {
      return null;
    }
    const nowMs = this.now();
    const merged = new Set<number>(this.staticPids);
    for (const pid of this.dynamicPids) {
      merged.add(pid);
    }
    for (const [pid, deadline] of this.exitedPidDeadlines.entries()) {
      if (deadline > nowMs) {
        merged.add(pid);
      } else {
        this.exitedPidDeadlines.delete(pid);
      }
    }
    return merged;
  }

  /**
   * 单次查询目标包名对应的最新 PID 列表。
   * - 启用子进程匹配且目标非特定 `:subproc` 时优先使用 `ps`，以一次查询覆盖全部子进程；
   * - 否则优先使用轻量的 `pidof`，未命中时再回退 `ps`。
   */
  private async refreshOnce(): Promise<void> {
    if (this.stopped || this.refreshing || !this.packageName) {
      return;
    }
    this.refreshing = true;

    try {
      let pids: number[] = [];
      const preferPs = this.includeSubprocesses && !this.packageName.includes(":");

      if (preferPs) {
        const psText = await this.queryPsOutput();
        if (psText !== null) {
          pids = parsePidsFromPsOutput(psText, this.packageName, this.includeSubprocesses);
        } else {
          pids = await this.queryPidofPids();
        }
      } else {
        pids = await this.queryPidofPids();
        if (pids.length === 0) {
          const psText = await this.queryPsOutput();
          if (psText !== null) {
            pids = parsePidsFromPsOutput(psText, this.packageName, this.includeSubprocesses);
          }
        }
      }

      if (this.stopped) {
        return;
      }

      this.applyDiscoveredPids(pids);
    } finally {
      this.refreshing = false;
    }
  }

  /**
   * 执行 `pidof <packageName>` 查询。
   */
  private async queryPidofPids(): Promise<number[]> {
    try {
      const pidofText = await this.adb.subprocess.noneProtocol.spawnWaitText([
        "pidof",
        this.packageName,
      ]);
      return parsePidsFromPidofOutput(pidofText);
    } catch {
      // 个别老旧 Android 版本不含 pidof，返回空数组交由调用方回退
      return [];
    }
  }

  /**
   * 查询完整进程列表文本，自动在 `["ps", "-A"]` 与 `["ps"]` 间探测并缓存可用命令，
   * 避免 Android <= 7 Toolbox 因不支持 `-A` 仅输出表头/报错导致 `ps -A || ps` 失效。
   */
  private async queryPsOutput(): Promise<string | null> {
    const candidates: readonly (readonly string[])[] = this.resolvedPsCommand
      ? [this.resolvedPsCommand]
      : [
          ["ps", "-A"],
          ["ps"],
        ];

    for (const command of candidates) {
      try {
        const text = await this.adb.subprocess.noneProtocol.spawnWaitText([...command]);
        if (hasPsProcessRows(text)) {
          this.resolvedPsCommand = command;
          return text;
        }
      } catch {
        // 断线瞬间或旧设备不支持参数时继续尝试下一个候选命令
      }
    }

    // 若已缓存命令本次异常，清除缓存以便下次重探
    if (this.resolvedPsCommand) {
      this.resolvedPsCommand = null;
    }
    return null;
  }

  /**
   * 更新最新 PID 集合，并为刚消失的 PID 设置一次性退出宽限期（不无限续期）。
   */
  private applyDiscoveredPids(pids: number[]): void {
    const nextPids = new Set(pids);
    const nowMs = this.now();

    for (const pid of nextPids) {
      this.exitedPidDeadlines.delete(pid);
    }

    if (this.exitedPidGraceMs > 0) {
      for (const prevPid of this.dynamicPids) {
        if (!nextPids.has(prevPid) && !this.exitedPidDeadlines.has(prevPid)) {
          this.exitedPidDeadlines.set(prevPid, nowMs + this.exitedPidGraceMs);
        }
      }
    }

    this.dynamicPids = nextPids;
    this.updateSignature();
  }

  /**
   * 对比并打印活跃动态 PID 变化日志，避免相同状态重复刷屏。
   */
  private updateSignature(): void {
    const signature = [...this.dynamicPids].sort((a, b) => a - b).join(",");
    if (signature === this.lastSignature) {
      return;
    }
    this.lastSignature = signature;
    if (this.dynamicPids.size > 0) {
      console.log(`[pid-tracker] 追踪到包名 ${this.packageName} 的 PID：[${signature}]`);
    } else {
      console.log(`[pid-tracker] 暂未检测到包名 ${this.packageName} 的运行进程，等待启动...`);
    }
  }
}
