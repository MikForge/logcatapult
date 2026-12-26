/**
 * @file Logcat threadtime 行解析与多维过滤模块
 * @description
 * 将 `adb logcat -v threadtime` 输出的原始文本行解析为结构化 {@link LogEntry}，
 * 并按「最低级别 + PID 集合 + Tag 白名单」执行统一过滤判断。
 */

import type { LogLevel } from "../config.ts";

/** 日志级别严重程度权重表，数值越大级别越高 */
export const LOG_LEVEL_PRIORITY: Record<LogLevel, number> = {
  V: 0,
  D: 1,
  I: 2,
  W: 3,
  E: 4,
  F: 5,
};

/**
 * 解析后的单条结构化 Logcat 日志记录
 */
export interface LogEntry {
  /** 原始文本行（保留用于直通落盘） */
  raw: string;
  /** 时间戳（例如 `12-26 02:30:15.123`） */
  timestamp: string;
  /** 进程 ID */
  pid: number;
  /** 线程 ID */
  tid: number;
  /** 日志级别 */
  level: LogLevel;
  /** 日志 Tag */
  tag: string;
  /** 日志正文消息 */
  message: string;
  /** 供外部解析脚本挂载的扩展字段（可选） */
  meta?: Record<string, unknown>;
}

/**
 * 过滤器输入条件
 */
export interface LogFilterCriteria {
  /** 最低日志级别 */
  minLevel: LogLevel;
  /** Tag 白名单集合；集合为空表示不过滤 Tag */
  tags: ReadonlySet<string>;
  /**
   * 当前允许通过的 PID 集合：
   * - `null`：未配置 `packageName` 也未配置静态 `pids`，放行所有进程；
   * - `Set<number>`：仅放行集合内的 PID（即使集合暂时为空，也不放行无关系统进程）。
   */
  activePids: ReadonlySet<number> | null;
}

/**
 * Android `logcat -v threadtime` 标准格式正则：
 * 示例：`12-26 02:30:15.123  1234  5678 I ActivityManager: Displayed com.example/.MainActivity`
 * 兼容：
 * - `.123` 毫秒与 `.123456` 微秒时间戳；
 * - `A`（Assert）与 `S`（Silent）级别；
 * - Tag 内部含冒号（如 `MyApp:Net: msg`）以及 Tag 右侧对齐空格；
 * - 末尾无空格的空消息行（如 `... D MyTag:`）。
 */
const THREADTIME_REGEX =
  /^(\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}\.\d{3,6})\s+(\d+)\s+(\d+)\s+([VDIWEFSA])\s+(.*?)\s*:(?:\s(.*)|$)$/;

/**
 * 判断两条结构化日志记录的 6 个核心字段是否完全一致。
 */
export function hasSameStructuredFields(
  a: Pick<LogEntry, "timestamp" | "pid" | "tid" | "level" | "tag" | "message">,
  b: Pick<LogEntry, "timestamp" | "pid" | "tid" | "level" | "tag" | "message">,
): boolean {
  return (
    a.timestamp === b.timestamp &&
    a.pid === b.pid &&
    a.tid === b.tid &&
    a.level === b.level &&
    a.tag === b.tag &&
    a.message === b.message
  );
}

/**
 * 将结构化日志字段重新拼装为标准 `threadtime` 格式文本行。
 */
export function buildThreadTimeLine(
  entry: Pick<LogEntry, "timestamp" | "pid" | "tid" | "level" | "tag" | "message">,
): string {
  return `${entry.timestamp} ${String(entry.pid).padStart(5, " ")} ${String(entry.tid).padStart(5, " ")} ${entry.level} ${entry.tag}: ${entry.message}`;
}

/**
 * 解析单行 `threadtime` 文本。
 * 对于缓冲区切换提示行（如 `--------- beginning of main`）或异常非标准行返回 `null`。
 *
 * @param line 单行日志文本（不含末尾换行符）
 */
export function parseThreadTimeLine(line: string): LogEntry | null {
  const match = THREADTIME_REGEX.exec(line);
  if (!match) {
    return null;
  }

  const [, timestamp, pidText, tidText, rawLevel, tag, message] = match;
  // 部分 Android 版本可能输出 S（Silent）或 A（Assert）标记，统一归类到最高级别 F 以便比较
  const level: LogLevel = rawLevel === "S" || rawLevel === "A" ? "F" : (rawLevel as LogLevel);

  return {
    raw: line,
    timestamp,
    pid: Number.parseInt(pidText, 10),
    tid: Number.parseInt(tidText, 10),
    level,
    tag: tag.trim(),
    message: message ?? "",
  };
}

/**
 * 判断一条日志记录是否满足当前多维过滤条件。
 */
export function matchesFilter(entry: LogEntry, criteria: LogFilterCriteria): boolean {
  // 1. 级别过滤
  if (LOG_LEVEL_PRIORITY[entry.level] < LOG_LEVEL_PRIORITY[criteria.minLevel]) {
    return false;
  }

  // 2. PID 过滤（null 表示未启用 PID/包名过滤，直接放行）
  if (criteria.activePids !== null && !criteria.activePids.has(entry.pid)) {
    return false;
  }

  // 3. Tag 白名单过滤（空集合表示不限制 Tag）
  if (criteria.tags.size > 0 && !criteria.tags.has(entry.tag)) {
    return false;
  }

  return true;
}

/**
 * 将日志条目格式化为落盘文本行。
 * - 若未修改结构化字段，保留原始 `raw` 行（保持原生对齐空格及减少拼接开销）；
 * - 若插件修改了 `timestamp`/`pid`/`tid`/`level`/`tag`/`message` 但未同步更新 `raw`，
 *   自动按标准 `threadtime` 格式重新生成；
 * - 若插件将 `raw` 改写为非 `threadtime` 自定义文本，则保留其自定义 `raw`；
 * - 若插件附加了 `meta` 信息，则将 JSON 摘要附加在行尾便于后续检索分析。
 */
export function formatLogEntry(entry: LogEntry): string {
  let line: string;
  if (!entry.raw) {
    line = buildThreadTimeLine(entry);
  } else {
    const parsedRaw = parseThreadTimeLine(entry.raw);
    if (!parsedRaw || hasSameStructuredFields(entry, parsedRaw)) {
      line = entry.raw;
    } else {
      line = buildThreadTimeLine(entry);
    }
  }

  if (entry.meta && Object.keys(entry.meta).length > 0) {
    return `${line} | meta=${JSON.stringify(entry.meta)}`;
  }
  return line;
}
