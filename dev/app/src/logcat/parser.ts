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
 * 注意：Tag 右侧可能存在对齐空格，使用 `(.*?)\s*:\s` 做非贪婪匹配避免把空格带入 Tag。
 */
const THREADTIME_REGEX =
  /^(\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}\.\d{3})\s+(\d+)\s+(\d+)\s+([VDIWEFS])\s+(.*?)\s*:\s(.*)$/;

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
  // 部分 Android 版本可能输出 S（Silent）标记，统一归类到最高级别 F 以便比较
  const level: LogLevel = rawLevel === "S" ? "F" : (rawLevel as LogLevel);

  return {
    raw: line,
    timestamp,
    pid: Number.parseInt(pidText, 10),
    tid: Number.parseInt(tidText, 10),
    level,
    tag: tag.trim(),
    message,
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
 * 若外部解析插件未修改关键字段，直接输出原始 `raw` 行以减少字符串拼接开销；
 * 若插件附加了 `meta` 信息，则将 JSON 摘要附加在行尾便于后续检索分析。
 */
export function formatLogEntry(entry: LogEntry): string {
  if (entry.meta && Object.keys(entry.meta).length > 0) {
    return `${entry.raw} | meta=${JSON.stringify(entry.meta)}`;
  }
  return entry.raw;
}
